"""Lectura restringida al periodo anterior al test final."""
from __future__ import annotations

import pandas as pd

from .config import load_config, source_path


def load_pretest() -> pd.DataFrame:
    cfg = load_config()
    cutoff = int(cfg["test_start"].replace("-", ""))
    if cutoff != 20230101:
        raise ValueError("La frontera del test está congelada en 2023-01-01")
    source = source_path(cfg)
    if not source.is_file():
        raise FileNotFoundError(f"Falta el CSV SENAMHI: {source}")
    parts = []
    columns = ["ESTACION", "FECHA", "HORA", "TEMP", "HR", "PP"]
    for chunk in pd.read_csv(source, usecols=columns, chunksize=50000, low_memory=False):
        # El material reservado se descarta antes de cualquier cálculo.
        selected = chunk.loc[(chunk.ESTACION == cfg["station"]) & (chunk.FECHA < cutoff)]
        if not selected.empty:
            parts.append(selected)
    if not parts:
        raise ValueError("No hay observaciones de IMATA anteriores al test")
    return pd.concat(parts, ignore_index=True)
