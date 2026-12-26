import unittest

from basin_collectors import inside, rings_of, together, usable


class BasinCollectors(unittest.TestCase):
    def test_a_ring_and_its_hole(self):
        zig = lambda n: (n << 1) ^ (n >> 31)
        square = lambda dx, dy, size: [9, zig(dx), zig(dy), 26, zig(size), 0, 0, zig(size), zig(-size), 0, 15]
        rings = rings_of(square(0, 0, 10) + square(4, -6, 2))  # the pen is at (0, 10) after the first
        self.assertEqual(rings, [[(0, 0), (10, 0), (10, 10), (0, 10)], [(4, 4), (6, 4), (6, 6), (4, 6)]])
        self.assertTrue(inside(rings, 1, 1))
        self.assertFalse(inside(rings, 5, 5))
        self.assertFalse(inside(rings, 11, 5))

    def test_only_sure_records_count(self):
        self.assertTrue(usable({"xy": [1, 2]}))
        for left_out in ({}, {"xy": [1, 2], "a": 1}, {"xy": [1, 2], "d": 1}, {"xy": [1, 2], "v": 1}, {"xy": [1, 2], "x": 1}, {"xy": [1, 2], "m": "iNaturalist"}):
            self.assertFalse(usable(left_out))
        people = [{"id": "a", "records": [{"xy": [1, 2], "y": 1960}, {"xy": [1, 2]}, {"xy": [1, 2], "y": 1950}, {"xy": [9, 9]}]}, {"id": "b", "records": [{"xy": [1, 2]}, {"xy": [1, 2], "a": 1}]}]
        self.assertEqual(together(people, {(1, 2): "77"}), {"77": [["a", 3, 1950, 1960], ["b", 1, 0, 0]]})


if __name__ == "__main__":
    unittest.main()
