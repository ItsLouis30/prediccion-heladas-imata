"""Una implementación de agregación diaria, rezagos y etiqueta pretest."""
from __future__ import annotations

import numpy as np
import pandas as pd

from .config import FEATURES, load_config


def aggregate_daily(raw: pd.DataFrame, *, allow_reserved: bool = False) -> pd.DataFrame:
    cfg = load_config()
    if not allow_reserved and (raw.FECHA >= int(cfg["test_start"].replace("-", ""))).any():
        raise ValueError("Datos del test detectados en la preparación pretest")
    data = raw.copy()
    data["date"] = pd.to_datetime(data.FECHA.astype(str), format="%Y%m%d", errors="raise")
    if data.duplicated(["date", "HORA"]).any():
        raise ValueError("Horas duplicadas en Imata")
    daily = data.groupby("date").agg(
        ntemp=("TEMP", "count"), tmin_t=("TEMP", "min"),
        tmax_t=("TEMP", "max"), tmean_t=("TEMP", "mean"),
        rh_t=("HR", "mean"), rain_t=("PP", lambda x: x.sum(min_count=1)),
    ).sort_index()
    # El rezago n representa n fechas de calendario, incluso si faltara un día.
    daily = daily.reindex(pd.date_range(daily.index.min(), daily.index.max(), freq="D"))
    for lag in (1, 2, 7):
        daily[f"tmin_lag{lag}"] = daily.tmin_t.shift(lag)
    daily["tmin_mean3"] = daily.tmin_t.rolling(3, min_periods=1).mean()
    daily["rh_lag1"] = daily.rh_t.shift(1)
    doy = daily.index.dayofyear
    daily["day_sin"] = np.sin(2 * np.pi * doy / 365.25)
    daily["day_cos"] = np.cos(2 * np.pi * doy / 365.25)
    daily["valid"] = daily.ntemp.ge(cfg["minimum_valid_temperature_hours_per_day"])
    return daily


def build_examples(raw: pd.DataFrame) -> pd.DataFrame:
    cfg = load_config()
    daily = aggregate_daily(raw)
    next_date = daily.index.to_series().shift(-1)
    next_valid = daily.valid.shift(-1).fillna(False).astype(bool)
    allowed = daily.valid & next_valid & next_date.eq(daily.index + pd.Timedelta(days=1))
    result = daily.loc[allowed, FEATURES].copy()
    result["y"] = daily.tmin_t.shift(-1).loc[result.index].le(
        cfg["frost_celsius_threshold_inclusive"]).astype(int)
    result["persist"] = daily.tmin_t.loc[result.index].le(
        cfg["frost_celsius_threshold_inclusive"]).astype(int)
    result["month"] = result.index.month
    if not (result.index + pd.Timedelta(days=1) < pd.Timestamp(cfg["test_start"])).all():
        raise AssertionError("Un objetivo reservado entró al entrenamiento o validación")
    if result[FEATURES].columns.tolist() != FEATURES:
        raise AssertionError("Cambió el orden de las 12 características")
    return result
