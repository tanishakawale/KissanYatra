"""Calendar-day backtests for one market, commodity, variety and grade."""
from datetime import datetime, timedelta, timezone
from math import ceil
from statistics import median

import numpy as np

INDIA = timezone(timedelta(hours=5, minutes=30))
METHODS = ("Last reported price", "Recent median", "Damped trend", "Weekly seasonal median")
FRESH_DAYS = 3
MIN_OBSERVATIONS = 55


def market_today():
    return datetime.now(INDIA).date()


def estimates(rows, targets):
    recent = rows[-14:]
    values = [price for _, price in recent]
    last_day, last_price = recent[-1]
    x = np.array([(day - last_day).days for day, _ in recent])
    y = np.array(values)
    slope = float(np.dot(x - x.mean(), y - y.mean()) / np.dot(x - x.mean(), x - x.mean()))
    by_weekday = {i: [price for day, price in rows[-42:] if day.weekday() == i] for i in range(7)}
    return {
        METHODS[3]: [median(by_weekday[day.weekday()]) if len(by_weekday[day.weekday()]) >= 2 else median(values) for day in targets],
        METHODS[0]: [last_price for _ in targets],
        METHODS[1]: [median(values) for _ in targets],
        METHODS[2]: [max(1.0, last_price + slope * min(5, (day - last_day).days)) for day in targets],
    }


def metrics(errors):
    return {
        "mae": round(float(np.mean(np.abs(errors))), 2),
        "rmse": round(float(np.sqrt(np.mean(np.square(errors)))), 2),
        "pairs": len(errors),
    }


def evaluate(rows, horizon, lag):
    # Split by target dates. Each rolling origin sees only its preceding history.
    n = len(rows)
    cut_calibration = rows[int(n * 0.60)][0]
    cut_test = rows[int(n * 0.80)][0]
    actual = dict(rows)
    errors = [{method: [[] for _ in range(horizon)] for method in METHODS} for _ in range(3)]
    held_out = {method: [] for method in METHODS}
    for position in range(13, n - 1):
        origin = rows[position][0]
        targets = [origin + timedelta(days=lag + step) for step in range(1, horizon + 1)]
        predictions = estimates(rows[:position + 1], targets)
        for index, day in enumerate(targets):
            if day not in actual:
                continue
            phase = 0 if day < cut_calibration else 1 if day < cut_test else 2
            for method, projected in predictions.items():
                error = actual[day] - projected[index]
                errors[phase][method][index].append(error)
                if phase == 2:
                    held_out[method].append({
                        "origin": origin.isoformat(), "date": day.isoformat(),
                        "actual": actual[day], "predicted": round(projected[index], 2),
                    })

    def flatten(values):
        return [item for step in values for item in step]

    if any(len(flatten(phase[METHODS[0]])) < 12 for phase in errors):
        return None
    tuning, calibration, test = errors
    selected = min(METHODS, key=lambda method: float(np.mean(np.abs(flatten(tuning[method])))))
    ranges = []
    for step_errors in calibration[selected]:
        if len(step_errors) < 5:
            ranges.append(None)
            continue
        ordered = sorted(abs(error) for error in step_errors)
        # Small samples use the largest observed absolute error if necessary.
        radius = ordered[min(len(ordered), ceil(0.9 * (len(ordered) + 1))) - 1]
        ranges.append(radius)
    return selected, ranges, {method: metrics(flatten(test[method])) for method in METHODS}, held_out


def price_report(rows, today, horizon=7):
    rows = [row for row in rows if row[0] <= today]
    if not rows:
        return dict(history=[], forecast=[], stale=True, unit="INR/quintal", message="No observations on or before today.")
    last_day = rows[-1][0]
    lag = (today - last_day).days
    recent = [row for row in rows if row[0] >= today - timedelta(days=180)]
    result = {
        "history": [{"date": day.isoformat(), "price": price} for day, price in recent[-45:] or rows[-45:]],
        "last_date": last_day.isoformat(),
        "unit": "INR/quintal",
        "forecast": [],
        "stale": lag > FRESH_DAYS,
    }
    if result["stale"]:
        return dict(result, message="The latest reported price is over three days old. Check the mandi for a current price.")
    if len(recent) < MIN_OBSERVATIONS:
        return dict(result, message="At least 55 reported prices in the last 180 days are needed for a forecast.")
    evaluation = evaluate(recent, horizon, lag)
    if evaluation is None or any(radius is None for radius in evaluation[1]):
        return dict(result, message="Too few regularly reported prices to check forecast errors across seven days.")
    selected, radii, scores, _ = evaluation
    dates = [today + timedelta(days=step) for step in range(1, horizon + 1)]
    forecast = [
        dict(date=day.isoformat(), price=round(price, 2),
             low=round(max(0.0, price - radius), 2) if radius is not None else None,
             high=round(price + radius, 2) if radius is not None else None)
        for day, price, radius in zip(dates, estimates(recent, dates)[selected], radii)
    ]
    return dict(result, forecast=forecast, method=selected, metrics=scores,
                mae=scores[selected]["mae"], baseline_mae=scores[METHODS[0]]["mae"])
