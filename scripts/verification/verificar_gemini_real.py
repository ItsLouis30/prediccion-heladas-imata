"""Smoke local del asistente con entradas sintéticas; nunca imprime la clave."""
from __future__ import annotations

import argparse
import json
import os
from time import perf_counter
from unittest.mock import patch

from fastapi.testclient import TestClient

from backend.app.assistant import _MODEL
from backend.app.main import app
from heladas_imata.ridge_v2 import RIDGE_FEATURES


def main() -> None:
    parser = argparse.ArgumentParser(description="Smoke seguro del asistente Imata")
    parser.add_argument("--single", action="store_true", help="realiza una sola llamada real con una pregunta educativa")
    args = parser.parse_args()
    if not os.getenv("GEMINI_API_KEY"):
        raise SystemExit("GEMINI_API_KEY no se cargó desde el entorno o .env")

    features = {name: None for name in RIDGE_FEATURES}
    features.update({"tmin_t": -5.0, "tmax_t": 7.0, "tmean_t": 1.0,
                     "rh_t": 65.0, "rain_t": 0.0, "tmin_lag1": -4.0,
                     "tmin_lag2": -3.0, "tmin_lag7": -6.0, "tmin_mean3": -4.0,
                     "rh_lag1": 67.0, "day_sin": 0.1, "day_cos": -0.9})
    requests = [
        {"mode": "features", "features": features,
         "question": "Interpreta las dos salidas y recomienda qué revisar en este caso.", "history": []},
        {"mode": "features", "features": features,
         "question": "¿Cómo debo interpretar el intervalo y las variables imputadas?",
         "history": [{"role": "user", "text": "Interpreta las dos salidas y recomienda qué revisar en este caso."},
                     {"role": "assistant", "text": "Primero comparé ambas salidas y sus límites."}]},
    ]
    if args.single:
        requests = [{"mode": "features", "features": features,
                     "question": "¿Cómo podrían protegerse las familias del frío?", "history": []}]
    results = []
    with TestClient(app) as client:
        for body in requests:
            start = perf_counter()
            response = client.post("/api/v2/assistant", json=body)
            elapsed = perf_counter() - start
            data = response.json()
            results.append({"http_status": response.status_code, "latency_s": round(elapsed, 3),
                            "provider_status": data.get("provider_status"),
                            "model_version": data.get("model_version"),
                            "context_mode": data.get("context_mode"),
                            "answer": data.get("answer"),
                            "potential_consequences": data.get("potential_consequences"),
                            "recommendations": data.get("recommendations"),
                            "sources": data.get("sources"),
                            "evidence_fields": data.get("evidence_fields")})
            print(f"case={len(results)} status={response.status_code} provider={data.get('provider_status')} elapsed_s={elapsed:.3f}", flush=True)
        with patch.dict(os.environ, {"GEMINI_API_KEY": ""}):
            start = perf_counter()
            response = client.post("/api/v2/assistant", json={**requests[0], "question": "¿Qué significa la incertidumbre?"})
            elapsed = perf_counter() - start
            data = response.json()
            results.append({"http_status": response.status_code, "latency_s": round(elapsed, 3),
                            "provider_status": data.get("provider_status"),
                            "model_version": data.get("model_version"),
                            "context_mode": data.get("context_mode"),
                            "answer": data.get("answer"),
                            "potential_consequences": data.get("potential_consequences"),
                            "recommendations": data.get("recommendations"),
                            "sources": data.get("sources"),
                            "evidence_fields": data.get("evidence_fields")})
    print(json.dumps({"configured_model": _MODEL, "key_loaded": True,
                      "inputs": "características manuales sintéticas, sin CSV ni test histórico",
                      "results": results}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
