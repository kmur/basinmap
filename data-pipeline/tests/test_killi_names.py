"""Reading a killifish's old names from its synonyms (data-pipeline/killi_names.py)."""
import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import killi_names as kn  # noqa: E402


def name(key, n, author, status="ACCEPTED", rank="SPECIES", **more):
    return {"key": key, "canonicalName": n, "authorship": author, "taxonomicStatus": status, "rank": rank, **more}


GENERA = [name(100 + i, g, a, rank="GENUS") for i, (g, a) in enumerate([("Fundulopanchax", "Myers, 1924"), ("Aphyosemion", "Myers, 1924"), ("Haplochilus", "Agassiz, 1846"), ("Ophthalmolebias", "Costa, 2006")])]
TEXT = json.loads(kn.TEXT.read_text("utf-8"))


class Names(unittest.TestCase):
    def rows(self, *names):
        return kn.rows_of([*GENERA, *names], TEXT, lambda n: "")

    def test_one_description_under_three_genera(self):
        r = self.rows(name(1, "Fundulopanchax gularis", "(Boulenger, 1902)"),
                      name(2, "Aphyosemion gulare", "(Boulenger, 1902)", "SYNONYM", acceptedKey=1),
                      name(3, "Fundulus gulare", "Boulenger, 1902", "SYNONYM", acceptedKey=1),
                      name(4, "Fundulus beauforti", "Ahl, 1924", "SYNONYM", acceptedKey=1))[0]
        self.assertEqual((r["g"], r["o"]), (["Fundulus", "Aphyosemion", "Fundulopanchax"], [["Fundulus beauforti", "Ahl, 1924"]]))

    def test_the_basionym_gives_the_first_name(self):
        r = self.rows(name(1, "Aphyosemion elegans", "(Boulenger, 1899)", basionym="Haplochilus elegans Boulenger, 1899"))[0]
        self.assertEqual((r["f"], r["g"]), ("Haplochilus elegans", ["Haplochilus", "Aphyosemion"]))

    def test_no_genus_before_its_time(self):
        self.assertEqual(self.rows(name(1, "Ophthalmolebias constanciae", "Myers, 1942"))[0]["f"], "")

    def test_the_ending_follows_the_genus(self):
        self.assertEqual({kn.stem(n) for n in ("F. gularis", "A. gulare")}, {"gular"})


if __name__ == "__main__":
    unittest.main()
