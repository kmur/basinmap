import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from genera import genera, genus_of, missing_families  # noqa: E402


def sp(key, name, n=0, **more):
    return {"key": key, "name": name, "family": "Aidae", "occurrence_count": n, **more}


class Genera(unittest.TestCase):
    def test_genus_of(self):
        self.assertEqual([genus_of(n) for n in ("Aus bus", "Aus x bus", "Aus sp. 1", "aus bus", "Aus")], ["Aus", "", "", "", ""])
        self.assertEqual([genus_of(n) for n in ("Cambarellus (Pandicambarus) puer", "Aus (Bus)")], ["Cambarellus", ""])

    def test_missing_families(self):
        families = missing_families()
        self.assertEqual([families[g] for g in ("Cottus", "Pao", "Neoceratodus")], ["Cottidae", "Tetraodontidae", "Neoceratodontidae"])

    def test_species_maps_and_old_names(self):
        maps = [("invasive-watch", [sp("1", "Aus bus", 99)], {}),
                ("m", [sp("1", "Aus bus", 5, vernacular=["bus loach"]), sp("2", "Cus dus", 0, provisional=True, vernacular=["red loach"])],
                 {"bus loach": "1", "bigs pond loach": "1", "aus dus": "2", "eus bus": "1", "aus busus": "1"})]
        off = {"families": ["Bidae"], "species": {"9": ["Aus eus", 0, 0], "8": ["Aus fus", 0, 1], "1": ["Aus bus", 0, 0]}}
        g = genera(maps, {"1": ["Bus"]}, off, [{"s": "Cus dus", "k": "2", "f": "Gus dus", "n": []}])
        self.assertEqual(g["Aus"]["s"], [["1", "Aus bus", "Bus", 5, "", "m", 0]])  # the watch list only repeats it
        self.assertEqual(g["Aus"]["x"], [["9", "Aus eus", 0]])  # neither the provisional one nor the one on a map
        self.assertEqual(g["Aus"]["o"], [["2", "Cus dus", ["Aus dus"]]])
        self.assertEqual(g["Cus"]["s"][0][6], 1)
        self.assertNotIn("m", g["Cus"])  # no record, no map to open
        self.assertEqual(g["Gus"]["o"], [["2", "Cus dus", ["Gus dus"]]])
        self.assertNotIn("Bigs", g)  # an everyday name among the aliases

    def test_the_family_of_most_species_comes_first(self):
        maps = [("a", [{**sp("1", "Aus bus"), "family": "Wrongidae"}], {}), ("b", [sp("2", "Aus cus", 4), sp("3", "Aus dus", 2)], {})]
        self.assertEqual(genera(maps, {}, {}, [])["Aus"]["f"], ["Aidae", "Wrongidae"])


if __name__ == "__main__":
    unittest.main()
