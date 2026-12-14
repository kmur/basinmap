"""2026-12-14: maps built on the shared base (docs/shared-base-design.md, stage 1 step 2): only basins with records,
the base's island numbers, map-only islands numbered by their GSHHG ring, the network from the base."""

from __future__ import annotations

import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
sys.path.insert(0, str(Path(__file__).resolve().parent))

import base_build  # noqa: E402
import hydrobasins  # noqa: E402
import ingest_gbif_download as ingest  # noqa: E402
import landmask as lm  # noqa: E402
import test_stage16_landmask as t16  # noqa: E402  (as a module, so its tests are not collected twice)


class TestMapOnBase(t16.TestIngestOffshoreAndFossils):
    # the parent's own tests run in their own file
    test_offshore_records_left_out = test_record_drops_against_the_live_index = None  # type: ignore
    test_paleontology_left_out = test_island_basin = test_measured_on_land = None  # type: ignore
    test_land_limit_snaps_only_records_on_land = None  # type: ignore

    def setUp(self) -> None:
        super().setUp()
        # one more basin, a small one at the edge of the query area, with no records: the base has it, a map on the base leaves it out
        feats = hydrobasins.load_hydrobasins(self.hb_zip)
        ring = [[-121.6, 43.52], [-121.58, 43.52], [-121.58, 43.54], [-121.6, 43.54], [-121.6, 43.52]]
        extra = {"type": "Feature", "geometry": {"type": "Polygon", "coordinates": [ring]},
                 "properties": {"hybas_id": 7060000099, "pfaf_id": 789999, "next_down": 0, "main_bas": 7060000099,
                                "sub_area": 300.0, "up_area": 300.0, "order": 1}}
        hydrobasins.write_shapefile_zip(feats + [extra], self.hb_zip, "hybas_na_lev06_v1c")
    def _isle(self) -> Path:
        # an unmapped island around the fixture's three Pacific records (-125.9, 44.5), about 90 km²
        isle = self.tmp_path / "isle.geojson"
        ring = [[-125.95, 44.45], [-125.85, 44.45], [-125.85, 44.55], [-125.95, 44.55], [-125.95, 44.45]]
        isle.write_text(json.dumps({"type": "FeatureCollection", "features": [
            {"type": "Feature", "properties": {}, "geometry": {"type": "Polygon", "coordinates": [ring]}}]}))
        return isle

    def _base(self, isle: Path, min_km2: float, base_id: str) -> Path:
        base_build.build_base({6: [self.hb_zip]}, base_id, self.tmp_path / "bases", landmask=isle, island_min_km2=min_km2)
        return self.tmp_path / "bases" / "base" / base_id

    def test_only_basins_with_records(self) -> None:
        isle = self._isle()
        base_dir = self._base(isle, 1.0, "t-base-1")
        full = self._build("v0.9.0-full", landmask=isle, land_snap_km=2)
        thin = self._build("v0.9.0-thin", landmask=isle, land_snap_km=2, base_dir=base_dir)
        rel = self.tmp_path / "r2" / "releases"
        full_shards = {p.stem for p in (rel / "v0.9.0-full" / "basins").glob("*.json") if p.stem != "index"}
        thin_shards = {p.stem for p in (rel / "v0.9.0-thin" / "basins").glob("*.json") if p.stem != "index"}
        with_records = {s for s in full_shards
                        if json.loads((rel / "v0.9.0-full" / "basins" / f"{s}.json").read_text())["basin"]["occurrence_count"] > 0}
        self.assertEqual(thin_shards, with_records)
        self.assertLess(len(thin_shards), len(full_shards))
        self.assertEqual(thin["counts"]["basins"], len(with_records))
        self.assertEqual(thin["counts"]["occurrences"], full["counts"]["occurrences"])
        # the same numbers for every basin it keeps
        for s in thin_shards:
            a = json.loads((rel / "v0.9.0-full" / "basins" / f"{s}.json").read_text())
            b = json.loads((rel / "v0.9.0-thin" / "basins" / f"{s}.json").read_text())
            self.assertEqual(a["basin"]["occurrence_count"], b["basin"]["occurrence_count"], s)
            self.assertEqual(a["species"], b["species"], s)
        # the base's island number, the base's network, and the base named for the site
        self.assertIn("1990600001", thin_shards)
        layers = thin["layers"]
        self.assertEqual(layers["base"]["id"], "t-base-1")
        self.assertEqual(layers["base"]["manifest"], "/base/t-base-1/base_manifest.json")
        self.assertTrue(layers["base"]["records_only"])
        self.assertTrue(all(json.dumps(v).count("/base/t-base-1/") for v in layers["network"].values()))
        self.assertFalse(any((rel / "v0.9.0-thin").glob("network_l06*")))
        # the basins the map has, for the site to leave out of the base's drawing
        rb = json.loads((rel / "v0.9.0-thin" / "record_basins.json").read_text())
        self.assertEqual(set(rb["levels"]["06"]), thin_shards)
        self.assertEqual(layers["base"]["record_basins"]["path"], "/releases/v0.9.0-thin/record_basins.json")
        self.assertEqual(layers["base"]["record_basins"]["counts"]["06"], len(thin_shards))
        self.assertFalse((rel / "v0.9.0-full" / "record_basins.json").exists())

    def test_island_the_base_left_out(self) -> None:
        isle = self._isle()
        base_dir = self._base(isle, 500.0, "t-base-500")  # the 90 km² island is under the base's limit
        thin = self._build("v0.9.1-thin", landmask=isle, land_snap_km=2, base_dir=base_dir)
        shard = self.tmp_path / "r2" / "releases" / "v0.9.1-thin" / "basins" / "1906000000.json"
        self.assertTrue(shard.exists(), "numbered by its GSHHG ring (0), not as a base island")
        doc = json.loads(shard.read_text())
        self.assertEqual(doc["basin"]["occurrence_count"], 3)
        self.assertEqual(doc["basin"]["pfaf_id"], "090001")
        self.assertTrue(doc["basin"]["basin_name"].startswith("Island g0"))
        self.assertEqual(thin["counts"]["island_basins"], 1)

    def test_wrong_level_refused(self) -> None:
        base_dir = self._base(self._isle(), 1.0, "t-base-lv")
        man = json.loads((base_dir / "base_manifest.json").read_text())
        man["primary_level"] = 8
        (base_dir / "base_manifest.json").write_text(json.dumps(man))
        with self.assertRaises(ValueError):
            self._build("v0.9.2-thin", base_dir=base_dir)


class TestIslandIds(unittest.TestCase):
    def test_map_only_ids(self) -> None:
        self.assertEqual(ingest.island_ids(1, 6, ring_index=12345), ("1906012345", "090001"))
        self.assertEqual(ingest.island_ids(1, 8, ring_index=12345), ("1908012345", "09000100"))
        h6, p6 = ingest.island_ids(7, 6, ring_index=5)
        h8, p8 = ingest.island_ids(7, 8, ring_index=5)
        self.assertTrue(p8.startswith(p6))
        self.assertFalse(h6.startswith(ingest.ISLAND_ID_PREFIX), "never a base island id")
        self.assertEqual(ingest.island_ids(1, 6), ("1990600001", "000001"), "base islands unchanged")

    def test_ring_index_counts_every_ring(self) -> None:
        tiny = [(0, 0), (0, 0)]  # skipped, but counted
        sq = [(10.0, 10.0), (10.2, 10.0), (10.2, 10.2), (10.0, 10.2), (10.0, 10.0)]
        _, isl = lm.containing_islands([tiny, sq], [(10.1, 10.1)])
        self.assertEqual(isl[0]["ring_index"], 1)
        got = base_build.uncovered_islands([tiny, sq], lambda x, y: False, min_area_km2=1)
        self.assertEqual(got[0][0], 1, "the base counts rings the same way")


if __name__ == "__main__":
    unittest.main()
