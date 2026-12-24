from datetime import date, timedelta
from fastapi.testclient import TestClient
from . import main
from .database import connect, initialize
from .forecast import forecast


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
