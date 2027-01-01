"""Rules that find connections. Every person, fish and record here is invented."""
import copy
import json
import tempfile
import unittest
from pathlib import Path

from test_registry import REAL
import registry as g
import registry_discover as d

ADA, BRUNO, CLEO, DORA, TRIP = "bm-9001", "bm-9002", "bm-9003", "bm-9004", "bm-9005"


def world(records=(), kept=None, relations=(), bio="", identified=None):
    """Ada (born 1850) collects; Bruno and Dora name fishes; Cleo draws; the expedition is Ada's."""
    who = [(ADA, "person", "Ada Quillfeather", "collector", "ada"), (BRUNO, "person", "Bruno Tarnwater", "ichthyologists", "bruno"), (CLEO, "person", "Cleo Inkwell", "illustrators", "cleo"),
           (DORA, "person", "Dora Fennimore", "ichthyologists", "dora"), (TRIP, "expedition", "Lake Nowhere Expedition", "collector", "trip")]
    ents = [{"id": i, "type": t, "name": n, "pages": [[k, p]]} for i, t, n, k, p in who]
    reg = {**copy.deepcopy(REAL), "entities": ents, "names": [{"name": "A. Quillfeather", "entity": ADA, "identity": "confirmed", "by": "A. Curator", "on": "2026-12-31", "basis": "her field book"}], "eponyms": [{"entity": ADA, "name": "Aa quilli", "rank": "species", "by": "Fennimore, 1896", "now": "Aa cara"}, {"entity": ADA, "name": "Aa bella", "rank": "species", "by": "(Tarnwater, 1890)", "named_by": [BRUNO]}, {"entity": CLEO, "name": "Inkwellia", "rank": "genus", "by": "Fennimore, 1899", "named_by": [DORA]}], "relations": list(relations)}
    fish = [{"s": "Aa bella", "a": "(Tarnwater, 1890)", "k": "K1"}, {"s": "Aa cara", "a": "Tarnwater & Fennimore, 1895", "k": "K2"}]
    files = {"collectors": {"people": [{"id": "ada", "named": [], "species": [], "after": [{"s": "Aa bella", "k": "K1"}, {"s": "Aa quilli", "k": "K2"}], "records": list(records)}, {"id": "trip", "named": [], "species": [], "records": []}]},
             "ichthyologist-bruno": {"species": fish}, "ichthyologist-dora": {"species": fish[1:]}, "first-specimens": {"species": {}},
             "illustrator-cleo": {"drawings": [{"id": "c1", "date": "1870/1872", "fish": [{"s": "Aa bella", "k": "K1"}]}, {"id": "c2", "date": "1889", "fish": [{"s": "Aa bella", "k": "K1"}]}]}}
    pages = {("collector", "ada"): {"years": "1850\u20131920", "bio": bio}, **{(k, p): {} for _, _, _, k, p in who[1:]}}
    real, d.cards = d.cards, lambda: pages
    try:
        with tempfile.TemporaryDirectory() as t:
            for n, doc in files.items():
                (Path(t) / f"{n}.json").write_text(json.dumps(doc), encoding="utf-8")
            site = d.Site(reg, Path(t), kept, identified)
    finally:
        d.cards = real
    return reg, site


def caught(key="K1", **more):
    return {"s": "Aa bella", "c": "BR", "m": "XM", "k": key, "t": "Holotype", "g": 7, "y": 1880, **more}


def links(found, rule):
    return [(r["type"], r["from"], r["to"]) for r in found if r["rule"] == rule]


class Rules(unittest.TestCase):
    def run_it(self, *a, **k):
        reg, site = world(*a, **k)
        return (*d.discover(reg, site), reg, site)

    def test_who_named_what_whom_and_with_whom(self):
        found, wrong, _, _ = self.run_it([caught()])
        self.assertEqual(links(found, "types-from"), [("named-from", BRUNO, ADA)])
        self.assertEqual(links(found, "honored"), [("named-after", BRUNO, ADA)])  # Aa quilli is counted as Aa cara of Bruno and Dora today: not their honor
        self.assertEqual(links(found, "honored-genus"), [("genus-after", DORA, CLEO)])
        self.assertEqual(links(found, "named-together"), [("wrote-with", BRUNO, DORA)])
        self.assertEqual(wrong, [])
        one = next(r for r in found if r["rule"] == "types-from")
        self.assertEqual((one["path"][0]["record"], one["path"][0]["sensitive"], one["origin"], one["batch"]), ("gbif:7", False, "derived", "B"))

    def test_a_giver_is_counted_apart(self):
        found, _, _, _ = self.run_it([caught(), caught("K2", s="Aa cara", d=1, g=8), caught("K2", s="Aa cara", d=1, g=9)])
        self.assertEqual([(r["type"], r["note"].split(d.DOUBT)[0]) for r in found if r["rule"] == "types-from" and r["from"] == BRUNO],
                         [("named-from", "1 species, named in 1890: Aa bella"), ("named-given", "1 species, named in 1895: Aa cara")])

    def test_a_species_on_no_map_counts_too(self):
        reg, site = world([caught(None, s="Aa sola")])
        site.authors[d.key_of({"s": "Aa sola"})].add(BRUNO)
        site.species["=Aa sola"] = ("Aa sola", "Tarnwater, 1891")
        rows = [r for r in d.types_from(site)]
        self.assertEqual([(r[0], r[1], r[2], r[4].split(d.DOUBT)[0]) for r in rows], [("named-from", BRUNO, ADA, "1 species, named in 1891: Aa sola")])
        self.assertNotIn("taxon", rows[0][3][0])

    def test_counting_accepted_links_again_adds_no_pair(self):
        old = {"id": "r-0007", "type": "named-from", "from": BRUNO, "to": ADA, "note": "9 species", "origin": "derived", "rule": "types-from", "review": "confirmed", "by": "owner", "on": "2026-12-31",
               "evidence": [{"species": "Aa bella", "says": "", "sensitive": False}], "path": [{"species": "Aa bella", "says": "", "sensitive": False}]}
        found, _, reg, _ = self.run_it([caught(), caught("K2", s="Aa cara", d=1, g=8)], relations=[old])
        d.renew(found, reg)
        self.assertEqual([(r["id"], r["type"], r["to"], r["note"]) for r in reg["relations"]],
                         [("r-0007", "named-from", ADA, "1 species, named in 1890: Aa bella"), ("r-0008", "named-given", ADA, "1 species, named in 1895: Aa cara")])
        self.assertEqual(d.renew(found, reg), [], "a second count changes nothing")

    def test_a_type_of_a_name_merged_since_is_none_of_this_fish(self):
        found, wrong, _, site = self.run_it([caught()], kept={"7": "Aa longa Fennimore, 1907"})
        self.assertEqual((links(found, "types-from"), wrong, len(site.merged)), ([], [], 1))
        self.assertTrue(links(self.run_it([caught()], kept={"7": "Bb bellus Tarnwater, 1890"})[0], "types-from"))  # another genus, the same name

    def test_what_time_forbids(self):
        for r in (caught(y=1891), ):
            found, wrong, _, _ = self.run_it([r])
            self.assertEqual((links(found, "types-from"), len(wrong)), ([], 1))
        reg, site = world([caught(y=None)])
        site.years[ADA] = {"of": "life", "from": 1880}  # ten years old when it was named
        self.assertEqual(links(d.discover(reg, site)[0], "types-from"), [])

    def test_a_drawing_long_before_the_name(self):
        found = self.run_it()[0]
        self.assertEqual(links(found, "drawn-before-named"), [("pictured-first", CLEO, BRUNO)])
        self.assertIn("18 years before", next(r["note"] for r in found if r["rule"] == "drawn-before-named"))

    def test_a_surname_in_a_sentence(self):
        for text, yes in (("She studied with Bruno Tarnwater.", True), ("Tarnwater named it.", True), ("With Tarnwater she fished.", True), ("She met Klaus Tarnwater.", False), ("She lived in Tarnwater-on-Sea.", False)):
            self.assertEqual(bool(links(self.run_it(bio=text)[0], "told-in-text")), yes, text)

    def test_the_place_of_a_sensitive_fish_stays_out(self):
        found = self.run_it([caught(x=1, p="a pool")])[0]
        self.assertNotIn("a pool", json.dumps(found))
        self.assertNotIn("gbif:7", json.dumps(g.shown(next(r["path"] for r in found if r["rule"] == "types-from"))))

    def test_only_a_yes_enters_the_registry(self):
        found, _, reg, site = self.run_it([caught()], bio="She learned from Bruno Tarnwater.")
        rows = [d.as_row({**r, "comment": ""}, n, site) for n, r in enumerate(found, 1)]
        self.assertEqual(d.accept(rows, found, reg, "A. Curator"), [])
        text = next(r for r in rows if r["rule"] == "told-in-text")
        text.update(answer="yes", type="taught", **{"from": BRUNO, "to": ADA})  # the reviewer names the kind and the direction
        next(r for r in rows if r["rule"] == "types-from")["answer"] = "Yes"
        next(r for r in rows if r["rule"] == "honored")["answer"] = "no"
        new = d.accept(rows, found, reg, "A. Curator", ["A"], "2026-12-31")
        self.assertEqual({(r["type"], r["from"], r["to"]) for r in new}, {("named-from", BRUNO, ADA), ("genus-after", DORA, CLEO), ("taught", BRUNO, ADA)})  # A as a whole, but "no" stands
        self.assertEqual(g.problems({**reg, "relations": new, "attributions": [], "publications": [], "specimens": [], "waters": {}}), [])
        self.assertEqual([r.get("certainty") for r in new if r["type"] == "taught"], ["probable"])  # our own sentence is no source
        self.assertEqual(d.accept(rows, found, {**reg, "relations": new}, "A. Curator"), [])  # once is enough

    def test_doubts_are_for_the_reviewer_and_records_for_the_visitor(self):
        import registry_site
        found, _, reg, site = self.run_it([caught(y=None)])
        row = next(d.as_row(r, 1, site) for r in found if r["rule"] == "types-from")
        self.assertIn("no specimen has a date", row["note"])
        new = d.accept([{**row, "answer": "yes"}], found, reg, "A. Curator")
        self.assertEqual(new[0]["note"], "1 species, named in 1890: Aa bella")
        self.assertEqual(registry_site.records(new[0]["evidence"]), [["specimen of Aa bella", "https://www.gbif.org/occurrence/7"]])
        hidden = self.run_it([caught(x=1)])[0]
        self.assertEqual(registry_site.records(g.shown(next(r["path"] for r in hidden if r["rule"] == "types-from"))), [])

    def test_who_determined_it_later(self):
        fishes = [caught(None, g=1), caught(None, g=2), caught(None, g=3), caught(None, g=4), caught("K1", g=5)]
        said = {"1": ["Fennimore, Dora", "1901"], "2": ["Fennimore D.", ""], "3": ["Dora Fennimore; A. Quillfeather", ""], "4": ["Quillfeather, A.", ""], "5": ["Bruno Tarnwater", ""]}
        _, site = world(fishes, identified=said)
        (kind, a, b, path, note, full), = d.identified_later(site)  # Ada at her own jars and Bruno, who named the fish, are no news
        self.assertEqual((kind, a, b, full, len(path)), ("identified", DORA, ADA, 2, 3))
        self.assertEqual(note, "3 specimens identified, in 1901" + d.DOUBT + "1 by the surname or one initial only")
        site.years[DORA] = {"from": 1860, "to": 1899, "of": "life"}
        self.assertEqual(next(iter(d.identified_later(site)))[4].split(" ")[0], "2")  # not after her death
        site.ents["bm-9006"] = {"id": "bm-9006", "type": "person", "name": "Dorothy Fennimore"}
        site.years["bm-9006"] = {}
        self.assertEqual({len(p) for *_, p, _, _ in d.identified_later(site)}, {1})  # "Fennimore D." could now be either

    def test_names_of_determiners(self):
        for written, names in {"Fennimore, D. C.; Holm, E.": ["D. C. Fennimore", "E. Holm"], "Inkwell C.": ["C. Inkwell"], "Tarnwater/2000": ["Tarnwater"], "Inkwell, CB": ["C B Inkwell"],
                               "Dr. Ada B. Quillfeather : Museum of Nowhere": ["Ada B. Quillfeather"], "A. Bee, C. Dee": ["A. Bee", "C. Dee"], "Quillfeather, Ada B., Jr., The Museum": ["Ada B. Quillfeather"]}.items():
            self.assertEqual(d.determiners(written), names, written)

    def test_every_rule_is_listed_and_none_is_open(self):
        found = self.run_it([caught()])[0]
        rules = {r["id"]: r for r in REAL["rules"]}
        self.assertLessEqual({r["rule"] for r in found}, set(rules))
        self.assertFalse(any(r["approved"] for r in rules.values()))
        self.assertLessEqual({r["type"] for r in rules.values()} - {""}, set(REAL["links"]))


if __name__ == "__main__":
    unittest.main()
