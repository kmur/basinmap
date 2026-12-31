import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import ichthyologists as ich  # noqa: E402


def usage(key, name, author, status="accepted", now=None, env=("freshwater",), classes=("Teleostei",)):
    u = {"id": key, "status": status, "name": {"scientificName": name, "authorship": author}, "environments": list(env)}
    if now:
        u["accepted"] = {"id": now[0], "name": {"scientificName": now[1]}}
    return {"usage": u, "classification": [{"rank": "class", "name": c} for c in classes]}


def specimen(key, col, by, names, **more):
    return {"key": key, "typeStatus": "Syntype", "countryCode": "GT", "recordedBy": by, "institutionCode": "NHMUK", "catalogNumber": str(key), "dynamicProperties": json.dumps({"determinationNames": names + " | Aa bella (Günther, 1864)"}), "scientificName": names, "datasetKey": ich.LONDON,
            "classifications": {ich.COL: {"classification": [{"rank": "SPECIES", "key": col}]}}, **more}


class Ichthyologists(unittest.TestCase):
    def test_a_namesake_is_known_by_the_company(self):
        fang = {"surname": "Fang", "active": [1995, 2011], "not_with": "Chen|Ding"}
        self.assertEqual([ich.own_year(a, fang) for a in ("Kullander & Fang, 2009", "Chen & Fang, 2009", "Fang, 1930")], [2009, None, None])

    def test_whose_name(self):
        self.assertEqual(ich.year_of("(Günther, 1864)", "Günther", [1853, 1914]), 1864)
        self.assertEqual(ich.year_of("Regan & Trewavas, 1932", "Trewavas", [1925, 1995]), 1932)
        self.assertIsNone(ich.year_of("Boulenger in Günther, 1864", "Günther", [1853, 1914]))
        self.assertIsNone(ich.year_of("Günther, 1980", "Günther", [1853, 1914]))
        self.assertIsNone(ich.year_of("Smith-Günther, 1864", "Günther", [1853, 1914]))

    def test_senders(self):
        self.assertEqual(ich.sender({"recordedBy": "Mr  O Salvin"}, {"O Salvin": "Osbert Salvin"}), "Osbert Salvin")
        self.assertEqual(ich.sender({"dynamicProperties": json.dumps({"donorName": "Dr John Rae"})}, {}), "John Rae")

    def test_one_way_to_write_a_name(self):
        for raw, name in (("Eigenmann, Carl H.; et al", "Carl H. Eigenmann"), ("Haseman;John;;", "John Haseman"), ("Poll M.", "M. Poll"), ("Kullander, SO", "S. O. Kullander"), ("Unknown", ""), ("O Salvin", "O. Salvin"),
                          ("Inconnu And Washington Usnm, M.", "Washington museum"), ("S. E. Meek, S. F. Hildebrand", "S. E. Meek, S. F. Hildebrand"), ("Captain Dow", "Captain Dow"), ("de Witte, G.-F.", "G.-F. de Witte")):
            self.assertEqual(ich.tidy(raw), name)
        self.assertEqual(ich.one_person(["C. Eigenmann", "C. H. Eigenmann", "Carl H. Eigenmann", "C. X. Eigenmann", "J. Clark"]),
                         {"C. Eigenmann": "Carl H. Eigenmann", "C. H. Eigenmann": "Carl H. Eigenmann", "Carl H. Eigenmann": "Carl H. Eigenmann", "J. Clark": "J. Clark"})

    def test_types_that_cannot_be_the_authors(self):
        def of(museum, status="Syntype"):
            return ich.own_type({"scientificName": "Aa bella (Cope, 1870)", "typeStatus": status, "institutionCode": museum}, "bella", "Cope", 1870)
        self.assertEqual([of("ANSP"), of("MCP"), of("ROM", "Type")], [True, False, False])

    def test_one_name_in_two_spellings_keeps_its_type_specimens(self):
        for old, now in (("batesi", "batesii"), ("ansorgei", "ansorgii"), ("affine", "affinis"), ("afer", "afrum"), ("satur", "satura")):
            self.assertEqual(ich.stem(old), ich.stem(now))
        self.assertNotEqual(ich.stem("ituriensis"), ich.stem("iturii"))
        self.assertTrue(ich.own_type({"scientificName": "Barbus batesi Boulenger, 1903", "typeStatus": "Holotype", "datasetKey": ich.LONDON}, "batesii", "Boulenger", 1903))

    def test_why_a_name_is_gone(self):
        def why(name, y, now, by, status="synonym", **more):
            return ich.why_gone({"status": status, "name": {"scientificName": name, **more}, "accepted": {"name": {"scientificName": now, "authorship": by}}}, y, {"surname": "Boulenger", "active": [1877, 1937]})
        self.assertEqual(why("Alestes jacksoni", 1912, "Brycinus jacksonii", "(Boulenger, 1912)"), "spelling")
        self.assertEqual(why("Bagrus occipitalis", 1902, "Bagrus orientalis", "Boulenger, 1902", nomStatus="orthographic variant"), "spelling")
        self.assertEqual(why("Acestra gladius", 1898, "Farlowella oxyrryncha", "(Kner, 1853)"), "older")
        self.assertEqual(why("Alestes natalensis", 1904, "Brycinus lateralis", "(Boulenger, 1900)"), "own")
        self.assertEqual(why("Hydrocyon vittatus", 1898, "Hydrocynus vittatus", "Castelnau, 1861"), "used")
        self.assertEqual(why("Synodontis ornatus", 1920, "Synodontis ornatissimus", "Gosse, 1982"), "younger")
        self.assertEqual(why("Barbus platystomus", 1902, "Labeobarbus intermedius", "(Rüppell, 1835)", "ambiguous synonym"), "unsure")

    def test_philadelphia_keeps_what_we_had(self):
        doc = {"species": [{"s": "Aa bella", "t": [{"h": "NHMUK"}]}, {"s": "Aa cara"}]}
        ich.philadelphia_kept(doc, {"species": [{"s": "Aa bella", "t": [{"h": "ANSP", "n": "1"}, {"h": "NHMUK"}]}]})
        self.assertEqual([t["h"] for t in doc["species"][0]["t"]], ["NHMUK", "ANSP"])
        self.assertNotIn("t", doc["species"][1])

    def test_genera_namesakes_and_inventions(self):
        maps = {"maps": [{"id": "cichlidae"}], "species": {"A": ["Aa bella", [[0, 9, 2]]]}}
        p = {"id": "r", "name": "R", "short": "R", "surname": "Raf", "years": "", "active": [1808, 1842], "bio": "", "sources": [], "leave_out": "alienus", "invented": [["Dd fictus", "diamond fish"]], "invented_story": "A joke."}
        genera = [usage("1", "Aa", "Raf, 1820", env=("freshwater", "marine")), usage("2", "Mm", "Raf, 1820", env=("marine",)), usage("3", "Bb", "Raf, 1920"), usage("4", "Ff", "Raf, 1819")]
        self.assertEqual([g["s"] for g in ich.rank_one(p, genera, maps)], ["Aa", "Ff"])
        d = ich.build(p, [usage("A", "Aa bella", "Raf, 1820"), usage("x", "Aa alienus", "Raf, 1820"), usage("d", "Dd fictus", "Raf, 1820", "synonym", ("A", "Aa bella"))], [], maps, "2026-12-26")
        self.assertEqual(([s["s"] for s in d["species"]], d["gone"], d["invented"]), (["Aa bella"], [], [["Dd fictus", "diamond fish"]]))

    def test_a_page(self):
        p = {"id": "g", "name": "G", "short": "G", "surname": "Günther", "years": "", "active": [1853, 1914], "bio": "", "sources": [], "after": []}
        maps = {"maps": [{"id": "cichlidae"}], "species": {"A": ["Aa bella", [[0, 9, 2]]], "T": ["Tt rarus", [[0, 5, 1]], {"sensitive": 1}], "Z": ["Zz old", [[0, 3, 1]]]}}
        usages = [usage("A", "Aa bella", "(Günther, 1864)"), usage("T", "Tt rarus", "Günther, 1866"), usage("S", "Ss maris", "Günther, 1860", env=("marine",)),
                  usage("a", "Bb bellus", "Günther, 1864", "synonym", ("A", "Aa bella")), usage("z", "Zz honorum", "Günther, 1862", "synonym", ("Z", "Zz old")), usage("y", "Zz hornorum", "Günther, 1862", "synonym", ("Z", "Zz old")),
                  usage("F", "Rana g", "Günther, 1858", classes=("Amphibia",))]
        types = [specimen(1, "A", "O Salvin", "Bb bellus Günther, 1864", locality="Lake Amatitlan"), specimen(2, "A", "x", "Other name Smith, 1900"), specimen(3, "T", "y", "Tt rarus Günther, 1866", locality="secret")]
        self.assertFalse(ich.own_type({"scientificName": "Aa bella (Günther, 1864)", "typeStatus": "Paratype", "year": 1960}, "bella", "Günther", 1864), "caught too late")
        self.assertTrue(ich.own_type({"scientificName": "Aa bella (Günther, 1864)", "typeStatus": "Syntype", "year": 1860}, "bella", "Günther", 1864))
        d = ich.build(p, usages, types, maps, "2026-12-26")
        self.assertEqual([s["s"] for s in d["species"]], ["Aa bella", "Tt rarus"])
        self.assertEqual([(t["w"], t["p"]) for t in d["species"][0]["t"]], [("O. Salvin", "Lake Amatitlan")])
        self.assertEqual(d["species"][1]["t"], [{"t": "Syntype", "c": "GT", "w": "Y", "x": 1}])
        self.assertEqual(d["gone"], [{"s": "Zz honorum", "y": 1862, "now": "Zz old", "why": "unsure", "k": "Z", "also": ["Zz hornorum"]}])
        self.assertEqual(d["also"], [["Fishes of the sea", 1], ["Frogs and other amphibians", 1]])

    def test_other_animals_only_for_those_who_worked_on_them(self):
        shell = {"classification": [{"name": "Mollusca", "rank": "phylum"}, {"name": "Unionida", "rank": "order"}]}
        fish = {"classification": [{"name": "Teleostei", "rank": "class"}]}
        self.assertEqual([ich.kind_of(shell, ["fishes"]), ich.kind_of(shell, ["fishes", "mussels"]), ich.kind_of(fish, ["mussels"]), ich.kind_of(fish, ["fishes"])], ["", "mussels", "", "fishes"])


if __name__ == "__main__":
    unittest.main()
