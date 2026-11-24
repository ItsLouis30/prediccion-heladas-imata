"""Pruebas HTTP; historia sintética y artefacto real ya entrenado."""
from __future__ import annotations

import math
import os
import tempfile
import unittest
from copy import deepcopy
from datetime import date, timedelta
from pathlib import Path
from unittest.mock import patch

import numpy as np
import pandas as pd
from fastapi.testclient import TestClient

from backend.app.core import ModelService, allowed_origins
from backend.app.main import app
from heladas_imata.config import FEATURES, PROJECT
from heladas_imata.inference import predict_features
from heladas_imata.features import aggregate_daily


FEATURE_BODY = {"tmin_t": -3.0, "tmax_t": 8.0, "tmean_t": 1.0, "rh_t": 65.0,
                "rain_t": 0.0, "tmin_lag1": -2.0, "tmin_lag2": -1.0,
                "tmin_lag7": -4.0, "tmin_mean3": -2.0, "rh_lag1": 70.0,
                "day_sin": 0.5, "day_cos": -0.8}


def synthetic_csv(path: Path, future_temp: float = -9.0):
    rows = []
    for day in range(1, 12):
        for hour in range(24):
            rows.append({"ESTACION": "IMATA", "FECHA": 20220100 + day,
                         "HORA": hour * 10000,
                         "TEMP": future_temp if day == 11 else float(day) + hour / 100,
                         "HR": 60.0, "PP": 0.0})
    pd.DataFrame(rows).to_csv(path, index=False)


class ApiTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.csv = Path(self.tmp.name) / "history.csv"
        synthetic_csv(self.csv)
        self.environment = patch.dict(os.environ, {"IMATA_SOURCE_CSV": str(self.csv)})
        self.environment.start()
        self.client_context = TestClient(app)
        self.client = self.client_context.__enter__()

    def tearDown(self):
        self.client_context.__exit__(None, None, None)
        self.environment.stop()
        self.tmp.cleanup()

    def test_health_and_stations(self):
        health = self.client.get("/api/v1/health").json()
        self.assertTrue(health["model_loaded"])
        self.assertTrue(health["historical_data_available"])
        self.assertEqual(health["model_version"], "1.0.0")
        self.assertEqual(self.client.get("/api/v1/stations").json()[0]["id"], "IMATA")
        self.assertEqual(self.client.get("/docs").status_code, 200)
        schema = self.client.get("/openapi.json").json()
        for name in ("HealthOut", "StationOut", "ObservationsOut", "MetricsOut",
                     "ComparisonOut", "ExplanationOut"):
            self.assertIn(name, schema["components"]["schemas"])

    def test_feature_validation_and_consistency(self):
        response = self.client.post("/api/v1/predict/features", json=FEATURE_BODY)
        self.assertEqual(response.status_code, 200)
        result = response.json()
        model = self.client.app.state.model.pipeline
        expected = predict_features(model, pd.DataFrame([[FEATURE_BODY[x] for x in FEATURES]], columns=FEATURES))
        self.assertEqual(result["frost_class"], expected[0])
        self.assertAlmostEqual(result["frost_probability"], expected[1])
        self.assertEqual(self.client.post("/api/v1/predict/features", json={k:v for k,v in FEATURE_BODY.items() if k!="tmin_t"}).status_code, 422)
        self.assertEqual(self.client.post("/api/v1/predict/features", json={**FEATURE_BODY,"extra":3}).status_code, 422)
        self.assertEqual(self.client.post("/api/v1/predict/features", json={**FEATURE_BODY,"rh_t":"NaN"}).status_code, 422)
        self.assertEqual(self.client.post("/api/v1/predict/features", json={**FEATURE_BODY,"rh_t":120}).status_code, 422)

    def test_historical_does_not_use_t_plus_one(self):
        payload = {"station":"IMATA","emission_date":"2022-01-10"}
        first = self.client.post("/api/v1/predict/historical", json=payload)
        self.assertEqual(first.status_code, 200, first.text)
        self.assertEqual(first.json()["target_date"], "2022-01-11")
        synthetic_csv(self.csv, future_temp=99.0)
        second = self.client.post("/api/v1/predict/historical", json=payload)
        self.assertEqual(first.json(), second.json())
        self.assertEqual(self.client.post("/api/v1/predict/historical",json={**payload,"station":"OTRA"}).status_code,422)

    def test_historical_uses_frozen_features_and_exact_window(self):
        from backend.app.services import read_hourly

        with patch("backend.app.services.read_hourly", wraps=read_hourly) as source_read:
            response = self.client.post("/api/v1/predict/historical", json={
                "station": "IMATA", "emission_date": "2022-01-10"})
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(source_read.call_args.args, (date(2022, 1, 3), date(2022, 1, 10)))
        raw = pd.read_csv(self.csv)
        raw = raw.loc[raw.FECHA.between(20220103, 20220110)]
        expected_x = aggregate_daily(raw).loc[[pd.Timestamp("2022-01-10")], FEATURES]
        expected = predict_features(self.client.app.state.model.pipeline, expected_x)
        self.assertEqual(response.json()["frost_class"], expected[0])
        self.assertAlmostEqual(response.json()["frost_probability"], expected[1])

    def test_cors_preflight_and_input_boundaries(self):
        allowed = self.client.options("/api/v1/predict/features", headers={
            "Origin": "http://localhost:5173", "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type"})
        self.assertEqual(allowed.status_code, 200)
        self.assertEqual(allowed.headers.get("access-control-allow-origin"), "http://localhost:5173")
        denied = self.client.options("/api/v1/predict/features", headers={
            "Origin": "https://example.invalid", "Access-Control-Request-Method": "POST"})
        self.assertNotEqual(denied.headers.get("access-control-allow-origin"), "https://example.invalid")
        for changed in ({"tmin_t": True}, {"rain_t": -1}, {"day_sin": 1.1}):
            with self.subTest(changed=changed):
                self.assertEqual(self.client.post("/api/v1/predict/features", json={
                    **FEATURE_BODY, **changed}).status_code, 422)
        self.assertEqual(self.client.post("/api/v1/predict/historical", json={
            "station": "IMATA", "emission_date": "2024-06-30"}).status_code, 422)
        with patch.dict(os.environ, {"IMATA_CORS_ORIGINS": "*"}):
            with self.assertRaises(ValueError):
                allowed_origins()
        with patch.dict(os.environ, {"IMATA_CORS_ORIGINS": "https://ejemplo.org/ruta"}):
            with self.assertRaises(ValueError):
                allowed_origins()

    def test_malformed_and_duplicate_history(self):
        self.csv.write_text("not,the,expected,header\n1,2,3,4\n", encoding="utf-8")
        response = self.client.get("/api/v1/observations", params={
            "station": "IMATA", "start_date": "2022-01-01", "end_date": "2022-01-02"})
        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.json()["detail"], "CSV histórico SENAMHI ilegible o incompatible")
        synthetic_csv(self.csv)
        duplicate = pd.read_csv(self.csv)
        repeated_hour = duplicate.loc[duplicate.FECHA.eq(20220110)].iloc[[0]]
        pd.concat([duplicate, repeated_hour], ignore_index=True).to_csv(self.csv, index=False)
        response = self.client.post("/api/v1/predict/historical", json={
            "station": "IMATA", "emission_date": "2022-01-10"})
        self.assertEqual(response.status_code, 503)
        self.assertIn("duplicados", response.json()["detail"])

    def test_model_rejects_wrong_feature_names_and_classes(self):
        original = self.client.app.state.model.pipeline
        wrong_names = deepcopy(original)
        wrong_names.named_steps["imputer"].feature_names_in_ = np.array(list(reversed(FEATURES)))
        with patch("backend.app.core.joblib.load", return_value=wrong_names):
            invalid = ModelService().load()
        self.assertIsNone(invalid.pipeline)
        self.assertIn("Orden", invalid.error)
        wrong_classes = deepcopy(original)
        wrong_classes.named_steps["model"].classes_ = np.array([1, 2])
        with patch("backend.app.core.joblib.load", return_value=wrong_classes):
            invalid = ModelService().load()
        self.assertIsNone(invalid.pipeline)
        self.assertIn("Clases", invalid.error)

    def test_missing_csv_and_model(self):
        self.csv.unlink()
        response = self.client.post("/api/v1/predict/historical", json={"station":"IMATA","emission_date":"2022-01-10"})
        self.assertEqual(response.status_code, 503)
        self.assertEqual(self.client.get("/api/v1/observations",params={"station":"IMATA","start_date":"2022-01-01","end_date":"2022-01-02"}).status_code,503)
        bad = ModelService(model_path=Path(self.tmp.name)/"missing.joblib").load()
        self.assertIsNone(bad.pipeline)
        self.client.app.state.model = bad
        self.assertEqual(self.client.post("/api/v1/predict/features",json=FEATURE_BODY).status_code,503)
        corrupt = Path(self.tmp.name) / "corrupt.joblib"
        corrupt.write_bytes(b"not a trusted pipeline")
        checked = ModelService(model_path=corrupt).load()
        self.assertIsNone(checked.pipeline)

    def test_saved_metrics_explanation_and_no_fit(self):
        with patch("sklearn.pipeline.Pipeline.fit", side_effect=AssertionError("fit prohibido")):
            result = self.client.post("/api/v1/predict/features",json=FEATURE_BODY)
            explanation = self.client.post("/api/v1/explain/features",json=FEATURE_BODY)
        self.assertEqual(result.status_code,200)
        self.assertEqual(explanation.status_code,200)
        e=explanation.json()
        self.assertEqual(len(e["features"]),12)
        self.assertAlmostEqual(1/(1+math.exp(-e["total_log_odds"])),e["frost_probability"])
        metrics=self.client.get("/api/v1/model/metrics").json()
        self.assertEqual(len(metrics["results"]),6)
        saved=pd.read_csv(PROJECT/"reports"/"metrics"/"test_final.csv")
        self.assertAlmostEqual(metrics["results"][3]["balanced_accuracy"],saved.iloc[3].balanced_accuracy)
        self.assertEqual(self.client.get("/api/v1/model/comparison").json()["selected_model"],"logistica")

    def test_observations_pagination_and_dates(self):
        args={"station":"IMATA","start_date":"2022-01-01","end_date":"2022-01-02","resolution":"hourly","limit":5,"offset":5}
        r=self.client.get("/api/v1/observations",params=args)
        self.assertEqual(r.status_code,200,r.text)
        self.assertEqual(r.json()["total"],48)
        self.assertEqual(len(r.json()["items"]),5)
        self.assertEqual(self.client.get("/api/v1/observations",params={**args,"end_date":"2021-12-31"}).status_code,422)
        self.assertEqual(self.client.get("/api/v1/observations",params={**args,"limit":201}).status_code,422)
        self.assertEqual(self.client.get("/api/v1/observations",params={**args,"station":"OTRA"}).status_code,422)
        daily=self.client.get("/api/v1/observations",params={**args,"resolution":"daily","offset":0}).json()
        self.assertEqual(daily["total"],2)
        self.assertEqual(daily["items"][0]["valid_temperature_hours"],24)
        empty = self.client.get("/api/v1/observations", params={
            "station": "IMATA", "start_date": "2022-02-01", "end_date": "2022-02-02"})
        self.assertEqual(empty.status_code, 200, empty.text)
        self.assertEqual(empty.json()["total"], 0)
        self.assertEqual(self.client.post("/api/v1/predict/historical", json={
            "station": "IMATA", "emission_date": "2022-02-01"}).status_code, 404)


if __name__ == "__main__":
    unittest.main()
