"""Shared basin base (docs/shared-base-design.md): islands, build layout, upload plan."""

from __future__ import annotations

import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import base_build  # noqa: E402
import hydrobasins  # noqa: E402


def square(hid: int, pfaf: str, x0: float, y0: float, size: float = 1.0):
    ring = [[x0, y0], [x0 + size, y0], [x0 + size, y0 + size], [x0, y0 + size], [x0, y0]]
    return {"type": "Feature", "geometry": {"type": "Polygon", "coordinates": [ring]},
            "properties": {"hybas_id": hid, "pfaf_id": int(pfaf), "next_down": 0, "main_bas": hid, "sub_area": 1.0,
                           "up_area": 1.0, "order": 1}}


def ring(x0: float, y0: float, size: float):
    return [(x0, y0), (x0 + size, y0), (x0 + size, y0 + size), (x0, y0 + size), (x0, y0)]


class TestIslands(unittest.TestCase):
    def test_uncovered_in_file_order(self) -> None:
        rings = [ring(0, 0, 0.5),       # covered by a basin
                 ring(10, 10, 0.1),     # island, about 120 km2
                 ring(20, 20, 0.001),   # too small
                 ring(-100, 0, 40),     # continent-sized
                 ring(30, 30, 0.2)]     # island
        covered = lambda x, y: 0 <= x <= 1 and 0 <= y <= 1  # noqa: E731
        got = base_build.uncovered_islands(rings, covered, min_area_km2=1.0)
        self.assertEqual([idx for idx, _ in got], [1, 4])
        self.assertTrue(all(info["area_km2"] > 1 for _, info in got))

    def test_report(self) -> None:
        isl = [(0, {"ring": ring(0, 0, 0.01), "area_km2": 0.5}), (1, {"ring": ring(0, 0, 1), "area_km2": 50.0})]
        rep = base_build.island_report(isl)
        rows = {r["min_area_km2"]: r for r in rep["by_min_area"]}
        self.assertEqual(rows[0.1]["islands"], 2)
        self.assertEqual(rows[1.0]["islands"], 1)
        self.assertEqual(rows[1.0]["outline_points"], 5)


class TestBuild(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        t = Path(self.tmp.name)
        l6 = [square(1060000001, "111111", 0, 0), square(1060000002, "111112", 1, 0)]
        l8 = [square(1080000001, "11111101", 0, 0, 0.5), square(1080000002, "11111102", 0.5, 0, 0.5),
              square(1080000003, "11111201", 1, 0)]
        l3 = [square(1030000001, "111", 0, 0, 2)]
        self.hb = {}
        for lvl, feats in ((3, l3), (6, l6), (8, l8)):
            z = t / f"hybas_xx_lev{lvl:02d}_v1c.zip"
            hydrobasins.write_shapefile_zip(feats, z, z.stem)
            self.hb[lvl] = [z]
        lm = {"type": "FeatureCollection", "features": [
            {"type": "Feature", "properties": {}, "geometry": {"type": "Polygon", "coordinates": [[list(p) for p in ring(5, 5, 0.1)]]}},
            {"type": "Feature", "properties": {}, "geometry": {"type": "Polygon", "coordinates": [[list(p) for p in ring(0.2, 0.2, 0.1)]]}},
        ]}
        self.landmask = t / "land.geojson"
        self.landmask.write_text(json.dumps(lm))
        self.out = t / "out"

    def tearDown(self) -> None:
        self.tmp.cleanup()

    def test_islands_only(self) -> None:
        res = base_build.build_base(self.hb, "test-base", self.out, landmask=self.landmask, islands_only=True)
        self.assertEqual(res["report"]["candidates"], 1)
        self.assertFalse((self.out / "base" / "test-base").exists())

    def test_build_and_plan(self) -> None:
        res = base_build.build_base(self.hb, "test-base", self.out, landmask=self.landmask, island_min_km2=1.0)
        d = self.out / "base" / "test-base"
        man = json.loads((d / "base_manifest.json").read_text())
        self.assertEqual(man["schema"], base_build.SCHEMA)
        self.assertEqual(man["islands"]["count"], 1)
        self.assertEqual(res["islands"], 1)
        # every level, islands included at every level
        self.assertEqual(man["levels"]["06"]["basins"], 3)
        self.assertEqual(man["levels"]["08"]["basins"], 4)
        self.assertEqual(man["levels"]["03"]["basins"], 2)
        self.assertTrue(man["levels"]["06"]["primary"])
        self.assertEqual(man["levels"]["06"]["shards_template"], "/base/test-base/basins_l06/{hybas_id}.json")
        self.assertEqual(man["levels"]["08"]["shard_grouping"], "parent_level_06")
        # the island is number 1 and its level 8 stand-in groups under the level 6 one
        self.assertTrue((d / "basins_l06" / "1990600001.json").exists())
        self.assertTrue((d / "basins_l08" / "1990600001.json").exists())
        grouped = json.loads((d / "basins_l08" / "1060000001.json").read_text())
        self.assertEqual(sorted(grouped["basins"]), ["1080000001", "1080000002"])
        for p in man["levels"]["06"]["pmtiles"]:
            self.assertTrue(p["path"].startswith("/base/test-base/basins_l06"))
        self.assertTrue(json.loads((d / "islands.json").read_text())["islands"][0]["num"] == 1)
        # immutable
        with self.assertRaises(FileExistsError):
            base_build.build_base(self.hb, "test-base", self.out)
        plan = base_build.build_base_upload_plan(self.out, "test-base")
        self.assertEqual(plan[-1]["key"], "base/test-base/base_manifest.json")
        self.assertTrue(all(i["key"].startswith("base/test-base/") for i in plan))
        self.assertEqual(len({i["key"] for i in plan}), len(plan))
        self.assertEqual(base_build.publish_base(self.out, "test-base", "b", dry_run=True)["objects"], len(plan))

    def test_bad_id(self) -> None:
        with self.assertRaises(ValueError):
            base_build.build_base(self.hb, "Bad/Id", self.out)


if __name__ == "__main__":
    unittest.main()
