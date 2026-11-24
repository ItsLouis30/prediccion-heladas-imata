"""Comprueba la integridad de las 24 métricas congeladas dentro del proyecto."""
from __future__ import annotations

import hashlib
import json
from pathlib import Path

PROJECT = Path(__file__).resolve().parents[1]
import pandas as pd


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def main() -> None:
    expected = json.loads((PROJECT / "configs" / "integridad.json").read_text(encoding="utf-8"))
    path = PROJECT / "reports" / "metrics" / "validacion_por_fold.csv"
    frame = pd.read_csv(path)
    if len(frame) != expected["validation_rows"]:
        raise AssertionError(f"Se esperaban 24 filas y se encontraron {len(frame)}")
    if sha256(path) != expected["validation_sha256"]:
        raise AssertionError("Las métricas de validación no coinciden con la versión congelada")
    if sorted(frame.fold_anio.unique().tolist()) != [2019, 2020, 2021, 2022]:
        raise AssertionError("Cambió la división cronológica")
    print("24 filas de validación verificadas mediante SHA-256; folds 2019–2022 intactos")


if __name__ == "__main__":
    main()
