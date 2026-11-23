"""Comprueba identidad numérica con las métricas históricas sin tocar sus archivos."""
from __future__ import annotations

import sys
from pathlib import Path

PROJECT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(PROJECT / "src"))
import numpy as np
import pandas as pd
from heladas_imata.config import WORKSPACE


def main() -> None:
    fresh = pd.read_csv(PROJECT / "reports" / "metrics" / "validacion_por_fold.csv")
    pilot = pd.read_csv(WORKSPACE / "investigacion_ml_peru" / "experimentos" / "heladas_metricas_por_fold.csv")
    fresh = fresh.sort_values(["fold_anio", "modelo"]).reset_index(drop=True)
    pilot = pilot.sort_values(["fold_anio", "modelo"]).reset_index(drop=True)
    assert fresh[["fold_anio", "modelo"]].equals(pilot[["fold_anio", "modelo"]])
    numeric = [c for c in pilot.columns if c not in ("fold_anio", "modelo")]
    maximum = max(float(np.max(np.abs(fresh[c] - pilot[c]))) for c in numeric)
    assert maximum < 1e-10, f"Diferencia en métricas: {maximum}"
    print(f"24 filas idénticas dentro de tolerancia 1e-10; diferencia máxima {maximum:.3g}")


if __name__ == "__main__":
    main()
