"""Construcción del test autorizado con las mismas características congeladas.

Esta función no entrena y no se usa en los notebooks pretest.
"""
from __future__ import annotations

import pandas as pd

from .config import FEATURES, load_config
from .features import aggregate_daily

TEST_START = pd.Timestamp("2023-01-01")
TEST_END = pd.Timestamp("2024-06-30")


def build_test_frame(raw_window: pd.DataFrame) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Devuelve pares elegibles y cobertura para cada fecha objetivo reservada.

    raw_window incluye desde 2022-12-24: siete fechas antes del primer t.
    `target_date` es la fecha de la etiqueta; el índice de X es la emisión t.
    """
    cfg = load_config()
    if cfg["test_start"] != "2023-01-01":
        raise ValueError("La frontera del test cambió")
    if raw_window.empty or int(raw_window.FECHA.min()) > 20221224:
        raise ValueError("Falta contexto de siete días antes del test")
    if int(raw_window.FECHA.max()) > 20240630:
        raise ValueError("Hay datos posteriores al final congelado")
    daily = aggregate_daily(raw_window, allow_reserved=True)
    targets = pd.date_range(TEST_START, TEST_END, freq="D")
    emissions = targets - pd.Timedelta(days=1)
    today = daily.reindex(emissions)
    tomorrow = daily.reindex(targets)
    coverage = pd.DataFrame({"target_date": targets,
                             "emission_date": emissions,
                             "n_temp_t": today.ntemp.to_numpy(),
                             "n_temp_target": tomorrow.ntemp.to_numpy()})
    minimum = cfg["minimum_valid_temperature_hours_per_day"]
    coverage["eligible"] = coverage.n_temp_t.ge(minimum) & coverage.n_temp_target.ge(minimum)
    coverage["reason"] = "eligible"
    coverage.loc[coverage.n_temp_t.isna(), "reason"] = "emission_absent"
    coverage.loc[coverage.n_temp_target.isna(), "reason"] = "target_absent"
    coverage.loc[coverage.n_temp_t.notna() & coverage.n_temp_t.lt(minimum), "reason"] = "emission_below20"
    coverage.loc[coverage.n_temp_target.notna() & coverage.n_temp_target.lt(minimum), "reason"] = "target_below20"

    eligible = coverage.loc[coverage.eligible].copy()
    dates_t = pd.DatetimeIndex(eligible.emission_date)
    dates_y = pd.DatetimeIndex(eligible.target_date)
    result = today.loc[dates_t, FEATURES].copy()
    result.index = dates_t
    result["y"] = tomorrow.loc[dates_y, "tmin_t"].le(cfg["frost_celsius_threshold_inclusive"]).to_numpy(dtype=int)
    result["persist"] = today.loc[dates_t, "tmin_t"].le(cfg["frost_celsius_threshold_inclusive"]).to_numpy(dtype=int)
    result["month"] = result.index.month
    result["target_date"] = dates_y
    result["n_temp_t"] = eligible.n_temp_t.to_numpy(dtype=int)
    result["n_temp_target"] = eligible.n_temp_target.to_numpy(dtype=int)
    result["target_min_c"] = tomorrow.loc[dates_y, "tmin_t"].to_numpy(dtype=float)
    if result[FEATURES].columns.tolist() != FEATURES:
        raise AssertionError("Orden de las doce X cambió")
    if not ((result.index + pd.Timedelta(days=1)) == result.target_date).all():
        raise AssertionError("El objetivo no corresponde a t+1")
    if not result.target_date.between(TEST_START, TEST_END).all():
        raise AssertionError("Hay un objetivo fuera del test")
    if len(result) != int(coverage.eligible.sum()):
        raise AssertionError("Pérdida de ejemplos elegibles")
    return result, coverage
