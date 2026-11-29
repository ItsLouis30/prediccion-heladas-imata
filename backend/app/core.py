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


class ModelService:
    def __init__(self, model_path: Path | None = None, metadata_path: Path | None = None):
        self.path = model_path or PROJECT / "models" / "logistica_imata_v1.joblib"
        self.metadata_path = metadata_path or PROJECT / "models" / "logistica_imata_v1.json"
        self.pipeline = None
        self.metadata = None
        self.error = None

    def load(self):
        try:
            if not self.path.is_file() or not self.metadata_path.is_file():
                raise FileNotFoundError("Falta el modelo o sus metadatos")
            metadata = json.loads(self.metadata_path.read_text(encoding="utf-8"))
            digest = hashlib.sha256(self.path.read_bytes()).hexdigest()
            if digest != metadata.get("model_sha256"):
                raise ValueError("SHA-256 del modelo no coincide con los metadatos")
            if metadata.get("features_ordered") != FEATURES or metadata.get("decision_threshold") != 0.5:
                raise ValueError("Contrato de características o umbral incompatible")
            pipeline = joblib.load(self.path)  # Ruta local confiable, jamás proviene de una petición.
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
    """Carga aislada del pipeline experimental; nunca modifica el oficial."""
    def __init__(self):
        self.path = PROJECT / "reports" / "experiments" / "multimodel_v2" / "models" / "ridge_imata_v2_exp1.joblib"
        self.metadata_path = PROJECT / "reports" / "experiments" / "multimodel_v2" / "models" / "ridge_imata_v2_exp1.json"
        self.pipeline = None
        self.metadata = None
        self.error = None

    def load(self):
        try:
            import joblib
            if not self.path.is_file() or not self.metadata_path.is_file():
                raise FileNotFoundError("Falta el pipeline Ridge experimental o sus metadatos")
            metadata = json.loads(self.metadata_path.read_text(encoding="utf-8"))
            if hashlib.sha256(self.path.read_bytes()).hexdigest() != metadata.get("joblib_sha256"):
                raise ValueError("SHA-256 del pipeline Ridge no coincide con sus metadatos")
            pipeline = joblib.load(self.path)
            if metadata.get("features_ordered") != RIDGE_FEATURES or pipeline.named_steps["imputer"].n_features_in_ != len(RIDGE_FEATURES):
                raise ValueError("Contrato de características Ridge incompatible")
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
