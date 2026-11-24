"""Prueba HTTP real de XAI contra Uvicorn local, sin etiquetas ni entrenamiento."""
from __future__ import annotations

import json
import math
import sys
import time
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen

import pandas as pd

PROJECT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(PROJECT))
sys.path.insert(0, str(PROJECT / "src"))

from backend.app.core import ModelService
from heladas_imata.config import FEATURES

BASE = "http://127.0.0.1:8765"
SAMPLE = {"tmin_t": -3.0, "tmax_t": 8.0, "tmean_t": 1.0, "rh_t": 65.0,
          "rain_t": 0.0, "tmin_lag1": -2.0, "tmin_lag2": -1.0,
          "tmin_lag7": -4.0, "tmin_mean3": -2.0, "rh_lag1": 70.0,
          "day_sin": 0.5, "day_cos": -0.8}


def request(method: str, path: str, body: dict | None = None) -> tuple[int, float, dict]:
    payload = None if body is None else json.dumps(body).encode("utf-8")
    outgoing = Request(BASE + path, data=payload, method=method,
                       headers={"Content-Type": "application/json"})
    start = time.perf_counter()
    try:
        with urlopen(outgoing, timeout=30) as response:
            return response.status, (time.perf_counter() - start) * 1000, json.load(response)
    except HTTPError as error:
        return error.code, (time.perf_counter() - start) * 1000, json.load(error)


def main() -> None:
    service = ModelService().load()
    assert service.pipeline is not None
    rows = []
    status, ms, global_result = request("GET", "/api/v1/explain/global")
    assert status == 200 and len(global_result["features"]) == 12
    assert {r["name"] for r in global_result["features"]} == set(FEATURES)
    assert all(math.isclose(r["odds_ratio_per_training_sd"], math.exp(r["coefficient_standardized"]), rel_tol=1e-12)
               for r in global_result["features"])
    rows.append({"method": "GET", "path": "/api/v1/explain/global", "status": status,
                 "milliseconds": round(ms, 2), "keys": list(global_result), "feature_count": 12})

    status, ms, local = request("POST", "/api/v1/explain/features", SAMPLE)
    assert status == 200 and len(local["features"]) == 12
    frame = pd.DataFrame([[SAMPLE[n] for n in FEATURES]], columns=FEATURES)
    probability = float(service.pipeline.predict_proba(frame)[0, 1])
    logit = local["intercept_log_odds"] + sum(r["contribution_log_odds"] for r in local["features"])
    reconstructed = 1 / (1 + math.exp(-logit))
    assert abs(logit - local["total_log_odds"]) <= 1e-12
    assert abs(reconstructed - probability) <= 1e-12
    assert abs(local["frost_probability"] - probability) <= 1e-12
    assert local["frost_class"] == int(probability >= 0.5) and local["threshold"] == 0.5
    rows.append({"method": "POST", "path": "/api/v1/explain/features", "status": status,
                 "milliseconds": round(ms, 2), "keys": list(local), "probability": probability,
                 "logit": logit, "difference": abs(reconstructed - probability)})

    status, ms, historical = request("POST", "/api/v1/explain/historical",
                                     {"station": "IMATA", "emission_date": "2022-12-30"})
    assert status == 200 and historical["target_date"] == "2022-12-31"
    assert len(historical["features"]) == 12
    rows.append({"method": "POST", "path": "/api/v1/explain/historical", "status": status,
                 "milliseconds": round(ms, 2), "keys": list(historical),
                 "emission_date": historical["emission_date"], "target_date": historical["target_date"]})

    status, ms, same = request("POST", "/api/v1/explain/scenarios",
                               {"original": SAMPLE, "modified": SAMPLE})
    assert status == 200 and same["probability_difference_percentage_points"] == 0
    different = {**SAMPLE, "tmin_t": -1.0}
    status2, ms2, changed = request("POST", "/api/v1/explain/scenarios",
                                    {"original": SAMPLE, "modified": different})
    assert status2 == 200
    delta = 100 * (changed["modified"]["frost_probability"] - changed["original"]["frost_probability"])
    assert abs(delta - changed["probability_difference_percentage_points"]) <= 1e-12
    assert abs(sum(changed["contribution_changes_log_odds"].values()) -
               (changed["modified"]["total_log_odds"] - changed["original"]["total_log_odds"])) <= 1e-12
    rows.append({"method": "POST", "path": "/api/v1/explain/scenarios", "status": status,
                 "milliseconds": round(ms, 2), "keys": list(changed),
                 "same_delta_pp": 0, "changed_delta_pp": delta, "changed_request_milliseconds": round(ms2, 2)})

    missing = {**SAMPLE, "tmin_lag7": None}
    status, _, imputed = request("POST", "/api/v1/explain/features", missing)
    assert status == 200 and imputed["imputed_features"] == ["tmin_lag7"]
    negatives = []
    for path, body in (("/api/v1/explain/features", {**SAMPLE, "rain_t": -1}),
                       ("/api/v1/explain/features", {**SAMPLE, "rh_t": "NaN"}),
                       ("/api/v1/explain/historical", {"station": "OTRA", "emission_date": "2022-12-30"}),
                       ("/api/v1/explain/scenarios", {"original": SAMPLE, "modified": {**SAMPLE, "day_sin": 2}})):
        code, elapsed, response = request("POST", path, body)
        assert code == 422 and "detail" in response
        negatives.append({"path": path, "status": code, "milliseconds": round(elapsed, 2)})
    print(json.dumps({"endpoints": rows, "imputed": imputed["imputed_features"],
                      "negative_cases": negatives}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
