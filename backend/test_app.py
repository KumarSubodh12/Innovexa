from datetime import date, timedelta
from io import BytesIO
from openpyxl import load_workbook
from fastapi.testclient import TestClient
from . import main
from .database import connect, initialize
from .forecast import forecast
from .planning import build_plans


def test_inventory_workflow(tmp_path, monkeypatch):
    path = tmp_path / "test.sqlite3"
    initialize(path)
    monkeypatch.setattr(main, "connect", lambda: connect(path))
    client = TestClient(main.app)
    medicine = client.post("/api/medicines", json={"name":"Test medicine", "generic_name":"Generic",
                                                  "category":"Test", "reorder_level":5})
    assert medicine.status_code == 201
    supplier = client.post("/api/suppliers", json={"name":"Test supplier"})
    assert supplier.status_code == 201
    batch = client.post("/api/batches", json={"medicine_id":medicine.json()["id"], "supplier_id":supplier.json()["id"],
        "batch_number":"B1", "quantity":10, "expiry":(date.today()+timedelta(days=40)).isoformat(), "unit_cost":12})
    assert batch.status_code == 201
    issued = client.post("/api/movements", json={"batch_id":batch.json()["id"], "kind":"out", "quantity":7})
    assert issued.status_code == 201
    assert client.post("/api/movements", json={"batch_id":batch.json()["id"], "kind":"out", "quantity":4}).status_code == 400
    snapshot = client.get("/api/workspace").json()
    assert snapshot["metrics"]["low"] == 1
    assert snapshot["medicines"][0]["quantity"] == 3
    assert snapshot["metrics"]["value"] == 36
    assert snapshot["expiry"]["31–60 days"] == 1


def test_forecast_requires_history():
    assert forecast([])["points"] == []
    today = date.today()
    history = [{"kind":"out", "quantity":10+i, "occurred":(today-timedelta(days=59-i)).isoformat()} for i in range(60)]
    result = forecast(history)
    assert len(result["points"]) == 14
    assert result["mae"] < result["baseline_mae"]


def test_fefo_and_order_receiving(tmp_path, monkeypatch):
    path = tmp_path / "fulfillment.sqlite3"
    initialize(path)
    monkeypatch.setattr(main, "connect", lambda: connect(path))
    client = TestClient(main.app)
    med = client.post("/api/medicines", json={"name":"Test","generic_name":"Test","category":"Test"}).json()["id"]
    supplier = client.post("/api/suppliers", json={"name":"Supplier"}).json()["id"]
    ids = []
    for label, days, qty in [("late",60,8),("early",10,4),("expired",-1,20)]:
        result = client.post("/api/batches", json={"medicine_id":med,"batch_number":label,
            "quantity":qty,"expiry":(date.today()+timedelta(days=days)).isoformat(),"unit_cost":2})
        ids.append(result.json()["id"])
    request = {"medicine_id":med,"quantity":7}
    preview = client.post("/api/allocations/preview", json=request).json()
    assert [a["batch_id"] for a in preview["allocations"]] == [ids[1],ids[0]]
    assert [a["quantity"] for a in preview["allocations"]] == [4,3]
    assert client.post("/api/issue", json={"medicine_id":med,"quantity":13}).status_code == 400
    assert client.post("/api/issue", json=request).status_code == 201
    order = client.post("/api/orders", json={"medicine_id":med,"supplier_id":supplier,"quantity":5}).json()["id"]
    receipt = {"batch_number":"received","expiry":(date.today()+timedelta(days=90)).isoformat(),"unit_cost":3}
    assert client.post(f"/api/orders/{order}/receive", json=receipt).status_code == 201
    assert client.post(f"/api/orders/{order}/receive", json=receipt).status_code == 400
    snapshot = client.get("/api/workspace").json()
    assert snapshot["orders"][0]["status"] == "Received"
    assert snapshot["medicines"][0]["quantity"] == 30


def test_planning_accounts_for_expiry_and_pending_orders():
    today = date.today()
    medicines = [{"id":1,"name":"A"},{"id":2,"name":"B"}]
    batches = [{"medicine_id":1,"quantity":30,"expiry":(today+timedelta(days=10)).isoformat()},
               {"medicine_id":1,"quantity":999,"expiry":(today-timedelta(days=1)).isoformat()}]
    history = [{"medicine_id":1,"kind":"out","quantity":10,"occurred":(today-timedelta(days=i)).isoformat()}
               for i in range(60)]
    orders = [{"medicine_id":1,"quantity":20,"status":"Pending"},
              {"medicine_id":1,"quantity":100,"status":"Received"}]
    plans = build_plans(medicines, batches, history, orders)
    assert plans[0]["usable_stock"] == 30
    assert plans[0]["pending_units"] == 20
    assert plans[0]["target_units"] == 210
    assert plans[0]["suggested_units"] == 160
    assert plans[1]["suggested_units"] is None


def test_partial_receipts_preserve_outstanding_quantity(tmp_path, monkeypatch):
    path = tmp_path / "receipts.sqlite3"
    initialize(path)
    monkeypatch.setattr(main, "connect", lambda: connect(path))
    client = TestClient(main.app)
    med = client.post("/api/medicines", json={"name":"A","generic_name":"A","category":"Test"}).json()["id"]
    supplier = client.post("/api/suppliers", json={"name":"Supplier"}).json()["id"]
    order = client.post("/api/orders", json={"medicine_id":med,"supplier_id":supplier,"quantity":12}).json()["id"]
    receipt = {"batch_number":"B1","expiry":(date.today()+timedelta(days=60)).isoformat(),"unit_cost":2,"quantity":5}
    result = client.post(f"/api/orders/{order}/receive", json=receipt)
    assert result.json()["status"] == "Partially received"
    assert result.json()["outstanding"] == 7
    assert client.get("/api/workspace").json()["orders"][0]["received_quantity"] == 5
    assert client.get("/api/planning").json()["items"][0]["pending_units"] == 7
    assert client.post(f"/api/orders/{order}/receive", json={**receipt,"quantity":8}).status_code == 400
    result = client.post(f"/api/orders/{order}/receive", json={**receipt,"batch_number":"B2","quantity":7})
    assert result.json()["status"] == "Received"
    assert client.get("/api/planning").json()["items"][0]["pending_units"] == 0
    assert client.get("/api/workspace").json()["medicines"][0]["quantity"] == 12


def test_inventory_reports_and_exports(tmp_path, monkeypatch):
    path = tmp_path / "reports.sqlite3"
    initialize(path)
    monkeypatch.setattr(main, "connect", lambda: connect(path))
    client = TestClient(main.app)
    med = client.post("/api/medicines", json={"name":"Test","generic_name":"Test","category":"Test"}).json()["id"]
    client.post("/api/batches", json={"medicine_id":med,"batch_number":"B1","quantity":10,
                "expiry":(date.today()+timedelta(days=30)).isoformat(),"unit_cost":5})
    report = client.get("/api/reports/inventory").json()
    assert report["total_value"] == 50
    assert report["items"][0]["abc"] == "A"
    assert report["items"][0]["slow_moving"] is True
    excel = client.get("/api/reports/inventory/xlsx")
    assert excel.status_code == 200
    book = load_workbook(BytesIO(excel.content))
    assert book.active["A2"].value == "Test"
    pdf = client.get("/api/reports/inventory/pdf")
    assert pdf.status_code == 200
    assert pdf.content.startswith(b"%PDF")


def test_edit_inventory_details_preserves_quantity(tmp_path, monkeypatch):
    path = tmp_path / "edit.sqlite3"
    initialize(path)
    monkeypatch.setattr(main, "connect", lambda: connect(path))
    client = TestClient(main.app)
    med = client.post("/api/medicines", json={"name":"A","generic_name":"A","category":"Test"}).json()["id"]
    batch = client.post("/api/batches", json={"medicine_id":med,"batch_number":"B1","quantity":10,
        "expiry":(date.today()+timedelta(days=30)).isoformat(),"unit_cost":5}).json()["id"]
    assert client.put(f"/api/medicines/{med}", json={"name":"Updated","generic_name":"A",
        "category":"New","reorder_level":12}).status_code == 200
    assert client.put(f"/api/batches/{batch}", json={"batch_number":"B2",
        "expiry":(date.today()+timedelta(days=40)).isoformat(),"unit_cost":6}).status_code == 200
    snapshot = client.get("/api/workspace").json()
    assert snapshot["medicines"][0]["name"] == "Updated"
    assert snapshot["batches"][0]["batch_number"] == "B2"
    assert snapshot["batches"][0]["quantity"] == 10


def test_supplier_lead_time_changes_replenishment_target():
    today = date.today()
    medicines = [{"id":1,"name":"A"}]
    batches = [{"id":1,"medicine_id":1,"quantity":30,"expiry":today.isoformat(),"supplier_id":1}]
    history = [{"medicine_id":1,"kind":"out","quantity":10,"occurred":(today-timedelta(days=i)).isoformat()}
               for i in range(60)]
    orders = [{"id":2,"medicine_id":1,"supplier_id":2,"quantity":25,"received_quantity":5,"status":"Partially received"}]
    suppliers = [{"id":1,"name":"Earlier","lead_days":30},{"id":2,"name":"Recent","lead_days":5}]
    plan = build_plans(medicines,batches,history,orders,suppliers)[0]
    assert plan["supplier_name"] == "Recent"
    assert plan["lead_days"] == 5
    assert plan["target_units"] == 120
    assert plan["suggested_units"] == 70


def test_supplier_lead_time_edit(tmp_path, monkeypatch):
    path = tmp_path / "suppliers.sqlite3"
    initialize(path)
    monkeypatch.setattr(main, "connect", lambda: connect(path))
    client = TestClient(main.app)
    supplier = client.post("/api/suppliers", json={"name":"Supplier","lead_days":8}).json()["id"]
    assert client.put(f"/api/suppliers/{supplier}", json={"name":"Supplier","lead_days":12}).status_code == 200
    assert client.get("/api/workspace").json()["suppliers"][0]["lead_days"] == 12


def test_existing_supplier_database_gets_default_lead_time(tmp_path):
    path = tmp_path / "old.sqlite3"
    with connect(path) as db:
        db.execute("CREATE TABLE suppliers (id INTEGER PRIMARY KEY, name TEXT NOT NULL, contact TEXT NOT NULL DEFAULT '')")
        db.execute("INSERT INTO suppliers(name) VALUES('Existing')")
    initialize(path)
    initialize(path)
    with connect(path) as db:
        assert db.execute("SELECT lead_days FROM suppliers").fetchone()[0] == 14
