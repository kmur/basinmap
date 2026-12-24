"""basin_maps.py: which maps have records in which basin."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import basin_maps  # noqa: E402


class TestBasinMaps(unittest.TestCase):
    def test_whole_rivers_join_their_basins(self):
        bits = basin_maps.table([["7060000010"], ["7060000010", "7060000020"], ["7060000030"]])
        pfaf = {"7060000010": "731801", "7060000020": "731802", "7060000030": "742100"}
        self.assertEqual(basin_maps.whole_rivers(bits, pfaf, {"7030000010": "731", "7030000020": "742", "7030000030": "999"}),
                         {"7030000010": "3", "7030000020": "4"})

    def test_larger_files_and_named_species(self):
        files = [{"a": 2300, "b": 2300}, {"a": 9000, "b": 2310}, {"a": 2320}]
        self.assertEqual(basin_maps.with_records(files, [["b"], [], []]), [{"b"}, {"a"}, set()])

    def test_home_view_leaves_strays_out(self):
        middle = {str(i): (-90 + i, 40) for i in range(10)} | {"far": (120, 30)}
        records = {str(i): 100 for i in range(10)} | {"far": 1}
        view = basin_maps.home_view(records | {str(i): 100 for i in range(10, 40)}, middle | {str(i): (-90 + i / 2, 41) for i in range(10, 40)})
        self.assertLess(view[2], -60)
        self.assertIsNone(basin_maps.home_view({str(i): 100 for i in range(10)}, middle))

    def test_a_phone_opens_on_one_part_of_the_world(self):
        middle = {f"7{i}": (-100 + i, 45) for i in range(20)} | {f"e{i}": (110 + i, 50) for i in range(20)}
        records = {b: 5 if b[0] == "e" else 50 for b in middle}
        self.assertEqual(basin_maps.narrow_view(records, middle), [-102, 43, -79, 47])
        self.assertIsNone(basin_maps.narrow_view({"1": 5, "2": 5}, middle))

    def test_table(self):
        self.assertEqual(basin_maps.table([{"x"}] + [set()] * 26 + [{"x", "y"}]), {"x": "1.2", "y": "0.2"})


if __name__ == "__main__":
    unittest.main()
