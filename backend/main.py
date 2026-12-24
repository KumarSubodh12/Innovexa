from contextlib import asynccontextmanager
from datetime import date, timedelta
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
from .database import connect, initialize, DB_PATH
from .seed import seed
from .forecast import forecast


@asynccontextmanager
async def lifespan(app):
    fresh = not DB_PATH.exists()
    initialize()
    if fresh:
        seed()
    yield


app = FastAPI(title="INNOVEXA Inventory API", version="0.1.0", lifespan=lifespan)


class Medicine(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    generic_name: str = Field(min_length=1, max_length=100)
    category: str = Field(min_length=1, max_length=60)
    reorder_level: int = Field(default=20, ge=0)


class Supplier(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    contact: str = Field(default="", max_length=100)


class Batch(BaseModel):
    medicine_id: int
    batch_number: str = Field(min_length=1, max_length=60)
    quantity: int = Field(ge=0)
    expiry: date
    unit_cost: float = Field(ge=0)
    supplier_id: int | None = None


class Movement(BaseModel):
    batch_id: int
    kind: str = Field(pattern="^(in|out)$")
    quantity: int = Field(gt=0)


class Order(BaseModel):
    supplier_id: int
    medicine_id: int
    quantity: int = Field(gt=0)


def rows(db, query, params=()):
    return [dict(r) for r in db.execute(query, params).fetchall()]


def require(db, table, key):
    if not db.execute(f"SELECT 1 FROM {table} WHERE id=?", (key,)).fetchone():
        raise HTTPException(404, f"{table} record not found")


@app.get("/api/workspace")
def workspace():
    with connect() as db:
        medicines = rows(db, """SELECT m.*, COALESCE(SUM(b.quantity),0) AS quantity
            FROM medicines m LEFT JOIN batches b ON b.medicine_id=m.id GROUP BY m.id ORDER BY m.name""")
        batches = rows(db, """SELECT b.*, m.name AS medicine, s.name AS supplier
            FROM batches b JOIN medicines m ON m.id=b.medicine_id
            LEFT JOIN suppliers s ON s.id=b.supplier_id ORDER BY b.expiry""")
        movements = rows(db, """SELECT v.*, m.name AS medicine, b.batch_number
            FROM movements v JOIN batches b ON b.id=v.batch_id
            JOIN medicines m ON m.id=b.medicine_id ORDER BY v.occurred DESC, v.id DESC""")
        suppliers = rows(db, "SELECT * FROM suppliers ORDER BY name")
        orders = rows(db, """SELECT o.*, s.name AS supplier, m.name AS medicine
            FROM orders o JOIN suppliers s ON s.id=o.supplier_id
            JOIN medicines m ON m.id=o.medicine_id ORDER BY o.id DESC""")
        demo = db.execute("SELECT value FROM settings WHERE key='demo'").fetchone()
    today = date.today()
    active = [b for b in batches if b["quantity"] > 0]
    expiry = {"Expired": 0, "0–30 days": 0, "31–60 days": 0, "61–90 days": 0, "90+ days": 0}
    for b in active:
        remaining = (date.fromisoformat(b["expiry"])-today).days
        key = "Expired" if remaining < 0 else "0–30 days" if remaining <= 30 else "31–60 days" if remaining <= 60 else "61–90 days" if remaining <= 90 else "90+ days"
        expiry[key] += 1
    monthly = []
    for offset in range(11, -1, -1):
        month_index = today.year*12+today.month-1-offset
        label = f"{month_index//12:04d}-{month_index%12+1:02d}"
        monthly.append({"month": label, "in": sum(v["quantity"] for v in movements if v["occurred"].startswith(label) and v["kind"] == "in"),
                        "out": sum(v["quantity"] for v in movements if v["occurred"].startswith(label) and v["kind"] == "out")})
    return {"today": today.isoformat(), "demo": bool(demo and demo[0] == "true"), "medicines": medicines,
            "batches": batches, "suppliers": suppliers, "orders": orders, "movements": movements[:100],
            "expiry": expiry, "monthly": monthly, "forecast": forecast(movements),
            "metrics": {"medicines": len(medicines), "value": round(sum(b["quantity"]*b["unit_cost"] for b in batches), 2),
                        "low": sum(m["quantity"] < m["reorder_level"] for m in medicines),
                        "near": sum(0 <= (date.fromisoformat(b["expiry"])-today).days <= 30 for b in active)}}


@app.post("/api/medicines", status_code=201)
def add_medicine(item: Medicine):
    with connect() as db:
        cur = db.execute("INSERT INTO medicines(name,generic_name,category,reorder_level) VALUES(?,?,?,?)",
                         (item.name, item.generic_name, item.category, item.reorder_level))
        return {"id": cur.lastrowid}


@app.post("/api/suppliers", status_code=201)
def add_supplier(item: Supplier):
    with connect() as db:
        cur = db.execute("INSERT INTO suppliers(name,contact) VALUES(?,?)", (item.name, item.contact))
        return {"id": cur.lastrowid}


@app.post("/api/batches", status_code=201)
def add_batch(item: Batch):
    with connect() as db:
        require(db, "medicines", item.medicine_id)
        if item.supplier_id is not None:
            require(db, "suppliers", item.supplier_id)
        cur = db.execute("INSERT INTO batches(medicine_id,batch_number,quantity,expiry,unit_cost,supplier_id) VALUES(?,?,?,?,?,?)",
                         (item.medicine_id, item.batch_number, item.quantity, item.expiry.isoformat(), item.unit_cost, item.supplier_id))
        if item.quantity:
            db.execute("INSERT INTO movements(batch_id,kind,quantity,occurred) VALUES(?,'in',?,?)",
                       (cur.lastrowid, item.quantity, date.today().isoformat()))
        return {"id": cur.lastrowid}


@app.post("/api/movements", status_code=201)
def add_movement(item: Movement):
    with connect() as db:
        batch = db.execute("SELECT * FROM batches WHERE id=?", (item.batch_id,)).fetchone()
        if not batch:
            raise HTTPException(404, "Batch not found")
        if item.kind == "out" and (item.quantity > batch["quantity"] or batch["expiry"] < date.today().isoformat()):
            raise HTTPException(400, "Insufficient stock or expired batch")
        delta = item.quantity if item.kind == "in" else -item.quantity
        db.execute("UPDATE batches SET quantity=quantity+? WHERE id=?", (delta, item.batch_id))
        db.execute("INSERT INTO movements(batch_id,kind,quantity,occurred) VALUES(?,?,?,?)",
                   (item.batch_id, item.kind, item.quantity, date.today().isoformat()))
        return {"ok": True}


@app.post("/api/orders", status_code=201)
def add_order(item: Order):
    with connect() as db:
        require(db, "suppliers", item.supplier_id)
        require(db, "medicines", item.medicine_id)
        cur = db.execute("INSERT INTO orders(supplier_id,medicine_id,quantity,status,created) VALUES(?,?,?,'Pending',?)",
                         (item.supplier_id, item.medicine_id, item.quantity, date.today().isoformat()))
        return {"id": cur.lastrowid}
