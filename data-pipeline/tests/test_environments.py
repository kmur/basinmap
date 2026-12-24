"""environments.py: which species live only in the sea."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import environments  # noqa: E402


class Environments(unittest.TestCase):
    def test_code_and_sea_only(self):
        self.assertEqual(environments.code(["marine", "brackish", "terrestrial"]), "bm")
        self.assertEqual(environments.code(None), "")
        self.assertTrue(environments.sea_only("bm"))
        self.assertFalse(environments.sea_only("bfm"))  # shads, eels, salmon
        self.assertFalse(environments.sea_only("b"))
        self.assertFalse(environments.sea_only(""))


if __name__ == "__main__":
    unittest.main()
