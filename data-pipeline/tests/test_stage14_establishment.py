"""Stage 14 part 1: publisher statements of native/introduced status per basin and species."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import establishment as est  # noqa: E402
from basin_levels import aggregate_level, build_level_outputs  # noqa: E402
from release_tiling import BASIN_SCALAR_FIELDS  # noqa: E402


def square(hid, x0, y0, pfaf):
    ring = [[x0, y0], [x0 + 1, y0], [x0 + 1, y0 + 1], [x0, y0 + 1], [x0, y0]]
    return {"type": "Feature", "geometry": {"type": "Polygon", "coordinates": [ring]},
            "properties": {"hybas_id": hid, "pfaf_id": pfaf, "basin_name": "", "sub_area_km2": 1, "up_area_km2": 1}}


class Statements(unittest.TestCase):
    def test_status(self) -> None:
        self.assertEqual(est.status({}), "")
        self.assertEqual(est.status({"native": 3}), "native")
        self.assertEqual(est.status({"invasive": 1}), "introduced")
        self.assertEqual(est.status({"native": 2, "naturalised": 1}), "mixed")
        self.assertEqual(est.status({"uncertain": 1}), "uncertain")

    def test_counting(self) -> None:
        sp = {}
        for v in ["introduced", "native", "", "junk", "managed", "introduced"]:
            est.add_statement(sp, v)
        self.assertEqual(sp["est"], {"introduced": 2, "native": 1, "managed": 1})
        self.assertEqual(est.introduced_records(sp["est"]), 3)
        self.assertEqual(est.basin_totals([sp, {"est": {"native": 4}}, {}]), (3, 1))
        sp2 = {}
        for y in [1990, 0, 1950, 2001]:
            est.add_year(sp2, y)
        self.assertEqual((sp2["firstYear"], sp2["lastYear"]), (1950, 2001))

    def test_extra_levels_carry_statements_and_years(self) -> None:
        basins = [square("1", 0, 0, "11"), square("2", 1, 0, "12")]
        rows = [(0.5, 0.5, 7, "Gambusia affinis", "Poeciliidae", "", 1960, "introduced"),
                (0.5, 0.6, 7, "Gambusia affinis", "Poeciliidae", "", 1999, ""),
                (1.5, 0.5, 7, "Gambusia affinis", "Poeciliidae", "", 1910, "native"),
                (1.5, 0.5, 8, "Fundulus sp.", "Fundulidae", "", 0)]  # old 7-field rows still work
        res = aggregate_level(basins, rows, 8, {}, ("EN",))
        out = build_level_outputs(basins, res["agg"], 8, "v-test", ("EN",))
        props = {f["properties"]["hybas_id"]: f["properties"] for f in out["features"]}
        self.assertEqual((props["1"]["introduced_count"], props["1"]["introduced_species"]), (1, 1))
        self.assertEqual((props["2"]["introduced_count"], props["2"]["introduced_species"]), (0, 0))
        sp1 = out["shards"]["basins_l08/1.json"]["species"][0]
        self.assertEqual((sp1["est"], sp1["firstYear"], sp1["lastYear"]), ({"introduced": 1}, 1960, 1999))
        sp2 = out["shards"]["basins_l08/2.json"]["species"]
        self.assertEqual({s["scientificName"]: s.get("est") for s in sp2}, {"Gambusia affinis": {"native": 1}, "Fundulus sp.": None})

    def test_tile_fields(self) -> None:
        self.assertIn("introduced_count", BASIN_SCALAR_FIELDS)
        self.assertIn("introduced_species", BASIN_SCALAR_FIELDS)


if __name__ == "__main__":
    unittest.main()
