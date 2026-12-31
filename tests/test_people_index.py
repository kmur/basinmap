"""data-pipeline/people_index.py: made from the registry at each build; a new page is known at once, an unpublished one never, and a clash is found."""
import json
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "data-pipeline"))
import people_index as pi  # noqa: E402


class PeopleIndexTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.data, self.here = Path(self.tmp.name) / "data", Path(self.tmp.name) / "here"
        (self.here / "registry").mkdir(parents=True)
        self.data.mkdir()
        self.entities = [{"id": "e-1", "type": "person", "name": "Ann Able", "pages": [["ichthyologists", "able"]]}, {"id": "e-2", "type": "person", "name": "Bo Baker", "pages": [["collector", "baker"]]}, {"id": "e-3", "type": "person", "name": "Cy No Page", "pages": []}]
        self.names = [{"name": "Able A", "entity": "e-1", "identity": "confirmed", "museums": ["X"]}, {"name": "Baker?", "entity": "e-2", "identity": "proposed", "museums": ["X"]}, {"name": "No Page", "entity": "e-3", "identity": "confirmed", "museums": ["X"]}]
        self.write(self.data / "ichthyologists.json", {"people": [{"id": "able", "years": "1900–1950"}]})
        self.write(self.data / "ichthyologist-able.json", {"id": "able", "species": [{"s": "Aus bus", "k": "K1", "y": 1930}]})
        self.write(self.data / "collectors.json", {"people": []})
        self.write(self.here / "ichthyologists.json", {"people": [{"id": "able", "name": "Ann Able", "surname": "Able"}]})

    def tearDown(self):
        self.tmp.cleanup()

    def write(self, path, doc):
        path.write_text(json.dumps(doc), encoding="utf-8")

    def index(self):
        self.write(self.here / "registry" / "entities.json", {"entities": self.entities})
        self.write(self.here / "registry" / "names.json", {"names": self.names})
        pi._lists.clear()
        return pi.people_index(self.data, self.here)

    def test_only_published_people_and_confirmed_names(self):
        doc = self.index()
        self.assertEqual([p[0] for p in doc["people"]], ["Ann Able"])  # Baker's page is not there yet, and the third has none
        self.assertEqual(list(doc["labels"]), ["Able A"])
        self.assertEqual(doc["authors"], [[0, ["Able"], "K1", "1930", ""]])

    def test_a_new_page_is_known_at_the_next_build_and_changes_the_version(self):
        before = self.index()
        self.write(self.data / "collectors.json", {"people": [{"id": "baker", "years": ""}]})
        self.names[1]["identity"] = "confirmed"
        after = self.index()
        self.assertEqual([p[0] for p in after["people"]], ["Ann Able", "Bo Baker"])
        self.assertIn("Baker?", after["labels"])
        self.assertNotEqual(before["v"], after["v"])

    def test_clashes_are_found(self):
        self.assertEqual(pi.problems(self.index(), self.here), [])
        self.write(self.data / "collectors.json", {"people": [{"id": "baker"}]})
        self.entities[1]["name"] = "Ann Able"
        self.names.append({"name": "Able A", "entity": "e-2", "identity": "confirmed", "museums": ["X"]})
        found = " ".join(pi.problems(self.index(), self.here))
        self.assertIn("two people of this name", found)
        self.assertIn("the same museum writes two people so", found)

    def test_the_real_registry_is_sound(self):
        pi._lists.clear()
        self.assertEqual(pi.problems(pi.people_index()), [])


if __name__ == "__main__":
    unittest.main()
