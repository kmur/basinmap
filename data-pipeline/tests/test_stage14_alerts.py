"""Stage 14 part 3: new-record alerts by diffing species-per-basin between releases."""
import csv
import io
import json
import sys
import tempfile
import unittest
import xml.etree.ElementTree as ET
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import alerts  # noqa: E402
import spread  # noqa: E402


def payload(name, species, countries=None, bbox=(0, 0, 2, 2)):
    return {"basin": {"basin_name": name}, "bbox": list(bbox), "countries": countries or {"US": 3},
            "species": species}


def sp(key, name, count=1, first=2001, last=2020, est=None):
    out = {"taxonKey": key, "scientificName": name, "family": "Poeciliidae", "count": count, "firstYear": first, "lastYear": last}
    if est:
        out["est"] = est
    return out


PAYLOADS = {
    "100": payload("Upper", [sp("A", "Gambusia affinis", 3, 1990, 2024, {"introduced": 2}), sp("B", "Poecilia reticulata")]),
    "200": payload("Lower", [sp("B", "Poecilia reticulata", 5, 1880, 1880), sp("C", "Xiphophorus helleri", 1, 2025, 2025)],
                   countries={"CO": 1}),
}
PREVIOUS = {"schema": alerts.SCHEMA_INDEX, "release_version": "v1", "level": 6, "basins": {"100": ["B"], "200": ["Z"]}}
GRIIS = {"species": {"C": {"CO": {"invasive": True}}, "B": {"MX": {}}}}


class Alerts(unittest.TestCase):
    def test_index(self) -> None:
        idx = alerts.basin_species_index("v2", 6, {**PAYLOADS, "300": payload("Empty", [])})
        self.assertEqual(idx["basins"], {"100": ["A", "B"], "200": ["B", "C"]})

    def test_species_basins(self) -> None:
        doc = spread.species_basins("v2", 6, PAYLOADS)
        self.assertEqual(doc["species"]["B"], [["200", 1880, 5, 0], ["100", 2001, 1, 0]], "earliest first")
        self.assertEqual(doc["species"]["A"], [["100", 1990, 3, 2]])
        self.assertEqual(doc["columns"][1], "first_year")

    def test_baselines(self) -> None:
        self.assertTrue(alerts.find_new_pairs(None, "v2", 6, PAYLOADS)["baseline"])
        other = alerts.find_new_pairs({**PREVIOUS, "level": 8}, "v2", 6, PAYLOADS)
        self.assertTrue(other["baseline"])
        self.assertIn("level 8", other["note"])

    def test_new_pairs_and_order(self) -> None:
        doc = alerts.find_new_pairs(PREVIOUS, "v2", 6, PAYLOADS, GRIIS, site="https://staging.basinmap.org")
        pairs = [(a["hybas_id"], a["species_key"]) for a in doc["alerts"]]
        self.assertEqual(pairs, [("200", "C"), ("100", "A"), ("200", "B")], "possible introductions first, then newest")
        c = doc["alerts"][0]
        self.assertEqual(c["griis_countries"], ["CO"])
        self.assertTrue(c["new_to_dataset"])
        self.assertEqual(c["link"], "https://staging.basinmap.org/?taxon=species:Xiphophorus+helleri&v=1.0,1.0,8")
        a = doc["alerts"][1]
        self.assertEqual((a["stated_status"], a["stated_introduced_records"]), ("introduced", 2))
        b = doc["alerts"][2]
        self.assertFalse(b["new_to_dataset"], "B was already in the dataset, just not in basin 200")
        self.assertEqual(b["griis_countries"], [], "GRIIS for MX does not count in a CO basin")
        self.assertEqual(doc["counts"], {"alerts": 3, "listed": 3, "possible_introductions": 2, "new_to_dataset": 2, "basins": 2})

    def test_files(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            prev = Path(tmp) / "prev.json"
            prev.write_text(json.dumps(PREVIOUS))
            counts = alerts.write_all(tmp, "v2", 6, PAYLOADS, prev, GRIIS, "2027-01-03T10:00:00Z",
                                      "https://basinmap.org", "https://data.basinmap.org/releases/alerts.atom")
            self.assertEqual(counts["alerts"], 3)
            self.assertEqual(counts["previous_version"], "v1")
            rows = list(csv.DictReader(io.StringIO((Path(tmp) / "alerts.csv").read_text())))
            self.assertEqual(rows[0]["scientific_name"], "Xiphophorus helleri")
            self.assertEqual(rows[0]["griis_countries"], "CO")
            feed = ET.fromstring((Path(tmp) / "alerts.atom").read_text())
            ns = {"a": "http://www.w3.org/2005/Atom"}
            entries = feed.findall("a:entry", ns)
            self.assertEqual(len(entries), 3)
            self.assertIn("GRIIS-listed in CO", entries[0].find("a:title", ns).text)
            self.assertEqual(json.loads((Path(tmp) / "basin_species.json").read_text())["basins"]["100"], ["A", "B"])
            # A missing or broken previous index gives a baseline, not a crash.
            prev.write_text("not json")
            self.assertTrue(alerts.write_all(tmp, "v2", 6, PAYLOADS, prev, None, "t", "s", "f")["baseline"])


if __name__ == "__main__":
    unittest.main()
