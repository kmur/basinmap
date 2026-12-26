import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import collector_rivers as cr  # noqa: E402


class Shares(unittest.TestCase):
    def test_both_numbers_are_of_the_map(self):
        caught = [{"s": "A b", "k": "K", "xy": [1.0, 2.0]}] * 30 + [{"s": "A c", "k": "Z", "xy": [1.0, 2.0]}] * 9
        others = [{"s": "A b", "k": "K", "xy": [1.0, 2.0], mark: 1} for mark in "advx"] + [{"s": "A b", "k": "K"}, {"s": "New", "xy": [1.0, 2.0]}]
        rows = cr.shares([{"id": "x", "records": caught + others}], {(1.0, 2.0): "B"}, {"B": {"K": 25, "L": 75}})
        self.assertEqual(rows, {"x": [["B", 25, 100]]}, "never more than the species has on the map, and none that is not on it")
        self.assertEqual(cr.shares([{"id": "x", "records": caught}], {(1.0, 2.0): "B"}, {"B": {"K": 25, "L": 9000}}), {}, "too small a part to speak of")

    def test_rings_of_a_tile(self):
        self.assertEqual(cr.rings_of([9, 0, 0, 26, 20, 0, 0, 20, 19, 0, 15]), [[(0, 0), (10, 0), (10, 10), (0, 10)]])

    def test_the_published_file(self):
        data = Path(cr.PEOPLE).parent
        doc = json.loads((data / "collector-rivers.json").read_text("utf-8"))["people"]
        self.assertLessEqual(set(doc), {p["id"] for p in json.loads(cr.PEOPLE.read_text("utf-8"))["people"]})
        for rows in doc.values():
            for _basin, mine, every in rows:
                self.assertTrue(cr.MANY <= mine <= every and mine >= cr.PART * every)


if __name__ == "__main__":
    unittest.main()
