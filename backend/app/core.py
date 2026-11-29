"""Configuración y carga controlada del artefacto entrenado."""
from __future__ import annotations

import hashlib
import json
import os
from pathlib import Path
from urllib.parse import urlsplit

import joblib
import numpy as np

from heladas_imata.config import FEATURES, PROJECT, source_path
from heladas_imata.ridge_v2 import RIDGE_FEATURES


def _read_verified_pipeline(path: Path, metadata_path: Path, digest_key: str):
    """Carga un artefacto local solo después de verificar su identidad SHA-256."""
    if not path.is_file() or not metadata_path.is_file():
        raise FileNotFoundError("Falta el modelo o sus metadatos")
    metadata = json.loads(metadata_path.read_text(encoding="utf-8"))
    if hashlib.sha256(path.read_bytes()).hexdigest() != metadata.get(digest_key):
        raise ValueError("SHA-256 del pipeline no coincide con sus metadatos")
    return joblib.load(path), metadata  # Solo ruta local fija, jamás entrada del usuario.


class ModelService:
    def __init__(self, model_path: Path | None = None, metadata_path: Path | None = None):
        self.path = model_path or PROJECT / "models" / "logistica_imata_v1.joblib"
        self.metadata_path = metadata_path or PROJECT / "models" / "logistica_imata_v1.json"
        self.pipeline = None
        self.metadata = None
        self.error = None

    def load(self):
        try:
            pipeline, metadata = _read_verified_pipeline(self.path, self.metadata_path, "model_sha256")
            if metadata.get("features_ordered") != FEATURES or metadata.get("decision_threshold") != 0.5:
                raise ValueError("Contrato de características o umbral incompatible")
            if list(pipeline.named_steps) != ["imputer", "scale", "model"]:
                raise ValueError("Pipeline incompleto")
            if (pipeline.named_steps["imputer"].n_features_in_ != 12 or
                    pipeline.named_steps["scale"].n_features_in_ != 12 or
                    pipeline.named_steps["model"].coef_.shape != (1, 12)):
                raise ValueError("Dimensión del pipeline incompatible")
            for step in ("imputer", "scale", "model"):
                names = getattr(pipeline.named_steps[step], "feature_names_in_", None)
                if names is not None and list(names) != FEATURES:
                    raise ValueError(f"Orden de características incompatible en {step}")
            if not np.array_equal(pipeline.named_steps["model"].classes_, [0, 1]):
                raise ValueError("Clases del modelo incompatibles")
            self.pipeline, self.metadata, self.error = pipeline, metadata, None
        except Exception as exc:  # Artefacto ausente, corrupto o incompatible: API degradada.
            self.pipeline, self.metadata, self.error = None, None, str(exc)
        return self


class RidgeModelService:
    """Carga el Ridge experimental desde el catálogo de inferencia compartido."""
    def __init__(self, model_path: Path | None = None, metadata_path: Path | None = None):
        self.path = model_path or PROJECT / "models" / "ridge_imata_v2_exp1.joblib"
        self.metadata_path = metadata_path or PROJECT / "models" / "ridge_imata_v2_exp1.json"
        self.pipeline = None
        self.metadata = None
        self.error = None

    def load(self):
        try:
            pipeline, metadata = _read_verified_pipeline(self.path, self.metadata_path, "joblib_sha256")
            if metadata.get("features_ordered") != RIDGE_FEATURES or list(pipeline.named_steps) != ["imputer", "scale", "model"]:
                raise ValueError("Contrato de características Ridge incompatible")
            for step in ("imputer", "scale", "model"):
                component = pipeline.named_steps[step]
                if getattr(component, "n_features_in_", None) != len(RIDGE_FEATURES):
                    raise ValueError(f"Dimensión Ridge incompatible en {step}")
                names = getattr(component, "feature_names_in_", None)
                if names is not None and list(names) != RIDGE_FEATURES:
                    raise ValueError(f"Orden Ridge incompatible en {step}")
            if np.asarray(pipeline.named_steps["model"].coef_).size != len(RIDGE_FEATURES):
                raise ValueError("Coeficientes Ridge incompatibles")
            self.pipeline, self.metadata, self.error = pipeline, metadata, None
        except Exception as exc:
            self.pipeline, self.metadata, self.error = None, None, str(exc)
        return self


def data_available() -> bool:
    return source_path().is_file()


def allowed_origins() -> list[str]:
    origins = [x.strip().rstrip("/") for x in os.getenv(
        "IMATA_CORS_ORIGINS", "http://localhost:5173").split(",") if x.strip()]
    for origin in origins:
        parsed = urlsplit(origin)
        if (parsed.scheme not in ("http", "https") or not parsed.netloc or
                parsed.path or parsed.query or parsed.fragment or "*" in origin):
            raise ValueError("IMATA_CORS_ORIGINS exige orígenes HTTP(S) concretos, sin comodines ni rutas")
    return origins
