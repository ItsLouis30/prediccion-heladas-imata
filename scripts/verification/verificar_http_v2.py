"""Smoke HTTP con el CSV local y una fecha pretest; jamás evalúa el test final."""
from __future__ import annotations

import json
from pathlib import Path
from time import perf_counter

from fastapi.testclient import TestClient

from backend.app.main import app
from heladas_imata.config import PROJECT


def main() -> None:
    paths = [
        ("health", "GET", "/api/v1/health", None),
        ("stations", "GET", "/api/v1/stations", None),
        ("observations", "GET", "/api/v1/observations?station=IMATA&start_date=2022-08-14&end_date=2022-08-16&resolution=daily&limit=10", None),
        ("metrics", "GET", "/api/v1/model/metrics", None),
        ("explain_global", "GET", "/api/v1/explain/global", None),
        ("predict_historical", "POST", "/api/v1/predict/historical", {"station": "IMATA", "emission_date": "2022-08-15"}),
        ("explain_historical", "POST", "/api/v1/explain/historical", {"station": "IMATA", "emission_date": "2022-08-15"}),
        ("multimodel_historical", "POST", "/api/v2/multimodel/historical", {"station": "IMATA", "emission_date": "2022-08-15"}),
        ("multimodel_oof", "GET", "/api/v2/multimodel/oof?offset=0&limit=12", None),
    ]
    results = []
    with TestClient(app) as client:
        for name, method, path, body in paths:
            start = perf_counter()
            response = client.get(path) if method == "GET" else client.post(path, json=body)
            elapsed = round(1000 * (perf_counter() - start), 1)
            results.append({"name": name, "status": response.status_code, "elapsed_ms": elapsed})
            if response.status_code != 200:
                raise RuntimeError(f"{name}: HTTP {response.status_code}: {response.text[:300]}")
            if name == "health" and not response.json()["historical_data_available"]:
                raise RuntimeError("El CSV local no está disponible; no se puede verificar historia real")
            if name == "multimodel_oof":
                assert all(row["target_date"] < "2023-01-01" for row in response.json()["items"])
    target = Path(PROJECT) / "reports" / "metrics" / "v2_http_smoke_pretest.json"
    target.write_text(json.dumps({"emission_date": "2022-08-15", "scope": "pretest only", "requests": results}, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(results, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
