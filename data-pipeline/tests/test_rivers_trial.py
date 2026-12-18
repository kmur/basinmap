"""2026-12-17: HydroRIVERS trial helpers (roadmap step 2)."""
import io
import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import rivers_trial  # noqa: E402
from pmtiles_writer import write_pmtiles  # noqa: E402


class RiversTrialTest(unittest.TestCase):
    def test_round(self):
        f = {"type": "Feature", "properties": {"DIS_AV_CMS": 1234.5, "ORD_STRA": 3.0, "tmp_dc_cmx": 254, "DIST_DN_KM": 12.6,
                                               "sgr_dk_rav": None},
             "geometry": {"type": "LineString", "coordinates": [[10.123456, 50.987654], [10.2, 51.0]]}}
        out = io.StringIO()
        rivers_trial.cmd_round(io.StringIO("\x1e" + json.dumps(f) + "\n\n"), out)
        g = json.loads(out.getvalue())
        self.assertEqual(g["properties"], {"DIS_AV_CMS": 1200.0, "ORD_STRA": 3, "tmp_dc_cmx": 25.4, "DIST_DN_KM": 13})
        self.assertEqual(g["geometry"]["coordinates"][0], [10.1235, 50.9877])

    def test_round_lakes(self):  # 2026-12-18: lakes trial
        f = {"type": "Feature", "properties": {"Lake_name": "Victoria", "Lake_area": 67166.7, "Depth_avg": 40.04,
                                               "Res_time": 8459.3, "Lake_type": 3, "Country": ""},
             "geometry": {"type": "Polygon", "coordinates": [[[33.123456, -1.123456], [33.2, -1.1], [33.1, -1.0], [33.123456, -1.123456]]]}}
        g = rivers_trial.round_feature(f, decimals=5)
        self.assertEqual(g["properties"], {"Lake_name": "Victoria", "Lake_area": 67000.0, "Depth_avg": 40.0,
                                           "Res_time": 8500.0, "Lake_type": 3})
        self.assertEqual(g["geometry"]["coordinates"][0][0], [33.12346, -1.12346])

    def test_report(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "t.pmtiles"
            write_pmtiles(p, {(0, 0, 0): b"x"}, {}, 0, 0,
                          [-180, -85, 180, 85], [0, 0])
            line = rivers_trial.report_line(p)
        self.assertIn("| t.pmtiles |", line)
        self.assertIn("1 tiles", line)


if __name__ == "__main__":
    unittest.main()
