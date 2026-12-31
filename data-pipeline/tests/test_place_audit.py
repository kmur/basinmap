import importlib.util
import json
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "data-pipeline"))
import place_audit as A  # noqa: E402

DATA = ROOT / "src/frontend/data"
spec = importlib.util.spec_from_file_location("build_dist", ROOT / "scripts" / "build_dist.py")
build_dist = importlib.util.module_from_spec(spec)
spec.loader.exec_module(build_dist)


class Places(unittest.TestCase):
    row = staticmethod(lambda **more: {"page": "/collector?who=a", "s": "A b", "c": "TZ", "p": "", "xy": None, "g": 1, "m": "X", "n": "", **more})

    def test_a_point_outside_its_country(self):
        shapes = A.countries()
        asks = lambda r: [f["question"] for f in A.audit([r], shapes, [])]
        self.assertEqual(asks(self.row(c="CM", xy=[11.5, 3.9])), [])
        self.assertEqual(asks(self.row(c="GY", xy=[-73.25, -3.75])), ["point"])
        self.assertEqual(asks(self.row(c="GH", xy=[0, 0])), ["point"])

    def test_a_point_that_fits_our_reading_of_the_label_stays_on_the_map(self):
        shapes = A.countries()
        self.assertEqual(A.astray([12.13, -4.17], "GA", ["CG"], shapes), "")
        self.assertIn("GN", A.astray([-13.333, 10.0], "SL", [], shapes))
        self.assertEqual(A.astray([-58.117, -51.517], "AR", [], shapes), "", "the Falklands are disputed")
        self.assertEqual(A.astray([12, 5], "", [], shapes), "", "no country, no contradiction")

    def test_same_words_under_two_countries(self):
        rows = [self.row(p="Maciel, Rio Guapore", c=c, g=i) for i, c in enumerate(("BR", "BR", "PY"))]
        self.assertEqual([(f["question"], f["g"]) for f in A.audit(rows, {}, [])], [("words", 2)])

    def test_one_fish_far_from_all_others(self):
        rows = [self.row(c="CM", g=i) for i in range(50)] + [self.row(c="SA", g=99)]
        self.assertEqual([(f["question"], f["g"]) for f in A.audit(rows, A.countries(), [])], [("alone", 99)])

    def test_every_label_of_the_table_that_contradicts_its_museum_is_found(self):
        flagged = {f["g"] for f in A.audit([r for r in A.rows() if "boulenger" in r["page"]], {}, A.table()) if f["question"] == "label"}
        self.assertGreater(len(flagged), 40)  # Kinyamkolo, the White Nile below Fashoda, labels without a country


class KeptBack(unittest.TestCase):
    """No page of a person shows the place, number or link of a species that is threatened, traded or withheld by its authors."""

    def test_nothing_of_a_careful_species_is_published(self):
        doc = json.loads((DATA / "careful-species.json").read_text("utf-8"))
        two = lambda name: " ".join(name.lower().split()[:2])
        names = {two(n) for n in [*doc["species"].values(), *doc["withheld"]]}
        self.assertGreater(len(doc["species"]), 3000)
        with tempfile.TemporaryDirectory() as tmp:
            dist = Path(tmp)
            for f in [DATA / "collectors.json", *DATA.glob("ichthyologist-*.json"), *DATA.glob("expedition-*.json")]:
                (dist / f.name).write_bytes(f.read_bytes())
            build_dist.protect(DATA, dist)
            build_dist.split_beginnings(DATA, dist)
            seen, shown, before = 0, set(), 0
            def look(key, name, row):
                nonlocal seen
                if key in doc["species"] or two(name) in names:
                    seen += 1
                    self.assertTrue(row.get("x"), (name, row))
                    self.assertFalse(set(row) & {"g", "n", "xy", "b", "now"}, (name, row))
                    self.assertIn(row.get("p"), (None, *doc["withheld"].values()))
                elif row.get("g"):
                    shown.add(row["g"])
            people = json.loads((dist / "collectors.json").read_text("utf-8"))["people"]
            for p in people:
                for r in p["records"]:
                    look(r.get("k", ""), r["s"], r)
            for f in dist.glob("ichthyologist-*.json"):
                for s in json.loads(f.read_text("utf-8"))["species"]:
                    for t in s.get("t", []):
                        look(s.get("k", ""), s["s"], t)
            for f in (dist / "beginnings").glob("*.json"):
                for k, v in json.loads(f.read_text("utf-8"))["species"].items():
                    if v.get("t") and k in doc["species"]:
                        look(k, "", v)
            self.assertGreater(seen, 1000)
            trips = {g for f in dist.glob("expedition-*.json") for s in json.loads(f.read_text("utf-8"))["stops"] for g in s["g"]}
            self.assertEqual(trips - shown, set())
            withheld = [r for p in people if p["id"] == "mulyadi" for r in p["records"] if two(r["s"]) == "betta mulyadii"]
            self.assertTrue(all(r["p"] in doc["withheld"].values() for r in withheld))


if __name__ == "__main__":
    unittest.main()
