"""Common names in a useful order (2026-12-15)."""
import io
import sys
import unittest
from pathlib import Path
from zipfile import ZipFile

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import col_taxonomy as col  # noqa: E402
from common_names import name_key, rank_names  # noqa: E402


class RankNamesTest(unittest.TestCase):
    def test_most_sources_first_spellings_merged(self):
        names = ["Billy Gar", "Champy", "Longnose gar", "Garfish", "Longnose Gar", "Long-nosed Gar", "longnose gar"]
        out = rank_names(names)
        self.assertEqual(out[0], "Longnose gar")  # three sources, the most used spelling
        self.assertEqual(len(out), 5)  # Longnose gar (3), Long-nosed Gar, Billy Gar, Champy, Garfish
        self.assertNotIn("Longnose Gar", out)
        self.assertEqual(name_key("Long-nosed  Gar"), "longnosedgar")

    def test_preferred_wins_and_limit(self):
        self.assertEqual(rank_names([("Mudfish", False), ("Mudfish", False), ("Bowfin", True)])[0], "Bowfin")
        self.assertEqual(len(rank_names([f"Name {i}" for i in range(20)], 10)), 10)
        self.assertEqual(rank_names(["", "  ", "Pike"]), ["Pike"])
        # equal counts: the order the source lists them
        self.assertEqual(rank_names(["Northern pike", "Pike"]), ["Northern pike", "Pike"])


class ColVernacularTest(unittest.TestCase):
    def test_preferred_column_and_ranking(self):
        buf = io.BytesIO()
        with ZipFile(buf, "w") as z:
            z.writestr("VernacularName.tsv", "col:taxonID\tcol:name\tcol:language\tcol:preferred\n"
                       "T1\tChampy\teng\t\nT1\tBilly Gar\teng\t\nT1\tLongnose gar\teng\ttrue\nT1\tLepisosté\tfra\t\n"
                       "T2\tBowfin\teng\t\nX9\tOther\teng\t\n")
        with ZipFile(buf) as z:
            rows = list(col.iter_vernacular(z, {"T1", "T2"}))
        self.assertIn(("T1", "Longnose gar", True), rows)
        self.assertNotIn("Lepisosté", [r[1] for r in rows])
        pack = {"taxa": {"T1": [], "T2": []}}
        col.add_vernacular(pack, rows)
        self.assertEqual(pack["vernacular"]["T1"], ["Longnose gar", "Champy", "Billy Gar"])
        self.assertEqual(pack["vernacular_order"], "ranked")
        col.add_vernacular(pack, [("T2", "Bowfin")])  # old two-field pairs still work
        self.assertEqual(pack["vernacular"]["T2"], ["Bowfin"])


if __name__ == "__main__":
    unittest.main()
