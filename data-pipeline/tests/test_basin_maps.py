"""basin_maps.py: which maps have records in which basin."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import basin_maps  # noqa: E402


class TestBasinMaps(unittest.TestCase):
    def test_larger_files_and_named_species(self):
        files = [{"a": 2300, "b": 2300}, {"a": 9000, "b": 2310}, {"a": 2320}]
        self.assertEqual(basin_maps.with_records(files, [["b"], [], []]), [{"b"}, {"a"}, set()])

    def test_table(self):
        self.assertEqual(basin_maps.table([{"x"}] + [set()] * 26 + [{"x", "y"}]), {"x": "1.2", "y": "0.2"})


if __name__ == "__main__":
    unittest.main()
