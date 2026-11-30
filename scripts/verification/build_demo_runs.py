"""Extrae cuatro corridas de predicciones fuera de muestra pretest, sin abrir el test."""
from __future__ import annotations

import json
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
CASES = [
    ("Helada con mínima muy baja", "2022-06-11"),
    ("Helada ligeramente inferior a 0 °C", "2019-01-05"),
    ("Temperatura ligeramente superior a 0 °C", "2022-01-24"),
    ("Ausencia de helada", "2020-02-22"),
]


def main() -> None:
    source = ROOT / "reports/experiments/multimodel_v2/ridge_oof_predictions.csv"
    data = pd.read_csv(source)
    assert (data["target_date"] < "2023-01-01").all()
    output = []
    for number, (name, emission) in enumerate(CASES, 1):
        rows = data.loc[data["emission_date"] == emission]
        assert len(rows) == 1, (emission, len(rows))
        item = rows.iloc[0]
        output.append({"number": number, "name": name, **{column: item[column].item() if hasattr(item[column], "item") else item[column] for column in data.columns}})
    destination = ROOT / "frontend/src/lib/demo-runs.json"
    destination.write_text(json.dumps({"source": str(source.relative_to(ROOT)).replace("\\", "/"), "cases": output}, ensure_ascii=False, indent=2), encoding="utf-8")
    print(destination)


if __name__ == "__main__":
    main()
