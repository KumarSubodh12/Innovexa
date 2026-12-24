from collections import defaultdict
from datetime import date, timedelta
from statistics import mean


def fit_model(dates, values):
    """Fit an OLS trend, then estimate weekday effects from its residuals."""
    n = len(values)
    x_mean = (n-1)/2
    y_mean = mean(values)
    denominator = sum((i-x_mean)**2 for i in range(n))
    slope = sum((i-x_mean)*(v-y_mean) for i, v in enumerate(values))/denominator
    intercept = y_mean-slope*x_mean
    residuals = defaultdict(list)
    for i, (d, v) in enumerate(zip(dates, values)):
        residuals[d.weekday()].append(v-(intercept+slope*i))
    seasonal = {day: mean(v) for day, v in residuals.items()}

    def predict(i, d):
        return max(0, intercept+slope*i+seasonal.get(d.weekday(), 0))
    return predict


def forecast(rows, days=14):
    """Fit a time trend with weekly seasonality, evaluated on the last 14 days."""
    daily = defaultdict(int)
    for row in rows:
        if row["kind"] == "out":
            daily[row["occurred"]] += row["quantity"]
    if not daily:
        return {"points": [], "history": [], "mae": None, "baseline_mae": None, "daily_estimate": None}
    end = date.today()
    start = date.fromisoformat(min(daily))
    count = (end-start).days+1
    if count < 28:
        return {"points": [], "history": [], "mae": None, "baseline_mae": None, "daily_estimate": None}
    dates = [start+timedelta(days=i) for i in range(count)]
    y = [daily[d.isoformat()] for d in dates]

    model = fit_model(dates[:-14], y[:-14])
    mae = mean(abs(y[i]-model(i, dates[i])) for i in range(count-14, count))
    baseline = mean(abs(v-mean(y[-21:-14])) for v in y[-14:])
    model = fit_model(dates, y)
    future = [end+timedelta(days=i+1) for i in range(days)]
    points = [{"date": d.isoformat(), "quantity": round(model(count+i, d), 1)}
              for i, d in enumerate(future)]
    history = [{"date": d.isoformat(), "quantity": v} for d, v in zip(dates[-14:], y[-14:])]
    return {"points": points, "history": history, "mae": round(mae, 2), "baseline_mae": round(baseline, 2),
            "daily_estimate": round(sum(p["quantity"] for p in points)/days, 1)}
