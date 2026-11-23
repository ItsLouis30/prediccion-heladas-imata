"""Pruebas del constructor final con fechas inventadas; no leen el test real."""
import unittest

import pandas as pd

from heladas_imata.config import FEATURES
from heladas_imata.final import TEST_START, TEST_END, build_test_frame


class FinalFrameSyntheticTests(unittest.TestCase):
    def raw(self):
        rows = []
        for date in pd.date_range("2022-12-24", "2023-01-05"):
            for hour in range(24):
                rows.append({"ESTACION": "IMATA", "FECHA": int(date.strftime("%Y%m%d")),
                             "HORA": hour * 10000, "TEMP": 1.0 + hour / 100,
                             "HR": 60.0, "PP": 0.0})
        return pd.DataFrame(rows)

    def test_boundaries_and_future_is_only_label(self):
        raw = self.raw()
        frame, coverage = build_test_frame(raw)
        self.assertEqual(len(coverage), len(pd.date_range(TEST_START, TEST_END)))
        self.assertEqual(len(frame), 5)
        self.assertEqual(frame.target_date.min(), TEST_START)
        self.assertEqual(frame.target_date.max(), pd.Timestamp("2023-01-05"))
        date_t = pd.Timestamp("2023-01-01")
        before = frame.loc[date_t, FEATURES].copy()
        raw.loc[(raw.FECHA == 20230102) & (raw.HORA == 60000), "TEMP"] = -2.0
        changed, _ = build_test_frame(raw)
        pd.testing.assert_series_equal(before, changed.loc[date_t, FEATURES])
        self.assertEqual(frame.loc[date_t, "y"], 0)
        self.assertEqual(changed.loc[date_t, "y"], 1)

    def test_coverage_exclusion_and_calendar_lag(self):
        raw = self.raw()
        raw.loc[(raw.FECHA == 20230103) & (raw.HORA < 60000), "TEMP"] = None
        frame, coverage = build_test_frame(raw)
        self.assertFalse(coverage.loc[coverage.target_date == pd.Timestamp("2023-01-03"), "eligible"].iloc[0])
        self.assertFalse(coverage.loc[coverage.target_date == pd.Timestamp("2023-01-04"), "eligible"].iloc[0])
        self.assertNotIn(pd.Timestamp("2023-01-02"), frame.index)
        self.assertNotIn(pd.Timestamp("2023-01-03"), frame.index)


if __name__ == "__main__":
    unittest.main()
