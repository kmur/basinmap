"""Fossils and mistyped places stay out of the maps and lakes (exclusions.py); one list of fossils for scripts and site."""
import re
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "data-pipeline"))
import exclusions as ex  # noqa: E402
import far_records as fr  # noqa: E402


class TestExclusions(unittest.TestCase):
    def test_the_site_has_the_same_list(self):
        text = (ROOT / "src/frontend/fossils.ts").read_text(encoding="utf-8")
        for name in ("FOSSIL_GENERA", "FOSSIL_SPECIES"):
            said = set(re.findall(r'"([^"]+)"', re.search(rf"const {name}[^=]*= new Set\(\[(.*?)\]\)", text).group(1)))
            self.assertEqual(said, getattr(ex, name))

    def test_fossils(self):
        self.assertTrue(ex.is_fossil_taxon("Melanosuchus latrubessei Souza-Filho, 2020"))
        self.assertTrue(ex.is_fossil_taxon("Dastilbe moraesi"))
        for living in ("Melanosuchus niger", "Lipotes vexillifer", "Crocodylus rhombifer", ""):  # extinct today or not: people saw it alive
            self.assertFalse(ex.is_fossil_taxon(living))

    def test_country_astray(self):
        rec = {"decimalLongitude": -70.019, "decimalLatitude": -15.133, "countryCode": "BR", "issues": ["COUNTRY_COORDINATE_MISMATCH"]}
        self.assertTrue(ex.country_astray(rec))  # a village on the Tapajós, drawn on the Altiplano
        self.assertTrue(ex.country_astray({**rec, "issues": "di,cm"}))
        self.assertFalse(ex.country_astray({**rec, "issues": []}))  # GBIF sees no fault
        self.assertFalse(ex.country_astray({**rec, "countryCode": "ZZ"}))
        self.assertFalse(ex.country_astray({**rec, "countryCode": "BO"}))  # across a border: coarse outlines and old maps

    def test_introduced_to_that_country(self):
        home = [(110 + i % 7, 30 + i % 5 + i / 50, {"speciesKey": "S", "cc": "CN"}) for i in range(40)]
        away = [(-91.3, 34.8, {"speciesKey": "S", "cc": "US"}), (-71.1, 42.4, {"speciesKey": "S", "cc": "US"}), (-3.7, 40.4, {"speciesKey": "S", "cc": "ES"})]
        pts, lists = home + away, {"S": {"US"}}
        quiet = [False] * len(pts)
        self.assertEqual(sorted(fr.flag_far(pts, quiet)), [40, 41, 42])
        self.assertEqual(sorted(fr.flag_far(pts, quiet, None, lists)), [42])  # Spain's list does not name it
        self.assertEqual(sorted(fr.flag_far(pts, [*quiet[:41], True, False], None, lists)), [41, 42])  # an aquarium stays hidden
        self.assertEqual(sorted(fr.flag_far(pts, quiet, [*quiet[:41], True, False], lists)), [41, 42])  # so does a guessed place
        self.assertTrue(fr.at_middle("CA", -96.82, 62.39))
        self.assertFalse(fr.at_middle("CA", -79.4, 43.7))

    def test_lists_are_of_whole_countries(self):
        lists = fr.introduced_lists()
        self.assertIn("US", lists["6MR5M"])  # silver carp
        self.assertTrue(all(re.fullmatch("[A-Z]{2}", c) for lands in lists.values() for c in lands))


if __name__ == "__main__":
    unittest.main()
