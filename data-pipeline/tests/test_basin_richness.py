"""Fish species per basin over all maps (data-pipeline/basin_richness.py)."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from basin_richness import one_name, same_fish, is_stray, middle, richness, studied, study  # noqa: E402


class TestRichness(unittest.TestCase):
    PFAF = {"7060000010": 731801, "7060000020": 731802, "2060000010": 233038}

    def test_a_species_on_two_maps_counts_once(self):
        fine, wide, records = richness([{"A": {"7060000010": 3}}, {"A": {"7060000010": 5, "7060000020": 1}, "B": {"7060000020": 2}}], {}, self.PFAF)
        self.assertEqual(fine, {"731801": 1, "731802": 2})
        self.assertEqual(wide, {"731": 2})
        self.assertEqual(records, {"A": {"731801": 5, "731802": 1}, "B": {"731802": 2}})

    def test_sea_fishes_and_strays_are_left_out(self):
        lite = {"S": ["Shark", "", "", 1], "T": ["Tetra", "", "2"], "U": ["Settled", "", "2!"]}
        fine, _, _ = richness([{"S": {"7060000010": 1}, "T": {"7060000010": 1, "2060000010": 1}, "U": {"2060000010": 1}}], lite, self.PFAF)
        self.assertEqual(fine, {"731801": 1, "233038": 1})
        self.assertFalse(is_stray(["x"], "2"))

    def test_a_basin_without_a_code_is_skipped(self):
        self.assertEqual(richness([{"A": {"999": 1}}], {}, self.PFAF), ({}, {}, {}))

    def test_how_well_studied_as_on_the_card(self):
        self.assertEqual(studied([40, 5]), 1)  # few species
        self.assertEqual(studied([1] * 60), 2)
        self.assertEqual(studied([500, 400, 300, 200, 100]), 4)
        self.assertEqual(studied([40, 40, 10, 5, 1, 1, 1]), 3)

    def test_a_great_river_is_as_well_studied_as_its_middle_basin(self):
        self.assertEqual(middle({"731801": 4, "731802": 4}, ["731801", "731802", "731803", "922001"]), {"731": 4})
        self.assertEqual(middle({"731801": 4}, ["731801", "731802", "731803"]), {"731": 1})

    def test_narrow_ranges(self):
        far = {str(731800 + i): 1 for i in range(1, 5)}
        out = study({"A": {"731801": 1, "731802": 9}, "W": far})
        self.assertEqual(out["narrow"], {"fine": {"731801": 1, "731802": 1}, "wide": {"731": 1}})
        out = study({"A": {"731801": 1}, "B": {"731801": 2}, "W": far}, threatened={"A", "W"})
        self.assertEqual(out["threatened"], {"fine": {"731801": 1}, "wide": {"731": 1}})  # W is widespread
        out = study({"P": {"742801": 40, "733101": 1}}, threatened={"P"})
        self.assertEqual(out["threatened"]["fine"], {"742801": 1})  # one record far from the other 40

    def test_one_fish_under_two_names(self):
        same = same_fish('export const X = {\n  "A1": ["Allohistium cinereum", "B2", "Etheostoma cinereum"],\n};')
        self.assertEqual(same, {"A1": "B2"})
        self.assertEqual(one_name({"A1": {"7": 2, "8": 1}, "B2": {"7": 3}}, same), {"B2": {"7": 5, "8": 1}})


if __name__ == "__main__":
    unittest.main()
