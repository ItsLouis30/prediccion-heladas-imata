"""Reentrena la logística congelada con 2015–2022 sin abrir el test final.

El artefacto reproducido se guarda separado del modelo definitivo evaluado.
"""
from __future__ import annotations

import hashlib
import json
import platform
import sys
from datetime import datetime, timezone
from pathlib import Path

PROJECT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(PROJECT / "src"))

import joblib
import numpy as np
import pandas as pd
import sklearn

from heladas_imata.config import FEATURES, load_config, source_path
from heladas_imata.data import load_pretest
from heladas_imata.features import build_examples
from heladas_imata.models import candidates

OUTPUT_DIR = PROJECT / "models" / "reproduccion"


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for block in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def main() -> None:
    cfg = load_config()
    examples = build_examples(load_pretest())
    if len(examples) != 2715 or int(examples.y.sum()) != 2220:
        raise AssertionError("Cambió la población congelada de entrenamiento 2015–2022")
    model = candidates()["logistica"]
    model.fit(examples[FEATURES], examples.y)

    definitive = joblib.load(PROJECT / "models" / "logistica_imata_v1.joblib")
    checks = {
        "imputer_statistics_max_abs_difference": float(np.max(np.abs(
            model.named_steps["imputer"].statistics_ - definitive.named_steps["imputer"].statistics_))),
        "scale_mean_max_abs_difference": float(np.max(np.abs(
            model.named_steps["scale"].mean_ - definitive.named_steps["scale"].mean_))),
        "coefficient_max_abs_difference": float(np.max(np.abs(
            model.named_steps["model"].coef_ - definitive.named_steps["model"].coef_))),
        "intercept_max_abs_difference": float(np.max(np.abs(
            model.named_steps["model"].intercept_ - definitive.named_steps["model"].intercept_))),
    }
    if max(checks.values()) > 1e-12:
        raise AssertionError(f"El modelo reproducido difiere del definitivo: {checks}")

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    model_file = OUTPUT_DIR / "logistica_imata_v1_reproducida.joblib"
    metadata_file = OUTPUT_DIR / "logistica_imata_v1_reproducida.json"
    joblib.dump(model, model_file)
    metadata = {
        "generated_utc": datetime.now(timezone.utc).isoformat(),
        "purpose": "reproducción del entrenamiento; no reemplaza el artefacto definitivo evaluado",
        "source_file": str(source_path(cfg).relative_to(PROJECT)),
        "source_sha256": sha256(source_path(cfg)),
        "config_sha256": sha256(PROJECT / "configs" / "experimento.json"),
        "n_train": len(examples),
        "positive_train": int(examples.y.sum()),
        "features_ordered": FEATURES,
        "pipeline_steps": list(model.named_steps),
        "equivalence_with_definitive": checks,
        "artifact_sha256": sha256(model_file),
        "versions": {
            "python": platform.python_version(),
            "numpy": np.__version__,
            "pandas": pd.__version__,
            "scikit_learn": sklearn.__version__,
            "joblib": joblib.__version__,
        },
        "test_opened_or_evaluated": False,
    }
    metadata_file.write_text(json.dumps(metadata, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(metadata, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
