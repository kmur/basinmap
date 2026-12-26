"""atlas_numbers.py: the figures of the opening page count a species once."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import atlas_numbers  # noqa: E402


class TestNumbers(unittest.TestCase):
    def test_each_species_once_with_its_largest_count(self):
        frogs = next(iter(atlas_numbers.NOT_FISH))
        base = next(iter(atlas_numbers.SKIP))
        doc = {"maps": [{"id": "cichlidae"}, {"id": "invasive-watch"}, {"id": frogs}, {"id": base}], "species": {
            "A": ["Coptodon zillii", [[0, 60], [1, 50]], {"family": "Cichlidae"}],
            "B": ["Ranitomeya imitator", [[2, 7]], {"family": "Dendrobatidae"}],
            "C": ["Old name", [[0, 5]], {}],
            "D": ["Aus × bus", [[0, 5]], {}],
            "E": ["Only in a build", [[3, 5]], {}]}}
        got = atlas_numbers.numbers(doc, {"C"}, 12, ["2026-12-24T01:00:00", "", "2026-12-11"])
        self.assertEqual(got, {"species": 2, "fishes": 1, "records": 67, "maps": 3, "basins": 12, "oldest": "2026-12-11", "newest": "2026-12-24"})


if __name__ == "__main__":
    unittest.main()
