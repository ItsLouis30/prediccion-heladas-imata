import json
import hashlib
import unittest
from types import SimpleNamespace

import numpy as np
import pandas as pd

from backend.app.core import ModelService, RidgeModelService
from backend.app.schemas import MultimodelOOFOut
from backend.app.services import read_oof_multimodel
from heladas_imata.ridge_v2 import RIDGE_FEATURES, ridge_contributions
from heladas_imata.config import PROJECT


class MultimodelV2Tests(unittest.TestCase):
    def test_inference_artifacts_are_centralized_and_verified(self):
        for service, hash_key in ((ModelService(), "model_sha256"),
                                  (RidgeModelService(), "joblib_sha256")):
            self.assertEqual(service.path.parent, PROJECT / "models")
            self.assertEqual(service.metadata_path.parent, PROJECT / "models")
            digest = hashlib.sha256(service.path.read_bytes()).hexdigest()
            self.assertEqual(digest, json.loads(service.metadata_path.read_text(encoding="utf-8"))[hash_key])
            self.assertIsNotNone(service.load().pipeline, service.error)
        former = PROJECT / "reports" / "experiments" / "multimodel_v2" / "models"
        self.assertFalse((former / "ridge_imata_v2_exp1.joblib").exists())
        self.assertFalse((former / "ridge_imata_v2_exp1.json").exists())

    def test_ridge_artifact_contract_and_reconstruction(self):
        service = RidgeModelService().load()
        self.assertIsNotNone(service.pipeline)
        self.assertEqual(service.metadata["features_ordered"], RIDGE_FEATURES)
        frame = pd.DataFrame([[0.0] * len(RIDGE_FEATURES)], columns=RIDGE_FEATURES)
        row = ridge_contributions(service.pipeline, frame)[0]
        self.assertLess(row["numerical_difference_c"], 1e-10)

    def test_oof_contract_without_test_access(self):
        total, rows = read_oof_multimodel(0, 2)
        self.assertGreater(total, 0)
        payload = MultimodelOOFOut(source="x", scope="pretest", total=total, offset=0, limit=2, items=rows)
        self.assertEqual(len(payload.items), 2)
        self.assertLessEqual(max(item.target_date.year for item in payload.items), 2022)


if __name__ == "__main__":
    unittest.main()
