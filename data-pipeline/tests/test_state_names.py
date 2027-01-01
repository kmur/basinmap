"""data-pipeline/state_names.py: names of states and provinces for records without coordinates."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from state_names import build, fold  # noqa: E402


class StateNames(unittest.TestCase):
    def test_fold(self):
        self.assertEqual(fold("Estado de São Paulo"), "sao paulo")
        self.assertEqual(fold("Province"), "province")

    def test_build(self):
        rows = [{"iso_3166_2": "MG-M", "iso_a2": "MG", "adm1_code": f"MDG-{i}", "name": n, "name_alt": "Majunga", "region": "West"} for i, n in ((1, "Boeny"), (2, "Sofia"))]
        rows.append({"iso_3166_2": "MG-T", "iso_a2": "MG", "adm1_code": "MDG-3", "name": "Itasy", "region": "West", "woe_name": ""})
        doc = build(rows, {"MDG-1", "MDG-2", "MG-T"})
        self.assertEqual(doc["MG"]["majunga"], "MDG-1 MDG-2")  # the code they share names neither
        self.assertEqual(doc["MG"]["itasy"], "MG-T")
        self.assertNotIn("west", doc["MG"])


if __name__ == "__main__":
    unittest.main()
