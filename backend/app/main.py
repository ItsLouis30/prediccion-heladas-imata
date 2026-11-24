"""API REST versionada. Solo lectura de datos y uso del pipeline exportado."""
from __future__ import annotations

from contextlib import asynccontextmanager
from datetime import date

import pandas as pd
from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware

from heladas_imata.config import FEATURES
from heladas_imata.explainability import global_explanation
from .core import ModelService, allowed_origins, data_available
from .schemas import (ComparisonOut, ExplanationOut, FeaturesIn, GlobalExplanationOut, HealthOut, HistoricalIn,
                      MetricsOut, ObservationsOut, PredictionOut, ScenarioIn, ScenarioOut, StationOut)
from .services import (FIRST, LAST, explain, historical_features, predict, scenario_warnings,
                       read_hourly, saved_metrics, station, valid_date)


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.model = ModelService().load()  # Una carga por proceso, sin fit().
    yield


app = FastAPI(title="Heladas Imata — API retrospectiva", version="1.0.0", lifespan=lifespan,
              description="Modelo académico; siguiente FECHA del CSV, sin alerta en tiempo real.")
app.add_middleware(CORSMiddleware, allow_origins=allowed_origins(), allow_credentials=False,
                   allow_methods=["GET", "POST"], allow_headers=["Content-Type"])


def model(request: Request) -> ModelService:
    return request.app.state.model


@app.get("/api/v1/health", response_model=HealthOut)
def health(request: Request):
    loaded = model(request).pipeline is not None
    return {"status": "ok" if loaded else "degraded", "model_loaded": loaded,
            "model_version": model(request).metadata["model_version"] if loaded else None,
            "historical_data_available": data_available()}


@app.get("/api/v1/stations", response_model=list[StationOut])
def stations():
    return [{"id": "IMATA", "name": "Imata", "region": "Arequipa", "country": "Perú",
             "latitude": -15.8427, "longitude": -71.0906, "altitude_m": 4475,
             "historical_start": str(FIRST), "historical_end": str(LAST),
             "historical_data_available": data_available(),
             "limitations": ["Zona horaria y latencia del producto no confirmadas",
                             "Una sola estación evaluada; no representa otras localidades"]}]


@app.get("/api/v1/observations", response_model=ObservationsOut)
def observations(station_id: str = Query(..., alias="station"),
                 start_date: date = Query(...), end_date: date = Query(...),
                 resolution: str = Query("daily", pattern="^(daily|hourly)$"),
                 offset: int = Query(0, ge=0), limit: int = Query(100, ge=1, le=200)):
    station(station_id)
    valid_date(start_date); valid_date(end_date)
    if end_date < start_date:
        raise HTTPException(422, detail="end_date debe ser posterior o igual a start_date")
    if (end_date - start_date).days > (31 if resolution == "hourly" else 366):
        raise HTTPException(422, detail="Intervalo excesivo: máximo 31 días horario o 366 diario")
    raw = read_hourly(start_date, end_date)
    if resolution == "hourly":
        rows = [{"date": str(pd.Timestamp(str(int(r.FECHA))).date()),
                 "hour": f"{int(r.HORA)//10000:02d}:00:00",
                 "temperature_c": None if pd.isna(r.TEMP) else float(r.TEMP),
                 "humidity_pct": None if pd.isna(r.HR) else float(r.HR),
                 "precipitation_mm": None if pd.isna(r.PP) else float(r.PP)}
                for r in raw.itertuples(index=False)]
    else:
        grouped = raw.groupby("FECHA").agg(
            temperature_min_c=("TEMP", "min"), temperature_max_c=("TEMP", "max"),
            temperature_mean_c=("TEMP", "mean"), humidity_mean_pct=("HR", "mean"),
            precipitation_mm=("PP", lambda x: x.sum(min_count=1)),
            valid_temperature_hours=("TEMP", "count"), rows=("TEMP", "size"))
        rows = []
        for d, row in grouped.iterrows():
            values = {k: (None if pd.isna(v) else int(v) if k in ("valid_temperature_hours", "rows") else float(v))
                      for k, v in row.items()}
            rows.append({"date": str(pd.Timestamp(str(d)).date()), **values})
    return {"station": "IMATA", "resolution": resolution, "source": "SENAMHI GBON/RBON",
            "total": len(rows), "offset": offset, "limit": limit,
            "items": rows[offset:offset + limit]}


def frame(body: FeaturesIn) -> pd.DataFrame:
    return pd.DataFrame([[getattr(body, name) for name in FEATURES]], columns=FEATURES, dtype=float)


@app.post("/api/v1/predict/features", response_model=PredictionOut)
def predict_by_features(body: FeaturesIn, request: Request):
    return predict(model(request), frame(body))


@app.post("/api/v1/predict/historical", response_model=PredictionOut)
def predict_historical(body: HistoricalIn, request: Request):
    station(body.station)
    features, _ = historical_features(body.emission_date)
    return predict(model(request), features, body.emission_date)


@app.get("/api/v1/model/metrics", response_model=MetricsOut)
def model_metrics():
    return {"selected_before_test": "logistica", "train_period": ["2015-01-01", "2022-12-31"],
            "test_target_period": ["2023-01-01", "2024-06-30"], "results": saved_metrics()}


@app.get("/api/v1/model/comparison", response_model=ComparisonOut)
def comparison():
    return {"selection_rule": "regresión logística seleccionada mediante validación 2019–2022",
            "selected_model": "logistica", "results": saved_metrics()}


@app.post("/api/v1/explain/features", response_model=ExplanationOut)
def explanation(body: FeaturesIn, request: Request):
    return explain(model(request), frame(body))


@app.get("/api/v1/explain/global", response_model=GlobalExplanationOut)
def explanation_global(request: Request):
    service = model(request)
    if service.pipeline is None:
        raise HTTPException(503, detail="Modelo no disponible o inválido")
    return {"model_version": service.metadata["model_version"],
            **global_explanation(service.pipeline, service.metadata["feature_units"])}


@app.post("/api/v1/explain/historical", response_model=ExplanationOut)
def explanation_historical(body: HistoricalIn, request: Request):
    station(body.station)
    features, _ = historical_features(body.emission_date)
    return explain(model(request), features, body.emission_date)


@app.post("/api/v1/explain/scenarios", response_model=ScenarioOut)
def explanation_scenarios(body: ScenarioIn, request: Request):
    service = model(request)
    original_features, modified_features = frame(body.original), frame(body.modified)
    original = explain(service, original_features)
    modified = explain(service, modified_features)
    a = {row["name"]: row["contribution_log_odds"] for row in original["features"]}
    b = {row["name"]: row["contribution_log_odds"] for row in modified["features"]}
    warnings = list(dict.fromkeys(scenario_warnings(original_features, service.pipeline) +
                                  scenario_warnings(modified_features, service.pipeline)))
    warnings.append("Comparación descriptiva del modelo; modificar una entrada no demuestra un efecto causal")
    return {"original": original, "modified": modified,
            "probability_difference_percentage_points": 100 * (modified["frost_probability"] - original["frost_probability"]),
            "contribution_changes_log_odds": {name: b[name] - a[name] for name in FEATURES},
            "class_changed": original["frost_class"] != modified["frost_class"], "warnings": warnings}
