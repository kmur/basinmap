"""2026-12-18: USGS modelled stream temperatures, one row per reach (stream temperature roadmap)."""
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import streamtemp  # noqa: E402


class StreamTempTest(unittest.TestCase):
    def test_choose_names(self):
        self.assertEqual(streamtemp.choose_names(["min_temp", "mean_temp", "max_temp"], ["mean"]),
                         ("min_temp", "max_temp", "mean"))
        self.assertEqual(streamtemp.choose_names(["tmin", "tmean", "tmax"], ["lower", "median", "upper"]),
                         ("tmin", "tmax", "median"))
        self.assertEqual(streamtemp.choose_names(["min", "max"], []), ("min", "max", None))
        with self.assertRaises(SystemExit):
            streamtemp.choose_names(["a", "b"], [])
        with self.assertRaises(SystemExit):
            streamtemp.choose_names(["min", "max"], ["q05", "q95"])

    def test_sql_min_max_range(self):
        # 2026-12-18 (owner): only the range: coldest month's mean daily minimum, warmest month's mean daily maximum
        sql, args = streamtemp.summary_sql("/x/**/*.parquet", "min_temp", "max_temp", "mean", 1991, 2021)
        self.assertIn("round(min(dmin), 1) AS tmin", sql)
        self.assertIn("round(max(dmax), 1) AS tmax", sql)
        self.assertIn("parameter = ?", sql)
        self.assertEqual(args, ["min_temp", "max_temp", 1991, 2021, "min_temp", "max_temp", "mean"])
        sql2, args2 = streamtemp.summary_sql("/x/**/*.parquet", "min", "max", None, 2000, 2010)
        self.assertNotIn("parameter", sql2)
        self.assertEqual(args2, ["min", "max", 2000, 2010, "min", "max"])
        self.assertEqual(streamtemp.CLASS_LETTER["groundwater"], "g")

    def test_classes(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "reach_metadata.csv"
            p.write_text("site_id,n_obs,test_holdout,train_compare,bonus_test_holdout,classification_final\n"
                         "26581,4,FALSE,FALSE,FALSE,reservoir\n", encoding="utf-8")
            self.assertEqual(streamtemp.read_classes(p), {"26581": "reservoir"})
            self.assertEqual(streamtemp.read_classes(Path(d) / "none.csv"), {})


if __name__ == "__main__":
    unittest.main()
