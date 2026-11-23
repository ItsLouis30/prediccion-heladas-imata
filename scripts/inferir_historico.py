"""Inferencia reproducible en una fecha histórica pretest, sin reentrenar.

Ejemplo: python scripts/inferir_historico.py --fecha 2022-12-30
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

PROJECT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(PROJECT / "src"))

import joblib
import pandas as pd

from heladas_imata.config import FEATURES
from heladas_imata.data import load_pretest
from heladas_imata.features import aggregate_daily
from heladas_imata.inference import predict_features


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--fecha", default="2022-12-30", help="FECHA del CSV anterior a 2023-01-01")
    args = parser.parse_args()
    date = pd.Timestamp(args.fecha)
    if not pd.Timestamp("2015-01-01") <= date < pd.Timestamp("2023-01-01"):
        raise ValueError("Este ejemplo solo admite fechas históricas pretest")
    model_path = PROJECT / "models" / "logistica_imata_v1.joblib"
    metadata = json.loads((PROJECT / "models" / "logistica_imata_v1.json").read_text(encoding="utf-8"))
    if metadata["features_ordered"] != FEATURES or metadata["decision_threshold"] != 0.5:
        raise AssertionError("Metadatos incompatibles con el contrato congelado")
    model = joblib.load(model_path)
    raw = load_pretest()
    raw = raw.loc[raw.FECHA <= int(date.strftime("%Y%m%d"))]
    daily = aggregate_daily(raw)
    if date not in daily.index or daily.loc[date, "ntemp"] < 20:
        raise ValueError("No hay ≥20 temperaturas válidas para la fecha de emisión")
    features = daily.loc[[date], FEATURES]
    klass, probability = predict_features(model, features, metadata["decision_threshold"])
    print(json.dumps({"station": "IMATA", "emission_date_csv": str(date.date()),
                      "next_date_csv": str((date + pd.Timedelta(days=1)).date()),
                      "class": klass, "probability": probability,
                      "model_version": metadata["model_version"],
                      "scope": "ejemplo histórico retrospectivo, no alerta operativa"},
                     indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
