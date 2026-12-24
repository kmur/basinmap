"""species_lite.py: parts of the world where a species is only a stray."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import species_lite  # noqa: E402


def around(region: str, lon: float, lat: float, n: int, start: int = 0) -> dict:
    return {f"{region}06{start + i:07d}": (lon + i % 7, lat + i // 7) for i in range(n)}


class TestStrays(unittest.TestCase):
    def test_a_jar_far_from_home(self):
        places = {**around("1", 10, 2, 30), **around("2", 7, 51, 1)}
        self.assertEqual(species_lite.away_regions(places), {"2": 1})

    def test_two_homes_and_neighbours(self):
        self.assertEqual(species_lite.away_regions({**around("1", 10, 2, 30), **around("4", 90, 24, 25)}), {})
        self.assertEqual(species_lite.away_regions({**around("4", 120, 45, 30), **around("3", 80, 65, 1)}), {}, "gaps in Siberia")

    def test_one_basin_of_a_species_with_few(self):
        china = around("4", 110, 30, 4)
        self.assertEqual(species_lite.away_regions({**china, **around("6", -50, -20, 1)}), {"6": 1}, "one jar mapped to Brazil")
        self.assertEqual(species_lite.away_regions({**around("7", -85, 12, 4), **around("6", -70, 5, 1)}), {}, "Central and South America share fishes")
        self.assertEqual(species_lite.away_regions({**around("4", 110, 30, 2), **around("6", -50, -20, 1)}), {}, "too few to know a home")

    def test_by_genus(self):
        species = {"a": around("1", 10, 2, 30), "b": {**around("1", 10, 2, 1, 50), **around("2", 7, 51, 1)}, "c": around("2", 45, 33, 1, 9)}
        names = {"a": "Labeo a", "b": "Labeo b", "c": "Labeo c"}
        self.assertEqual(species_lite.strays(species, names), {"b": "2"}, "c may truly live there")

    def test_many_basins_are_marked(self):
        species = {"a": {**around("7", -90, 35, 80), **around("2", 7, 51, 6)}, "e": {**around("7", -90, 35, 80), **around("2", 7, 51, 6)}}
        self.assertEqual(species_lite.strays(species, {"a": "Procambarus a", "e": "Anguilla e"}), {"a": "2!"})

    def test_a_country_listing_its_own_fish(self):
        from collections import Counter
        where = Counter({"JP": 30, "US": 50, "FR": 2})
        self.assertEqual(species_lite.not_its_own(["FR", "JP", "US"], where), ["FR", "US"])


if __name__ == "__main__":
    unittest.main()
