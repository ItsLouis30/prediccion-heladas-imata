"""ÚNICA apertura autorizada del test final 2023-01-01..2024-06-30.

Ejecutar desde notebook 07. Crea un registro exclusivo antes de leer etiquetas
reservadas y rechaza ejecuciones posteriores. Los parámetros son los congelados.
"""
from __future__ import annotations

import hashlib
import json
import platform
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

PROJECT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(PROJECT / "src"))

import joblib
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import sklearn

from heladas_imata.config import FEATURES, load_config, source_path
from heladas_imata.data import load_pretest
from heladas_imata.evaluation import metrics
from heladas_imata.features import build_examples
from heladas_imata.final import TEST_START, TEST_END, build_test_frame
from heladas_imata.models import baseline_probabilities, candidates

METRICS = PROJECT / "reports" / "metrics"
FIGURES = PROJECT / "reports" / "figures"
MODELS = PROJECT / "models"
OPENING = METRICS / "test_apertura.json"
NAMES = ["persistencia", "mayoria", "climatologia_mensual",
         "logistica", "arbol", "random_forest"]


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as file:
        for block in iter(lambda: file.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def preflight() -> tuple[dict, Path]:
    cfg = load_config()
    assert cfg["test_start"] == "2023-01-01"
    assert cfg["validation_years"] == [2019, 2020, 2021, 2022]
    assert cfg["seed"] == 42 and cfg["decision_threshold"] == 0.5
    assert cfg["minimum_valid_temperature_hours_per_day"] == 20
    assert cfg["frost_celsius_threshold_inclusive"] == 0.0
    assert cfg["seasonal_prior_strength"] == 20
    assert cfg["tree_max_depth"] == 4 and cfg["tree_min_samples_leaf"] == 30
    assert cfg["forest_estimators"] == 200 and cfg["forest_min_samples_leaf"] == 10
    assert len(FEATURES) == 12
    forbidden = [OPENING, METRICS / "test_final.csv", METRICS / "test_predicciones.csv",
                 MODELS / "logistica_imata_v1.joblib"]
    if any(path.exists() for path in forbidden):
        raise RuntimeError("El test o el modelo definitivo ya tienen artefactos: no repetir la evaluación")
    source = source_path(cfg)
    if not source.is_file():
        raise FileNotFoundError(source)
    integrity = json.loads((PROJECT / "configs" / "integridad.json").read_text(encoding="utf-8"))
    validation = METRICS / "validacion_por_fold.csv"
    if sha256(validation) != integrity["validation_sha256"]:
        raise AssertionError("Las 24 filas pretest ya no coinciden con la versión congelada")
    if sha256(PROJECT / "configs" / "experimento.json") != integrity["config_sha256"]:
        raise AssertionError("Cambió la configuración metodológica congelada")
    return cfg, source


def load_reserved_window(source: Path) -> pd.DataFrame:
    columns = ["ESTACION", "FECHA", "HORA", "TEMP", "HR", "PP"]
    pieces = []
    for chunk in pd.read_csv(source, usecols=columns, chunksize=50000, low_memory=False):
        selected = chunk.loc[(chunk.ESTACION == "IMATA") &
                             chunk.FECHA.between(20221224, 20240630)]
        if not selected.empty:
            pieces.append(selected)
    if not pieces:
        raise ValueError("No se encontró la ventana reservada de Imata")
    raw = pd.concat(pieces, ignore_index=True)
    if raw.duplicated(["FECHA", "HORA"]).any():
        raise ValueError("Horas duplicadas en la ventana final")
    hour = raw.HORA // 10000
    minute = raw.HORA % 10000 // 100
    second = raw.HORA % 100
    if not (hour.between(0, 23) & minute.eq(0) & second.eq(0)).all():
        raise ValueError("HORA inválida en la ventana final")
    return raw


def report_rows(train: pd.DataFrame, test: pd.DataFrame, probabilities: dict) -> tuple[pd.DataFrame, pd.DataFrame]:
    y = test.y.to_numpy(dtype=int)
    results, predictions = [], pd.DataFrame({
        "emission_date": test.index.strftime("%Y-%m-%d"),
        "target_date": test.target_date.dt.strftime("%Y-%m-%d").to_numpy(),
        "y": y, "target_min_c": test.target_min_c.to_numpy(),
        "n_temp_t": test.n_temp_t.to_numpy(),
        "n_temp_target": test.n_temp_target.to_numpy(),
        "tmin_t": test.tmin_t.to_numpy(),
    })
    predictions["season"] = np.where(test.target_date.dt.month.isin([5, 6, 7, 8, 9]),
                                     "mayo-septiembre", "octubre-abril")
    for name in NAMES:
        p = np.asarray(probabilities[name], dtype=float)
        if len(p) != len(test) or not np.isfinite(p).all() or not ((0 <= p) & (p <= 1)).all():
            raise AssertionError(f"Probabilidad inválida en {name}")
        predictions[f"p_{name}"] = p
        predictions[f"pred_{name}"] = (p >= 0.5).astype(int)
        results.append({"modelo": name, "n_train": len(train), "n_test": len(test),
                        "positivos_test": int(y.sum()), "negativos_test": int((y == 0).sum()),
                        **metrics(y, p)})
    return pd.DataFrame(results), predictions


def secondary_tables(pred: pd.DataFrame, coverage: pd.DataFrame) -> None:
    complete = pred.loc[(pred.n_temp_t == 24) & (pred.n_temp_target == 24)]
    rows24 = []
    for name in NAMES:
        if not complete.empty and complete.y.nunique() == 2:
            rows24.append({"modelo": name, "n": len(complete), "positivos": int(complete.y.sum()),
                           "negativos": int((complete.y == 0).sum()),
                           **metrics(complete.y.to_numpy(), complete[f"p_{name}"].to_numpy())})
    pd.DataFrame(rows24).to_csv(METRICS / "test_24horas.csv", index=False)

    seasonal = []
    for season, part in pred.groupby("season"):
        for name in NAMES:
            if part.y.nunique() == 2:
                seasonal.append({"temporada": season, "modelo": name, "n": len(part),
                                 "positivos": int(part.y.sum()), "negativos": int((part.y == 0).sum()),
                                 **metrics(part.y.to_numpy(), part[f"p_{name}"].to_numpy())})
    pd.DataFrame(seasonal).to_csv(METRICS / "test_temporadas.csv", index=False)

    errors = pred.loc[pred.pred_logistica.ne(pred.y)].copy()
    errors["tipo"] = np.where(errors.pred_logistica.eq(1), "falso_positivo", "falso_negativo")
    errors.to_csv(METRICS / "test_errores_logistica.csv", index=False)

    calibration = pred[["y", "p_logistica"]].copy()
    calibration["bin"] = pd.cut(calibration.p_logistica, np.linspace(0, 1, 11), include_lowest=True)
    bins = calibration.groupby("bin", observed=False).agg(
        n=("y", "size"), probabilidad_media=("p_logistica", "mean"),
        frecuencia_helada=("y", "mean")).reset_index()
    bins["bin"] = bins["bin"].astype(str)
    bins.to_csv(METRICS / "test_calibracion.csv", index=False)

    coverage = coverage.copy()
    coverage["target_date"] = coverage.target_date.dt.strftime("%Y-%m-%d")
    coverage["emission_date"] = coverage.emission_date.dt.strftime("%Y-%m-%d")
    coverage.to_csv(METRICS / "test_cobertura.csv", index=False)


def figures(results: pd.DataFrame, pred: pd.DataFrame) -> None:
    plt.style.use("seaborn-v0_8-whitegrid")
    row = results.set_index("modelo").loc["logistica"]
    matrix = np.array([[row.tn, row.fp], [row.fn, row.tp]], dtype=int)
    fig, ax = plt.subplots(figsize=(5, 4.5))
    ax.imshow(matrix, cmap="Blues")
    for (i, j), value in np.ndenumerate(matrix):
        ax.text(j, i, str(value), ha="center", va="center",
                color="white" if value > matrix.max() / 2 else "black")
    ax.set(xticks=[0, 1], yticks=[0, 1], xticklabels=["No helada", "Helada"],
           yticklabels=["No helada", "Helada"], xlabel="Predicción", ylabel="Observación",
           title="Logística: matriz de confusión del test")
    fig.tight_layout(); fig.savefig(FIGURES / "test_confusion_logistica.png", dpi=160); plt.close(fig)

    fig, axes = plt.subplots(1, 2, figsize=(11, 4.5))
    results.set_index("modelo").balanced_accuracy.plot.bar(ax=axes[0], color="#315d85")
    axes[0].set(xlabel="Método", ylabel="Balanced accuracy", title="Test: clasificación", ylim=(0, 1))
    results.set_index("modelo").brier.plot.bar(ax=axes[1], color="#56768e")
    axes[1].set(xlabel="Método", ylabel="Brier (menor es mejor)", title="Test: probabilidades")
    fig.tight_layout(); fig.savefig(FIGURES / "test_modelos_baselines.png", dpi=160); plt.close(fig)

    bins = pd.read_csv(METRICS / "test_calibracion.csv").dropna(subset=["probabilidad_media", "frecuencia_helada"])
    fig, ax = plt.subplots(figsize=(5, 5))
    ax.plot([0, 1], [0, 1], "--", color="gray", label="Ideal")
    ax.plot(bins.probabilidad_media, bins.frecuencia_helada, marker="o", color="#315d85",
            label="Logística")
    for _, item in bins.iterrows():
        ax.annotate(str(int(item.n)), (item.probabilidad_media, item.frecuencia_helada),
                    xytext=(4, 4), textcoords="offset points", fontsize=7)
    ax.set(xlabel="Probabilidad media predicha", ylabel="Frecuencia observada",
           title="Calibración en test (n por intervalo)", xlim=(0, 1), ylim=(0, 1))
    ax.legend(); fig.tight_layout(); fig.savefig(FIGURES / "test_calibracion_logistica.png", dpi=160); plt.close(fig)

    by_season = pred.groupby("season").agg(n=("y", "size"), heladas=("y", "sum"))
    fig, ax = plt.subplots(figsize=(6, 4))
    (by_season.heladas / by_season.n).plot.bar(ax=ax, color="#315d85")
    ax.set(xlabel="Temporada del objetivo", ylabel="Fracción observada de heladas",
           title="Test: clases por temporada", ylim=(0, 1))
    fig.tight_layout(); fig.savefig(FIGURES / "test_temporadas_clases.png", dpi=160); plt.close(fig)


def main() -> None:
    METRICS.mkdir(parents=True, exist_ok=True)
    FIGURES.mkdir(parents=True, exist_ok=True)
    MODELS.mkdir(parents=True, exist_ok=True)
    cfg, source = preflight()

    # Entrenamiento definitivo sobre pares con objetivo anterior al test.
    train = build_examples(load_pretest())
    if len(train) != 2715 or train[FEATURES].columns.tolist() != FEATURES:
        raise AssertionError("El entrenamiento ya no reproduce los 2715 ejemplos y 12 X congelados")
    if not (train.index + pd.Timedelta(days=1) < TEST_START).all():
        raise AssertionError("El entrenamiento incluye objetivos reservados")
    fitted = {}
    for name, model in candidates().items():
        model.fit(train[FEATURES], train.y)
        fitted[name] = model
    logistic = fitted["logistica"]
    if list(logistic.named_steps) != ["imputer", "scale", "model"]:
        raise AssertionError("Pipeline logístico incompleto")
    model_file = MODELS / "logistica_imata_v1.joblib"
    joblib.dump(logistic, model_file)
    reloaded = joblib.load(model_file)
    if not np.allclose(logistic.predict_proba(train[FEATURES].head(5)),
                       reloaded.predict_proba(train[FEATURES].head(5)), atol=0, rtol=0):
        raise AssertionError("El joblib no reprodujo probabilidades de entrenamiento")

    opening = {"opened_at_peru": datetime.now(timezone(timedelta(hours=-5))).isoformat(),
               "authorization": "Fase 2 autorizada expresamente por el usuario",
               "test_target_start": str(TEST_START.date()), "test_target_end": str(TEST_END.date()),
               "n_train": len(train), "config_sha256": sha256(PROJECT / "configs" / "experimento.json"),
               "source_sha256": sha256(source), "model_sha256": sha256(model_file),
               "evaluator_sha256": sha256(Path(__file__)), "single_use": True}
    # Esta creación exclusiva es la frontera irreversible antes de leer etiquetas.
    with OPENING.open("x", encoding="utf-8") as file:
        json.dump(opening, file, indent=2, ensure_ascii=False)

    raw_window = load_reserved_window(source)
    test, coverage = build_test_frame(raw_window)
    if test.empty or test.y.nunique() != 2:
        raise ValueError("El test no tiene ejemplos o ambas clases")
    if not (test.target_date.between(TEST_START, TEST_END)).all():
        raise AssertionError("Test fuera de intervalo")
    if not train.index.intersection(test.index).empty and train.index.max() >= test.index.min():
        # Solo se permite t=2022-12-31 en test, nunca en entrenamiento.
        raise AssertionError("Solapamiento de ejemplos train/test")
    probabilities = baseline_probabilities(train, test)
    for name, model in fitted.items():
        probabilities[name] = model.predict_proba(test[FEATURES])[:, 1]
    results, predictions = report_rows(train, test, probabilities)
    results.to_csv(METRICS / "test_final.csv", index=False)
    predictions.to_csv(METRICS / "test_predicciones.csv", index=False)
    secondary_tables(predictions, coverage)
    figures(results, predictions)

    units = {name: ("°C" if name.startswith(("tmin", "tmax", "tmean")) else
                    "%" if name.startswith("rh") else
                    "mm/día" if name == "rain_t" else "adimensional") for name in FEATURES}
    metadata = {
        "model_version": "1.0.0", "model_file": model_file.name,
        "model_sha256": sha256(model_file), "source_sha256": opening["source_sha256"],
        "train_source_dates": ["2015-01-01", "2022-12-31"],
        "train_target_dates": [str((train.index.min() + pd.Timedelta(days=1)).date()),
                               str((train.index.max() + pd.Timedelta(days=1)).date())],
        "test_target_dates": [str(TEST_START.date()), str(TEST_END.date())],
        "n_train": len(train), "n_test": len(test),
        "features_ordered": FEATURES, "feature_units": units,
        "decision_threshold": cfg["decision_threshold"],
        "eligibility": "fechas consecutivas t y t+1 con >=20 TEMP horarias válidas cada una",
        "label": "1 si mínima de lecturas TEMP horarias observadas en t+1 <=0 °C",
        "pipeline_steps": list(logistic.named_steps),
        "versions": {"python": platform.python_version(), "numpy": np.__version__,
                     "pandas": pd.__version__, "scikit_learn": sklearn.__version__,
                     "matplotlib": matplotlib.__version__, "joblib": joblib.__version__},
        "test_metrics_logistica": results.set_index("modelo").loc["logistica"].to_dict(),
        "scope": "evaluación retrospectiva en Imata; siguiente FECHA del CSV SENAMHI",
        "limitations": ["zona horaria del producto no confirmada",
                        "latencia de publicación no confirmada",
                        "mínima horaria observada, no mínima continua",
                        "métricas condicionadas a cobertura >=20 horas en ambos días",
                        "sin inferencia sobre daños agrícolas ni alerta operativa"],
    }
    (MODELS / "logistica_imata_v1.json").write_text(
        json.dumps(metadata, indent=2, ensure_ascii=False, default=str), encoding="utf-8")
    print(results.to_string(index=False))
    print(f"Train={len(train)}; test={len(test)}; excluidos={int((~coverage.eligible).sum())}; apertura única registrada")


if __name__ == "__main__":
    main()
