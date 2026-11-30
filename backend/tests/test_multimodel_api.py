"""Contratos HTTP V2 con modelos reales y una historia horaria sintética pretest."""
from __future__ import annotations

import os
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import pandas as pd
from fastapi.testclient import TestClient

from backend.app.main import app
from heladas_imata.ridge_v2 import RIDGE_FEATURES


class MultimodelApiTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.path = Path(self.tmp.name) / "hourly.csv"
        rows = [{"ESTACION": "IMATA", "FECHA": 20220800 + day,
                 "HORA": hour * 10000, "TEMP": float(day - 18) + hour / 100,
                 "HR": 60.0, "PP": 0.0}
                for day in range(1, 22) for hour in range(24)]
        pd.DataFrame(rows).to_csv(self.path, index=False)
        self.env = patch.dict(os.environ, {"IMATA_SOURCE_CSV": str(self.path)})
        self.env.start()
        self.context = TestClient(app)
        self.client = self.context.__enter__()

    def tearDown(self):
        self.context.__exit__(None, None, None)
        self.env.stop()
        self.tmp.cleanup()

    def test_features_contract_explanations_and_validation(self):
        body = {name: 0.0 for name in RIDGE_FEATURES}
        body.update({"tmin_t": -4.0, "tmax_t": 8.0, "tmean_t": 2.0,
                     "rh_t": 60.0, "rh_lag1": 55.0})
        response = self.client.post("/api/v2/multimodel/features", json=body)
        self.assertEqual(response.status_code, 200, response.text)
        result = response.json()
        self.assertEqual(len(result["logistic"]["features"]), 12)
        self.assertEqual(len(result["ridge"]["features"]), 21)
        self.assertAlmostEqual(result["ridge"]["prediction_c"], result["ridge"]["reconstructed_c"], places=9)
        self.assertLessEqual(result["ridge"]["lower_c"], result["ridge"]["prediction_c"])
        self.assertGreaterEqual(result["ridge"]["upper_c"], result["ridge"]["prediction_c"])
        self.assertTrue(0 <= result["logistic"]["frost_probability"] <= 1)
        self.assertEqual(self.client.post("/api/v2/multimodel/features", json={**body, "rh_t": 150}).status_code, 422)
        self.assertEqual(self.client.post("/api/v2/multimodel/features", json={**body, "rain_sum7": -1}).status_code, 422)
        self.assertEqual(self.client.post("/api/v2/multimodel/features", json={"tmin_t": -4}).status_code, 422)

    def test_historical_uses_pretest_dates_and_handles_errors(self):
        body = {"station": "IMATA", "emission_date": "2022-08-15"}
        response = self.client.post("/api/v2/multimodel/historical", json=body)
        self.assertEqual(response.status_code, 200, response.text)
        result = response.json()
        self.assertEqual(result["target_date"], "2022-08-16")
        self.assertIsNotNone(result["observed_target_min_c"])
        history = pd.read_csv(self.path)
        history.loc[history.FECHA.eq(20220816), "TEMP"] = 15.0
        history.to_csv(self.path, index=False)
        changed = self.client.post("/api/v2/multimodel/historical", json=body).json()
        self.assertAlmostEqual(changed["logistic"]["frost_probability"], result["logistic"]["frost_probability"])
        self.assertAlmostEqual(changed["ridge"]["prediction_c"], result["ridge"]["prediction_c"])
        self.assertNotEqual(changed["observed_target_min_c"], result["observed_target_min_c"])
        self.assertEqual(self.client.post("/api/v2/multimodel/historical", json={**body, "station": "OTRA"}).status_code, 422)
        self.assertEqual(self.client.post("/api/v2/multimodel/historical", json={**body, "emission_date": "2024-06-30"}).status_code, 422)
        with patch.dict(os.environ, {"IMATA_SOURCE_CSV": str(self.path.with_name("missing.csv"))}):
            self.assertEqual(self.client.post("/api/v2/multimodel/historical", json=body).status_code, 503)

    def test_ridge_unavailable_does_not_break_v1(self):
        service = self.client.app.state.ridge
        pipeline = service.pipeline
        service.pipeline = None
        try:
            self.assertEqual(self.client.post("/api/v2/multimodel/historical", json={"station": "IMATA", "emission_date": "2022-08-15"}).status_code, 503)
            self.assertEqual(self.client.get("/api/v1/health").status_code, 200)
            self.assertTrue(self.client.get("/api/v1/health").json()["model_loaded"])
        finally:
            service.pipeline = pipeline

    def test_oof_pagination_and_openapi(self):
        readiness = self.client.get("/api/v1/readiness")
        self.assertEqual(readiness.status_code, 200, readiness.text)
        with patch.dict(os.environ, {"IMATA_SOURCE_CSV": str(Path(self.tmp.name) / "missing.csv")}):
            unavailable = self.client.get("/api/v1/readiness")
        self.assertEqual(unavailable.status_code, 503, unavailable.text)
        response = self.client.get("/api/v2/multimodel/oof?offset=0&limit=5")
        self.assertEqual(response.status_code, 200, response.text)
        body = response.json()
        self.assertEqual(len(body["items"]), 5)
        self.assertEqual(body["total"], 1411)
        self.assertTrue(all(item["target_date"] < "2023-01-01" for item in body["items"]))
        self.assertEqual(self.client.get("/api/v2/multimodel/oof?limit=201").status_code, 422)
        schema = self.client.get("/openapi.json").json()
        for path in ("/api/v2/multimodel/features", "/api/v2/multimodel/historical", "/api/v2/multimodel/oof", "/api/v2/assistant", "/api/v2/ridge/global"):
            self.assertIn(path, schema["paths"])

    def test_ridge_global_and_assistant_fallback(self):
        coefficients = self.client.get("/api/v2/ridge/global")
        self.assertEqual(coefficients.status_code, 200, coefficients.text)
        self.assertEqual([row["name"] for row in coefficients.json()["features"]], RIDGE_FEATURES)
        body = {name: None for name in RIDGE_FEATURES}
        payload = {"mode": "features", "features": body, "question": "¿Qué significa el intervalo?", "history": []}
        with patch.dict(os.environ, {"GEMINI_API_KEY": ""}):
            response = self.client.post("/api/v2/assistant", json=payload)
        self.assertEqual(response.status_code, 200, response.text)
        answer = response.json()
        self.assertEqual(answer["provider_status"], "fallback")
        self.assertIn("Ridge", answer["answer"])
        self.assertIn("intervalo empírico", answer["answer"])
        self.assertTrue(answer["potential_consequences"])
        self.assertTrue(answer["sources"])
        for question, expected_category in (
            ("¿Qué consecuencias podría tener esta helada?", "Hogar"),
            ("¿Cómo podrían protegerse las familias del frío?", "Hogar"),
            ("¿Qué precauciones podrían tomar los agricultores?", "Agricultura"),
            ("¿Cómo podrían protegerse los animales?", "Animales"),
        ):
            with self.subTest(question=question), patch.dict(os.environ, {"GEMINI_API_KEY": ""}):
                educational = self.client.post("/api/v2/assistant", json={**payload, "question": question})
                self.assertEqual(educational.status_code, 200, educational.text)
                self.assertIn(expected_category, " ".join(educational.json()["recommendations"]))
                self.assertTrue(educational.json()["sources"])
        with patch.dict(os.environ, {"GEMINI_API_KEY": ""}):
            variables = self.client.post("/api/v2/assistant", json={**payload, "question": "¿Qué variables influyen en este resultado?"})
        self.assertNotIn("tmean_t", variables.json()["answer"])
        self.assertIn("Temperatura", variables.json()["answer"])
        with patch.dict(os.environ, {"GEMINI_API_KEY": ""}):
            day_and_night = self.client.post("/api/v2/assistant", json={**payload, "question": "¿Por qué hay heladas si durante el día hace calor?"})
        self.assertIn("mínima", day_and_night.json()["answer"])
        self.assertIn("madrugada", day_and_night.json()["answer"])
        self.assertEqual(self.client.post("/api/v2/assistant", json={**payload, "question": ""}).status_code, 422)
        self.assertEqual(self.client.post("/api/v2/assistant", json={**payload, "features": {"tmin_t": 1}}).status_code, 422)

    def test_assistant_provider_failure_falls_back_without_changing_models(self):
        body = {name: None for name in RIDGE_FEATURES}
        payload = {"mode": "features", "features": body, "question": "Explica el caso", "history": []}
        with patch.dict(os.environ, {"GEMINI_API_KEY": "clave_solo_de_prueba"}), patch("backend.app.assistant._gemini", side_effect=TimeoutError), self.assertLogs("backend.app.assistant", level="WARNING") as logs:
            response = self.client.post("/api/v2/assistant", json=payload)
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["provider_status"], "fallback")
        self.assertTrue(any("reason=provider_timeout" in line for line in logs.output))
        original = self.client.post("/api/v2/multimodel/features", json=body).json()
        self.assertIn(f"{original['ridge']['prediction_c']:.2f}", response.json()["answer"])

    def test_assistant_structured_provider_contract_and_invalid_output_fallback(self):
        body = {name: None for name in RIDGE_FEATURES}
        payload = {"mode": "features", "features": body, "question": "Explica este caso", "history": []}
        result = self.client.post("/api/v2/multimodel/features", json=body).json()
        logistic_top = max(result["logistic"]["features"], key=lambda row: abs(row["contribution_log_odds"]))
        ridge_top = max(result["ridge"]["features"], key=lambda row: abs(row["contribution_c"]))
        valid = {"answer": f"En esta simulación manual, la probabilidad es {100 * result['logistic']['frost_probability']:.1f} % y Ridge estima {result['ridge']['prediction_c']:.2f} °C, con intervalo de {result['ridge']['lower_c']:.2f} a {result['ridge']['upper_c']:.2f} °C; destacan {logistic_top['name']} con {logistic_top['contribution_log_odds']:.2f} log-odds y {ridge_top['name']} con {ridge_top['contribution_c']:.2f} °C.",
                 "potential_consequences": "Las bajas temperaturas pueden afectar a personas vulnerables y medios de vida, sin que este resultado confirme daños.",
                 "recommendations": ["Hogar: usa ropa abrigadora y evita la exposición prolongada al frío."],
                 "evidence_fields": ["probability", "temperature", "interval", "observation"]}
        with patch.dict(os.environ, {"GEMINI_API_KEY": "clave_solo_de_prueba"}), patch("google.genai.Client") as client:
            client.return_value.interactions.create.return_value.output_text = json.dumps(valid)
            response = self.client.post("/api/v2/assistant", json=payload)
            self.assertEqual(response.status_code, 200, response.text)
            self.assertEqual(response.json()["provider_status"], "gemini")
            self.assertNotIn("observation", response.json()["evidence_fields"])
            kwargs = client.return_value.interactions.create.call_args.kwargs
            self.assertEqual(kwargs["response_format"]["mime_type"], "application/json")
            self.assertLessEqual(kwargs["timeout"], 8)
            self.assertNotIn("clave_solo_de_prueba", kwargs["input"])
            self.assertIn("meteorological_inputs", kwargs["input"])
            self.assertIn('"label":"Temperatura media observada en t"', kwargs["input"])
            self.assertIn("nunca lo traduzcas como 'cresta'", kwargs["input"])
            family = {"answer": "Estas son medidas preventivas generales para una simulación manual.",
                      "potential_consequences": "El frío puede afectar especialmente a personas vulnerables, sin confirmar daños.",
                      "recommendations": ["Animales: usa un cobertizo."], "evidence_fields": ["limitations"]}
            client.return_value.interactions.create.return_value.output_text = json.dumps(family)
            family_response = self.client.post("/api/v2/assistant", json={**payload, "question": "¿Cómo podrían protegerse las familias del frío?"})
            self.assertEqual(family_response.json()["provider_status"], "gemini")
            self.assertIn("Hogar", " ".join(family_response.json()["recommendations"]))
            self.assertNotIn("Animales", " ".join(family_response.json()["recommendations"]))
            client.return_value.interactions.create.return_value.output_text = '{"answer":"Dato inventado 99", "potential_consequences":"Daño confirmado inventado", "recommendations":[], "evidence_fields":[]}'
            fallback = self.client.post("/api/v2/assistant", json={**payload, "question": "Otra pregunta"})
            self.assertEqual(fallback.status_code, 200, fallback.text)
            self.assertEqual(fallback.json()["provider_status"], "fallback")


if __name__ == "__main__":
    unittest.main()
