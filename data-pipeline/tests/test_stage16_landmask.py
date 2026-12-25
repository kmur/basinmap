#!/usr/bin/env python3
"""Stage 16 part 3b: a finer coastline for the coastal rule (land vs sea outside every basin)."""
from __future__ import annotations

import json
import math
import random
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

import hydrobasins  # noqa: E402
import ingest_gbif_download as ingest  # noqa: E402
import landmask as lm  # noqa: E402
from test_ingest_and_benchmark import SAMPLE, FakeGbif, make_simple_csv_zip  # noqa: E402

ISLAND = [(0.0, 0.0), (2.0, 0.0), (2.0, 1.0), (0.0, 1.0), (0.0, 0.0)]
LAKE = [(0.5, 0.25), (0.5, 0.75), (1.0, 0.75), (1.0, 0.25), (0.5, 0.25)]
TRIANGLE = [(3.0, 0.0), (3.5, 0.9), (2.6, 0.95), (3.0, 0.0)]


def brute(rings, x, y):
    inside = False
    for r in rings:
        for (x1, y1), (x2, y2) in zip(r, r[1:]):
            if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
                inside = not inside
    return inside


class TestLandMask(unittest.TestCase):
    def test_island_lake_and_neighbours(self) -> None:
        rings = [ISLAND, LAKE, TRIANGLE]
        pts = [(0.25, 0.5), (0.75, 0.5), (1.5, 0.5), (2.5, 0.5), (3.05, 0.5), (-1.0, 0.5), (1.999, 0.999)]
        self.assertEqual(lm.land_flags(rings, pts), [True, False, True, False, True, False, True])

    def test_agrees_with_brute_force(self) -> None:
        rng = random.Random(7)
        rings = [ISLAND, LAKE, TRIANGLE]
        pts = [(rng.uniform(-0.5, 4.0), rng.uniform(-0.5, 1.5)) for _ in range(2000)]
        slow = [brute(rings, x, y) for x, y in pts]
        for cell in (0.1, 0.37, 0.25, 1.0):  # (counts, not lists: a long list diff is very slow to print)
            fast = lm.land_flags(rings, pts, cell=cell)
            self.assertEqual(sum(a != b for a, b in zip(fast, slow)), 0, f"grid {cell}")
        self.assertEqual(lm.land_flags(rings, []), [])

    def test_readers(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            feats = [{"type": "Feature", "properties": {"hybas_id": 1, "next_down": 0, "main_bas": 1, "sub_area": 1, "up_area": 1, "pfaf_id": 1},
                      "geometry": {"type": "Polygon", "coordinates": [[list(p) for p in ISLAND], [list(p) for p in LAKE]]}}]
            zpath = Path(tmp) / "land.zip"
            hydrobasins.write_shapefile_zip(feats, zpath, "GSHHS_h_L1")
            rings = list(lm.rings_from_path(zpath))
            self.assertEqual(len(rings), 2)
            self.assertEqual(lm.land_flags(rings, [(0.25, 0.5), (0.75, 0.5)]), [True, False])
            self.assertEqual(len(list(lm.rings_from_path(zpath, "missing/GSHHS_h_L1.shp"))), 2, "member found by file name")
            gj = Path(tmp) / "land.geojson"
            gj.write_text(json.dumps({"type": "FeatureCollection", "features": feats}))
            self.assertEqual(len(list(lm.rings_from_path(gj))), 2)


class TestIngestLandRule(unittest.TestCase):
    """The fixture's three Pacific records, ~185 km off the sample basins, treated as on land by a test mask."""

    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.tmp_path = Path(self.tmp.name)
        zip_path = self.tmp_path / "fixture.zip"
        info = make_simple_csv_zip(zip_path)
        self.demo_rows = info["rows"]
        self.client = ingest.GbifClient(urlopen=FakeGbif(zip_path.read_bytes(), info["iucn"]), user="u", password="p")
        feats = hydrobasins.load_hydrobasins(SAMPLE / "hydrobasins_l6.geojson")
        self.hb_zip = self.tmp_path / "hydrobasins" / "hybas_na_lev06_v1c.zip"
        hydrobasins.write_shapefile_zip(feats, self.hb_zip, "hybas_na_lev06_v1c")
        query = ingest.load_query(PIPELINE_DIR / "queries" / "pilot_willamette.json")
        ingest.request_download(self.client, query, max_records=1000)
        self.gbif_dir = ingest.fetch_download(self.client, "0099999-261119000000001", self.tmp_path / "work",
                                              poll_seconds=0, sleep=lambda s: None)
        self.mask = self.tmp_path / "land.geojson"
        land = [[-127.0, 43.0], [-121.0, 43.0], [-121.0, 47.0], [-127.0, 47.0], [-127.0, 43.0]]
        self.mask.write_text(json.dumps({"type": "FeatureCollection", "features": [
            {"type": "Feature", "properties": {}, "geometry": {"type": "Polygon", "coordinates": [land]}}]}))

    def tearDown(self) -> None:
        self.tmp.cleanup()

    def _build(self, version, **kw):
        return ingest.build_release_from_download(self.gbif_dir, self.hb_zip, version, self.tmp_path / "r2", client=None,
                                                  basin_zooms=(0, 6), occurrence_zooms=(0, 6, 8), **kw)

    def test_measured_on_land(self) -> None:
        c = self._build("v0.2.0-land", landmask=self.mask)["counts"]
        self.assertEqual((c["outside_basin_on_land"], c["outside_basin_at_sea"]), (3, 0))
        self.assertEqual(c["outside_basin_on_land_within_km"]["<=50"], 0)
        self.assertEqual(c["unassigned_occurrences"], 3)

    def test_land_limit_snaps_only_records_on_land(self) -> None:
        m = self._build("v0.2.0-landsnap", landmask=self.mask, land_snap_km=200, coastal_snap_km=1)
        self.assertEqual(m["counts"]["snapped_occurrences"], 3)
        self.assertEqual(m["provenance"]["landmask"]["on_land"], 3)
        self.assertIn("Wessel", m["provenance"]["landmask"]["citation"])
        sea = self.tmp_path / "sea.geojson"
        sea.write_text(json.dumps({"type": "FeatureCollection", "features": []}))
        m2 = self._build("v0.2.0-seasnap", landmask=sea, land_snap_km=200, coastal_snap_km=1)
        self.assertEqual((m2["counts"]["snapped_occurrences"], m2["counts"]["outside_basin_at_sea"]), (0, 3),
                         "at sea the small sea limit applies")



class TestShoreDistance(unittest.TestCase):
    """2026-12-11: distance to the shore for records at sea (those beyond 1 km are left out)."""

    def test_near_and_far(self) -> None:
        rings = [ISLAND]
        km_per_deg = 110.574
        pts = [(1.0, -0.005), (1.0, -0.02), (2.004, 0.5), (0.5, 0.5)]
        flags, dist = lm.land_and_shore(rings, pts, shore_km=1.0)
        self.assertEqual(flags, [False, False, False, True])
        self.assertAlmostEqual(dist[0], 0.005 * km_per_deg, places=3)
        self.assertIsNone(dist[1], "2.2 km out: beyond the limit")
        self.assertAlmostEqual(dist[2], 0.004 * 111.320, places=3)
        self.assertIsNone(dist[3], "on land: no shore distance")
        self.assertEqual(lm.land_and_shore(rings, [], shore_km=1.0), ([], []))

    def test_edge_in_the_neighbouring_cell(self) -> None:
        # The point's 0.1 degree cell holds no coastline; the island edge lies 0.55 km away in the next cell.
        flags, dist = lm.land_and_shore([ISLAND], [(1.05, -0.005)], shore_km=1.0, cell=0.1)
        self.assertEqual(flags, [False])
        self.assertIsNotNone(dist[0])
        flags, dist = lm.land_and_shore([ISLAND], [(0.95, 1.004)], shore_km=1.0, cell=0.1)
        self.assertAlmostEqual(dist[0], 0.004 * 110.574, places=3)

    def test_agrees_with_brute_force(self) -> None:
        rng = random.Random(11)
        rings = [ISLAND, LAKE, TRIANGLE]
        pts = [(rng.uniform(-0.05, 3.6), rng.uniform(-0.05, 1.05)) for _ in range(3000)]
        flags, dist = lm.land_and_shore(rings, pts, shore_km=1.0)
        bad = 0
        for (x, y), f, d in zip(pts, flags, dist):
            if f:
                continue
            kx = 111.320 * __import__("math").cos(__import__("math").radians(y))
            best = min(lm._segment_km(x, y, ax, ay, bx, by, kx, 110.574)
                       for r in rings for (ax, ay), (bx, by) in zip(r, r[1:]))
            want = best if best <= 1.0 else None
            if (d is None) != (want is None) or (d is not None and abs(d - want) > 1e-9):
                bad += 1
        self.assertEqual(bad, 0)
        self.assertGreater(sum(1 for f, d in zip(flags, dist) if not f and d is not None), 50, "some near-shore points")


class TestIngestOffshoreAndFossils(TestIngestLandRule):
    """The fixture's three records at -125.9, 44.5 (Pacific) with test shorelines near and far."""

    def _build(self, version, **kw):  # as the release builds run: records outside basins kept in the tiles
        return super()._build(version, keep_unassigned=True, **kw)

    def _shore(self, name, west_edge):
        path = self.tmp_path / name
        land = [[west_edge, 43.0], [-121.0, 43.0], [-121.0, 47.0], [west_edge, 47.0], [west_edge, 43.0]]
        path.write_text(json.dumps({"type": "FeatureCollection", "features": [
            {"type": "Feature", "properties": {}, "geometry": {"type": "Polygon", "coordinates": [land]}}]}))
        return path

    def test_offshore_records_left_out(self) -> None:
        sea = self.tmp_path / "sea.geojson"
        sea.write_text(json.dumps({"type": "FeatureCollection", "features": []}))
        base = self._build("v0.3.0-base")["counts"]
        far = self._build("v0.3.0-far", landmask=sea)
        c = far["counts"]
        self.assertEqual((c["dropped_offshore"], c["offshore_max_km"]), (3, 1.0))
        self.assertEqual(c["occurrences"], base["occurrences"] - 3)
        self.assertEqual(c["unassigned_occurrences"], 0)
        self.assertEqual(far["provenance"]["landmask"]["dropped_offshore"], 3)
        self.assertEqual(sum(n for _, n in c["dropped_offshore_species"]), 3)
        self.assertEqual(sum(n for _, n in c["dropped_offshore_countries"]), 3)
        self.assertEqual(sum(n for _, n in c["dropped_offshore_squares"]), 3)
        # 2026-12-11: a wider limit reaches past the neighbouring grid cell (0.1 degree): shore 18 km east at 44.5 N,
        # two cells away.
        east = -125.9 + 18 / (111.320 * math.cos(math.radians(44.5)))
        wide = self._build("v0.3.0-wide", landmask=self._shore("wide.geojson", east), offshore_max_km=20)["counts"]
        self.assertEqual(wide["dropped_offshore"], 0)
        narrow = self._build("v0.3.0-narrow", landmask=self._shore("narrow.geojson", east), offshore_max_km=15)["counts"]
        self.assertEqual(narrow["dropped_offshore"], 3)
        # The shore 0.5 km east of the records (0.0063 degrees at 44.5 N): they stay, unassigned, not moved.
        near = self._build("v0.3.0-near", landmask=self._shore("near.geojson", -125.9 + 0.0063),
                           coastal_snap_km=0, land_snap_km=2)["counts"]
        self.assertEqual((near["dropped_offshore"], near["unassigned_occurrences"], near["snapped_occurrences"]), (0, 3, 0))
        self.assertEqual(near["occurrences"], base["occurrences"])
        # 0 turns the rule off; without a land mask nothing is left out.
        self.assertEqual(self._build("v0.3.0-off", landmask=sea, offshore_max_km=0)["counts"]["dropped_offshore"], 0)
        self.assertNotIn("dropped_offshore", base)

    def test_record_drops_against_the_live_index(self) -> None:
        """2026-12-11: the build compares its species counts with the live release's species index."""
        prev = self.tmp_path / "prev_species_index.json"
        prev.write_text(json.dumps({"species": [{"key": "no-such-species", "name": "Vanished", "family": "X",
                                                  "occurrence_count": 500}]}))
        m = self._build("v0.3.0-drops", previous_species_counts=prev, previous_counts_version="v0.2.9")
        self.assertEqual(m["record_drops"]["listed"], [["Vanished", "X", 500, 0]])
        self.assertEqual(m["record_drops"]["previous_version"], "v0.2.9")
        written = json.loads((self.tmp_path / "r2" / "releases" / "v0.3.0-drops" / "release_manifest.json").read_text())
        self.assertEqual(written["record_drops"]["flagged"], 1)
        self.assertNotIn("record_drops", self._build("v0.3.0-nodrops"))

    def test_paleontology_left_out(self) -> None:
        import exclusions
        key = "82b1d700-f762-11e1-a439-00145eb45e9a"  # a fixture dataset with 24 records, made a fossil collection
        base = self._build("v0.3.0-nofossil")["counts"]
        self.assertEqual(base["excluded_fossil"], 0)
        exclusions.PALEO_DATASETS[key] = "test fossils"
        try:
            c = self._build("v0.3.0-fossil")["counts"]
        finally:
            del exclusions.PALEO_DATASETS[key]
        self.assertEqual(c["excluded_fossil"], 24)
        self.assertEqual(c["occurrences"], base["occurrences"] - 24)
        self.assertTrue(exclusions.is_paleontology({"basisOfRecord": "FOSSIL_SPECIMEN"}))
        self.assertTrue(exclusions.is_paleontology({"datasetKey": "bb5b30b4-827e-4d5e-a86a-825d65cb6583"}))
        self.assertFalse(exclusions.is_paleontology({"datasetKey": key, "basisOfRecord": "HUMAN_OBSERVATION"}))



    def test_island_basin(self) -> None:
        # A 0.1 x 0.1 degree island around the fixture's three Pacific records (-125.9, 44.5), ~185 km off the basins.
        isle = self.tmp_path / "isle.geojson"
        ring = [[-125.95, 44.45], [-125.85, 44.45], [-125.85, 44.55], [-125.95, 44.55], [-125.95, 44.45]]
        isle.write_text(json.dumps({"type": "FeatureCollection", "features": [
            {"type": "Feature", "properties": {}, "geometry": {"type": "Polygon", "coordinates": [ring]}}]}))
        base = self._build("v0.4.0-base")
        m = self._build("v0.4.0-isle", landmask=isle, land_snap_km=2)
        c = m["counts"]
        self.assertEqual((c["island_basins"], c["island_records"], c["unassigned_occurrences"]), (1, 3, 0))
        self.assertEqual(c["occurrences"], base["counts"]["occurrences"])
        self.assertEqual(c["basins"], base["counts"]["basins"] + 1)
        shard = json.loads((self.tmp_path / "r2" / "releases" / "v0.4.0-isle" / "basins" / "1990600001.json").read_text())
        self.assertEqual(shard["basin"]["stand_in"], "island")
        self.assertEqual(shard["basin"]["occurrence_count"], 3)
        self.assertTrue(shard["basin"]["basin_name"].startswith("Island 1"))
        self.assertEqual(m["provenance"]["landmask"]["island_basins"], 1)
        off = self._build("v0.4.0-noisle", landmask=isle, land_snap_km=2, island_basins=False)["counts"]
        self.assertEqual((off["island_basins"], off["unassigned_occurrences"]), (0, 3))


class TestIslands(unittest.TestCase):
    """2026-12-11: stand-in basins for islands HydroBASINS leaves out."""

    def test_containing_islands(self) -> None:
        small = [(10.0, 10.0), (10.2, 10.0), (10.2, 10.2), (10.0, 10.2), (10.0, 10.0)]  # ~480 km²
        big = [(0.0, 0.0), (5.0, 0.0), (5.0, 5.0), (0.0, 5.0), (0.0, 0.0)]  # ~300,000 km²
        mapped = [(20.0, 20.0), (20.2, 20.0), (20.2, 20.2), (20.0, 20.2), (20.0, 20.0)]
        pts = [(10.1, 10.1), (10.15, 10.05), (2.0, 2.0), (20.1, 20.1), (30.0, 30.0)]
        which, isl = lm.containing_islands([big, small, mapped], pts, covered=lambda x, y: 19.9 < x < 20.1)
        self.assertEqual(which, [0, 0, None, None, None], "continent too large; mapped island left alone; open sea")
        self.assertEqual(len(isl), 1)
        self.assertAlmostEqual(isl[0]["area_km2"], lm.ring_area_km2(small), places=6)
        self.assertGreater(isl[0]["area_km2"], 400)
        self.assertLess(isl[0]["area_km2"], 600)
        self.assertEqual(lm.containing_islands([small], []), ([], {}))
        _, isl2 = lm.containing_islands([big], [(2.0, 2.0)], max_area_km2=1e9)
        self.assertEqual(len(isl2), 1, "the area limit decides")

    def test_ids(self) -> None:
        self.assertEqual(ingest.island_ids(1, 6), ("1990600001", "000001"))
        self.assertEqual(ingest.island_ids(1, 8), ("1990800001", "00000100"))
        self.assertEqual(ingest.island_ids(12, 3), ("1990300012", "000"))
        h6, p6 = ingest.island_ids(37, 6)
        h8, p8 = ingest.island_ids(37, 8)
        self.assertTrue(p8.startswith(p6), "level-8 island grouped under its level-6 island")
        f = ingest.island_feature(2, 6, {"ring": [(0, 0), (0.1, 0), (0.1, 0.1), (0, 0.1), (0, 0)], "area_km2": 123.44}, "US")
        self.assertEqual(f["properties"]["stand_in"], "island")
        self.assertEqual(f["properties"]["basin_name"], "Island 2 (US), not in HydroBASINS")
        self.assertEqual(f["properties"]["sub_area_km2"], 123.4)



if __name__ == "__main__":
    unittest.main()


class TestFarRecordFlags(TestIngestOffshoreAndFossils):
    """2026-12-12: the build's handling of records far from their species' other records: flagged, not dropped.
    The rule itself is tested in test_far_records.py; here it is replaced by a fixed choice (the three
    Pacific records, outside every basin, and the first record inside a basin) to check the wiring."""

    def test_flagged_kept_and_counted(self) -> None:
        import far_records
        real = far_records.flag_far
        chosen = {}

        def fake(points, captive, guessed=None):
            out = {i: far_records.FAR for i, (lon, _, _) in enumerate(points) if lon < -125}
            inside = next(i for i, (_, _, pr) in enumerate(points) if pr.get("hybas_id") and pr.get("speciesKey"))
            out[inside] = far_records.CAPTIVE
            chosen.update(out)
            return out

        far_records.flag_far = fake
        try:
            m = self._build("v0.4.0-far")
            off = self._build("v0.4.0-nofar", flag_far_records=False)
        finally:
            far_records.flag_far = real
        c = m["counts"]
        self.assertEqual(c["far_records"], 4)
        self.assertEqual(c["occurrences"], off["counts"]["occurrences"], "flagged records are kept")
        self.assertEqual(sum(n for _, n in c["far_records_species"]), 4)
        self.assertTrue(c["flag_far_records"])
        self.assertFalse(off["counts"]["flag_far_records"])
        self.assertNotIn("far_records", off["counts"])
        self.assertIn("far", m["layers"]["occurrence_point_fields"])
        rel = self.tmp_path / "r2" / "releases" / "v0.4.0-far"
        occ = json.loads((rel / "occurrences.geojson").read_text())
        kinds = sorted(f["properties"].get("far") for f in occ["features"] if f["properties"].get("far"))
        self.assertEqual(kinds, [far_records.FAR] * 3 + [far_records.CAPTIVE])
        self.assertFalse(any(f["properties"].get("far") for f in json.loads(
            (self.tmp_path / "r2" / "releases" / "v0.4.0-nofar" / "occurrences.geojson").read_text())["features"]))
        shard_far = 0
        for f in (rel / "basins").glob("*.json"):
            d = json.loads(f.read_text())
            if isinstance(d, dict):
                shard_far += sum(int(sp.get("far", 0)) for sp in d.get("species", []))
        self.assertEqual(shard_far, 1, "the flagged record inside a basin is counted in that basin's list")
        # 2026-12-13: countries leave flagged records out (as species boxes do); the records stay in the release
        def country_records(version):
            doc = json.loads((self.tmp_path / "r2" / "releases" / version / "countries.json").read_text())
            return {c["code"]: sum(int(sp.get("count", 0)) for sp in c.get("species", [])) for c in doc["countries"]}
        with_flags, without = country_records("v0.4.0-far"), country_records("v0.4.0-nofar")
        self.assertEqual(sum(without.values()) - sum(with_flags.values()), c["far_records"], "each flagged record left out once")
        self.assertEqual(m["counts"]["occurrences"], off["counts"]["occurrences"])

    def test_a_failing_check_never_fails_the_build(self) -> None:
        import far_records
        real = far_records.flag_far

        def broken(points, captive, guessed=None):
            raise RuntimeError("boom")

        far_records.flag_far = broken
        try:
            m = self._build("v0.4.0-broken")
        finally:
            far_records.flag_far = real
        self.assertEqual(m["counts"]["far_records"], 0)
