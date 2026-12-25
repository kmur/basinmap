"""Tests for killi_villages.py: which GeoNames lines become a village."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from killi_villages import around, cell, row_of  # noqa: E402


def line(name, other, lat, lon, kind="P"):
    return "\t".join(["1", name, name, other, str(lat), str(lon), kind, "PPL", "CM", ""])


class Villages(unittest.TestCase):
    near = around({cell(6.4, 10.3)})

    def test_a_settlement_near_a_record(self):
        self.assertEqual(row_of(line("Missaje", "Maisaji,Missaje", 6.58303, 10.55255), self.near), ["Missaje", "6.58", "10.55", "CM", "Maisaji"])

    def test_left_out(self):
        self.assertEqual(row_of(line("Missaje", "", 2.0, 14.0), self.near), [])
        self.assertEqual(row_of(line("Missaje", "", 6.58, 10.55, "H"), self.near), [])


if __name__ == "__main__":
    unittest.main()
