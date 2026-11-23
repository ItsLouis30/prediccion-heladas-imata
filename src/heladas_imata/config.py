"""Configuración congelada y rutas independientes del sistema operativo."""
from __future__ import annotations

import json
import os
from pathlib import Path

PROJECT = Path(__file__).resolve().parents[2]
WORKSPACE = PROJECT.parent
FEATURES = ["tmin_t", "tmax_t", "tmean_t", "rh_t", "rain_t",
            "tmin_lag1", "tmin_lag2", "tmin_lag7", "tmin_mean3",
            "rh_lag1", "day_sin", "day_cos"]


def load_config() -> dict:
    return json.loads((PROJECT / "configs" / "experimento.json").read_text(encoding="utf-8"))


def source_path(config: dict | None = None) -> Path:
    cfg = config or load_config()
    location = Path(os.environ.get("IMATA_SOURCE_CSV", cfg["source_csv"]))
    return (location if location.is_absolute() else PROJECT / location).resolve()
