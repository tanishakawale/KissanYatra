"""Backtest observed prices at the archive cutoff independently of live freshness."""
import argparse
import json
from datetime import date, timedelta
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt

from api.market import database
from api.market_forecasting import evaluate


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--as-of", required=True, type=date.fromisoformat)
    parser.add_argument("--output", type=Path, default=Path("../../evaluation"))
    args = parser.parse_args()
    window = ((args.as_of - timedelta(days=180)).isoformat(), args.as_of.isoformat())
    with database() as conn:
        candidates = conn.execute("""
            SELECT commodity,district,market,variety,grade,COUNT(*),MAX(day)
            FROM prices WHERE day BETWEEN ? AND ?
            GROUP BY commodity,district,market,variety,grade
            HAVING COUNT(*) >= ? AND MAX(day) >= ?
            ORDER BY COUNT(*) DESC,commodity,district,market,variety,grade LIMIT 200
            """, (*window, 35, (args.as_of - timedelta(days=3)).isoformat())).fetchall()
        results = []
        for *series, count, last in candidates:
            if any(item["series"][0] == series[0] for item in results):
                continue
            rows = conn.execute("""
                SELECT day,price FROM prices WHERE commodity=? AND district=? AND market=? AND variety=? AND grade=?
                AND day BETWEEN ? AND ? ORDER BY day
                """, (*series, *window)).fetchall()
            lag = (args.as_of - date.fromisoformat(last)).days
            result = evaluate([(date.fromisoformat(day), value) for day, value in rows], 7, lag)
            if result:
                selected, radii, metrics, test = result
                results.append(dict(series=series, count=count, last_date=last, selected=selected,
                                    calibrated_steps=sum(radius is not None for radius in radii),
                                    scores=metrics, held_out=test[selected]))
            if len(results) == 4:
                break
    if not results:
        parser.exit(1, "No eligible backtest series for that archive date.\n")
    args.output.mkdir(parents=True, exist_ok=True)
    (args.output / "market.json").write_text(json.dumps(
        dict(as_of=args.as_of.isoformat(), series=results), indent=2), encoding="utf-8")
    fig, axes = plt.subplots(1, len(results), figsize=(3.25 * len(results), 4.1), squeeze=False, layout="constrained")
    for ax, item in zip(axes[0], results):
        actual = [pair["actual"] for pair in item["held_out"]]
        predicted = [pair["predicted"] for pair in item["held_out"]]
        low, high = min(actual + predicted), max(actual + predicted)
        ax.scatter(actual, predicted, alpha=.42, s=13, c="#247757", edgecolors="none")
        ax.plot([low, high], [low, high], color="#777777", linestyle="--", linewidth=1)
        ax.set_title(item["series"][0] + "\n" + item["series"][2], fontsize=10)
        ax.set_xlabel("Reported INR/quintal")
    axes[0][0].set_ylabel("Forecast INR/quintal")
    fig.suptitle("Maharashtra mandi prices · held-out rolling targets", fontweight="bold")
    fig.savefig(args.output / "market.png", dpi=250)
    print(f"Backtested {len(results)} crop and market series as of {args.as_of}.")


if __name__ == "__main__":
    main()
