"""Contratos HTTP XAI sin abrir el test reservado."""
import unittest
import os
import tempfile
from pathlib import Path
from unittest.mock import patch
import pandas as pd
from fastapi.testclient import TestClient

from backend.app.main import app

SAMPLE = {"tmin_t": -3.0, "tmax_t": 8.0, "tmean_t": 1.0, "rh_t": 65.0,
          "rain_t": 0.0, "tmin_lag1": -2.0, "tmin_lag2": -1.0,
          "tmin_lag7": -4.0, "tmin_mean3": -2.0, "rh_lag1": 70.0,
          "day_sin": 0.5, "day_cos": -0.8}


class XaiApiTests(unittest.TestCase):
    def setUp(self):
        self.context = TestClient(app)
        self.client = self.context.__enter__()

    def tearDown(self):
        self.context.__exit__(None, None, None)

    def test_global_local_and_openapi(self):
        global_result = self.client.get("/api/v1/explain/global")
        self.assertEqual(global_result.status_code, 200)
        self.assertEqual(len(global_result.json()["features"]), 12)
        response = self.client.post("/api/v1/explain/features", json=SAMPLE)
        self.assertEqual(response.status_code, 200, response.text)
        result = response.json()
        self.assertAlmostEqual(result["reconstructed_probability"], result["frost_probability"], places=12)
        self.assertEqual(len(result["features"]), 12)
        self.assertIn("/api/v1/explain/scenarios", self.client.get("/openapi.json").json()["paths"])

    def test_imputation_scenarios_and_invalid_inputs(self):
        missing = {**SAMPLE, "tmin_lag7": None}
        response = self.client.post("/api/v1/explain/features", json=missing)
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["imputed_features"], ["tmin_lag7"])
        same = self.client.post("/api/v1/explain/scenarios", json={"original": SAMPLE, "modified": SAMPLE})
        self.assertEqual(same.status_code, 200, same.text)
        self.assertEqual(same.json()["probability_difference_percentage_points"], 0)
        changed = self.client.post("/api/v1/explain/scenarios", json={"original": SAMPLE, "modified": {**SAMPLE, "tmin_t": 4.0}})
        self.assertEqual(changed.status_code, 200, changed.text)
        self.assertAlmostEqual(changed.json()["probability_difference_percentage_points"], 100 * (changed.json()["modified"]["frost_probability"] - changed.json()["original"]["frost_probability"]))
        self.assertAlmostEqual(sum(changed.json()["contribution_changes_log_odds"].values()), changed.json()["modified"]["total_log_odds"] - changed.json()["original"]["total_log_odds"])
        self.assertTrue(changed.json()["warnings"])
        self.assertEqual(self.client.post("/api/v1/explain/features", json={**SAMPLE, "rain_t": -1}).status_code, 422)
        self.assertEqual(self.client.post("/api/v1/explain/features", json={**SAMPLE, "rain_t": "NaN"}).status_code, 422)

    def test_historical_explanation_uses_past_only(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "synthetic.csv"
            rows = [{"ESTACION": "IMATA", "FECHA": 20220100 + day,
                     "HORA": hour * 10000, "TEMP": -2 + hour / 10,
                     "HR": 60, "PP": 0}
                    for day in range(1, 12) for hour in range(24)]
            pd.DataFrame(rows).to_csv(path, index=False)
            with patch.dict(os.environ, {"IMATA_SOURCE_CSV": str(path)}):
                body = {"station": "IMATA", "emission_date": "2022-01-10"}
                response = self.client.post("/api/v1/explain/historical", json=body)
                self.assertEqual(response.status_code, 200, response.text)
                self.assertEqual(response.json()["target_date"], "2022-01-11")
                self.assertEqual(len(response.json()["features"]), 12)
