"""Umbral anidado y Platt temporal, exclusivamente con objetivos pretest."""
from __future__ import annotations

import hashlib
import json
import platform
import time
from pathlib import Path

import numpy as np
import pandas as pd
import sklearn
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (accuracy_score, balanced_accuracy_score, brier_score_loss,
                             confusion_matrix, f1_score, recall_score)

from heladas_imata.config import FEATURES, PROJECT
from heladas_imata.data import load_pretest
from heladas_imata.features import build_examples
from heladas_imata.models import candidates


CONFIG = PROJECT / "configs" / "multimodel_v3_calibracion.json"
OUT = PROJECT / "reports" / "experiments" / "multimodel_v3_calibracion"


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as handle:
        for block in iter(lambda: handle.read(1024 * 1024), b""):
            h.update(block)
    return h.hexdigest()


def metrics(y: np.ndarray, p: np.ndarray, threshold: float) -> dict:
    predicted = (p >= threshold).astype(int)
    tn, fp, fn, tp = confusion_matrix(y, predicted, labels=[0, 1]).ravel()
    return {"accuracy": float(accuracy_score(y, predicted)),
            "balanced_accuracy": float(balanced_accuracy_score(y, predicted)),
            "recall_helada": float(recall_score(y, predicted, zero_division=0)),
            "especificidad_no_helada": float(tn / (tn + fp)),
            "f1_helada": float(f1_score(y, predicted, pos_label=1, zero_division=0)),
            "f1_no_helada": float(f1_score(y, predicted, pos_label=0, zero_division=0)),
            "brier": float(brier_score_loss(y, p)),
            "tn": int(tn), "fp": int(fp), "fn": int(fn), "tp": int(tp)}


def logit(p: np.ndarray) -> np.ndarray:
    clipped = np.clip(p, 1e-6, 1 - 1e-6)
    return np.log(clipped / (1 - clipped)).reshape(-1, 1)


def main() -> None:
    config = json.loads(CONFIG.read_text(encoding="utf-8"))
    years = config["outer_validation_emission_years"]
    thresholds = config["threshold_candidates"]
    assert years == [2019, 2020, 2021, 2022]
    assert thresholds == [0.4, 0.45, 0.5, 0.55, 0.6]
    raw = load_pretest()  # La frontera reservada se aplica antes de cualquier construcción.
    assert int(raw.FECHA.max()) < 20230101
    frame = build_examples(raw)
    assert len(frame) == 2715
    assert (frame.index + pd.Timedelta(days=1) < pd.Timestamp("2023-01-01")).all()
    assert frame[FEATURES].columns.tolist() == FEATURES

    outer_rows, selection_rows, threshold_rows, predictions = [], [], [], []
    started = time.perf_counter()
    for year in years:
        train = frame.loc[frame.index.year < year]
        valid = frame.loc[frame.index.year == year]
        inner_train = frame.loc[frame.index.year < year - 1]
        calibration = frame.loc[frame.index.year == year - 1]
        assert len(train) and len(valid) and len(inner_train) and len(calibration)
        assert train.index.max() < valid.index.min()
        assert inner_train.index.max() < calibration.index.min() < valid.index.min()
        assert inner_train.y.nunique() == calibration.y.nunique() == valid.y.nunique() == 2
        assert len(train) == len(inner_train) + len(calibration)

        t0 = time.perf_counter()
        official = candidates()["logistica"]
        official.fit(train[FEATURES], train.y)
        p_official = official.predict_proba(valid[FEATURES])[:, 1]
        official_seconds = time.perf_counter() - t0
        t0 = time.perf_counter()
        inner = candidates()["logistica"]
        inner.fit(inner_train[FEATURES], inner_train.y)
        p_cal = inner.predict_proba(calibration[FEATURES])[:, 1]
        inner_seconds = time.perf_counter() - t0
        y_cal = calibration.y.to_numpy(dtype=int)
        cal_reference = metrics(y_cal, p_cal, 0.5)
        recall_floor = cal_reference["recall_helada"] - 0.02
        possible = []
        for threshold in thresholds:
            row = metrics(y_cal, p_cal, threshold)
            eligible = row["recall_helada"] >= recall_floor - 1e-12
            threshold_rows.append({"fold_anio": year, "calibration_emission_year": year - 1,
                                   "threshold": threshold, "eligible": eligible,
                                   "recall_floor": recall_floor, **row})
            if eligible:
                possible.append((threshold, row["balanced_accuracy"]))
        selected = max(possible, key=lambda item: (item[1], -abs(item[0] - 0.5), -item[0]))[0] if possible else 0.5
        assert selected in thresholds

        t0 = time.perf_counter()
        platt = LogisticRegression(C=1.0, max_iter=1000, random_state=42)
        platt.fit(logit(p_cal), y_cal)
        p_inner_outer = inner.predict_proba(valid[FEATURES])[:, 1]
        p_platt = platt.predict_proba(logit(p_inner_outer))[:, 1]
        platt_seconds = time.perf_counter() - t0
        y_outer = valid.y.to_numpy(dtype=int)
        for name, p, threshold, fit_seconds in [
            ("oficial_05", p_official, 0.5, official_seconds),
            ("umbral_temporal", p_official, selected, official_seconds + inner_seconds),
            ("platt_temporal", p_platt, 0.5, inner_seconds + platt_seconds),
        ]:
            outer_rows.append({"fold_anio": year, "modelo": name,
                               "n_outer_train": len(train), "n_inner_train": len(inner_train),
                               "n_calibration": len(calibration), "n_valid": len(valid),
                               "n_positive_valid": int(y_outer.sum()), "threshold": threshold,
                               "fit_seconds": fit_seconds, **metrics(y_outer, p, threshold)})
        selection_rows.append({"fold_anio": year, "inner_train_last_emission": str(inner_train.index.max().date()),
                               "calibration_first_emission": str(calibration.index.min().date()),
                               "calibration_last_emission": str(calibration.index.max().date()),
                               "outer_first_emission": str(valid.index.min().date()),
                               "n_inner_train": len(inner_train), "n_calibration": len(calibration),
                               "calibration_positive": int(y_cal.sum()),
                               "calibration_reference_recall": cal_reference["recall_helada"],
                               "calibration_recall_floor": recall_floor,
                               "selected_threshold": selected})
        for date, label, p0, pp in zip(valid.index, y_outer, p_official, p_platt):
            predictions.append({"fold_anio": year, "emission_date": str(date.date()),
                                "target_date": str((date + pd.Timedelta(days=1)).date()),
                                "y": int(label), "p_official": float(p0), "p_platt": float(pp),
                                "selected_threshold": selected})

    outer = pd.DataFrame(outer_rows)
    selection = pd.DataFrame(selection_rows)
    threshold_audit = pd.DataFrame(threshold_rows)
    predicted = pd.DataFrame(predictions)
    assert predicted.target_date.max() < "2023-01-01"
    reference = pd.read_csv(PROJECT / "reports" / "metrics" / "validacion_por_fold.csv")
    for year in years:
        actual = outer.loc[(outer.fold_anio == year) & (outer.modelo == "oficial_05")].iloc[0]
        old = reference.loc[(reference.fold_anio == year) & (reference.modelo == "logistica")].iloc[0]
        for field in ("balanced_accuracy", "recall_helada", "especificidad_no_helada", "brier", "tn", "fp", "fn", "tp"):
            assert abs(float(actual[field]) - float(old[field])) < 1e-10, f"Referencia oficial distinta: {year} {field}"

    OUT.mkdir(parents=True, exist_ok=True)
    files = {"outer_by_fold.csv": outer, "selection_by_fold.csv": selection,
             "threshold_grid_calibration.csv": threshold_audit, "outer_predictions.csv": predicted}
    for name, table in files.items():
        table.to_csv(OUT / name, index=False)
    means = outer.groupby("modelo")[["accuracy", "balanced_accuracy", "recall_helada",
                                      "especificidad_no_helada", "f1_helada", "f1_no_helada", "brier"]].mean()
    means.to_csv(OUT / "outer_summary.csv")
    official_rows = outer.loc[outer.modelo.eq("oficial_05")].set_index("fold_anio")
    threshold_rows_outer = outer.loc[outer.modelo.eq("umbral_temporal")].set_index("fold_anio")
    platt_rows = outer.loc[outer.modelo.eq("platt_temporal")].set_index("fold_anio")
    threshold_checks = {
        "ba_gain_at_least_0_01": float((threshold_rows_outer.balanced_accuracy - official_rows.balanced_accuracy).mean()) >= 0.01,
        "ba_wins_at_least_3": int((threshold_rows_outer.balanced_accuracy > official_rows.balanced_accuracy).sum()) >= 3,
        "mean_recall_loss_at_most_0_02": float((official_rows.recall_helada - threshold_rows_outer.recall_helada).mean()) <= 0.02,
        "worst_year_recall_loss_at_most_0_05": float((official_rows.recall_helada - threshold_rows_outer.recall_helada).max()) <= 0.05,
        "mean_specificity_loss_at_most_0_02": float((official_rows.especificidad_no_helada - threshold_rows_outer.especificidad_no_helada).mean()) <= 0.02,
        "mean_brier_increase_at_most_0_005": float((threshold_rows_outer.brier - official_rows.brier).mean()) <= 0.005,
    }
    platt_checks = {
        "brier_reduction_at_least_0_005": float((official_rows.brier - platt_rows.brier).mean()) >= 0.005,
        "brier_wins_at_least_3": int((platt_rows.brier < official_rows.brier).sum()) >= 3,
        "mean_ba_loss_at_most_0_01": float((official_rows.balanced_accuracy - platt_rows.balanced_accuracy).mean()) <= 0.01,
        "mean_recall_loss_at_most_0_02": float((official_rows.recall_helada - platt_rows.recall_helada).mean()) <= 0.02,
        "mean_specificity_loss_at_most_0_02": float((official_rows.especificidad_no_helada - platt_rows.especificidad_no_helada).mean()) <= 0.02,
    }
    result = {"protocol_version": config["protocol_version"], "n_pretest": len(frame),
              "n_outer_predictions": len(predicted), "outer_years": years,
              "official_reference_reproduced": True, "historical_test_used": False,
              "external_labels_used": False, "python": platform.python_version(),
              "pandas": pd.__version__, "sklearn": sklearn.__version__,
              "threshold_checks": threshold_checks, "threshold_success_pretest": all(threshold_checks.values()),
              "platt_checks": platt_checks, "platt_success_pretest": all(platt_checks.values()),
              "elapsed_seconds": time.perf_counter() - started}
    (OUT / "summary.json").write_text(json.dumps(result, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    names = [*files, "outer_summary.csv", "summary.json"]
    manifest = {"config_sha256": sha256(CONFIG), "script_sha256": sha256(Path(__file__)),
                "source_sha256": sha256(PROJECT / config["source"]),
                "outputs": {name: sha256(OUT / name) for name in names},
                "historical_test_used": False}
    (OUT / "manifest.json").write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(json.dumps({"selected_thresholds": selection.selected_threshold.tolist(),
                      "mean_metrics": means[["balanced_accuracy", "recall_helada",
                                             "especificidad_no_helada", "brier"]].to_dict("index"),
                      "n_outer": len(predicted)}, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
