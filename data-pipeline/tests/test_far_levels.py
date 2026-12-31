"""Records flagged as far from their kind: counted at every basin level, and the file that carries it for older releases."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from basin_levels import aggregate_level, mark_far  # noqa: E402
from far_levels import beyond, candidates, settle  # noqa: E402


def square(hid, x0, y0, pfaf):
    ring = [[x0, y0], [x0 + 1, y0], [x0 + 1, y0 + 1], [x0, y0 + 1], [x0, y0]]
    return {"type": "Feature", "geometry": {"type": "Polygon", "coordinates": [ring]},
            "properties": {"hybas_id": hid, "pfaf_id": pfaf, "basin_name": "", "sub_area_km2": 1, "up_area_km2": 1}}


class FarLevels(unittest.TestCase):
    def test_flags_reach_the_great_basins(self) -> None:
        rows = [(0.5, 0.5, "FROG", "A frog", "F", "CR", 2008, "", "BR"), (0.5, 0.5, "FROG", "A frog", "F", "CR", 2008, "", "BR"),
                (0.5, 0.5, "FISH", "A fish", "F", "", 2008, "", "BR")]
        marked = mark_far(rows, [(0.5, 0.5, "FROG")])
        self.assertEqual([r[-1] for r in marked], [1, 0, 0])  # as many as were flagged, and only of that species
        agg = aggregate_level([square(1, 0, 0, 1)], mark_far(rows, [(0.5, 0.5, "FROG")] * 2), 3, {}, ("CR",))["agg"][0]["species"]
        self.assertEqual((agg["FROG"]["count"], agg["FROG"]["far"]), (2, 2))
        self.assertNotIn("far", agg["FISH"])
        self.assertNotIn("far", aggregate_level([square(1, 0, 0, 1)], rows, 3, {}, ("CR",))["agg"][0]["species"]["FROG"])

    def test_box(self) -> None:
        self.assertTrue(beyond([-80, 0, -70, 10], [-46, -17]))
        self.assertFalse(beyond([-80, 0, -70, 10], [-75, 5]))
        self.assertFalse(beyond([170, -10, -170, 10], [179, 0]))  # across the date line
        self.assertFalse(beyond(None, [0, 0]))

    def test_only_where_every_record_is_flagged(self) -> None:
        parent, middle = {"61": "6", "62": "6", "71": "7"}, {"61": [-46, -17], "62": [-46, -18], "71": [-75, 5]}
        species = [{"key": "FROG", "name": "A frog", "bbox": [-80, 0, -70, 10]}]
        rows = {"FROG": [["61", 2008, 4, 0], ["62", 2008, 1, 0], ["71", 1990, 50, 0]]}
        pairs = candidates({}, species, rows, parent, middle)
        self.assertEqual(pairs, [("FROG", "6", [("61", 4), ("62", 1)])])
        all_far = {"61": {"FROG": (4, 4)}, "62": {"FROG": (1, 1)}}
        self.assertEqual(dict(settle(pairs, lambda ids: all_far)), {"6": {"FROG": 5}})
        self.assertEqual(dict(settle(pairs, lambda ids: {**all_far, "62": {"FROG": (1, 0)}})), {})


if __name__ == "__main__":
    unittest.main()
