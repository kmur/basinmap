"""The registry of people and links. Everybody here except the site's own cards is invented."""
import copy
import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import registry as g
import registry_attribute  # noqa: E402
import registry_site as site  # noqa: E402
import registry_match as m  # noqa: E402
import publications  # noqa: E402

REAL = g.load()
YES = {"by": "A. Curator", "on": "2026-12-31"}


def fictional(**more):
    """An invented registry: a collector, an author, an artist, a group and a survey."""
    who = [("bm-9001", "person", "Ada Quillfeather"), ("bm-9002", "person", "Bruno Tarnwater"), ("bm-9003", "person", "Cleo Inkwell"),
           ("bm-9004", "group", "Quillfeather and Tarnwater"), ("bm-9005", "expedition", "Lake Nowhere Expedition"), ("bm-9006", "program", "Nowhere Survey")]
    reg = {**copy.deepcopy(REAL), "entities": [{"id": i, "type": t, "name": n} for i, t, n in who], "names": [], "relations": [], "rules": [], "attributions": [], "eponyms": [], "publications": [], "specimens": [], "waters": {}}
    reg["entities"][3]["members"] = ["bm-9001", "bm-9002"]
    reg.update(more)
    return reg


def link(i, kind, a, b, **more):
    return {"id": i, "type": kind, "from": a, "to": b, "origin": "curated", "review": "confirmed", "evidence": [{"url": "https://example.org/1", "species": "Aa bb", "sensitive": False}], **YES, **more}


class TheSitesOwn(unittest.TestCase):
    def test_every_card_stands_in_it_once(self):
        site = g.cards()
        self.assertEqual(g.problems(REAL, site), [])
        self.assertEqual(sorted(tuple(p) for e in REAL["entities"] for p in e.get("pages", [])), sorted(site))
        self.assertEqual({(e["name"], site[tuple(p)]["name"]) for e in REAL["entities"] for p in e.get("pages", []) if e["name"] != site[tuple(p)]["name"]}, set())

    def test_people_groups_and_journeys_are_kept_apart(self):
        by = {tuple(p): e for e in REAL["entities"] for p in e.get("pages", [])}
        self.assertEqual((by["ichthyologists", "day"]["type"], by["illustrators", "day"]["type"]), ("person", "group"))
        self.assertNotEqual(by["ichthyologists", "day"]["id"], by["illustrators", "day"]["id"])
        self.assertEqual({by["collector", i]["type"] for i in ("thayer", "catherwood", "haseman", "congo")}, {"expedition"})
        built = {e["id"]: e for e in g.build(REAL, g.cards(), {})["entities"]}
        for page in (("collector", "buytaert"), ("ichthyologists", "myers-daly")):
            for one in by[page]["members"]:  # two people, one page, and its address stays
                self.assertEqual(built[one]["pages"], [g.LISTS[page[0]][1] + page[1]])
                self.assertEqual(built[one]["type"], "person")

    def test_the_files_themselves_are_not_on_the_site(self):
        self.assertNotIn("pipeline/registry/", (g.ROOT / "scripts/build_dist.py").read_text(encoding="utf-8"))  # only connections.json, made from it
        for f in g.HOME.glob("*"):
            self.assertNotRegex(f.read_text(encoding="utf-8"), r'"(?:identity|review)": "(?:probable|ambiguous|unreviewed|unresolved)"')


def honors(name, by, entity="bm-9001", **more):
    return {"entity": entity, "name": name, "rank": ["genus", "species", "subspecies"][name.count(" ")], "by": by, **more}


class Eponyms(unittest.TestCase):
    def test_a_name_merged_into_another_honors_nobody_by_its_author(self):
        """Epiplatys berkenkampi Neumann, 1978 is counted as Epiplatys ansorgii (Boulenger, 1911): not Boulenger's honor for Berkenkamp."""
        name = {e["id"]: e["name"] for e in REAL["entities"]}
        row = next(r for r in REAL["eponyms"] if r["name"] == "Epiplatys berkenkampi")
        self.assertEqual((name[row["entity"]], row["by"], row["now"], row.get("named_by")), ("Heinz Otto Berkenkamp", "Neumann, 1978", "Epiplatys ansorgii", None))
        pairs = {(name[r["from"]], r["type"], name[r["to"]]) for r in REAL["relations"] if r["type"].endswith("-after")}
        self.assertFalse([p for p in pairs if p[2] == "Heinz Otto Berkenkamp"])
        self.assertNotIn("Edward Drinker Cope", {p[2] for p in pairs if p[0] == "Charles Tate Regan"})  # Copella arnoldi (Regan) is for Mr. Arnold; Copella is Myers's
        self.assertIn(("George S. Myers", "genus-after", "Edward Drinker Cope"), pairs)
        self.assertIn(("Jacques Pellegrin", "genus-after", "George Albert Boulenger"), pairs)
        self.assertNotIn(("Jacques Géry", "named-after", "George Albert Boulenger"), pairs)

    def test_every_link_of_honor_rests_on_that_very_name(self):
        for r in REAL["relations"]:
            if r["type"] in ("named-after", "genus-after") and r["origin"] == "derived":
                rank = "genus" if r["type"] == "genus-after" else "species"
                mine = {e["name"] for e in REAL["eponyms"] if e["entity"] == r["to"] and e["rank"] == rank and not e.get("now") and r["from"] in e.get("named_by", [])}
                self.assertTrue({e.get("species") or e.get("name") for e in r["evidence"]} <= mine, r["id"])

    def test_what_an_eponym_must_say(self):
        ok = honors("Aa quillfeatheri", "Tarnwater, 1901", named_by=["bm-9002"])
        self.assertEqual(g.problems(fictional(eponyms=[ok])), [])
        for bad, word in (({**ok, "rank": "genus"}, "rank"), ({**ok, "by": "Tarnwater"}, "year"), ({**ok, "named_by": ["bm-9001"]}, "themselves"), ({**ok, "by": "(Inkwell, 1901)"}, "not among its authors"),
                          ({**ok, "moved": "Bb tarnwateri"}, "does not carry"), ({**ok, "certainty": "sure"}, "certainty")):
            self.assertIn(word, " ".join(g.problems(fictional(eponyms=[bad]))))
        page = {("collector", "ada"): {"name": "Ada", "years": "1880–1950", "after": [["Aa quillfeatheri", ""], ["Aa adae", ""]]}}
        reg = fictional(eponyms=[ok])
        reg["entities"][0]["pages"] = [["collector", "ada"]]
        self.assertEqual([x for x in g.problems(reg, page) if "eponyms.json" in x], ["Ada: Aa adae has no row in eponyms.json"])


class Times(unittest.TestCase):
    LIFE = {"bm-9001": {"of": "life", "from": 1850, "to": 1920}, "bm-9002": {"of": "life", "from": 1930}, "bm-9003": {"of": "life", "from": 1840, "to": 1900}}

    def wrong(self, *rows, **more):
        return g.time_problems(fictional(relations=list(rows), **more), self.LIFE)

    def test_people_of_different_generations_were_not_together(self):
        for kind, n in (("collected-with", 1), ("wrote-with", 1), ("taught", 1), ("married", 1), ("identified", 0), ("named-after", 0), ("same-material", 0)):
            self.assertEqual(len(self.wrong(link("r-1", kind, "bm-9002", "bm-9001", evidence=[{"url": "u"}]))), n, kind)

    def test_after_death_needs_a_documented_exception(self):
        late = link("r-1", "named-from", "bm-9003", "bm-9001", evidence=[{"author": "Inkwell, 1915", "species": "Aa bb", "sensitive": False}])
        self.assertIn("1915 is after the death in 1900", self.wrong(late)[0])
        self.assertEqual(self.wrong({**late, "exception": {"why": "printed later", "url": "https://example.org"}}), [])
        self.assertEqual(len(self.wrong({**late, "exception": {"why": "printed later"}})), 1)
        self.assertEqual(self.wrong({**late, "evidence": [{"author": "Inkwell, 1902"}]}), [])  # in press when they died

    def test_nobody_collects_before_birth_or_as_a_child(self):
        for year, n in ((1849, 1), (1855, 1), (1890, 0), (1925, 1)):
            self.assertEqual(len(self.wrong(link("r-1", "named-from", "bm-9002", "bm-9001", evidence=[{"year": year}]))), n, year)

    def test_a_name_older_than_the_person(self):
        self.assertEqual(len(self.wrong(eponyms=[honors("Aa tarnwateri", "Inkwell, 1890", "bm-9002")])), 1)
        self.assertEqual(self.wrong(eponyms=[honors("Aa quillfeatheri", "Smith, 1999")]), [])  # honored long after death


class Roles(unittest.TestCase):
    def test_every_kind_says_what_each_end_is(self):
        links = REAL["links"]
        self.assertEqual(links["named-from"]["roles"], ["author", "collector"])
        self.assertEqual(links["named-given"]["roles"], ["author", "giver"])
        self.assertEqual(links["identified"]["roles"], ["identifier", "collector"])
        self.assertEqual({k for k, d in links.items() if d["together"] == "yes"}, {"led", "took-part", "worked-for", "taught", "wrote-with", "married", "collected-with"})
        self.assertEqual({links[k]["roles"][0] for k in ("drew-for", "lithographed-for", "engraved-for", "commissioned")}, {"illustrator", "lithographer", "engraver", "commissioner"})
        reg = fictional()
        del reg["links"]["taught"]["roles"]
        self.assertIn("roles", " ".join(g.problems(reg)))

    def test_an_office_is_no_person(self):
        reg = fictional(relations=[link("r-1", "named-given", "bm-9002", "bm-9007")])
        reg["entities"].append({"id": "bm-9007", "type": "organization", "name": "Secretary of State, Nowhere"})
        self.assertEqual(g.problems(reg), [])
        reg["relations"][0]["type"] = "named-from"
        self.assertIn("does not go to a organization", " ".join(g.problems(reg)))

    def test_documented_computed_or_possible(self):
        self.assertEqual([g.basis(x) for x in ({"origin": "source"}, {"origin": "derived"}, {"origin": "derived", "certainty": "possible"}, {"origin": "source", "certainty": "probable"})], ["documented", "computed", "possible", "documented"])

    def test_our_own_sentence_is_no_source(self):
        r = link("r-1", "taught", "bm-9001", "bm-9002", rule="told-in-text", evidence=[{"says": "She wrote with him."}])
        reg = fictional(relations=[r])
        self.assertIn("our own text only", " ".join(g.problems(reg)))
        r["certainty"] = "probable"
        self.assertEqual(g.problems(reg), [])


class Names(unittest.TestCase):
    def test_how_well_a_name_fits(self):
        full = "Carl H. Eigenmann"
        for written, fit in {"Carl H. Eigenmann": "same", "C. H. Eigenmann": "initials", "C.H. Eigenmann": "initials", "Carl Eigenmann": "forename", "C. Eigenmann": "initial",
                             "Eigenmann": "surname", "Professor Carl H. Eigenmann": "same", "R. S. Eigenmann": "", "Clara H. Eigenmann": "", "C. J. Eigenmann": "", "Carl H. Eigen": ""}.items():
            self.assertEqual(g.agree(written, full), fit, written)
        self.assertEqual(g.agree("P. de Rham", "Patrick de Rham"), "initial")
        self.assertEqual(g.agree("Jorgen Scheel", "Jørgen J. Scheel"), "forename")
        self.assertEqual(g.agree("H. H. Hobbs Jr", "Horton H. Hobbs Jr."), "initials")
        self.assertEqual(g.agree(g.turned("Poll Max (Dr.)"), "Max Poll"), "same")

    def test_a_rank_and_an_m_stay(self):
        self.assertEqual([g.untitled(n) for n in ("Dr Max Poll", "Colonel Bates", "M. Kottelat")], ["Max Poll", "Colonel Bates", "M. Kottelat"])

    def test_two_people_on_one_label(self):
        self.assertEqual(m.people_in("S. E. Meek, S. F. Hildebrand"), ["S. E. Meek", "S. F. Hildebrand"])
        self.assertEqual(m.people_in("C. & R. Eigenmann"), [])

    def judged(self, name, rows, rivals=(), named=(), years=None):
        return m.judge(name, {"name": "Ada B. Quillfeather", "years": years or {"of": "life", "from": 1850, "to": 1910}}, rows, rivals, named)

    def test_a_program_never_confirms(self):
        rows = [{"year": 1890, "species": "X", "first": 1}] * 5
        self.assertEqual(self.judged("Ada Quillfeather", rows)["state"], "probable")
        self.assertEqual(self.judged("A. Quillfeather", rows)["state"], "ambiguous")
        self.assertEqual(self.judged("A. Quillfeather", rows, named=["X"])["state"], "probable")
        self.assertEqual(self.judged("A. Quillfeather", rows, rivals=["Amos Quillfeather"], named=["X"])["state"], "ambiguous")
        self.assertEqual(self.judged("Quillfeather", rows, named=["X"])["state"], "ambiguous")
        self.assertEqual(self.judged("Ada Quillfeather", [{"year": 1985}] * 3)["state"], "rejected")

    def test_the_list_of_types_of_an_author_does_not_count_for_the_author(self):
        self.assertEqual(self.judged("A. Quillfeather", [{"species": "X"}] * 9, named=["X"])["state"], "ambiguous")

    def test_only_a_yes_is_taken_over(self):
        reg = fictional()
        rows = [{"batch": b, "entity": "bm-9001", "name": n, "museums": "XM", "years": "1890–1901", "basis": "all the initials", "answer": a} for b, n, a in
                (("A", "A. B. Quillfeather", ""), ("A", "A. Quill", "no"), ("C", "Quillfeather", ""), ("C", "Miss Quillfeather", "Yes"))]
        self.assertEqual([n["name"] for n in g.accept(rows, "A. Curator", reg)], ["Miss Quillfeather"])
        new = g.accept(rows, "A. Curator", reg, batches=["A"])
        self.assertEqual([n["name"] for n in new], ["A. B. Quillfeather", "Miss Quillfeather"])
        reg["names"] = new
        self.assertEqual(g.problems(reg), [])
        self.assertEqual(g.accept(rows, "A. Curator", reg, batches=["A"]), [])  # a second time adds nothing

    def test_a_name_may_hold_for_some_countries_only(self):
        row = {"entity": "bm-9001", "name": "A. Quillfeather", "museums": "XM", "years": "", "basis": "one initial", "answer": "yes", "only_countries": "TH"}
        reg = fictional()
        reg["names"] = g.accept([row], "A. Curator", reg)
        self.assertEqual((reg["names"][0]["countries"], g.problems(reg)), (["TH"], []))
        reg["names"][0]["countries"] = ["Siam"]
        self.assertIn("two capital letters", " ".join(g.problems(reg)))

    def test_a_person_without_a_card_leads_to_the_one_that_tells_of_them(self):
        site = g.cards()
        built = {e["name"]: e for e in g.build(REAL, site, {})["entities"]}
        self.assertEqual((built["John D. Haseman"]["type"], built["John D. Haseman"]["pages"]), ("person", ["/collector?who=haseman"]))
        reg = fictional()
        reg["entities"][0]["see"] = [["collector", "nobody"]]
        self.assertIn("no card", " ".join(g.problems(reg, site)))

    def test_nothing_comes_from_a_source_that_is_not_open(self):
        reg = fictional()
        reg["sources"] = [{**REAL["sources"][0], "state": "deferred"}]
        row = {"source": "bionomia", "entity": "bm-9001", "record": "gbif:1", "role": "collected", "says": "them", "agent": "wikidata:Q1", "made_by": "a contributor named in that version", "made_on": "2025-01-01",
               "version": "10.5281/zenodo.1", "read": "2026-12-31", "review": "confirmed", **YES}
        reg["attributions"] = [row]
        self.assertIn("nothing is taken from it yet", " ".join(g.problems(reg)))
        reg["sources"][0]["state"] = "open"
        self.assertEqual(g.problems(reg), [])
        for bad, why in (({"record": ""}, "GBIF record"), ({"made_by": ""}, "no made_by"), ({"version": ""}, "no version"), ({"made_on": ""}, "no made_on"), ({"made_by": "https://orcid.org/0000-0001-0000-0000"}, "private person"), ({"agent": "A. Quill"}, "not by a name"), ({"review": "unreviewed"}, "only reviewed")):
            reg["attributions"] = [{**row, **bad}]
            self.assertIn(why, " ".join(g.problems(reg)), bad)

    def test_an_accepted_attribution_gives_a_person_a_number_and_no_page(self):
        first = {"K1": {"t": "Holotype", "m": "XM", "g": 7}, "K2": {"t": "Syntype", "m": "XM", "g": 8}, "K3": {"t": "Holotype", "m": "XM", "x": 1}}
        species = {"K1": "Aus bus", "K2": "Aus cus", "K3": "Aus dus"}
        row = {"person": "B. Reed", "wikidata": "Q9", "born": "1850", "died": "1900", "species key": "K1", "gbif": "7", "made_on": "", "version": "10.5281/zenodo.1", "read": "2026-12-31"}
        reg = fictional()
        new = registry_attribute.accept([row, {**row, "species key": "K2", "gbif": "8", "made_on": "2021-01-01"}], [], reg, "A. Curator", "2026-12-31", {}, first, species)
        self.assertEqual([(e["name"], e.get("pages"), e["same"]["wikidata"]) for e in new["entities"]], [("B. Reed", None, "Q9")])
        self.assertEqual([a.get("made_on") for a in new["attributions"]], [None, "2021-01-01"])
        reg["entities"] += new["entities"]
        reg["attributions"] = new["attributions"]
        said = site.attributed(reg, first)
        self.assertEqual(said, {"K1": [(new["entities"][0]["id"], "Q9")], "K2": [(new["entities"][0]["id"], "Q9")]})
        self.assertEqual(site.attributed(reg, {"K1": {**first["K1"], "g": 9}}), {})  # another specimen, another collector
        with self.assertRaises(SystemExit):
            registry_attribute.accept([{**row, "species key": "K3"}], [], reg, "A. Curator", "2026-12-31", {}, first, species)

    def test_the_site_shows_what_the_registry_says(self):
        self.assertEqual(site.OUT.read_text(encoding="utf-8"), site.made(), "run python3 data-pipeline/registry_site.py")

    def test_the_two_counts_of_one_sender_agree(self):
        """Boulenger's page said 61 and 66 species for Ansorge, 48 and 49 for Bates, because a species on no map and a second spelling were lost."""
        read = lambda n: json.loads((g.DATA / n).read_text(encoding="utf-8"))  # noqa: E731
        species = read("ichthyologist-boulenger.json")["species"]
        namer = next(e["id"] for e in REAL["entities"] if ["ichthyologists", "boulenger"] in e.get("pages", []))
        for who, label in (("ansorge", "William J. Ansorge"), ("bates", "George Latimer Bates")):
            person = next(e["id"] for e in REAL["entities"] if ["collector", who] in e.get("pages", []))
            linked = {r["type"]: int(r["note"].split()[0]) for r in REAL["relations"] if r["type"] in ("named-from", "named-given") and (r["from"], r["to"]) == (namer, person)}
            sent = [s for s in species if any(t.get("w") == label for t in s.get("t", []))]
            given = [s for s in sent if all(t.get("d") for t in s["t"] if t.get("w") == label)]
            self.assertEqual(sum(linked.values()), len(sent), who)
            self.assertLessEqual(linked["named-given"], len(given), who)  # another museum can name as collector whom London has as giver

    def test_a_label_leads_only_where_the_name_holds(self):
        n = {"name": "H. Quill", "entity": "bm-9001", "museums": ["XM"], "years": [1923, 1934], "countries": ["TH"]}
        names = {"h. quill": [n]}
        for more, found in (({"y": 1925}, 1), ({}, 1), ({"y": 1878}, 0), ({"land": "US"}, 0), ({"m": "YM"}, 0)):
            self.assertEqual(len(site.on_label({"w": "H. Quill, B. Other", "m": "XM", "land": "TH", **more}, names)), found, more)

    def test_an_unreviewed_name_is_refused(self):
        reg = fictional(names=[{"entity": "bm-9001", "name": "A. Quillfeather", "identity": "probable"}])
        self.assertIn("only confirmed names", " ".join(g.problems(reg)))
        self.assertEqual(g.problems(reg, public=False), [])

    def test_one_name_two_people(self):
        n = {"name": "Quillfeather", "identity": "confirmed", "museums": ["XM"], "basis": "label", **YES}
        two = [{**n, "entity": "bm-9001"}, {**n, "entity": "bm-9002"}]
        self.assertIn("already bm-9001", " ".join(g.problems(fictional(names=two))))

    def test_private_work_stays_out_of_the_repository(self):
        for inside in (g.ROOT / "private", g.ROOT / "dist/x", g.ROOT):
            with self.assertRaises(SystemExit):
                g.private_place(inside)
        self.assertTrue(g.private_place(Path(tempfile.gettempdir()) / "x"))


class Dates(unittest.TestCase):
    def test_years_as_bounds(self):
        self.assertEqual(g.span("1903–1980"), {"text": "1903–1980", "of": "life", "from": 1903, "to": 1980})
        self.assertEqual(g.span("born 1952"), {"text": "born 1952", "of": "life", "from": 1952})
        self.assertEqual(g.span("born 1786, died about 1860"), {"text": "born 1786, died about 1860", "about": True, "of": "life", "from": 1786, "to": 1860})
        self.assertEqual(g.span("in print 1885")["of"], "work")
        self.assertEqual(g.span(""), {})
        self.assertNotIn("from", g.span("1936–2018 and 1933–2008"))

    def test_eras_overlap_and_follow_the_work(self):
        self.assertEqual(g.eras([1890, 1900], REAL["facets"]), ["nineteenth-century", "museum-surveys"])
        self.assertEqual(g.eras([], REAL["facets"]), [])


class Links(unittest.TestCase):
    def test_one_row_reads_both_ways(self):
        reg = fictional(relations=[link("r1", "taught", "bm-9001", "bm-9002"), link("r2", "wrote-with", "bm-9002", "bm-9003"), link("r3", "worked-for", "bm-9002", "bm-9001", context="bm-9005")])
        self.assertEqual(g.problems(reg), [])
        see = g.both_ways(reg)
        self.assertEqual([(x["label"], x["other"]) for x in see["bm-9002"]], [("was taught by", "bm-9001"), ("wrote with", "bm-9003"), ("worked for", "bm-9001")])
        self.assertEqual(see["bm-9003"][0]["label"], "wrote with")

    def test_the_same_link_twice(self):
        reg = fictional(relations=[link("r1", "wrote-with", "bm-9001", "bm-9002"), link("r2", "wrote-with", "bm-9002", "bm-9001")])
        self.assertIn("the same link as r1", " ".join(g.problems(reg)))
        reg["relations"][1]["context"] = "doi:10.1234/other"  # another book is another link
        self.assertEqual(g.problems(reg), [])

    def test_wrong_ends(self):
        for bad, say in ((link("r", "collected", "bm-9001", "taxon:ABC"), "does not go to a taxon"), (link("r", "led", "bm-9001", "bm-9999"), "unknown"), (link("r", "taught", "bm-9004", "bm-9001"), "from a group"),
                         (link("r", "befriended", "bm-9001", "bm-9002"), "no link type"), ({**link("r", "led", "bm-9001", "bm-9005"), "evidence": []}, "has evidence")):
            self.assertIn(say, " ".join(g.problems(fictional(relations=[bad]))))

    def test_a_new_kind_of_link_is_data(self):
        reg = fictional(relations=[link("r1", "wrote-to", "bm-9001", "bm-9002")])
        self.assertTrue(g.problems(reg))
        reg["links"]["wrote-to"] = {"label": "wrote letters to", "inverse": "had letters from", "roles": ["writer", "reader"], "rests_on": "the letters", "together": "not said", "from": ["person"], "to": ["person"]}
        self.assertEqual(g.problems(reg), [])
        self.assertEqual(g.both_ways(reg)["bm-9002"][0]["label"], "had letters from")

    def test_a_link_and_a_name_are_checked_apart(self):
        sure_link = link("r1", "led", "bm-9001", "bm-9005", identity={"from": "probable"})
        sure_name = link("r2", "led", "bm-9002", "bm-9005", review="unreviewed", identity={"from": "confirmed"})
        reg = fictional(relations=[sure_link, sure_name])
        self.assertEqual(g.both_ways(reg), {})
        self.assertEqual(len(g.both_ways(reg, public=False)["bm-9005"]), 2)

    def test_what_a_rule_finds(self):
        """An unexpected connection: collector, voucher, book and artist. The path is kept, and nothing says the two people met."""
        path = [{"record": "gbif:77", "sensitive": False, "says": "collected by bm-9001"}, {"record": "doi:10.1234/plates", "says": "cites gbif:77"}, {"record": "drawing:inkwell/3", "says": "drawn by bm-9003"}]
        reg = fictional()
        reg["links"]["shares-specimen"] = {"label": "is joined by a specimen to", "inverse": "is joined by a specimen to", "symmetric": True, "roles": ["sharer", "sharer"], "rests_on": "the specimen", "together": "not said", "from": ["person"], "to": ["person"]}
        found = link("r1", "shares-specimen", "bm-9001", "bm-9003", origin="derived", review="unreviewed", rule="voucher-in-book", path=path)
        reg["relations"] = [found]
        self.assertIn("names a rule", " ".join(g.problems(reg, public=False)))
        reg["rules"] = [{"id": "voucher-in-book", "version": 1, "approved": False}]
        self.assertEqual(g.problems(reg, public=False), [])
        self.assertIn("only confirmed links", " ".join(g.problems(reg)))
        self.assertEqual(g.both_ways(reg), {})
        reg["rules"][0]["approved"] = True
        self.assertEqual(len(g.both_ways(reg)["bm-9003"][0]["path"]), 3)
        reg["relations"][0]["origin"] = "inferred"  # a guess needs a person, whatever the rule
        self.assertEqual(g.both_ways(reg), {})

    def test_a_sensitive_specimen_hides_only_its_place(self):
        proof = [{"record": "gbif:1", "number": "XM 5", "place": "a pool", "species": "Aa bb", "museum": "XM", "year": 1901, "sensitive": True}, {"url": "https://example.org/book"}]
        reg = fictional(relations=[link("r1", "led", "bm-9001", "bm-9005", evidence=proof, path=proof[:1])])
        see = g.both_ways(reg)["bm-9001"][0]
        self.assertEqual(see["evidence"], [{"species": "Aa bb", "museum": "XM", "year": 1901, "sensitive": True, "withheld": True}, {"url": "https://example.org/book"}])
        self.assertNotIn("a pool", json.dumps(see))
        self.assertIn("a pool", json.dumps(g.both_ways(reg, public=False)))

    def test_a_species_whose_site_is_withheld_cannot_slip_through(self):
        for e, say in (({"species": "Betta mulyadii", "sensitive": False}, "is of a sensitive species"), ({"record": "gbif:5"}, "does not say"), ({"species": "Betta mulyadii", "sensitive": True}, ""), ({"url": "https://example.org"}, "")):
            wrong = " ".join(g.problems(fictional(relations=[link("r1", "led", "bm-9001", "bm-9005", evidence=[e])])))
            self.assertIn(say, wrong)
            self.assertEqual(bool(say), bool(wrong))

    def test_a_merged_number_goes_on_working(self):
        reg = fictional(relations=[link("r1", "led", "bm-9003", "bm-9005")])
        reg["entities"][2]["merged_into"] = "bm-9001"
        self.assertEqual(g.problems(reg), [])
        self.assertIn("bm-9001", g.both_ways(reg))
        self.assertNotIn("bm-9003", g.both_ways(reg))


class Classes(unittest.TestCase):
    def test_they_overlap_grow_and_say_why(self):
        reg = fictional()
        reg["entities"][0]["facets"] = {"geography": [{"term": "congo", "basis": "her diaries"}, {"term": "amazon", "basis": "her diaries"}], "role": [{"term": "sponsor", "basis": "a letter"}, {"term": "leader", "basis": "a letter"}]}
        self.assertEqual(g.problems(reg), [])
        self.assertEqual(g.build(reg, {}, {})["entities"][0]["facets"]["geography"], ["congo", "amazon"])
        reg["entities"][0]["facets"]["mood"] = [{"term": "cheerful", "basis": "x"}]
        self.assertIn("no classification mood", " ".join(g.problems(reg)))
        reg["facets"]["mood"] = {"terms": [{"id": "cheerful", "label": "Cheerful"}]}
        self.assertEqual(g.problems(reg), [])
        self.assertEqual(g.both_ways(reg), {})  # sharing a class is no link

    def test_sync_adds_and_never_renumbers(self):
        with tempfile.TemporaryDirectory() as d:
            home = Path(d)
            (home / "entities.json").write_text(json.dumps({"about": "x", "entities": [{"id": "bm-0007", "type": "person", "name": "Roloff", "pages": [["collector", "roloff"]]}]}))
            self.assertEqual(g.sync(home), len(g.cards()) - 1)
            es = json.loads((home / "entities.json").read_text())["entities"]
            self.assertEqual((es[0]["id"], es[1]["id"]), ("bm-0007", "bm-0008"))
            self.assertEqual(g.sync(home), 0)


class MuseumsAndPublications(unittest.TestCase):
    """Invented, but for the types of link."""

    def setUp(self):
        g1, g2 = "2784e794-f70f-4455-854d-110f8ab37d19", "2406d0ea-4647-4181-903d-b523057b208c"
        self.reg = fictional(publications=[{"id": "bp-9001", "title": "On the fishes of Lake Nowhere", "year": 1950, "authors": [{"name": "Ada Quillfeather", "entity": "bm-9001"}, {"name": "Some Body"}], "cited": ["Quillfeather, A. (1950). On the fishes of"], "of": "bm-9005", **YES}],
                             specimens=[{"id": "jar:bm-9011/12", "what": "Holotype", "name": "Aa bb", "taxon": "taxon:ABC", "species": "Aa bb", "records": ["gbif:1", "gbif:2"], "publication": "bp-9001", "sensitive": False, **YES}])
        self.reg["entities"] += [{"id": "bm-9010", "type": "institution", "name": "Nowhere Museum", "city": "Nowhere", "country": "BE", "codes": ["NOW"], "read": "2026-12-31", "same": {"grscicoll": g1}}, {"id": "bm-9011", "type": "collection", "name": "Fishes", "of": "bm-9010", "read": "2026-12-31", "same": {"grscicoll": g2}}]

    def wrong(self, change, words):
        reg = copy.deepcopy(self.reg)
        change(reg)
        self.assertTrue([p for p in g.problems(reg) if words in p], (words, g.problems(reg)))

    def test_sound_and_linked_both_ways_without_a_row(self):
        self.assertEqual(g.problems(self.reg), [])
        ways = g.both_ways(self.reg)
        kinds = lambda i: {(r["label"], r["other"]) for r in ways[i]}  # noqa: E731
        self.assertEqual(kinds("bm-9001"), {("wrote", "bp-9001")})
        self.assertEqual(kinds("bp-9001"), {("written by", "bm-9001"), ("reports results of", "bm-9005"), ("first described", "jar:bm-9011/12")})
        self.assertEqual(kinds("bm-9005"), {("results published in", "bp-9001")})  # the author did not "take part"
        self.assertEqual(kinds("bm-9010"), {("includes", "bm-9011")})
        self.assertIn(("is kept in", "bm-9011"), kinds("jar:bm-9011/12"))

    def test_what_is_refused(self):
        pub, jar = lambda r: r["publications"][0], lambda r: r["specimens"][0]  # noqa: E731
        self.wrong(lambda r: r["entities"][-1].update(of="bm-9001"), "a collection belongs to a museum")
        self.wrong(lambda r: r["entities"][-1]["same"].update(grscicoll="2784e794-f70f-4455-854d-110f8ab37d19"), "is already bm-9010")
        self.wrong(lambda r: pub(r)["authors"][0].update(entity="bm-9002"), "is not bm-9002")
        self.wrong(lambda r: pub(r).update(cited=["Quillfeather, A."]), "too short")
        self.wrong(lambda r: pub(r).update(same={"doi": "doi.org/10.1/x"}), "is not a doi number")
        self.wrong(lambda r: r["publications"].append({**pub(r), "id": "bp-9002"}), "also finds bp-9001")
        self.wrong(lambda r: pub(r).update(of="bm-9001"), "results of an expedition")
        self.wrong(lambda r: jar(r).update(sensitive=True), "none of a sensitive species")
        self.wrong(lambda r: jar(r).update(species="Betta mulyadii"), "none of a sensitive species")
        self.wrong(lambda r: jar(r).update(id="jar:bm-9010/12"), "with the number of a collection")
        self.wrong(lambda r: r["specimens"].append({**jar(r), "id": "jar:bm-9011/13"}), "stands twice")
        self.wrong(lambda r: r["relations"].append(link("r-9001", "wrote", "bm-9001", "jar:bm-9011/99")), "is unknown")
        self.wrong(lambda r: r["relations"].append(link("r-9001", "held-in", "bm-9001", "bm-9011")), "does not go from a person")

    def test_nobody_writes_after_death_without_a_reason(self):
        late = {"bm-9001": {"of": "life", "from": 1850, "to": 1930}}
        self.assertTrue(g.time_problems(self.reg, late))
        self.reg["publications"][0]["exception"] = {"why": "printed late", "url": "https://example.org"}
        self.assertEqual(g.time_problems(self.reg, late), [])

    def test_species_are_found_by_the_citation_alone(self):
        names = {"ABC": "Aa bb", "ABD": "Aa cc", "ABE": "Aa dd"}
        cites = {"ABC": "Quillfeather, A. 1950. On the fishes of Lake Nowhere. J. 1: 2", "ABD": "Quillfeather, A. (1950). Another paper", "ABE": "Quillfeather, A. (1950). On the Fishes of Lake Nowhere"}
        self.assertEqual(publications.described(self.reg["publications"], cites, names), {"bp-9001": [["ABC", "Aa bb"], ["ABE", "Aa dd"]]})

    def test_no_single_specimen_of_a_species_whose_places_we_leave_out(self):
        first = json.loads((g.DATA / "first-specimens.json").read_text(encoding="utf-8"))["species"]
        self.assertEqual([s["id"] for s in REAL["specimens"] if first.get(s["taxon"][6:], {}).get("x")], [])

    def test_the_files_of_the_site_are_up_to_date(self):
        self.assertEqual(site.RECORDS.read_text(encoding="utf-8"), site.made_records(), "run registry_site.py")


if __name__ == "__main__":
    unittest.main()
