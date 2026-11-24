"""Búsqueda anidada solo con datos pretest; no abre el test ni altera el modelo oficial."""
from __future__ import annotations

import hashlib
import itertools
import json
import platform
import sys
import time
import warnings
from collections import Counter
from pathlib import Path

PROJECT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(PROJECT / "src"))

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import sklearn
from sklearn.exceptions import ConvergenceWarning
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

from heladas_imata.config import FEATURES, load_config, source_path
from heladas_imata.data import load_pretest
from heladas_imata.evaluation import metrics
from heladas_imata.features import build_examples
from heladas_imata.models import candidates

DESIGN = json.loads((PROJECT / "configs" / "hyperparameter_tuning_experimental.json").read_text(encoding="utf-8"))
OUT = PROJECT / "reports" / "experiments" / "hyperparameter_tuning"


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def candidate(spec: dict) -> Pipeline:
    return Pipeline([("imputer", SimpleImputer(strategy="median", add_indicator=False)),
                     ("scale", StandardScaler()),
                     ("model", LogisticRegression(C=spec["C"], penalty=spec["penalty"],
                                                   solver=DESIGN["solver"], class_weight=spec["class_weight"],
                                                   max_iter=DESIGN["max_iter"], random_state=DESIGN["seed"]))])


def evaluate(model: Pipeline, train: pd.DataFrame, valid: pd.DataFrame) -> tuple[dict, float, list[str]]:
    start = time.perf_counter()
    with warnings.catch_warnings(record=True) as caught:
        warnings.simplefilter("always", ConvergenceWarning)
        model.fit(train[FEATURES], train.y)
    elapsed = time.perf_counter() - start
    p = model.predict_proba(valid[FEATURES])[:, 1]
    messages = [str(item.message) for item in caught]
    return metrics(valid.y.to_numpy(), p), elapsed, messages


def yearly_split(examples: pd.DataFrame, year: int) -> tuple[pd.DataFrame, pd.DataFrame]:
    train = examples.loc[examples.index.year < year]
    valid = examples.loc[examples.index.year == year]
    if train.empty or valid.empty or train.y.nunique() != 2 or valid.y.nunique() != 2:
        raise ValueError(f"Fold {year} sin ambas clases o sin datos")
    if train.index.max() >= valid.index.min():
        raise AssertionError("Fuga temporal en el fold")
    return train, valid


def main() -> None:
    start_all = time.perf_counter()
    cfg = load_config()
    if DESIGN["outer_validation_years"] != cfg["validation_years"] or DESIGN["decision_threshold"] != cfg["decision_threshold"]:
        raise AssertionError("Diseño experimental incompatible con la configuración congelada")
    integrity = json.loads((PROJECT / "configs" / "integridad.json").read_text(encoding="utf-8"))
    protected = {"source": sha256(source_path(cfg)),
                 "config": sha256(PROJECT / "configs" / "experimento.json"),
                 "model": sha256(PROJECT / "models" / "logistica_imata_v1.joblib")}
    for name, key in (("source", "source_sha256"), ("config", "config_sha256"), ("model", "definitive_model_sha256")):
        if protected[name] != integrity[key]:
            raise AssertionError(f"SHA-256 protegido incompatible: {name}")
    examples = build_examples(load_pretest())
    if len(examples) != 2715 or examples[FEATURES].columns.tolist() != FEATURES:
        raise AssertionError("Cambió la población pretest o el contrato de variables")
    if not (examples.index + pd.Timedelta(days=1) < pd.Timestamp(cfg["test_start"])).all():
        raise AssertionError("Objetivos reservados detectados")

    specs = [dict(C=float(c), penalty=penalty, class_weight=weight)
             for c, penalty, weight in itertools.product(DESIGN["c_values"], DESIGN["penalties"], DESIGN["class_weights"])]
    inner_rows, outer_rows, folds, selected, warning_rows = [], [], [], [], []
    frozen = pd.read_csv(PROJECT / "reports" / "metrics" / "validacion_por_fold.csv")
    for outer_year in DESIGN["outer_validation_years"]:
        outer_train, outer_valid = yearly_split(examples, outer_year)
        baseline_metrics, baseline_seconds, messages = evaluate(candidates()["logistica"], outer_train, outer_valid)
        if messages:
            warning_rows.extend({"outer_year": outer_year, "stage": "baseline_outer", "message": m} for m in messages)
        historical = frozen.loc[(frozen.fold_anio == outer_year) & (frozen.modelo == "logistica")].iloc[0]
        for key in ("balanced_accuracy", "brier", "recall_helada", "especificidad_no_helada", "f1_helada", "tn", "fp", "fn", "tp"):
            if not np.isclose(baseline_metrics[key], historical[key], atol=1e-12, rtol=0):
                raise AssertionError(f"Baseline original no reproducido: {outer_year}, {key}")
        inner_years = list(range(DESIGN["inner_first_validation_year"], outer_year))
        if len(inner_years) < 2:
            raise ValueError("Menos de dos folds internos")
        inner_baseline_brier = []
        for inner_year in inner_years:
            inner_train, inner_valid = yearly_split(outer_train, inner_year)
            folds.append({"outer_year": outer_year, "inner_year": inner_year,
                          "train_first": str(inner_train.index.min().date()), "train_last": str(inner_train.index.max().date()),
                          "valid_first": str(inner_valid.index.min().date()), "valid_last": str(inner_valid.index.max().date()),
                          "n_train": len(inner_train), "n_valid": len(inner_valid),
                          "positive_valid": int(inner_valid.y.sum()), "negative_valid": int((inner_valid.y == 0).sum())})
            base, _, messages = evaluate(candidates()["logistica"], inner_train, inner_valid)
            inner_baseline_brier.append(base["brier"])
            if messages:
                warning_rows.extend({"outer_year": outer_year, "inner_year": inner_year, "stage": "baseline_inner", "message": m} for m in messages)
            for spec in specs:
                result, seconds, messages = evaluate(candidate(spec), inner_train, inner_valid)
                inner_rows.append({"outer_year": outer_year, "inner_year": inner_year, **spec,
                                   "n_train": len(inner_train), "n_valid": len(inner_valid),
                                   "fit_seconds": seconds, **result})
                if messages:
                    warning_rows.extend({"outer_year": outer_year, "inner_year": inner_year,
                                         "stage": "candidate", **spec, "message": m} for m in messages)
        inner = pd.DataFrame(inner_rows)
        summary = (inner.loc[inner.outer_year == outer_year]
                   .groupby(["C", "penalty", "class_weight"], dropna=False)
                   .agg(mean_ba=("balanced_accuracy", "mean"), sd_ba=("balanced_accuracy", lambda x: x.std(ddof=0)),
                        mean_brier=("brier", "mean"), fit_seconds=("fit_seconds", "sum"))
                   .reset_index())
        eligible = summary.loc[summary.mean_brier <= float(np.mean(inner_baseline_brier)) + 0.01].copy()
        if eligible.empty:
            raise ValueError(f"Ningún candidato supera el filtro Brier interno de {outer_year}")
        eligible["penalty_rank"] = eligible.penalty.map({"l2": 0, "l1": 1})
        eligible["weight_rank"] = eligible.class_weight.map({"balanced": 1}).fillna(0)
        best = eligible.sort_values(["mean_ba", "sd_ba", "mean_brier", "C", "penalty_rank", "weight_rank"],
                                    ascending=[False, True, True, True, True, True]).iloc[0]
        spec = {"C": float(best.C), "penalty": str(best.penalty),
                "class_weight": None if pd.isna(best.class_weight) else str(best.class_weight)}
        selected.append({"outer_year": outer_year, **spec, "inner_mean_ba": float(best.mean_ba),
                         "inner_sd_ba": float(best.sd_ba), "inner_mean_brier": float(best.mean_brier),
                         "inner_baseline_brier": float(np.mean(inner_baseline_brier)),
                         "eligible_candidates": len(eligible)})
        tuned, tuned_seconds, messages = evaluate(candidate(spec), outer_train, outer_valid)
        if messages:
            warning_rows.extend({"outer_year": outer_year, "stage": "selected_outer", **spec, "message": m} for m in messages)
        for name, result, seconds in (("original", baseline_metrics, baseline_seconds),
                                      ("nested_tuned", tuned, tuned_seconds)):
            outer_rows.append({"outer_year": outer_year, "procedure": name, "n_train": len(outer_train),
                               "n_valid": len(outer_valid), "fit_seconds": seconds, **result})

    outer = pd.DataFrame(outer_rows)
    inner = pd.DataFrame(inner_rows)
    comparison = outer.pivot(index="outer_year", columns="procedure", values=["balanced_accuracy", "brier", "recall_helada", "especificidad_no_helada", "fit_seconds"])
    delta_ba = comparison["balanced_accuracy"]["nested_tuned"] - comparison["balanced_accuracy"]["original"]
    delta_brier = comparison["brier"]["nested_tuned"] - comparison["brier"]["original"]
    summary = {"n_pretest": len(examples), "n_candidates": len(specs), "n_inner_fits": len(inner),
               "n_outer_fits": len(outer), "mean_ba_original": float(outer.loc[outer.procedure == "original", "balanced_accuracy"].mean()),
               "mean_ba_tuned": float(outer.loc[outer.procedure == "nested_tuned", "balanced_accuracy"].mean()),
               "mean_ba_delta": float(delta_ba.mean()), "mean_brier_delta": float(delta_brier.mean()),
               "folds_ba_improved": int((delta_ba > 0).sum()), "folds_ba_worse": int((delta_ba < 0).sum()),
               "worst_ba_delta": float(delta_ba.min()),
               "selected_configuration_counts": {str(k): v for k, v in Counter((r["C"], r["penalty"], r["class_weight"]) for r in selected).items()},
               "elapsed_seconds": time.perf_counter() - start_all,
               "versions": {"python": platform.python_version(), "numpy": np.__version__,
                            "pandas": pd.__version__, "scikit_learn": sklearn.__version__},
               "protected_hashes": protected,
               "design_sha256": sha256(PROJECT / "configs" / "hyperparameter_tuning_experimental.json"),
               "experiment_script_sha256": sha256(Path(__file__)),
               "test_labels_accessed": False}
    summary["promising_rule_met"] = bool(summary["mean_ba_delta"] >= 0.01 and
                                          summary["folds_ba_improved"] >= 3 and
                                          summary["worst_ba_delta"] >= -0.02 and
                                          summary["mean_brier_delta"] <= 0.005)
    OUT.mkdir(parents=True, exist_ok=True)
    inner.to_csv(OUT / "inner_results.csv", index=False)
    outer.to_csv(OUT / "outer_results.csv", index=False)
    pd.DataFrame(folds).to_csv(OUT / "folds.csv", index=False)
    pd.DataFrame(selected).to_csv(OUT / "selected_by_fold.csv", index=False)
    (OUT / "warnings.json").write_text(json.dumps(warning_rows, indent=2, ensure_ascii=False), encoding="utf-8")
    (OUT / "summary.json").write_text(json.dumps(summary, indent=2, ensure_ascii=False), encoding="utf-8")
    for measure, ylabel, file_name in (("balanced_accuracy", "Balanced accuracy", "balanced_accuracy_folds.png"),
                                       ("brier", "Brier (menor es mejor)", "brier_folds.png")):
        pivot = outer.pivot(index="outer_year", columns="procedure", values=measure)
        ax = pivot[["original", "nested_tuned"]].plot.bar(figsize=(8, 4), rot=0)
        ax.set_xlabel("Año de validación externo"); ax.set_ylabel(ylabel)
        ax.set_title(f"Imata: {ylabel} por año")
        ax.figure.tight_layout(); ax.figure.savefig(OUT / file_name, dpi=160); plt.close(ax.figure)
    manifest = {p.name: sha256(p) for p in OUT.iterdir() if p.is_file() and p.name != "manifest.json"}
    (OUT / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    if {"source": sha256(source_path(cfg)), "config": sha256(PROJECT / "configs" / "experimento.json"),
        "model": sha256(PROJECT / "models" / "logistica_imata_v1.joblib")} != protected:
        raise AssertionError("Un archivo protegido cambió durante el experimento")
    print(json.dumps(summary, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
