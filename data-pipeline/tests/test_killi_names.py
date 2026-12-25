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

    def test_brackets_when_the_genus_changed(self):
        r = self.rows(name(1, "Fundulopanchax gularis", "Boulenger, 1902"), name(2, "Fundulus gulare", "Boulenger, 1902", "SYNONYM", acceptedKey=1), name(3, "Haplochilus elegans", "Boulenger, 1899"))
        self.assertEqual([(x["s"], x["a"]) for x in r], [("Fundulopanchax gularis", "(Boulenger, 1902)"), ("Haplochilus elegans", "Boulenger, 1899")])

    def test_the_catalogue_corrects_the_backbone(self):
        col = lambda i, n, by, of, ok=False, slip=False: {"id": i, "name": n, "by": by, "of": of, "ok": ok, "syn": not ok, "slip": slip, "sure": ok, "family": "Nothobranchiidae"}
        cat = [col("a", "Aphyosemion ferranti", "(Boulenger, 1910)", "a", ok=True), col("b", "Haplochilus ferranti", "Boulenger, 1910", "a"), col("c", "Haplochilus andamanicus ferranti", "Boulenger, 1910", "a"),
               col("d", "Haplochilus twinus", "Ahl, 1928", "a"), col("e", "Haplochilus twimus", "Ahl, 1928", "a", slip=True)]
        r = kn.rows_of([*GENERA, name(1, "Aphyosemion ferranti", "Boulenger, 1910", basionym="Haplochilus andamanicus ferranti Boulenger, 1910"),
                        name(2, "Haplochilus twinus", "Ahl, 1928", "SYNONYM", acceptedKey=1), name(3, "Haplochilus twimus", "Ahl, 1928", "SYNONYM", acceptedKey=1)], TEXT, lambda n: "", cat)[0]
        self.assertEqual((r["f"], r["a"], r["o"], r["n"]), ("Haplochilus ferranti", "(Boulenger, 1910)", [["Haplochilus twinus", "Ahl, 1928"]], ["Haplochilus twimus"]))

    def test_a_species_the_catalogue_joins_to_another(self):
        cat = [{"id": "a", "name": "Aphyosemion elegans", "by": "(Boulenger, 1899)", "of": "a", "ok": True}, {"id": "b", "name": "Aphyosemion doublei", "by": "Ahl, 1928", "of": "a", "ok": False}]
        n = kn.folded([name(1, "Aphyosemion elegans", "(Boulenger, 1899)"), name(2, "Aphyosemion doublei", "Ahl, 1928"), name(3, "Haplochilus doublei", "Ahl, 1928", "SYNONYM", acceptedKey=2)], cat)
        self.assertEqual([(x["taxonomicStatus"], x.get("acceptedKey")) for x in n], [("ACCEPTED", None), ("SYNONYM", 1), ("SYNONYM", 1)])

    def test_a_species_moved_since(self):
        n = kn.renamed([name(1, "Lacustricola jeanneli", "(Pellegrin, 1935)")], {"Lacustricola jeanneli": "Eremodon jeanneli"})
        self.assertEqual([(x["canonicalName"], x["taxonomicStatus"]) for x in n], [("Eremodon jeanneli", "ACCEPTED"), ("Lacustricola jeanneli", "SYNONYM")])

    def test_goodeids_and_livebearers_are_only_counted(self):
        c = lambda n, f: {"id": n, "name": n, "by": "A, 1900", "of": n, "ok": True, "syn": False, "slip": False, "sure": True, "family": f}
        cat = [c("Fundulus a", "Fundulidae"), c("Cyprinodon b", "Cyprinodontidae"), c("Goodea c", "Goodeidae"), c("Poecilia d", "Poeciliidae"), c("Anableps e", "Anablepidae"), c("Oxyzygonectes f", "Anablepidae")]
        self.assertEqual([x["canonicalName"] for x in kn.missing([], cat)], ["Fundulus a", "Cyprinodon b", "Oxyzygonectes f"])
        self.assertEqual(kn.left_out(cat), {"goodeids": 1, "livebearers": 2})

    def test_the_ending_follows_the_genus(self):
        self.assertEqual({kn.stem(n) for n in ("F. gularis", "A. gulare")}, {"gular"})


if __name__ == "__main__":
    unittest.main()
