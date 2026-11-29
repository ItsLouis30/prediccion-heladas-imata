"""Rangos descriptivos para controles UI usando solo ejemplos pretest elegibles."""
from __future__ import annotations

import json
from pathlib import Path

import numpy as np

from heladas_imata.config import PROJECT
from heladas_imata.data import load_pretest
from heladas_imata.ridge_v2 import RIDGE_FEATURES, build_ridge_frame


def main():
    frame = build_ridge_frame(load_pretest())
    assert (frame.index + np.timedelta64(1, "D") < np.datetime64("2023-01-01")).all()
    rows = {}
    for name in RIDGE_FEATURES:
        values = frame[name].dropna()
        rows[name] = {"p01": round(float(values.quantile(.01)), 4),
                      "p99": round(float(values.quantile(.99)), 4),
                      "median": round(float(values.median()), 4),
                      "min": round(float(values.min()), 4), "max": round(float(values.max()), 4),
                      "available": int(len(values)), "missing": int(frame[name].isna().sum())}
    path = Path(PROJECT) / "frontend" / "src" / "lib" / "ridge-ranges.json"
    path.write_text(json.dumps({"source": "SENAMHI IMATA; pares pretest elegibles 2015–2022",
                                "n_examples": len(frame), "features": rows}, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"{len(frame)} pares pretest; {len(rows)} variables; {path}")


if __name__ == "__main__":
    main()
