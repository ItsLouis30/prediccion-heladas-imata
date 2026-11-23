"""Modelos y baselines congelados del piloto CL1."""
from __future__ import annotations

import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.tree import DecisionTreeClassifier

from .config import load_config


def candidates() -> dict:
    c = load_config()
    return {
        "logistica": Pipeline([("imputer", SimpleImputer(strategy="median", add_indicator=False)),
                               ("scale", StandardScaler()),
                               ("model", LogisticRegression(max_iter=1000, random_state=c["seed"]))]),
        "arbol": Pipeline([("imputer", SimpleImputer(strategy="median")),
                            ("model", DecisionTreeClassifier(max_depth=c["tree_max_depth"],
                                                               min_samples_leaf=c["tree_min_samples_leaf"],
                                                               random_state=c["seed"]))]),
        "random_forest": Pipeline([("imputer", SimpleImputer(strategy="median")),
                                    ("model", RandomForestClassifier(n_estimators=c["forest_estimators"],
                                                                       min_samples_leaf=c["forest_min_samples_leaf"],
                                                                       n_jobs=1, random_state=c["seed"]))]),
    }


def baseline_probabilities(train: pd.DataFrame, valid: pd.DataFrame) -> dict:
    c = load_config()
    overall = float(train.y.mean())
    counts = train.groupby("month").y.agg(["sum", "count"])
    strength = c["seasonal_prior_strength"]
    monthly = (counts["sum"] + strength * overall) / (counts["count"] + strength)
    return {
        "persistencia": valid.persist.to_numpy(dtype=float),
        "mayoria": np.full(len(valid), overall),
        "climatologia_mensual": valid.month.map(monthly).fillna(overall).to_numpy(dtype=float),
    }
