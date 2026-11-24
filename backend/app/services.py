"""Lectura histórica, inferencia, métricas y explicación sin entrenamiento."""
from __future__ import annotations

from datetime import date, timedelta

import numpy as np
import pandas as pd
from fastapi import HTTPException

from heladas_imata.config import FEATURES, PROJECT, source_path
from heladas_imata.features import aggregate_daily
from heladas_imata.inference import predict_features

FIRST = date(2015, 1, 1)
LAST = date(2024, 6, 30)
SOURCE_NAME = "SENAMHI, estaciones automáticas GBON/RBON, IMATA"
SCOPE = "Inferencia retrospectiva de helada detectada en lecturas horarias de la siguiente fecha del CSV; no es alerta operativa."


def station(value: str):
    if value != "IMATA":
        raise HTTPException(422, detail="Solo se admite la estación IMATA")


def valid_date(value: date):
    if not FIRST <= value <= LAST:
        raise HTTPException(422, detail="Fecha fuera de la cobertura histórica 2015-01-01 a 2024-06-30")


def read_hourly(start: date, end: date) -> pd.DataFrame:
    path = source_path()
    if not path.is_file():
        raise HTTPException(503, detail="CSV histórico SENAMHI no disponible; ejecute scripts/data/descargar_datos.py")
    lower, upper = int(start.strftime("%Y%m%d")), int(end.strftime("%Y%m%d"))
    parts = []
    columns = ["ESTACION", "FECHA", "HORA", "TEMP", "HR", "PP"]
    try:
        for chunk in pd.read_csv(path, usecols=columns, chunksize=50000, low_memory=False):
            selected = chunk.loc[(chunk.ESTACION == "IMATA") & chunk.FECHA.between(lower, upper)]
            if not selected.empty:
                parts.append(selected)
    except (OSError, UnicodeError, ValueError, TypeError, pd.errors.ParserError) as exc:
        raise HTTPException(503, detail="CSV histórico SENAMHI ilegible o incompatible") from exc
    if not parts:
        return pd.DataFrame(columns=columns)
    raw = pd.concat(parts, ignore_index=True)
    try:
        for column in ("FECHA", "HORA", "TEMP", "HR", "PP"):
            raw[column] = pd.to_numeric(raw[column], errors="raise")
        pd.to_datetime(raw.FECHA.astype(str), format="%Y%m%d", errors="raise")
        if (raw.HORA.isna().any() or ((raw.HORA % 10000) != 0).any() or
                (raw.HORA < 0).any() or (raw.HORA > 230000).any() or
                raw.duplicated(["FECHA", "HORA"]).any() or
                not np.isfinite(raw[["TEMP", "HR", "PP"]].fillna(0).to_numpy()).all()):
            raise ValueError("Registros horarios incompatibles")
    except (ValueError, TypeError, OverflowError) as exc:
        raise HTTPException(503, detail="CSV histórico SENAMHI con registros inválidos o duplicados") from exc
    return raw.sort_values(["FECHA", "HORA"])


def historical_features(emission: date) -> tuple[pd.DataFrame, int]:
    valid_date(emission)
    if emission >= LAST:
        raise HTTPException(422, detail="No hay fecha objetivo siguiente dentro de la cobertura")
    raw = read_hourly(max(FIRST, emission - timedelta(days=7)), emission)
    if raw.empty:
        raise HTTPException(404, detail="No hay observaciones para esa fecha")
    try:
        daily = aggregate_daily(raw, allow_reserved=True)
    except (ValueError, TypeError, KeyError) as exc:
        raise HTTPException(503, detail="Observaciones históricas inconsistentes para construir características") from exc
    day = pd.Timestamp(emission)
    if day not in daily.index or daily.loc[day, "ntemp"] < 20:
        raise HTTPException(422, detail="La fecha de emisión requiere al menos 20 temperaturas horarias válidas")
    return daily.loc[[day], FEATURES], int(daily.loc[day, "ntemp"])


def predict(model_service, features: pd.DataFrame, emission: date | None = None) -> dict:
    if model_service.pipeline is None:
        raise HTTPException(503, detail="Modelo no disponible o inválido")
    klass, probability = predict_features(model_service.pipeline, features, 0.5)
    return {"station": "IMATA", "emission_date": emission,
            "target_date": emission + timedelta(days=1) if emission else None,
            "frost_class": klass, "frost_probability": probability,
            "threshold": 0.5, "model": "regresion_logistica",
            "model_version": model_service.metadata["model_version"],
            "source": SOURCE_NAME, "scope": SCOPE,
            "limitations": model_service.metadata["limitations"]}


def saved_metrics() -> list[dict]:
    path = PROJECT / "reports" / "metrics" / "test_final.csv"
    if not path.is_file():
        raise HTTPException(503, detail="Métricas finales guardadas no disponibles")
    return pd.read_csv(path).to_dict(orient="records")


def explain(model_service, features: pd.DataFrame) -> dict:
    result = predict(model_service, features)
    pipeline = model_service.pipeline
    imputed = pipeline.named_steps["imputer"].transform(features)
    transformed = pipeline.named_steps["scale"].transform(imputed)[0]
    coefficients = pipeline.named_steps["model"].coef_[0]
    contributions = transformed * coefficients
    intercept = float(pipeline.named_steps["model"].intercept_[0])
    return {**result, "intercept_log_odds": intercept,
            "total_log_odds": float(intercept + contributions.sum()),
            "features": [{"name": name, "input_value": float(features.iloc[0][name]),
                          "transformed_value": float(transformed[i]),
                          "coefficient": float(coefficients[i]),
                          "contribution_log_odds": float(contributions[i])}
                         for i, name in enumerate(FEATURES)],
            "interpretation": "Asociaciones condicionales del modelo; no implican causalidad meteorológica."}
