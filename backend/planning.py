from collections import defaultdict
from datetime import date
from math import ceil
from .forecast import forecast


def build_plans(medicines, batches, movements, orders, suppliers=None):
    """Estimate demand over supplier lead time plus a seven-day buffer."""
    issues = defaultdict(list)
    usable = defaultdict(int)
    incoming = defaultdict(int)
    supplier_lookup = {s["id"]: s for s in (suppliers or [])}
    preferred = {}
    today = date.today().isoformat()
    for movement in movements:
        if movement["kind"] == "out":
            issues[movement["medicine_id"]].append(movement)
    for batch in batches:
        if batch["expiry"] >= today:
            usable[batch["medicine_id"]] += batch["quantity"]
    for batch in sorted(batches, key=lambda b: b.get("id", 0)):
        if batch.get("supplier_id") in supplier_lookup:
            preferred[batch["medicine_id"]] = batch["supplier_id"]
    for order in orders:
        if order["status"] in ("Pending", "Partially received"):
            incoming[order["medicine_id"]] += max(0, order["quantity"]-order.get("received_quantity", 0))
    for order in sorted(orders, key=lambda o: o.get("id", 0)):
        if order.get("supplier_id") in supplier_lookup:
            preferred[order["medicine_id"]] = order["supplier_id"]
    result = []
    for medicine in medicines:
        key = medicine["id"]
        projection = forecast(issues[key])
        estimate = projection["daily_estimate"]
        supplier = supplier_lookup.get(preferred.get(key))
        lead_days = supplier["lead_days"] if supplier else 14
        target = ceil(estimate*(lead_days+7)) if estimate is not None else None
        suggested = max(0, target-usable[key]-incoming[key]) if target is not None else None
        result.append({"medicine_id": key, "name": medicine["name"], "usable_stock": usable[key],
                       "pending_units": incoming[key], "target_units": target,
                       "supplier_name": supplier["name"] if supplier else None, "lead_days": lead_days,
                       "suggested_units": suggested, "forecast": projection})
    return result
