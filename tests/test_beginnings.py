"""2026-12-31: whom a species report and a genus page say a name honors, from the site's own files.

A name that is no longer in use (Epiplatys berkenkampi, today E. ansorgii) had made Boulenger, the author of ansorgii, somebody who honored
Berkenkamp; a genus (Boulengerochromis) had done the same for its species. scripts/build_dist.py writes both files."""
from __future__ import annotations

import json
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import build_dist as b  # noqa: E402

DATA = ROOT / "src" / "frontend" / "data"


class WhomANameHonors(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        with tempfile.TemporaryDirectory() as tmp:
            b.split_beginnings(DATA, Path(tmp))
            b.split_genera(DATA, Path(tmp))
            read = lambda d, k: {x: y for f in (Path(tmp) / d).glob("*.json") for x, y in json.loads(f.read_text(encoding="utf-8"))[k].items()}  # noqa: E731
            cls.species, cls.genera = read("beginnings", "species"), read("genera", "genera")
        cls.eponyms = json.loads((ROOT / "data-pipeline" / "registry" / "eponyms.json").read_text(encoding="utf-8"))["eponyms"]
        cls.key = {a["s"]: a["k"] for f in DATA.glob("ichthyologist-*.json") for a in json.loads(f.read_text(encoding="utf-8"))["after"] if a.get("k")}

    def test_a_name_no_longer_in_use_honors_nobody_in_todays_report(self):
        self.assertEqual([p for p, _ in self.species["6FV2D"]["after"]], ["William John Ansorge"])

    def test_finds_by_hand_reach_the_report_and_no_withheld_species(self):
        finds = json.loads((DATA / "finds.json").read_text(encoding="utf-8"))["species"]
        for k, v in finds.items():
            self.assertNotIn("x", self.species[k], v["s"])
            self.assertEqual(self.species[k]["found"]["y"], v["y"])
            self.assertTrue(v["sources"])

    def test_a_genus_is_not_the_species(self):
        row = self.species[self.key["Boulengerochromis microlepis"]]
        self.assertNotIn("after", row)
        self.assertEqual([(g[0], g[2], g[3]) for g in row["genus"]], [("George Albert Boulenger", "Boulengerochromis", "Pellegrin, 1904")])
        self.assertEqual(self.genera["Boulengerochromis"]["e"][0][:1], ["George Albert Boulenger"])

    def test_every_honored_genus_with_a_page_says_so(self):
        for r in self.eponyms:
            if r["rank"] == "genus" and r["name"] in self.genera and not r.get("now"):
                self.assertTrue(self.genera[r["name"]].get("e"), r["name"])


if __name__ == "__main__":
    unittest.main()
