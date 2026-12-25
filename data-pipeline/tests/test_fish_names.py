"""fish_names.py: the names that no map has."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import fish_names  # noqa: E402

PACK = {"source": {"title": "Catalogue of Life", "version": "x", "doi": "10.1/x", "license": "CC BY 4.0"},
        "taxa": {"F": ["", "family", "Sciaenidae", "", 0, 0], "G": ["F", "genus", "Plagioscion", "", 0, 0],
                 "A": ["G", "species", "Plagioscion squamosissimus", "", 0, 1], "S": ["G", "species", "Solea sölea", "", 1, 4],
                 "M": ["G", "species", "Mapped fish", "", 0, 1], "H": ["G", "species", "Salmo trutta × Salvelinus fontinalis", "", 0, 1]},
        "synonyms": [["Sciaena squamosissima", "", "A", "species"], ["Pisces vetus", "", "M", "species"], ["Mapped fish", "", "A", "species"],
                     ["Sciaena rara", "", "A", "subspecies"], ["Duplex nomen", "", "A", "species"], ["Duplex nomen", "", "S", "species"]]}


class TestFishNames(unittest.TestCase):
    def test_only_what_the_maps_lack(self):
        d = fish_names.fish_names(PACK, {"mapped fish": ["M"]})
        self.assertEqual(d["species"], {"A": ["Plagioscion squamosissimus", 0, 0], "S": ["Solea sölea", 0, 1 | 4]})
        self.assertEqual(d["names"], {"duplex nomen": ["A", "S"], "pisces vetus": "M", "sciaena squamosissima": "A"})
        self.assertEqual(d["families"], ["Sciaenidae"])


if __name__ == "__main__":
    unittest.main()
