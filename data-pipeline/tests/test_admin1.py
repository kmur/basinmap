"""2026-12-12: states and provinces (admin1.py, states.json)."""
from __future__ import annotations

import json
import struct
import sys
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(HERE / "tests"))
import admin1  # noqa: E402
import ingest_gbif_download as ingest  # noqa: E402
from test_ingest_and_benchmark import TestGbifDownloadIngest  # noqa: E402


def write_shapefile(base: Path, polygons, rows) -> Path:
    """A minimal polygon shapefile (.shp + .dbf); polygons: list of ring lists; rows: list of dicts (text)."""
    recs = b""
    for i, rings in enumerate(polygons):
        pts = [p for r in rings for p in r]
        xs, ys = [p[0] for p in pts], [p[1] for p in pts]
        parts, k = [], 0
        for r in rings:
            parts.append(k)
            k += len(r)
        body = struct.pack("<i4d2i", 5, min(xs), min(ys), max(xs), max(ys), len(rings), len(pts))
        body += struct.pack(f"<{len(parts)}i", *parts) + b"".join(struct.pack("<2d", *p) for p in pts)
        recs += struct.pack(">2i", i + 1, len(body) // 2) + body
    header = struct.pack(">7i", 9994, 0, 0, 0, 0, 0, (100 + len(recs)) // 2) + struct.pack("<2i", 1000, 5) + b"\0" * 64
    base.with_suffix(".shp").write_bytes(header + recs)
    names = list(rows[0].keys())
    width = 40
    dbf = struct.pack("<4BIHH20x", 3, 126, 12, 12, len(rows), 32 + 32 * len(names) + 1, 1 + width * len(names))
    for n in names:
        dbf += n.encode().ljust(11, b"\0") + b"C" + b"\0" * 4 + bytes([width, 0]) + b"\0" * 14
    dbf += b"\r"
    for r in rows:
        dbf += b" " + b"".join(r[n].encode("utf-8").ljust(width, b"\0") for n in names)
    base.with_suffix(".dbf").write_bytes(dbf + b"\x1a")
    return base.with_suffix(".shp")


def sq(x0, y0, x1, y1):
    return [(x0, y0), (x0, y1), (x1, y1), (x1, y0), (x0, y0)]


def row(iso, name, cc, code=""):
    return {"iso_3166_2": iso, "iso_a2": cc, "name": name, "name_en": name, "type_en": "State", "adm1_code": code or iso}


class TestAdmin1(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        base = Path(self.tmp.name) / "ne_10m_admin_1_states_provinces"
        self.shp = write_shapefile(base, [
            [sq(-100, 30, -95, 35), sq(-98, 32, -97, 33)],  # Texas-ish, with a lake hole
            [sq(-95, 30, -90, 35)],                          # its eastern neighbour
            [sq(-90, 30, -85, 35)],                          # another country's division
            [sq(10, 10, 11, 11)], [sq(12, 10, 13, 11)],      # two parts sharing one ISO code
        ], [row("US-TX", "Texas", "US"), row("US-LA", "Louisiana", "US"), row("MX-XX", "Elsewhere", "MX"),
            row("ZZ-1", "Part A", "BJ", "BEN-1"), row("ZZ-1", "Part B", "BJ", "BEN-2")])

    def test_load_and_keys(self) -> None:
        regions, rings = admin1.load_regions(self.shp)
        self.assertEqual([r["key"] for r in regions], ["US-TX", "US-LA", "MX-XX", "BEN-1", "BEN-2"])
        self.assertEqual(regions[0]["name"], "Texas")
        self.assertEqual(len(rings[0]), 2)

    def test_assign(self) -> None:
        regions, rings = admin1.load_regions(self.shp)
        pts = [(-99, 31, "US"),     # inside Texas
               (-97.5, 32.5, "US"),  # in the hole, 0.5 deg from the edge: too far
               (-97.02, 32.5, "US"),  # in the hole, about 2 km from the edge: nearest
               (-94, 31, "US"),     # Louisiana
               (-87, 31, "US"),     # inside a Mexican division with a US code: not a US state
               (-99, 31, "MX"),     # GBIF says Mexico, point in Texas: Mexico's division is 400 km away
               (-99, 31, ""),       # no country
               (-52.3, 4.9, "GF")]  # a country without divisions
        which, stats = admin1.assign(regions, rings, pts, near_km=10)
        keys = [regions[w]["key"] if w >= 0 else None for w in which]
        self.assertEqual(keys, ["US-TX", None, "US-TX", "US-LA", None, None, None, None])
        self.assertEqual(stats, {"inside": 2, "near": 1, "none": 3, "no_divisions": 1, "no_country": 1})

    def test_summary(self) -> None:
        regions, rings = admin1.load_regions(self.shp)
        rows = [(-99, 31, "US", 11, "Fundulus a", "Fundulidae", 2001), (-99, 31.5, "US", 11, "Fundulus a", "Fundulidae", 2010),
                (-94, 31, "US", 22, "Fundulus b", "Fundulidae", 0), (-94, 31, "US", None, "", "", 1999),
                (-87, 31, "US", 11, "Fundulus a", "Fundulidae", 2000)]
        which, stats = admin1.assign(regions, rings, [(r[0], r[1], r[2]) for r in rows])
        doc = admin1.build_states_summary(regions, rows, which, {"22": "EN"}, ("CR", "EN", "VU"), "v1", 10, stats)
        self.assertEqual(doc["schema"], "basinmap-states/1")
        by = {s["code"]: s for s in doc["states"]}
        self.assertEqual(by["US-TX"]["species"], [[11, 2]])
        self.assertEqual((by["US-TX"]["min_year"], by["US-TX"]["max_year"]), (2001, 2010))
        self.assertEqual(by["US-LA"]["threatened_species"], 1)
        self.assertEqual(by["US-LA"]["records_without_species"], 1)
        self.assertEqual(doc["species"]["22"], ["Fundulus b", "Fundulidae", "EN"])
        self.assertEqual(doc["no_state"], {"US": 1})
        self.assertEqual(sum(s["occurrence_count"] for s in doc["states"]) + sum(doc["no_state"].values()), len(rows))


class TestReleaseStates(TestGbifDownloadIngest):
    """One build from the shared GBIF fixture with a two-state boundary file split at the median longitude."""

    def test_build_release_from_download(self) -> None:
        gbif_dir = self._fetch()
        pts = [(r["lon"], r["lat"]) for r in (ingest.normalize_row(x, False) for x in ingest.iter_download_rows(
            next(Path(gbif_dir).glob("*.zip")))) if r]
        xs = sorted(p[0] for p in pts)
        mid = xs[len(xs) // 2] + 1e-6
        x0, x1 = xs[0] - 1, xs[-1] + 1
        y0, y1 = min(p[1] for p in pts) - 1, max(p[1] for p in pts) + 1
        shp = write_shapefile(self.tmp_path / "ne_10m_admin_1_states_provinces",
                              [[sq(x0, y0, mid, y1)], [sq(mid, y0, x1, y1)]],
                              [row("US-WW", "West", "US"), row("US-EE", "East", "US")])
        root = self.tmp_path / "build-r2"
        m = ingest.build_release_from_download(gbif_dir, self.hb_zip, "v0.6.1-test", root, client=self.client,
                                               basin_zooms=(0, 8), occurrence_zooms=(0, 6, 9), admin1=shp)
        layer = m["layers"]["states"]
        self.assertEqual(layer["path"], "/releases/v0.6.1-test/states.json")
        doc = json.loads((root / layer["path"].lstrip("/")).read_text())
        by = {s["code"]: s for s in doc["states"]}
        self.assertEqual(set(by), {"US-WW", "US-EE"})
        total = sum(s["occurrence_count"] for s in doc["states"]) + sum(doc["no_state"].values())
        self.assertEqual(total, m["counts"]["occurrences"])
        self.assertTrue(all(s["country"] == "US" for s in doc["states"]))
        self.assertIn("Natural Earth", layer["source"]["citation"])
        tiles = [t for t in (root / "releases" / "v0.6.1-test").rglob("occurrences*.pmtiles")]
        self.assertTrue(tiles)
        self.assertIn("adm1", m["layers"]["occurrence_point_fields"])
        self.assertEqual(m["layers"]["place_bin_zooms"], {"country": 2, "state": 3})
        from pmtiles_writer import inspect_pmtiles  # type: ignore
        seen = set()
        for path in tiles:
            for layers in inspect_pmtiles(path)["tiles"].values():
                for layer in layers.values():
                    for f in layer["features"]:
                        seen.add(f["properties"].get("adm1"))
        self.assertTrue({"US-WW", "US-EE"} <= seen, seen)
        # Without the file, no states layer.
        m2 = ingest.build_release_from_download(gbif_dir, self.hb_zip, "v0.6.2-test", root, client=self.client,
                                                basin_zooms=(0, 8), occurrence_zooms=(0, 6, 9))
        self.assertNotIn("states", m2["layers"])


for _name in [n for n in dir(TestGbifDownloadIngest) if n.startswith("test_") and n != "test_build_release_from_download"]:
    setattr(TestReleaseStates, _name, None)

if __name__ == "__main__":
    unittest.main()


class TestPlaceInTiles(unittest.TestCase):
    """2026-12-12: record tiles carry cc/adm1 and overview bins are split by place."""

    def test_bins_split_at_a_border_and_points_carry_the_place(self) -> None:
        import gzip
        import release_tiling
        from pmtiles_writer import decode_mvt_tile  # type: ignore
        pts = []
        for i in range(6):  # one overview cell, records in two states and one with no place
            place = {"cc": "US", "adm1": "US-TX"} if i < 3 else {"cc": "US", "adm1": "US-OK"} if i < 5 else {}
            pts.append((-100.0 + i * 1e-4, 34.0, {"gbifID": i + 1, "speciesKey": 7, "scientificName": "A b", "year": 2000 + i,
                                                   "occurrenceID": f"o{i}", **place}))
        tiles = release_tiling.build_occurrence_tiles(pts, 0, 6, 12, species_bins=True, taxon_groups={"7": ("Fam", "Gen")})
        self.assertEqual(release_tiling.PLACE_BIN_ZOOMS, {"country": 2, "state": 3})
        by_zoom = {z: decode_mvt_tile(gzip.decompress(next(v for k, v in tiles.items() if k[0] == z))) for z in (1, 2, 3)}
        for name in ("occurrence_bins", "species_bins", "group_bins"):
            def got(z):
                return sorted((f["properties"].get("cc", ""), f["properties"].get("adm1", ""), f["properties"]["count"])
                              for f in by_zoom[z][name]["features"])
            self.assertEqual(got(1), [("", "", 6)], f"{name}: world zooms are not split")
            self.assertEqual(got(2), [("", "", 1), ("US", "", 5)], f"{name}: split by country from zoom 2")
            self.assertEqual(got(3), [("", "", 1), ("US", "US-OK", 2), ("US", "US-TX", 3)], f"{name}: and by state from zoom 3")
            self.assertEqual(len({f["id"] for f in by_zoom[3][name]["features"]}), 3, f"{name}: ids stay unique")
        z12 = [k for k in tiles if k[0] == 12]
        feats = [f for k in z12 for f in decode_mvt_tile(gzip.decompress(tiles[k]))["occurrences"]["features"]]
        self.assertEqual(sorted(f["properties"].get("adm1", "-") for f in feats), ["-", "US-OK", "US-OK", "US-TX", "US-TX", "US-TX"])
        self.assertTrue(all(f["properties"].get("cc") == "US" for f in feats if "adm1" in f["properties"]))
