"""Lectura histórica, inferencia, métricas y explicación sin entrenamiento."""
from __future__ import annotations

from datetime import date, timedelta

import numpy as np
import pandas as pd
from fastapi import HTTPException

from heladas_imata.config import FEATURES, PROJECT, source_path
from heladas_imata.features import aggregate_daily
from heladas_imata.inference import predict_features
from heladas_imata.ridge_v2 import RIDGE_FEATURES, extended_features, ridge_contributions
from heladas_imata.explainability import global_explanation, local_explanation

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


def explain(model_service, features: pd.DataFrame, emission: date | None = None) -> dict:
    result = predict(model_service, features, emission)
    local = local_explanation(model_service.pipeline, features)
    direction = "helada" if result["frost_class"] else "no helada"
    interpretation = (f"El modelo clasifica {direction} con probabilidad de helada "
                      f"{result['frost_probability']:.3f}. Contribuciones positivas principales: "
                      f"{', '.join(local['top_favoring']) or 'ninguna'}; negativas: "
                      f"{', '.join(local['top_opposing']) or 'ninguna'}. "
                      "Son aportes al logit del modelo, no efectos causales ni una alerta oficial.")
    return {**result, **local, "interpretation": interpretation}


def scenario_warnings(features: pd.DataFrame, pipeline) -> list[str]:
    row = features.iloc[0]
    warnings = []
    if all(pd.notna(row[k]) for k in ("tmin_t", "tmean_t", "tmax_t")) and not row.tmin_t <= row.tmean_t <= row.tmax_t:
        warnings.append("Temperaturas mínima, media y máxima incoherentes")
    if pd.notna(row.day_sin) and pd.notna(row.day_cos) and abs(row.day_sin**2 + row.day_cos**2 - 1) > 0.1:
        warnings.append("Componentes cíclicas del día del año incoherentes")
    scaled = pipeline.named_steps["scale"].transform(pipeline.named_steps["imputer"].transform(features))[0]
    if np.any(abs(scaled) > 4):
        warnings.append("Alguna variable está a más de cuatro escalas de entrenamiento; no se dispone de rangos históricos exactos")
    return warnings


def historical_multimodel_features(emission: date) -> tuple[pd.DataFrame, pd.DataFrame, float | None]:
    """Construye ambas entradas hasta t y devuelve la observación t+1 solo para comparación histórica."""
    valid_date(emission)
    if emission >= LAST:
        raise HTTPException(422, detail="No hay fecha objetivo siguiente dentro de la cobertura")
    raw = read_hourly(max(FIRST, emission - timedelta(days=7)), emission + timedelta(days=1))
    if raw.empty:
        raise HTTPException(404, detail="No hay observaciones para esa fecha")
    daily = aggregate_daily(raw, allow_reserved=True)
    day = pd.Timestamp(emission)
    target = day + pd.Timedelta(days=1)
    if day not in daily.index or daily.loc[day, "ntemp"] < 20:
        raise HTTPException(422, detail="La fecha de emisión requiere al menos 20 temperaturas horarias válidas")
    logistic = daily.loc[[day], FEATURES].copy()
    extras = extended_features(raw).reindex([day])
    ridge = logistic.copy()
    for name in extras.columns:
        ridge[name] = extras[name]
    ridge = ridge[RIDGE_FEATURES]
    observed = None
    if target in daily.index and daily.loc[target, "ntemp"] >= 20:
        observed = float(daily.loc[target, "tmin_t"])
    return logistic, ridge, observed


def ridge_result(service, features: pd.DataFrame) -> dict:
    if service.pipeline is None or service.metadata is None:
        raise HTTPException(503, detail="Modelo Ridge experimental no disponible o inválido")
    if features.columns.tolist() != RIDGE_FEATURES:
        raise HTTPException(422, detail="Orden de características Ridge incompatible")
    explanation = ridge_contributions(service.pipeline, features)[0]
    q = float(service.metadata["interval_q90_c"])
    explanation["lower_c"] = explanation["prediction_c"] - q
    explanation["upper_c"] = explanation["prediction_c"] + q
    return explanation


def multimodel_agreement(probability: float, ridge_prediction: float) -> str:
    logistic_frost = probability >= 0.5
    ridge_frost = ridge_prediction <= 0
    if logistic_frost and ridge_frost:
        return "ambos_helada"
    if not logistic_frost and not ridge_frost:
        return "ambos_no_helada"
    if logistic_frost:
        return "logistica_helada_ridge_no_helada"
    return "logistica_no_helada_ridge_helada"


def read_oof_multimodel(offset: int, limit: int) -> tuple[int, list[dict]]:
    base = PROJECT / "reports" / "experiments" / "multimodel_v2"
    pred = pd.read_csv(base / "ridge_oof_predictions.csv")
    intervals = pd.read_csv(base / "ridge_intervals_by_date.csv")
    joined = pred.merge(intervals[["fold_anio", "target_date", "lower_c", "upper_c"]], on=["fold_anio", "target_date"], how="left")
    joined["agreement"] = [multimodel_agreement(p, r) for p, r in zip(joined.p_logistica, joined.ridge_pred_c)]
    rows = joined.iloc[offset:offset + limit]
    rows = rows.rename(columns={"lower_c": "ridge_lower_c", "upper_c": "ridge_upper_c"})
    return len(joined), rows[["emission_date", "target_date", "fold_anio", "observed_min_c", "ridge_pred_c", "ridge_lower_c", "ridge_upper_c", "p_logistica", "classification_frost", "regression_frost", "agreement"]].to_dict(orient="records")
