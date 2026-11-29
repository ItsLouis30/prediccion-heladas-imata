import json
import unittest
from types import SimpleNamespace

import numpy as np
import pandas as pd

from backend.app.core import RidgeModelService
from backend.app.schemas import MultimodelOOFOut
from backend.app.services import read_oof_multimodel
from heladas_imata.ridge_v2 import RIDGE_FEATURES, ridge_contributions


class MultimodelV2Tests(unittest.TestCase):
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
