#!/usr/bin/env python3
"""Stage 16 part 3: coastal snapping (measure the distance of records outside every basin; optional tolerance)."""
from __future__ import annotations

import sys
import tempfile
import unittest
from pathlib import Path

PIPELINE_DIR = Path(__file__).resolve().parents[1]
if str(PIPELINE_DIR) not in sys.path:
    sys.path.insert(0, str(PIPELINE_DIR))
TESTS_DIR = Path(__file__).resolve().parent
if str(TESTS_DIR) not in sys.path:
    sys.path.insert(0, str(TESTS_DIR))

import basin_levels  # noqa: E402
import coastal  # noqa: E402
import hydrobasins  # noqa: E402
import ingest_gbif_download as ingest  # noqa: E402
from test_ingest_and_benchmark import SAMPLE, FakeGbif, make_simple_csv_zip  # noqa: E402


def square(hid: int, x0: float, y0: float, size: float = 1.0):
    ring = [[x0, y0], [x0 + size, y0], [x0 + size, y0 + size], [x0, y0 + size], [x0, y0]]
    return {"type": "Feature", "geometry": {"type": "Polygon", "coordinates": [ring]},
            "properties": {"hybas_id": hid, "pfaf_id": hid, "next_down": 0, "main_bas": hid, "sub_area": 1.0,
                           "up_area": 1.0, "order": 1}}


class TestNearestBasins(unittest.TestCase):
    def setUp(self) -> None:
        self.feats = [square(1, 0.0, 0.0), square(2, 1.0, 0.0)]  # two 1° squares at the equator

    def test_distances(self) -> None:
        pts = [(-0.01, 0.5), (2.05, 0.5), (0.5, -0.1), (5.0, 5.0)]
        near = coastal.nearest_basins(self.feats, pts, radius_km=50)
        self.assertEqual(near[0][0], 0)
        self.assertAlmostEqual(near[0][1], 1.113, places=2)  # 0.01° of longitude at the equator
        self.assertEqual(near[1][0], 1)
        self.assertAlmostEqual(near[1][1], 5.57, places=1)
        self.assertAlmostEqual(near[2][1], 11.06, places=1)  # 0.1° of latitude
        self.assertIsNone(near[3])  # beyond the radius
        self.assertEqual(coastal.nearest_basins(self.feats, []), [])

    def test_corner_and_latitude(self) -> None:
        near = coastal.nearest_basins(self.feats, [(-0.01, -0.01)], radius_km=10)
        self.assertAlmostEqual(near[0][1], 1.57, places=1)  # diagonal to the corner
        north = [square(3, 10.0, 60.0)]
        n = coastal.nearest_basins(north, [(9.98, 60.5)], radius_km=10)
        self.assertAlmostEqual(n[0][1], 0.02 * 111.32 * 0.5, places=1)  # cos(60°) shrinks longitude

    def test_histogram(self) -> None:
        h = coastal.histogram([0.05, 0.1, 0.3, 4, 49, None, 80])
        self.assertEqual(h["<=0.1"], 2)
        self.assertEqual(h["<=0.5"], 1)
        self.assertEqual(h["<=5"], 1)
        self.assertEqual(h["<=50"], 1)
        self.assertEqual(h[">50"], 2)
        self.assertEqual(sum(h.values()), 7)
        cum = coastal.cumulative(h)
        self.assertEqual(cum["<=0.1"], 2)
        self.assertEqual(cum["<=50"], 5)
        self.assertNotIn(">50", cum)

    def test_extra_level_snap(self) -> None:
        rows = [(0.5, 0.5, 11, "A a", "F", "", 2020), (-0.02, 0.5, 12, "B b", "F", "", 2021),
                (-1.0, 0.5, 13, "C c", "F", "", 2022)]
        off = basin_levels.aggregate_level(self.feats, rows, 6, {}, ["EN"])
        self.assertEqual((off["assigned"], off["snapped"]), (1, 0))
        on = basin_levels.aggregate_level(self.feats, rows, 6, {}, ["EN"], snap_km=5)
        self.assertEqual((on["assigned"], on["snapped"]), (2, 1))
        self.assertEqual(on["agg"][0]["n"], 2)
        self.assertIn(12, on["agg"][0]["species"])


class TestIngestSnapping(unittest.TestCase):
    """The fixture's three Pacific records lie about 185 km off the nearest sample basin."""

    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.tmp_path = Path(self.tmp.name)
        zip_path = self.tmp_path / "fixture.zip"
        info = make_simple_csv_zip(zip_path)
        self.demo_rows = info["rows"]
        fake = FakeGbif(zip_path.read_bytes(), info["iucn"])
        self.client = ingest.GbifClient(urlopen=fake, user="u", password="p")
        feats = hydrobasins.load_hydrobasins(SAMPLE / "hydrobasins_l6.geojson")
        self.hb_zip = self.tmp_path / "hydrobasins" / "hybas_na_lev06_v1c.zip"
        hydrobasins.write_shapefile_zip(feats, self.hb_zip, "hybas_na_lev06_v1c")
        query = ingest.load_query(PIPELINE_DIR / "queries" / "pilot_willamette.json")
        ingest.request_download(self.client, query, max_records=1000)
        self.gbif_dir = ingest.fetch_download(self.client, "0099999-261119000000001", self.tmp_path / "work",
                                              poll_seconds=0, sleep=lambda s: None)

    def tearDown(self) -> None:
        self.tmp.cleanup()

    def _build(self, version: str, **kw):
        return ingest.build_release_from_download(self.gbif_dir, self.hb_zip, version, self.tmp_path / "r2",
                                                  client=None, basin_zooms=(0, 6),
                                                  occurrence_zooms=(0, 6, 8), **kw)

    def test_measured_but_not_snapped_by_default(self) -> None:
        m = self._build("v0.2.0-measure")
        c = m["counts"]
        self.assertEqual(c["unassigned_occurrences"], 3)
        self.assertEqual(c["snapped_occurrences"], 0)
        self.assertEqual(c["coastal_snap_km"], 0)
        self.assertEqual(c["outside_basin_distance_km"][">50"], 3)
        self.assertEqual(c["outside_basin_within_km"]["<=50"], 0)
        self.assertEqual(c["occurrences"], self.demo_rows)

    def test_snapping_assigns_within_tolerance(self) -> None:
        m = self._build("v0.2.0-snap", coastal_snap_km=200)
        c = m["counts"]
        self.assertEqual(c["unassigned_occurrences"], 0)
        self.assertEqual(c["snapped_occurrences"], 3)
        self.assertEqual(c["occurrences"], self.demo_rows + 3)
        self.assertIn("snap_m", m["layers"]["occurrence_point_fields"])
        too_small = self._build("v0.2.0-snap-small", coastal_snap_km=100)
        self.assertEqual(too_small["counts"]["snapped_occurrences"], 0)
        self.assertEqual(too_small["counts"]["unassigned_occurrences"], 3)


if __name__ == "__main__":
    unittest.main()
