"""Descomposición matemática del artefacto definitivo, sin etiquetas del test."""
import unittest

import numpy as np
import pandas as pd

from heladas_imata.config import FEATURES
from heladas_imata.explainability import global_explanation, local_explanation
from backend.app.core import ModelService


class XaiTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.service = ModelService().load()
        assert cls.service.pipeline is not None

    def sample(self, missing=False):
        values = [-3, 8, 1, 65, 0, -2, -1, -4, -2, 70, 0.5, -0.8]
        if missing:
            values[7] = np.nan
        return pd.DataFrame([values], columns=FEATURES)

    def test_exact_local_decomposition_and_imputation(self):
        pipeline = self.service.pipeline
        for frame in (self.sample(), self.sample(missing=True)):
            result = local_explanation(pipeline, frame)
            self.assertEqual([x["name"] for x in result["features"]], FEATURES)
            self.assertAlmostEqual(result["intercept_log_odds"] + sum(x["contribution_log_odds"] for x in result["features"]), result["total_log_odds"], places=12)
            self.assertAlmostEqual(result["pipeline_probability"], float(pipeline.predict_proba(frame)[0, 1]), places=12)
            self.assertLessEqual(result["numerical_difference"], 1e-12)
            self.assertEqual(int(result["pipeline_probability"] >= 0.5), int(pipeline.predict_proba(frame)[0, 1] >= 0.5))
            for row in result["features"]:
                self.assertAlmostEqual(row["contribution_log_odds"], row["coefficient"] * row["transformed_value"])
                expected_direction = "favorece_helada" if row["contribution_log_odds"] > 0 else "desfavorece_helada" if row["contribution_log_odds"] < 0 else "neutra"
                self.assertEqual(row["direction"], expected_direction)
        self.assertEqual(local_explanation(pipeline, self.sample(missing=True))["imputed_features"], ["tmin_lag7"])

    def test_global_coefficients_match_local_and_order(self):
        pipeline = self.service.pipeline
        result = global_explanation(pipeline, self.service.metadata["feature_units"])
        self.assertEqual(len(result["features"]), 12)
        self.assertEqual([x["name"] for x in result["features"]],
                         sorted(FEATURES, key=lambda name: abs(pipeline.named_steps["model"].coef_[0, FEATURES.index(name)]), reverse=True))
        local = {x["name"]: x for x in local_explanation(pipeline, self.sample())["features"]}
        for row in result["features"]:
            self.assertAlmostEqual(row["coefficient_standardized"], local[row["name"]]["coefficient"])
            self.assertAlmostEqual(row["odds_ratio_per_training_sd"], np.exp(row["coefficient_standardized"]))

    def test_rejects_wrong_order(self):
        with self.assertRaises(ValueError):
            local_explanation(self.service.pipeline, self.sample()[list(reversed(FEATURES))])
