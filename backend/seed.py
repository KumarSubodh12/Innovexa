from datetime import date, timedelta
import math
from .database import connect, initialize, DB_PATH


def seed(path=DB_PATH):
    initialize(path)
    today = date.today()
    with connect(path) as db:
        if db.execute("SELECT COUNT(*) FROM medicines").fetchone()[0]:
            return False
        medicines = [
            ("Paracetamol 500", "Paracetamol", "Analgesic", 80),
            ("Amoxicillin 250", "Amoxicillin", "Antibiotic", 40),
            ("Cetirizine 10", "Cetirizine", "Antihistamine", 35),
            ("Metformin 500", "Metformin", "Antidiabetic", 60),
            ("Vitamin D3", "Cholecalciferol", "Supplement", 30),
            ("Omeprazole 20", "Omeprazole", "Gastrointestinal", 45),
            ("Amlodipine 5", "Amlodipine", "Cardiovascular", 30),
            ("ORS Sachets", "Oral rehydration salts", "Rehydration", 50),
        ]
        db.executemany("INSERT INTO medicines(name,generic_name,category,reorder_level) VALUES(?,?,?,?)", medicines)
        db.executemany("INSERT INTO suppliers(name,contact) VALUES(?,?)", [
            ("Medline Distributors", "Orders desk"),
            ("Cura Pharma Supply", "Procurement desk"),
            ("VitalCare Wholesale", "Supply desk"),
        ])
        quantities = [420, 185, 18, 310, 95, 24, 160, 240]
        costs = [12, 46, 19, 32, 68, 28, 23, 9]
        expiry_days = [180, 72, 24, 240, 43, 12, 150, 310]
        for i, (qty, cost, days) in enumerate(zip(quantities, costs, expiry_days), 1):
            db.execute("INSERT INTO batches(medicine_id,batch_number,quantity,expiry,unit_cost,supplier_id) VALUES(?,?,?,?,?,?)",
                       (i, f"IX-{1000+i}", qty, (today+timedelta(days=days)).isoformat(), cost, (i-1)%3+1))
            for day in range(364, -1, -1):
                sold = max(1, round(4 + i*1.4 + (364-day)*0.012 + 2*math.sin(day*0.9+i) + 1.5*math.sin(day/29)))
                db.execute("INSERT INTO movements(batch_id,kind,quantity,occurred) VALUES(?,?,?,?)",
                           (i, "out", sold, (today-timedelta(days=day)).isoformat()))
                if day % 28 == 0:
                    db.execute("INSERT INTO movements(batch_id,kind,quantity,occurred) VALUES(?,?,?,?)",
                               (i, "in", sold*28, (today-timedelta(days=day)).isoformat()))
            db.execute("INSERT INTO movements(batch_id,kind,quantity,occurred) VALUES(?,?,?,?)",
                       (i, "in", qty, (today-timedelta(days=i)).isoformat()))
        db.execute("INSERT INTO orders(supplier_id,medicine_id,quantity,status,created) VALUES(1,3,100,'Pending',?)", (today.isoformat(),))
        db.execute("INSERT OR REPLACE INTO settings(key,value) VALUES('demo','true')")
    return True


if __name__ == "__main__":
    print("Demo data created" if seed() else "Existing data retained")
