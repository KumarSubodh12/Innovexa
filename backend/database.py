from pathlib import Path
import sqlite3
import os

DB_PATH = Path(os.environ.get("INNOVEXA_DB", Path(__file__).with_name("innovexa.sqlite3")))


def connect(path=DB_PATH):
    db = sqlite3.connect(path)
    db.row_factory = sqlite3.Row
    return db


def initialize(path=DB_PATH):
    with connect(path) as db:
        db.executescript(Path(__file__).with_name("schema.sql").read_text())
        columns = {row["name"] for row in db.execute("PRAGMA table_info(suppliers)")}
        if "lead_days" not in columns:
            db.execute("ALTER TABLE suppliers ADD COLUMN lead_days INTEGER NOT NULL DEFAULT 14")
