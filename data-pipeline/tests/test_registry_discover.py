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


def world(records=(), kept=None, relations=(), bio=""):
    """Ada (born 1850) collects; Bruno and Dora name fishes; Cleo draws; the expedition is Ada's."""
    who = [(ADA, "person", "Ada Quillfeather", "collector", "ada"), (BRUNO, "person", "Bruno Tarnwater", "ichthyologists", "bruno"), (CLEO, "person", "Cleo Inkwell", "illustrators", "cleo"),
           (DORA, "person", "Dora Fennimore", "ichthyologists", "dora"), (TRIP, "expedition", "Lake Nowhere Expedition", "collector", "trip")]
    ents = [{"id": i, "type": t, "name": n, "pages": [[k, p]]} for i, t, n, k, p in who]
    reg = {**copy.deepcopy(REAL), "entities": ents, "names": [{"name": "A. Quillfeather", "entity": ADA, "identity": "confirmed", "by": "A. Curator", "on": "2026-12-31", "basis": "her field book"}], "relations": list(relations)}
    fish = [{"s": "Aa bella", "a": "(Tarnwater, 1890)", "k": "K1"}, {"s": "Aa cara", "a": "Tarnwater & Fennimore, 1895", "k": "K2"}]
    files = {"collectors": {"people": [{"id": "ada", "named": [], "species": [], "after": [{"s": "Aa bella", "k": "K1"}], "records": list(records)}, {"id": "trip", "named": [], "species": [], "records": []}]},
             "ichthyologist-bruno": {"species": fish}, "ichthyologist-dora": {"species": fish[1:]}, "first-specimens": {"species": {}},
             "illustrator-cleo": {"drawings": [{"id": "c1", "date": "1870/1872", "fish": [{"s": "Aa bella", "k": "K1"}]}, {"id": "c2", "date": "1889", "fish": [{"s": "Aa bella", "k": "K1"}]}]}}
    pages = {("collector", "ada"): {"years": "1850\u20131920", "bio": bio}, **{(k, p): {} for _, _, _, k, p in who[1:]}}
    real, d.cards = d.cards, lambda: pages
    try:
        with tempfile.TemporaryDirectory() as t:
            for n, doc in files.items():
                (Path(t) / f"{n}.json").write_text(json.dumps(doc), encoding="utf-8")
            site = d.Site(reg, Path(t), kept)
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
        self.assertEqual(links(found, "honored"), [("named-after", BRUNO, ADA)])
        self.assertEqual(links(found, "named-together"), [("wrote-with", BRUNO, DORA)])
        self.assertEqual(wrong, [])
        one = next(r for r in found if r["rule"] == "types-from")
        self.assertEqual((one["path"][0]["record"], one["path"][0]["sensitive"], one["origin"], one["batch"]), ("gbif:7", False, "derived", "B"))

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
        self.assertEqual({(r["type"], r["from"], r["to"]) for r in new}, {("named-from", BRUNO, ADA), ("taught", BRUNO, ADA)})  # A as a whole, but "no" stands
        self.assertEqual(g.problems({**reg, "relations": new}), [])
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

    def test_every_rule_is_listed_and_none_is_open(self):
        found = self.run_it([caught()])[0]
        rules = {r["id"]: r for r in REAL["rules"]}
        self.assertLessEqual({r["rule"] for r in found}, set(rules))
        self.assertFalse(any(r["approved"] for r in rules.values()))
        self.assertLessEqual({r["type"] for r in rules.values()} - {""}, set(REAL["links"]))


if __name__ == "__main__":
    unittest.main()
