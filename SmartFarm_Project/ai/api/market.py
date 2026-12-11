"""FastAPI reads an indexed Maharashtra market archive without upstream I/O."""
import os
import sqlite3
from contextlib import contextmanager
from datetime import date
from pathlib import Path

from fastapi import HTTPException, Query
from pydantic import BaseModel, Field, StringConstraints
from typing import Annotated

from api.market_forecasting import FRESH_DAYS, MIN_OBSERVATIONS, market_today, price_report

OGD_URL = "https://data.gov.in/resource/current-daily-price-various-commodities-various-markets-mandi"
MIRROR_URL = "https://huggingface.co/datasets/DHIVAKARNAIDUSUNKARI/mandi-india-daily-prices-2001-2026"
FIELDS = ("commodity", "district", "market", "variety", "grade")
TEXT = Annotated[str, StringConstraints(strip_whitespace=True, max_length=140)]
DB = Path(os.getenv("KISSAN_MARKET_DB", Path(__file__).resolve().parents[1] / ".data" / "market.sqlite3"))
SCHEMA = """
CREATE TABLE IF NOT EXISTS prices (
    commodity TEXT NOT NULL COLLATE NOCASE,
    district TEXT NOT NULL COLLATE NOCASE,
    market TEXT NOT NULL COLLATE NOCASE,
    variety TEXT NOT NULL COLLATE NOCASE,
    grade TEXT NOT NULL COLLATE NOCASE,
    day TEXT NOT NULL,
    price REAL NOT NULL CHECK(price > 0),
    source TEXT NOT NULL,
    PRIMARY KEY (commodity, district, market, variety, grade, day)
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS conflicts (
    commodity TEXT NOT NULL COLLATE NOCASE, district TEXT NOT NULL COLLATE NOCASE,
    market TEXT NOT NULL COLLATE NOCASE, variety TEXT NOT NULL COLLATE NOCASE,
    grade TEXT NOT NULL COLLATE NOCASE, day TEXT NOT NULL,
    PRIMARY KEY (commodity, district, market, variety, grade, day)
) WITHOUT ROWID;
"""


@contextmanager
def database(write=False):
    if write:
        DB.parent.mkdir(parents=True, exist_ok=True)
        conn = sqlite3.connect(DB, timeout=5)
    else:
        conn = sqlite3.connect(DB.resolve().as_uri() + "?mode=ro", uri=True, timeout=3)
    try:
        with conn:
            if write:
                conn.execute("PRAGMA journal_mode=WAL")
                conn.executescript(SCHEMA)
            yield conn
    finally:
        conn.close()


class Selection(BaseModel):
    series: list[TEXT] = Field(min_length=5, max_length=5)


def register_market(app):
    @app.get("/market-series")
    def series(crop: TEXT = "", district: TEXT = "", offset: int = Query(0, ge=0, le=100000)):
        try:
            with database() as conn:
                crops = [row[0] for row in conn.execute("SELECT DISTINCT commodity FROM prices ORDER BY commodity")]
                if not crops:
                    raise HTTPException(503, "Mandi data is unavailable. Check again later.")
                districts = []
                rows = []
                if crop:
                    districts = [row[0] for row in conn.execute(
                        "SELECT DISTINCT district FROM prices WHERE commodity=? ORDER BY district", (crop,))]
                    where = "commodity=?" + (" AND district=?" if district else "")
                    params = (crop, district) if district else (crop,)
                    rows = conn.execute(f"""
                        SELECT commodity,district,market,variety,grade,COUNT(*),MAX(day)
                        FROM prices WHERE {where} GROUP BY commodity,district,market,variety,grade
                        ORDER BY MAX(day) DESC,district,market,variety,grade LIMIT 101 OFFSET ?
                        """, (*params, offset)).fetchall()
        except sqlite3.Error:
            raise HTTPException(503, "Mandi data is unavailable. Check again later.") from None
        today = market_today()
        details = [
            dict(series=list(row[:5]), count=row[5], last_date=row[6],
                 recent=(today - date.fromisoformat(row[6])).days <= FRESH_DAYS,
                 forecast_ready=row[5] >= MIN_OBSERVATIONS and (today - date.fromisoformat(row[6])).days <= FRESH_DAYS)
            for row in rows[:100]
        ]
        return dict(crops=crops, districts=districts, details=details, series=[r["series"] for r in details],
                    next_offset=offset + 100 if len(rows) > 100 else None,
                    source="AGMARKNET / Open Government Data India", source_url=OGD_URL)

    @app.post("/market-forecast")
    def market(req: Selection):
        try:
            with database() as conn:
                rows = conn.execute("""
                    SELECT day,price,source FROM prices
                    WHERE commodity=? AND district=? AND market=? AND variety=? AND grade=?
                    ORDER BY day DESC LIMIT 500
                    """, req.series).fetchall()
        except sqlite3.Error:
            raise HTTPException(503, "Mandi data is unavailable. Check again later.") from None
        if not rows:
            raise HTTPException(404, "No reported prices for this market and variety.")
        result = price_report([(date.fromisoformat(day), price) for day, price, _ in reversed(rows)], market_today())
        sources = sorted({source for _, _, source in rows[:45]})
        return dict(result, series=req.series, source=" · ".join(sources),
                    source_url=MIRROR_URL if "AGMARKNET historical mirror" in sources else OGD_URL)
