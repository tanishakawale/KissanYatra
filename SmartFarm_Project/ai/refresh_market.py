"""Import a Maharashtra OGD snapshot or a verified Agmarknet CSV export."""
import argparse
import csv
import json
import math
import os
import re
import sys
from collections import Counter
from datetime import date, datetime, timedelta
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from dotenv import load_dotenv

load_dotenv(Path(__file__).with_name(".env"))

from api.market import database
from api.market_forecasting import market_today

ENDPOINT = "https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070"
NON_CROPS = re.compile(r"\b(cow|calf|cows|cattle|bulls?|bullocks?|buffalo(?:es)?|goats?|sheep|lambs?|horses?|camels?|pigs?|hens?|cocks?|poultry|chickens?|fish|eggs?|milk|mutton|meat|livestock|ox|oxen|ducks?|prawns?|wool|honey)\b", re.I)
ACCEPTED_UNITS = {"inrquintal", "rsquintal", "rsqtl", "inrqtl", "rupeesperquintal", "rsperquintal"}


def clean(row, today):
    fields = {re.sub(r"[^a-z0-9]", "", key.lower()): value for key, value in row.items() if key}
    def pick(*keys):
        return next((" ".join(str(fields[key]).split()) for key in keys if fields.get(key) is not None), "")
    if pick("state", "statename").casefold() != "maharashtra":
        return "outside Maharashtra", None
    key = tuple(pick(name, name + "name") for name in ("commodity", "district", "market", "variety", "grade"))
    if NON_CROPS.search(key[0]):
        return "non-crop", None
    if not all(key[:4]) or any(len(part) > 140 for part in key):
        return "missing identity", None
    unit = pick("priceunit", "unit")
    if unit and re.sub(r"[^a-z0-9]", "", unit.lower().replace("₹", "inr")) not in ACCEPTED_UNITS:
        return "unsupported unit", None
    raw_date = pick("arrivaldate", "date", "reportingdate")
    try:
        day = date.fromisoformat(raw_date)
    except ValueError:
        try:
            day = datetime.strptime(raw_date.replace("/", "-"), "%d-%m-%Y").date()
        except ValueError:
            return "invalid date", None
    if not date(2001, 1, 1) <= day <= today:
        return "invalid date", None
    try:
        low, price, high = (float(pick(*keys).replace(",", "")) for keys in (
            ("minprice", "minimumprice"), ("modalprice", "modal"), ("maxprice", "maximumprice")))
    except ValueError:
        return "missing or nonnumeric price", None
    if not all(math.isfinite(value) for value in (low, price, high)) or not 0 < low <= price <= high:
        return "invalid price", None
    if low < 10 or high > 1_000_000 or high / low > 20:
        return "suspicious level or spread", None
    return "accepted", (*key, day.isoformat(), price)


def archive_rows(path, since):
    import pyarrow.dataset as ds

    source = ds.dataset(path, format="parquet")
    columns = ["State", "District", "Market", "Commodity", "Variety", "Grade",
               "Arrival_Date", "Min_Price", "Max_Price", "Modal_Price"]
    condition = (ds.field("State") == "Maharashtra") & (ds.field("Arrival_Date") >= since)
    for batch in source.to_batches(columns=columns, filter=condition, batch_size=8192):
        yield from batch.to_pylist()


def fetch_ogd(key, crop="", district=""):
    page_size = 1000
    for offset in range(0, 25000, page_size):
        params = {"api-key": key, "format": "json", "limit": page_size, "offset": offset,
                  "filters[state]": "Maharashtra"}
        if crop:
            params["filters[commodity]"] = crop
        if district:
            params["filters[district]"] = district
        request = Request(ENDPOINT + "?" + urlencode(params), headers={"Accept": "application/json"})
        with urlopen(request, timeout=12) as response:
            raw = response.read(4_000_001)
        if len(raw) > 4_000_000:
            raise ValueError("OGD page exceeded size limit.")
        payload = json.loads(raw)
        records = payload.get("records")
        if not isinstance(records, list) or any(not isinstance(row, dict) for row in records):
            raise ValueError("OGD did not return a records list.")
        yield from records
        if not records or offset + len(records) >= int(payload.get("total", offset + page_size + 1)):
            return
    raise ValueError("OGD exceeded the page limit. Run with a crop or district filter.")


def ingest(rows, source):
    counters = Counter()
    today = market_today()
    match = "commodity=? AND district=? AND market=? AND variety=? AND grade=? AND day=?"
    with database(write=True) as conn:
        conn.execute("BEGIN IMMEDIATE")
        for row in rows:
            outcome, item = clean(row, today)
            if item is None:
                counters[outcome] += 1
                continue
            *identity, price = item
            if conn.execute(f"SELECT 1 FROM conflicts WHERE {match}", identity).fetchone():
                counters["already quarantined"] += 1
                continue
            previous = conn.execute(f"SELECT price FROM prices WHERE {match}", identity).fetchone()
            if previous is None:
                conn.execute("INSERT INTO prices VALUES (?,?,?,?,?,?,?,?)", (*item, source))
                counters["accepted"] += 1
            elif previous[0] == price:
                counters["duplicate"] += 1
            else:
                conn.execute(f"DELETE FROM prices WHERE {match}", identity)
                conn.execute("INSERT INTO conflicts VALUES (?,?,?,?,?,?)", identity)
                counters["conflicting price quarantined"] += 1
        if not any(counters[k] for k in ("accepted", "duplicate", "conflicting price quarantined", "already quarantined")):
            raise ValueError("No usable Maharashtra crop rows arrived. " + str(dict(counters)))
    return counters


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    inputs = parser.add_mutually_exclusive_group()
    inputs.add_argument("--csv", type=Path, help="Verified Agmarknet export with prices in INR per quintal")
    inputs.add_argument("--parquet", type=Path, help="Annual Agmarknet mirror with documented units")
    parser.add_argument("--since", type=date.fromisoformat, default=market_today() - timedelta(days=365))
    parser.add_argument("--crop")
    parser.add_argument("--district")
    args = parser.parse_args()
    try:
        if args.csv:
            with args.csv.open(encoding="utf-8-sig", newline="") as stream:
                result = ingest(csv.DictReader(stream), "AGMARKNET historical export")
        elif args.parquet:
            result = ingest(archive_rows(args.parquet, args.since), "AGMARKNET historical mirror")
        else:
            key = os.getenv("DATA_GOV_API_KEY")
            if not key:
                parser.error("Set DATA_GOV_API_KEY or pass an official CSV export.")
            result = ingest(fetch_ogd(key, args.crop, args.district), "AGMARKNET via data.gov.in")
    except HTTPError as error:
        print(f"Market refresh failed (upstream HTTP {error.code}). Previous data retained.", file=sys.stderr)
        return 1
    except (URLError, TimeoutError):
        print("Market refresh failed (upstream connection). Previous data retained.", file=sys.stderr)
        return 1
    except (OSError, ValueError) as error:
        print(f"Market refresh failed: {error}", file=sys.stderr)
        return 1
    print(json.dumps(dict(result), indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
