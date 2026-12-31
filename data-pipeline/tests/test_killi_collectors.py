import json
import sys
import unittest
import unittest.mock
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import killi_collectors as kc  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]


def rec(key, number, by, **more):
    return {"key": key, "catalogNumber": number, "recordedBy": by, "datasetKey": more.pop("ds", "d"), **more}

PROVINCES = ("", "Riau, Sumatra", "Jambi, Sumatra")  # all that is said of a species whose authors keep the site back


class Collectors(unittest.TestCase):
    def test_who_named_a_fish_follows_the_corrected_names(self):
        checked = [{"s": "A omega", "a": "(Sonnenberg, 2007)", "f": "C omega", "n": []}, {"s": "A b", "a": "(Radda, 1970)", "f": "F b", "n": [], "k": "K1"}, {"s": "A c", "a": "Lustosa-Radda, 2023", "f": "A c", "n": []}]
        had = [{"s": "C omega", "by": "Radda, 1971"}, {"s": "Poecilia d", "by": "Radda, 1980"}]
        self.assertEqual(kc.named_by("Radda", had, checked), [{"s": "A b", "by": "(Radda, 1970)", "k": "K1"}, {"s": "Poecilia d", "by": "Radda, 1980"}])

    def test_one_jar_published_twice_is_one_row(self):
        museum = rec(2, "BE_RMCA_Vert.1973.039.P.1573-1575", "Roloff, E.", institutionCode="RMCA", species="A b", year=1964, locality="Guinea;;Kenema")
        copy = rec(1, "P 73039.157373039.1575", "Roloff E.", institutionCode="FishBase", species="A b", decimalLatitude=8.05, decimalLongitude=-11.2)
        self.assertEqual(kc.jar(museum), kc.jar(copy))
        self.assertEqual(kc.jar(rec(1, "P - 75150", "x", institutionCode="FishBase")), kc.jar(rec(2, "BE_RMCA_Vert.P.75150", "x")))
        self.assertEqual(kc.jar(rec(1, "P - 7084", "x", institutionCode="FishBase")), kc.jar(rec(2, "BE_RMCA_Vert.P.7084", "x")))
        j = kc.join([copy, museum], "roloff")
        self.assertEqual((j["key"], j["year"], j["place"], j["xy"], j["fishbase"]), (2, 1964, "Kenema", [-11.2, 8.05], False))

    def test_given_is_not_collected(self):
        self.assertIsNone(kc.collected("Roloff ded. IX.1966", 1966))
        self.assertEqual(kc.collected("Roloff leg. XI.1963, ded. IX.1974", 1974), 1963)
        self.assertEqual(kc.collected("Clausen u. Scheel leg. 1966, Zoologisches Museum K", 1992), 1966)
        self.assertEqual(kc.collected("Scheel, J.J.", 1969), 1969)
        self.assertEqual(kc.jar(rec(1, "P A0064.0271A0064.0291", "x", institutionCode="FishBase")), kc.jar(rec(2, "BE_RMCA_Vert.2000.064.P.0271-0291", "x")))
        self.assertTrue(kc.another_collected("Todd leg. 1964, Roloff ded. IX.1966", r"\broloff\b"))
        self.assertFalse(kc.another_collected("Roloff leg. 1964", r"\broloff\b") or kc.another_collected("leg. Roloff", r"\broloff\b"))

    def test_names_beside(self):
        self.assertEqual(kc.beside("Clausen, H.S.; Scheel, J.", r"\bscheel\b"), ["Clausen"])
        self.assertEqual(kc.beside("J. & G. Gery", r"\bg[eé]ry\b"), [])
        self.assertEqual(kc.beside("Watters, Cooper & Schmidt", r"\bwatters\b"), ["Cooper", "Schmidt"])
        self.assertEqual(kc.beside("DCT, J.E. Thomerson, O. Leon, C. Marrero.", r"\bthomerson\b"), ["Leon", "Marrero"])
        self.assertEqual(kc.beside("Hannerz, Ulf; Scheel, J.", r"\bscheel\b"), ["Hannerz"])
        rows = [{"w": ["Ruud Wildekamp"]}, {"w": ["Barry Cooper"]}, {"w": ["Cooper", "Acuna Minaya"]}]
        kc.settle(rows, [{"short": "Wildekamp", "match": r"\bwildekamp\b"}], {})
        self.assertEqual([r["w"] for r in rows], [["Wildekamp"], ["Cooper"], ["Cooper", "Acuna Minaya"]])

        rows = [{"w": ["Goncalves"]}, {"w": ["Gonçalves", "Lanes"]}]
        kc.settle(rows, [], {"Lanes": "Lanés"})
        self.assertEqual([r["w"] for r in rows], [["Gonçalves"], ["Gonçalves", "Lanés"]])
        self.assertEqual(kc.beside("Vermeulen F.B.M. Suijker  W.H. & Collier G.E", r"\bvermeulen\b"), ["Collier"])
        self.assertEqual(kc.beside("P.V. LOISELLE; LOCAL FISHERMEN; A.R. SAUNDERS", r"\bloiselle\b"), ["Saunders"])
        self.assertEqual(kc.beside("Parker-Import 1975, Berkenkamp ded. I. 1976", r"\bberkenkamp\b"), [])

    def test_every_fish_also_the_given_ones(self):
        col = lambda key, name, order: {kc.COL: {"classification": [{"rank": "ORDER", "name": order, "key": "o"}, {"rank": "SPECIES", "name": name, "key": key}]}}
        gave = lambda who: json.dumps({"donorName": who})
        p = {"match": r"\bbates\b", "every_fish": {"until": 1940, "country": {"CG": ["GQ", "why"]}, "rivers": [["Ja", r"\bja\b(?! & )", "the Dja", "1"], ["Benito", "benito", "the Mbini", "2"]],
                                                    "villages": [[r"\bbitye\b", [12.37, 3.02], ""]]}}
        rs = [rec(1, "1907.5.22.179", "", institutionCode="NHMUK", locality="Ja River at Bitye", countryCode="CM", dynamicProperties=gave("George Latimer Bates"), classifications=col("S", "Synodontis b", "Siluriformes")),
              rec(2, "1901.8.1.111", "G Bates", institutionCode="NHMUK", locality="French Congo", waterBody="Benito River", countryCode="CG", classifications=col("T", "Threatened a", "Cichliformes")),
              rec(3, "1963.3.12.1", "G Bates", institutionCode="NHMUK", locality="Between the Ja & the Muomu", countryCode="CM", classifications=col("U", "Unmapped c", "Elopiformes")),
              rec(4, "9", "", locality="Bates Point"), rec(5, "10", "Bates", locality="left out")]
        rows = {r["s"]: r for r in kc.all_fishes(p, rs, {"S": ["Synodontis batesii", [], {}], "T": ["Threatened a", [], {"sensitive": 1}]}, {"5": ""})}
        self.assertEqual(sorted(rows), ["Synodontis batesii", "Threatened a", "Unmapped c"])
        a, b, c = (rows[k] for k in sorted(rows))
        self.assertEqual((a["k"], a["d"], a["e"], a["b"], a["xy"], a["v"], a["o"]), ("S", 1, 1907, "Ja", [12.37, 3.02], 1, "Catfishes"))
        self.assertEqual((b["c"], b["x"], "p" in b, "b" in b, "g" in b, "d" in b), ("GQ", 1, False, False, False, False))
        self.assertEqual(("k" in c, "e" in c, "b" in c, c["o"]), (False, False, False, "Other fishes"))

    def test_the_other_fishes_of_a_killifish_collector(self):
        col = lambda name, order: {kc.COL: {"classification": [{"rank": "ORDER", "name": order, "key": "o"}, {"rank": "SPECIES", "name": name, "key": name}]}}
        rs = [rec(1, "1", "Huber J.", year=1978, countryCode="GA", classifications=col("Barbus a", "Cypriniformes")), rec(2, "2", "Huber J.", year=1878, countryCode="FR", classifications=col("Barbus b", "Cypriniformes"),
                  verbatimLocality="Aquarium / Date de récolte: 01.05.1970 - 31.05.1970"),
              rec(3, "3", "Huber J.", countryCode="KI", classifications=col("Caranx c", "Carangiformes")), rec(4, "4", "Huber J.", countryCode="GA", classifications=col("Aphyosemion d", "Cyprinodontiformes")),
              rec(5, "5", "Todd leg., Huber ded. 1978", countryCode="GA", classifications=col("Barbus e", "Cypriniformes"))]
        p = {"id": "x", "surname": "Huber", "match": r"\bhuber\b", "other_fishes": {"names": r"huber J\.", "years": [1970, 2010], "only_in": ["GA", "FR"], "wrong_country": {"FR": ["GF", "why"]}}}
        person = {"records": [{"s": "Aphyosemion d", "c": "GA", "g": 9}], "named": []}
        with unittest.mock.patch.object(kc, "written_names", lambda **w: ["Huber J.", "L. Huber"]), unittest.mock.patch.object(kc, "every", lambda ex, **w: rs if w["recordedBy"] == ["Huber J."] else []):
            kc.widen(person, p, {"people": [], "leave_out": {}}, [], {}, "", None, "2026-12-26")
        self.assertEqual([(r["s"], r["c"], r["o"], r.get("y"), r.get("a")) for r in person["records"]],
                         [("Aphyosemion d", "GA", "Killifishes", None, None), ("Barbus a", "GA", "Barbs and other carps", 1978, None), ("Barbus b", "GF", "Barbs and other carps", None, 1)])
        self.assertEqual(person["all"], 1)
        self.assertEqual(kc.harvested(rs[1]), 1970)

    def test_private_observers_and_x_rays_stay_out(self):
        p = {"surname": "Christy", "short": "Christy", "match": r"\bchristy\b", "every_fish": {"until": 1936, "country": {}, "rivers": [], "villages": []}}
        rs = [rec(1, "a", "Christy", species="A b"), rec(2, "b", "Christy", species="A b", ds=kc.INATURALIST), rec(3, "c", "Christy", species="A b", basisOfRecord="MACHINE_OBSERVATION")]
        self.assertEqual([r["g"] for r in kc.all_fishes(p, rs, {}, {})], [1])

    def test_exactly_these_spellings(self):
        p = {"surname": "Darwin", "match": "darwin", "every_fish": {"names": ["Darwin, C."], "countries": ["CL"]}}
        with unittest.mock.patch.object(kc, "ask", return_value={"facets": [{"counts": []}]}) as ask, unittest.mock.patch.object(kc, "every", return_value=[]) as every:
            kc.fishes_near(p, unittest.mock.Mock(map=map))
        self.assertEqual(every.call_args.kwargs["recordedBy"], ["Darwin, C."])
        self.assertEqual(every.call_args.kwargs["country"], ["CL"])
        self.assertNotIn("q", ask.call_args.kwargs)

    def test_a_number_that_is_not_a_jars(self):
        people = {"people": [{"id": "x", "name": "X Volcan", "short": "Volcan", "surname": "Volcan", "years": "", "bio": "", "sources": [], "match": r"\bvolcan\b", "after": []}], "leave_out": {}, "aquarium": {}, "country": {}, "country_of_place": {}, "wrong_country": {}, "same_number": {"permit": ""}, "leave_out_datasets": {"dna": ""}}
        rs = [rec(k, "10210", "Volcan", ds=ds, species="A b", year=2012) for k, ds in ((1, "permit"), (2, "permit"), (3, "museum"), (4, "museum"), (5, "dna"))]
        rows = kc.build(people, {"x": rs}, [], {"species": []}, {}, {}, "2026-12-25")["people"][0]["records"]
        self.assertEqual(sorted((r["g"], r.get("y"), r["n"]) for r in rows), [(1, None, ""), (2, None, ""), (3, 2012, "10210")])
        self.assertEqual([kc.museum(*x) for x in [("INBIO-VE", "MCNG-Pe7127"), ("CIMC, UFRJ", "CIMC 8628"), ("University of Texas Biodiversity Collections (UTBC)", "1"), ("USNM", "USNM 1")]], ["MCNG", "CIMC", "UTBC", "USNM"])

    def test_a_common_surname(self):
        costa = next(p["match"] for p in json.loads(kc.PEOPLE.read_text("utf-8"))["people"] if p["id"] == "costa")
        yes = ["W. Costa", "W. J. E. M. Costa & A. C. Bacellar", "Costa & Bove", "W Costa et al.", "W. J, E. M. Costa & A. C. Bacellar"]
        no = ["Adjany Costa", "Ernst Swartz; Luis da Costa", "Costa, Christophe", "TIAGO VIANA DA COSTA", "Adjany Costa; Ben C.W. van der Waal"]
        self.assertEqual(kc.names_of(costa, yes + no), sorted(yes))
        nagy = next(p["match"] for p in json.loads(kc.PEOPLE.read_text("utf-8"))["people"] if p["id"] == "nagy")
        self.assertEqual(kc.names_of(nagy, ["Nagy, P.", "Nagy P.", "Nagy & Milvertz", "B. Nagy"]), ["B. Nagy", "Nagy & Milvertz"])
        self.assertEqual(kc.names_of(r"\bhuber\b", ["huber", "Nicolas Hubert", "Radda & Huber"]), ["Radda & Huber", "huber"])

    def test_sensitive_species_keep_no_place(self):
        people = {"people": [{"id": "x", "name": "X Roloff", "short": "Roloff", "surname": "Roloff", "years": "", "bio": "", "sources": [], "match": r"\broloff\b", "after": []}], "leave_out": {}, "aquarium": {}, "country": {}, "country_of_place": {}, "wrong_country": {}}
        r = rec(5, "N1", "Roloff", species="A b", countryCode="SL", locality="Kenema", decimalLatitude=8, decimalLongitude=-11)
        row = kc.build(people, {"x": [r]}, [], {"species": [{"key": "K", "name": "A b"}]}, {}, {"K": {}}, "2026-12-25")["people"][0]["records"][0]
        self.assertEqual(row, {"s": "A b", "c": "SL", "m": "", "k": "K", "x": 1})

    def test_the_published_file(self):
        doc = json.loads((ROOT / "src/frontend/data/collectors.json").read_text("utf-8"))
        self.assertEqual([p["id"] for p in doc["people"]], [p["id"] for p in json.loads(kc.PEOPLE.read_text("utf-8"))["people"]])
        for p in doc["people"]:
            self.assertTrue((len(p["records"]) >= 15 or p["id"] in ("lange", "schwartz", "figueiredo", "mulyadi")) and p["sources"] and p["bio"], p["id"])
            self.assertFalse([r for r in p["records"] if kc.withheld([r["s"]]) and (not r.get("x") or r.get("p") not in PROVINCES[1:])], "the exact site is its authors' secret")
            self.assertFalse([r for r in p["records"] if r.get("x") and (r.get("p", "") not in PROVINCES or r.get("xy") or r.get("g") or r.get("n"))])


if __name__ == "__main__":
    unittest.main()
