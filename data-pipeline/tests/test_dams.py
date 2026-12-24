"""The larger dams on each basin's main course (data-pipeline/dams.py)."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from dams import dams_of, main_course, once, place  # noqa: E402


class TestDams(unittest.TestCase):
    def test_only_dams_that_stand_in_a_river_are_read(self):
        row = {"DAM_NAME": "Hoover", "RES_NAME": "Mead", "TIMELINE": "", "INSTREAM": "Instream", "QUALITY": "2: Good",
               "LONG_RIV": "-114.7", "LAT_RIV": "36.0", "CATCH_SKM": "424018"}
        rows = [row, {**row, "DAM_NAME": " ", "TIMELINE": "Modified"}, {**row, "TIMELINE": "Removed"},
                {**row, "INSTREAM": "Offstream"}, {**row, "QUALITY": "5: Unreliable"}]
        self.assertEqual(dams_of(rows), [["Hoover", -114.7, 36.0, 424018.0], ["Mead", -114.7, 36.0, 424018.0]])

    def test_a_dam_and_its_unnamed_twin_are_one(self):
        self.assertEqual(once([["", 1, 1, 9], ["Lock 1", 1.01, 1, 10], ["Lock 2", 1.01, 1, 10], ["", 2, 1, 11]]),
                         [["Lock 1", 1.01, 1, 10], ["Lock 2", 1.01, 1, 10], ["", 2, 1, 11]])

    def test_main_course(self):
        self.assertTrue(main_course(105, 100, 120))
        self.assertFalse(main_course(15, 100, 120), "on a side stream")
        self.assertFalse(main_course(15, 0, 120), "nothing comes down through a headwater basin")

    def test_place(self):
        whole, above = {"a": 100, "b": 150}, {"b": 100}
        low, high = ["Low", 1, 1, 140], ["High", 1, 1, 101]
        self.assertEqual(place([low, high], lambda x, y: ["b"], above, whole), {"b": [high, low]})
        self.assertEqual(place([low], lambda x, y: ["a", "b"], above, whole), {"b": [low]}, "just across the border")
        self.assertEqual(place([["Side", 1, 1, 9]], lambda x, y: ["b"], above, whole), {})


if __name__ == "__main__":
    unittest.main()
