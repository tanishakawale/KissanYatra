"""Market and provider boundary checks using isolated data and responses."""
import io
import json
import tempfile
import unittest
from datetime import timedelta
from pathlib import Path
from unittest.mock import patch
from urllib.error import HTTPError

from fastapi import FastAPI
from fastapi.testclient import TestClient

from api import market, upgrades
from api.market_forecasting import market_today, price_report
from refresh_market import clean, ingest


def sample():
    day = market_today()
    return {"State": "Maharashtra", "District": "Pune", "Market": "Pune", "Commodity": "Tomato",
            "Variety": "Local", "Grade": "FAQ", "Arrival_Date": day.isoformat(),
            "Min_Price": "1000", "Max_Price": "3000", "Modal_Price": "2000"}


class MarketTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        db_patch = patch.object(market, "DB", Path(self.temp.name) / "market.sqlite3")
        db_patch.start()
        self.addCleanup(db_patch.stop)
        app = FastAPI()
        market.register_market(app)
        upgrades.register(app, {})
        self.client = TestClient(app)

    def test_validation_duplicate_conflict_and_market_identity(self):
        record = sample()
        self.assertEqual(clean(dict(record, Commodity="She Buffalo"), market_today())[0], "non-crop")
        self.assertEqual(clean(dict(record, Commodity="Cowpea"), market_today())[0], "accepted")
        self.assertEqual(clean(dict(record, Modal_Price="3200"), market_today())[0], "invalid price")
        self.assertEqual(clean(dict(record, Unit="INR/kg"), market_today())[0], "unsupported unit")
        self.assertEqual(clean(dict(record, Max_Price="800000"), market_today())[0], "suspicious level or spread")
        self.assertEqual(ingest([record, dict(record, Variety="Cherry"), record], "test")["duplicate"], 1)
        self.assertEqual(ingest([dict(record, Modal_Price=2200)], "test")["conflicting price quarantined"], 1)
        data = self.client.get("/market-series?crop=tomato&district=Pune").json()
        self.assertEqual(data["series"], [["Tomato", "Pune", "Pune", "Cherry", "FAQ"]])
        stat = self.client.post("/market-forecast", json={"series": data["series"][0]}).json()
        self.assertEqual(stat["forecast"], [])
        self.assertEqual(stat["history"][0]["price"], 2000)

    def test_unavailable_and_bad_queries(self):
        self.assertEqual(self.client.get("/market-series").status_code, 503)
        self.assertEqual(self.client.post("/market-forecast", json={"series": []}).status_code, 422)
        day = market_today().isoformat()
        self.assertEqual(self.client.post("/price-forecast",
            json={"dates": [day, day], "prices": [10, 20]}).status_code, 422)

    def test_calendar_forecast_and_uncertainty(self):
        today = market_today()
        rows = [(today - timedelta(days=100 - i), float(2000 + i * 4 + i % 5 * 7)) for i in range(101)]
        result = price_report(rows, today)
        self.assertEqual(len(result["forecast"]), 7)
        self.assertEqual(result["forecast"][0]["date"], (today + timedelta(days=1)).isoformat())
        self.assertEqual(len(result["metrics"]), 3)
        self.assertEqual(price_report(rows[:-4], today)["forecast"], [])
        flat = price_report([(day, 2000.0) for day, _ in rows], today)
        self.assertTrue(all(point["low"] is None and point["high"] is None for point in flat["forecast"]))

    def test_assistant_language_and_provider_failure(self):
        payload = {"choices": [{"message": {"content": "टोमॅटोची पाने तपासा."}}]}
        with patch.dict("os.environ", {"GEMINI_API_KEY": "test-key"}):
            with patch.object(upgrades, "urlopen", return_value=io.BytesIO(json.dumps(payload).encode())) as mock:
                response = self.client.post("/assistant", json={"question": "Tomato pest", "language": "mr"})
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.json()["language"], "mr")
                self.assertTrue(response.json()["sources"])
                self.assertIn("Marathi", mock.call_args.args[0].data.decode())
            with patch.object(upgrades, "urlopen", side_effect=HTTPError("", 429, "", None, None)):
                self.assertEqual(self.client.post("/assistant",
                    json={"question": "Tomato pest", "language": "hi"}).status_code, 429)


if __name__ == "__main__":
    unittest.main()
