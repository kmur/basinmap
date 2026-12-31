import importlib.util
import unittest
from pathlib import Path

spec = importlib.util.spec_from_file_location("check_species_feed", Path(__file__).resolve().parents[1] / "scripts" / "check_species_feed.py")
check = importlib.util.module_from_spec(spec)
spec.loader.exec_module(check)


class CheckSpeciesFeed(unittest.TestCase):
    feed = {"schema": check.SCHEMA, "maps": [{"id": "a", "version": "v1", "species": 2}], "species": {"K1": ["One a"], "K2": ["Two b"]}}

    def test_a_list_made_from_the_live_maps_passes(self):
        self.assertEqual(check.compare(self.feed, [("a", "v1", {"K1", "K2"})]), [])

    def test_what_differs_is_named(self):
        wrong = " | ".join(check.compare(self.feed, [("a", "v2", {"K1"}), ("b", "v1", {"K3"})]))
        for words in ("a: the list has v1, live is v2", "b: live, but not in the list", "missing from the list: K3", "without records on a live map: K2"):
            self.assertIn(words, wrong)
        self.assertIn("a: in the list, but not live", check.compare(self.feed, []))

    def test_species_gone_since_an_older_copy(self):
        self.assertEqual(check.lost({"species": {"K1": ["One a"], "K9": ["Nine c"]}}, self.feed), ["Nine c (K9)"])


if __name__ == "__main__":
    unittest.main()
