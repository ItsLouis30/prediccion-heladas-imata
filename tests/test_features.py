"""Pruebas con datos ficticios, nunca con el test final reservado."""
import unittest

import numpy as np
import pandas as pd

from heladas_imata.config import FEATURES
from heladas_imata.features import aggregate_daily, build_examples


class FeatureTests(unittest.TestCase):
    def make_raw(self):
        rows = []
        for day in range(1, 11):
            for hour in range(24):
                rows.append({"ESTACION": "IMATA", "FECHA": int(f"202201{day:02d}"),
                             "HORA": hour * 10000, "TEMP": float(day) + hour / 100,
                             "HR": 40.0 + day, "PP": 1.0 if hour == 0 else 0.0})
        return pd.DataFrame(rows)

    def test_feature_order_and_exact_lags(self):
        data = self.make_raw()
        examples = build_examples(data)
        self.assertEqual(examples[FEATURES].columns.tolist(), FEATURES)
        row = examples.loc[pd.Timestamp("2022-01-08")]
        self.assertEqual(row.tmin_lag1, 7)
        self.assertEqual(row.tmin_lag2, 6)
        self.assertEqual(row.tmin_lag7, 1)
        self.assertEqual(row.tmin_mean3, 7)
        self.assertEqual(row.rh_lag1, 47)
        self.assertEqual(row.rain_t, 1)
        self.assertAlmostEqual(row.day_sin, np.sin(2 * np.pi * 8 / 365.25))

    def test_future_change_only_changes_label(self):
        data = self.make_raw()
        before = build_examples(data)
        data.loc[(data.FECHA == 20220109) & (data.HORA == 60000), "TEMP"] = -5.0
        after = build_examples(data)
        date = pd.Timestamp("2022-01-08")
        pd.testing.assert_series_equal(before.loc[date, FEATURES], after.loc[date, FEATURES])
        self.assertEqual(before.loc[date, "y"], 0)
        self.assertEqual(after.loc[date, "y"], 1)

    def test_incomplete_day_excludes_pairs(self):
        data = self.make_raw()
        data.loc[(data.FECHA == 20220105) & (data.HORA < 60000), "TEMP"] = np.nan
        examples = build_examples(data)
        self.assertNotIn(pd.Timestamp("2022-01-04"), examples.index)
        self.assertNotIn(pd.Timestamp("2022-01-05"), examples.index)

    def test_test_guard(self):
        data = self.make_raw()
        data.loc[data.FECHA == 20220110, "FECHA"] = 20230101
        with self.assertRaisesRegex(ValueError, "test"):
            aggregate_daily(data)


if __name__ == "__main__":
    unittest.main()
