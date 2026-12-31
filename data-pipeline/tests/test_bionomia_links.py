import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from bionomia_links import verdict  # noqa: E402

WD = "http://www.wikidata.org/entity/"


class Verdict(unittest.TestCase):
    card = {"name": "Ann Example", "wikidata": "Q1"}

    def test_the_number_decides_not_the_name(self):
        v = verdict(self.card, [{"uri": WD + "Q2", "fullname": "Ann Example", "is_public": True}])
        self.assertEqual(("none", ""), (v["page"], v["id"]))
        self.assertEqual("Ann Example", v["namesakes"][0][0])

    def test_public_and_hidden(self):
        self.assertEqual("public", verdict(self.card, [{"uri": WD + "Q1", "fullname": "A. Example", "is_public": True}])["page"])
        self.assertEqual("hidden", verdict(self.card, [{"uri": WD + "Q1", "fullname": "A. Example", "is_public": False}])["page"])

    def test_orcid_given_by_wikidata(self):
        found = [{"uri": WD + "Q1", "fullname": "Ann Example", "is_public": False}, {"uri": "https://orcid.org/0000-0000-0000-0001", "fullname": "Ann Example", "is_public": True}]
        v = verdict(self.card, found, "0000-0000-0000-0001")
        self.assertEqual(("public", "0000-0000-0000-0001", []), (v["page"], v["id"], v["namesakes"]))

    def test_a_card_without_a_number_is_never_matched(self):
        self.assertEqual("none", verdict({"name": "Ann Example"}, [{"uri": WD + "Q1", "fullname": "Ann Example", "is_public": True}])["page"])


if __name__ == "__main__":
    unittest.main()
