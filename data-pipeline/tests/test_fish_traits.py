"""Size, food, place and journeys from FishBase (data-pipeline/fish_traits.py)."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from fish_traits import codes_by_name, food, size, traits  # noqa: E402


def fish(code, genus, species, **more):
    return {"SpecCode": code, "Genus": genus, "Species": species, "Length": None, "LTypeMaxM": None, "LengthFemale": None, "DemersPelag": None, "AnaCat": None, **more}


def eco(code=1, eats=None, level=None):
    return {"SpecCode": code, "Herbivory2": eats, "DietTroph": level, "FoodTroph": None}


class TestFishTraits(unittest.TestCase):
    def test_older_names_count_only_when_they_mean_one_species(self):
        old = [{"SpecCode": c, "SynGenus": "Old", "SynSpecies": s, "Status": "synonym"} for c, s in ((1, "one"), (1, "two"), (2, "two"), (0, "none"))]
        self.assertEqual(codes_by_name([fish(1, "New", "one"), fish(2, "New", "two")], old), {"New one": 1, "New two": 2, "Old one": 1})

    def test_size(self):
        self.assertEqual(size(fish(1, "A", "b"), 40), 0, "an estimate from relatives is not a size")
        self.assertEqual(size(fish(1, "A", "b", Length=10.0, LTypeMaxM="SL"), 12.2), 12)
        self.assertEqual(size(fish(1, "A", "b", Length=10.0, LTypeMaxM="SL", LengthFemale=20.0), 12.2), 20)
        self.assertEqual(size(fish(1, "A", "b", Length=45.0, LTypeMaxM="WD"), 90), 45)

    def test_food(self):
        self.assertEqual(food([eco(eats="mainly plants/detritus (troph. 2-2.19)", level=3.9)]), "p")
        self.assertEqual(food([eco(level=2.5)]), "m")
        self.assertEqual(food([eco()]), "")

    def test_rows(self):
        tables = {"species": [fish(1, "Salmo", "salar", Length=150.0, LTypeMaxM="TL", DemersPelag="benthopelagic", AnaCat="anadromous"), fish(2, "Nil", "nil")],
                  "synonyms": [], "estimate": [], "ecology": [eco(1, level=4.4)]}
        self.assertEqual(traits({"K": "Salmo salar", "L": "Nil nil", "M": "Astacus astacus"}, tables), {"K": [150, "a", "n", "u"]})


if __name__ == "__main__":
    unittest.main()
