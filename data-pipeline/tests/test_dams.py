"""The larger dams on each basin's main course (data-pipeline/dams.py)."""
import struct
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from dams import main_course, place, reservoirs  # noqa: E402


def dbf(rows):
    fields = [("Lake_name", 10), ("Lake_type", 4), ("Wshd_area", 8), ("Pour_long", 8), ("Pour_lat", 8)]
    size = 1 + sum(w for _, w in fields)
    head = 32 + 32 * len(fields) + 1
    out = b"\x03\0\0\0" + struct.pack("<IHH", len(rows), head, size) + b"\0" * 20
    for name, w in fields:
        out += name.encode().ljust(11, b"\0") + b"C\0\0\0\0" + bytes([w]) + b"\0" * 15
    return out + b"\r" + b"".join(b" " + b"".join(str(v).encode().ljust(w) for v, (_, w) in zip(r, fields)) for r in rows)


class TestDams(unittest.TestCase):
    def test_only_lakes_with_a_dam_are_read(self):
        raw = dbf([["Tarn", 1, 5, 1, 2], ["Mead", 2, 400, -114.5, 36], ["", 3, 90, 3, 4]])
        self.assertEqual(reservoirs(raw), [["Mead", -114.5, 36.0, 400.0, 2], ["", 3.0, 4.0, 90.0, 3]])

    def test_main_course(self):
        self.assertTrue(main_course(105, 100, 120))
        self.assertFalse(main_course(15, 100, 120), "on a side stream")
        self.assertFalse(main_course(15, 0, 120), "nothing comes down through a headwater basin")

    def test_place(self):
        whole, above = {"a": 100, "b": 150}, {"b": 100}
        low, high = ["Low", 1, 1, 140, 2], ["High", 1, 1, 101, 2]
        self.assertEqual(place([low, high], lambda x, y: ["b"], above, whole), {"b": [high, low]})
        self.assertEqual(place([low], lambda x, y: ["a", "b"], above, whole), {"b": [low]}, "just across the border")
        self.assertEqual(place([["Side", 1, 1, 9, 2]], lambda x, y: ["b"], above, whole), {})


if __name__ == "__main__":
    unittest.main()
