"""USGS HUC-8 cross-reference (huc.py, 2026-12-13)."""
import io
import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import huc  # noqa: E402


def square(x0, y0, x1, y1):
    return {"type": "Polygon", "coordinates": [[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]]}


def unit(code, name, geom, states="AL"):
    return {"type": "Feature", "properties": {"huc8": code, "name": name, "states": states, "areasqkm": 1234.5}, "geometry": geom}


class HucTest(unittest.TestCase):
    def setUp(self):
        # two HUC-8s side by side: x 0..1 and 1..2; a basin x 0.4..2.0 is 1/4 in the first, 3/4 in the second
        self.units = [unit("03150105", "Upper Coosa", square(0, 0, 1, 1)), unit("03150104", "Etowah", square(1, 0, 2, 1))]

    def test_shares_from_sample_points(self):
        basins = [{"properties": {"hybas_id": "7060001"}, "geometry": square(0.5, 0, 2.0, 1)},
                  {"properties": {"hybas_id": "7060002"}, "geometry": square(10, 10, 11, 11)},   # far away: skipped
                  {"properties": {"hybas_id": "7060003"}, "geometry": square(1.9, 0.5, 2.5, 0.6)}]  # mostly outside the US
        rows = huc.crosswalk(basins, self.units, n=400, log=lambda *_: None)
        self.assertEqual(set(rows), {"7060001", "7060003"})
        a = dict(rows["7060001"])
        self.assertAlmostEqual(a["03150104"], 67, delta=3)
        self.assertAlmostEqual(a["03150105"], 33, delta=3)
        self.assertEqual(rows["7060001"][0][0], "03150104", "largest share first")
        self.assertEqual(rows["7060003"][0][0], "03150104")
        self.assertLess(rows["7060003"][0][1], 30, "shares are of the whole basin, not only its US part")

    def test_small_shares_dropped_unless_alone(self):
        self.assertEqual(huc.shares(["A"] * 97 + ["B"] * 3, 100), [["A", 97]])
        self.assertEqual(huc.shares(["B"] * 2 + [None] * 98, 100), [["B", 2]])
        self.assertEqual(huc.shares([None] * 5, 5), [])
        self.assertEqual(len(huc.shares(list("ABCDEF") * 10, 60)), huc.MAX_UNITS)

    def test_tiny_basin_gets_a_point(self):
        self.assertGreaterEqual(len(huc.sample_points(square(0.5, 0.5, 0.5001, 0.5001), 150)), 1)

    def test_units_doc_and_cli(self):
        with tempfile.TemporaryDirectory() as d:
            src = Path(d) / "huc8.geojson"
            src.write_text(json.dumps({"type": "FeatureCollection", "retrieved": "2026-12-13",
                                       "features": self.units + [unit("123", "bad code", square(0, 0, 1, 1))]}))
            out = Path(d) / "units.json"
            self.assertEqual(huc.main(["units", "--units", str(src), "--out", str(out)]), 0)
            doc = json.loads(out.read_text())
            self.assertEqual(doc["schema"], huc.UNITS_SCHEMA)
            self.assertEqual(list(doc["units"]), ["03150104", "03150105"])
            self.assertEqual(doc["units"]["03150105"][:2], ["Upper Coosa", "AL"])
            self.assertEqual(doc["units"]["03150105"][2], [0, 0, 1, 1])
            self.assertIn("public domain", doc["source"]["licence"])

    def test_fetch_pages(self):
        pages = [{"features": [unit(f"0315010{i}", "x", square(0, 0, 1, 1)) for i in range(2)], "properties": {"exceededTransferLimit": True}},
                 {"features": [unit("03150109", "y", square(0, 0, 1, 1))]}]
        calls = []

        class Resp(io.BytesIO):
            def __enter__(self): return self
            def __exit__(self, *a): return False

        def opener(url, timeout=0):
            calls.append(url)
            return Resp(json.dumps(pages[len(calls) - 1]).encode())

        with tempfile.TemporaryDirectory() as d:
            out = Path(d) / "u.geojson"
            n = huc.fetch_units(out, page=2, opener=opener, pause=0, log=lambda *_: None)
            self.assertEqual(n, 3)
            self.assertIn("resultOffset=2", calls[1])
            self.assertIn("maxAllowableOffset", calls[0])


    def test_fetch_halves_pages_after_timeouts(self):
        calls = []

        class Resp(io.BytesIO):
            def __enter__(self): return self
            def __exit__(self, *a): return False

        def opener(url, timeout=0):
            calls.append(url)
            if "resultRecordCount=4" in url:
                raise OSError("HTTP Error 504: Gateway Time-out")
            off = int(url.split("resultOffset=")[1].split("&")[0])
            feats = [unit(f"0315{off + i:04d}", "x", square(0, 0, 1, 1)) for i in range(2)] if off < 4 else []
            return Resp(json.dumps({"features": feats, "properties": {"exceededTransferLimit": off < 2}}).encode())

        with tempfile.TemporaryDirectory() as d:
            n = huc.fetch_units(Path(d) / "u.geojson", page=4, opener=opener, pause=0, log=lambda *_: None, attempts=2, min_page=2)
            self.assertEqual(n, 4)
            self.assertTrue(any("resultRecordCount=2" in c and "resultOffset=2" in c for c in calls))


class SharedCatalogTest(unittest.TestCase):
    """2026-12-13: releases/datasets.json "shared" entries survive menu changes (publish_release.py)."""

    def test_shared_kept_and_set(self):
        import publish_release as pr
        cat = {"schema": "basinmap-datasets/1", "datasets": [{"id": "default", "title": "Main", "default": True}]}
        cat = pr.set_catalog_shared(cat, "huc8", {"path": "/releases/huc8/", "levels": [6, 8]})
        self.assertEqual(cat["shared"]["huc8"]["levels"], [6, 8])
        cat2 = pr.update_dataset_catalog(cat, "cichlidae", "Cichlids", "v0.1.0", now="2026-12-13T00:00:00Z")
        self.assertEqual(cat2["shared"], cat["shared"], "adding a map keeps shared files")
        cat3 = pr.remove_dataset_from_catalog(cat2, "cichlidae")
        self.assertEqual(cat3["shared"], cat["shared"], "retiring a map keeps shared files")
        self.assertNotIn("shared", pr.set_catalog_shared(cat3, "huc8", None))
        self.assertNotIn("shared", pr.update_dataset_catalog(None, "default", "Main", "v1"), "no empty block")
        with self.assertRaises(ValueError):
            pr.set_catalog_shared(cat, "../x", {})


class HucTilesTest(unittest.TestCase):
    def test_tiles_archive(self):
        import pmtiles_writer as pw
        units = [unit("03150105", "Upper Coosa", square(-86, 33, -85, 34)), unit("03150104", "Etowah", square(-85, 33, -84, 34))]
        with tempfile.TemporaryDirectory() as d:
            out = Path(d) / "huc8.pmtiles"
            stats = huc.build_tiles(units, out, 3, 5)
            self.assertGreater(stats["num_addressed_tiles"], 0)
            info = pw.inspect_pmtiles(out)
            self.assertEqual((info["header"]["min_zoom"], info["header"]["max_zoom"]), (3, 5))
            props = [f["properties"] for t in info["tiles"].values() for f in t["huc8"]["features"]]
            self.assertIn({"huc8": "03150105", "name": "Upper Coosa"}, props)
            self.assertEqual(info["metadata"]["vector_layers"][0]["id"], "huc8")


if __name__ == "__main__":
    unittest.main()
