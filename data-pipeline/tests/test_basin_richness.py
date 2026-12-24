"""Fish species per basin over all maps (data-pipeline/basin_richness.py)."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from basin_richness import is_stray, richness  # noqa: E402


class TestRichness(unittest.TestCase):
    PFAF = {"7060000010": 731801, "7060000020": 731802, "2060000010": 233038}

    def test_a_species_on_two_maps_counts_once(self):
        fine, wide = richness([{"A": [7060000010]}, {"A": [7060000010, 7060000020], "B": [7060000020]}], {}, self.PFAF)
        self.assertEqual(fine, {"731801": 1, "731802": 2})
        self.assertEqual(wide, {"731": 2})

    def test_sea_fishes_and_strays_are_left_out(self):
        lite = {"S": ["Shark", "", "", 1], "T": ["Tetra", "", "2"], "U": ["Settled", "", "2!"]}
        fine, _ = richness([{"S": [7060000010], "T": [7060000010, 2060000010], "U": [2060000010]}], lite, self.PFAF)
        self.assertEqual(fine, {"731801": 1, "233038": 1})
        self.assertFalse(is_stray(["x"], "2"))

    def test_a_basin_without_a_code_is_skipped(self):
        self.assertEqual(richness([{"A": [999]}], {}, self.PFAF), ({}, {}))


if __name__ == "__main__":
    unittest.main()
