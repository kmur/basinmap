"""Size, food, place and journeys from FishBase (data-pipeline/fish_traits.py)."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from fish_traits import codes_by_name, divisions, food, guild, size, traits, warmth, water  # noqa: E402


def fish(code, genus, species, **more):
    return {"SpecCode": code, "Genus": genus, "Species": species, "Length": None, "LTypeMaxM": None, "LengthFemale": None, "DemersPelag": None, "AnaCat": None, "FamCode": None, **more}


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
        self.assertEqual(traits({"K": "Salmo salar", "L": "Nil nil", "M": "Astacus astacus"}, tables), {"K": [150, "a", "n", "u", "d"]})

    def test_water_is_only_what_is_entered_for_the_species(self):
        def stock(code, level="species in general", **k):
            return {"SpecCode": code, "Level": level, **dict.fromkeys(("TempMin", "TempMax", "pHMin", "pHMax", "dHMin", "dHMax")), **k}
        tables = {"species": [fish(c, "Fish", s) for c, s in ((1, "one"), (2, "two"), (3, "three"))], "synonyms": [],
                  "stocks": [stock(1, TempMin=24.0, TempMax=29.5, dHMin=5.0), stock(2, level="strain", TempMin=1.0), stock(3, TempMin=30.0, TempMax=20.0, pHMin=6.0, pHMax=80.0)]}
        self.assertEqual(water({"A": "Fish one", "B": "Fish two", "C": "Fish three"}, tables), {"A": [24, 29.5, None, None, 5]})

    def test_tie_to_the_sea(self):
        d = divisions([{"FamCode": 1, "Family": "Cyprinidae", "Division": "Primary freshwater"}, {"FamCode": 2, "Family": "Leuciscidae", "Division": None},
                       {"FamCode": 3, "Family": "Cichlidae", "Division": "secondary freshwater"}, {"FamCode": 4, "Family": "Gobiidae", "Division": "marine"}])
        self.assertEqual(d, {1: "p", 2: "p", 3: "s", 4: "e"})
        self.assertEqual(guild(fish(1, "A", "b", FamCode=1), d), "p")
        self.assertEqual(guild(fish(1, "A", "b", FamCode=1, AnaCat="anadromous"), d), "d")
        self.assertEqual(guild(fish(1, "A", "b", FamCode=9), d), "")

    def test_a_warm_end_alone_is_said_to_be_one(self):
        row = {"EnvTemp": "temperate", "TempPreferred": None, "TempMin": 18.0, "TempMax": 24.0}
        self.assertEqual(warmth(row, [{"TempMin": 2.0, "TempMax": 16.0}]), ([2, 24], 1))
        self.assertEqual(warmth(row, []), ([18, 24], 2))
        self.assertEqual(warmth({**row, "EnvTemp": "tropical"}, []), ([18, 24], 0))


if __name__ == "__main__":
    unittest.main()
