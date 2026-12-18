"""2026-12-18: USGS modelled stream temperatures onto HydroRIVERS lines (stream temperature roadmap step 2)."""
import io
import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import streamtemp_rivers as sr  # noqa: E402


def line(coords, **props):
    return json.dumps({"type": "Feature", "properties": props, "geometry": {"type": "LineString", "coordinates": coords}})


class StreamTempRiversTest(unittest.TestCase):
    def test_densify(self):
        pts = sr.densify([[-100.0, 40.0], [-100.0, 40.01]], step_km=0.25)  # about 1.1 km
        self.assertGreaterEqual(len(pts), 5)

    def test_join(self):
        with tempfile.TemporaryDirectory() as d:
            gf = Path(d) / "gf.geojsonl"
            # a Geospatial Fabric reach along 40.00 N, and one with no temperature
            gf.write_text(line([[-100.0, 40.0], [-99.9, 40.0]], nsegment_v1_1=42288.0) + "\n"
                          + line([[-101.0, 41.0], [-100.9, 41.0]], nsegment_v1_1=7) + "\n", encoding="utf-8")
            tp = Path(d) / "t.csv"
            tp.write_text("site_id,tmin,tmax,cls\n42288,3.1,24.6,g\n", encoding="utf-8")
            rivers = "\n".join([
                line([[-99.99, 40.001], [-99.97, 40.001], [-99.95, 40.001], [-99.93, 40.001]], DIS_AV_CMS=12),   # along it
                line([[-99.96, 40.001], [-99.96, 40.02], [-99.96, 40.04], [-99.96, 40.06]], DIS_AV_CMS=0.2),     # tributary
                line([[10.0, 50.0], [10.1, 50.0], [10.2, 50.0]], DIS_AV_CMS=5),                                   # Europe
                line([[-100.95, 41.0], [-100.94, 41.0], [-100.93, 41.0]], DIS_AV_CMS=3),                          # no temperature
            ]) + "\n"
            out = io.StringIO()
            sr.cmd_join(gf, tp, None, io.StringIO(rivers), out)
        got = [json.loads(l)["properties"] for l in out.getvalue().splitlines()]
        self.assertEqual(len(got), 4)
        self.assertEqual((got[0]["wt_min"], got[0]["wt_max"], got[0]["wt_cls"]), (3.1, 24.6, "g"))
        for p in got[1:]:
            self.assertNotIn("wt_max", p)

    def test_wrong_id_field(self):
        with tempfile.TemporaryDirectory() as d:
            gf = Path(d) / "gf.geojsonl"
            gf.write_text(line([[-100.0, 40.0], [-99.9, 40.0]], other=1) + "\n", encoding="utf-8")
            tp = Path(d) / "t.csv"
            tp.write_text("site_id,tmin,tmax,cls\n1,3,20,\n", encoding="utf-8")
            with self.assertRaises(SystemExit):
                sr.cmd_join(gf, tp, None, io.StringIO(""), io.StringIO())


if __name__ == "__main__":
    unittest.main()
