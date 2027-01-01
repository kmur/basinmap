"""Stations whose number stands in the words of the place, and records of two museums at the same station."""
import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import expeditions as x  # noqa: E402
import killi_collectors as k  # noqa: E402

HERE = Path(__file__).resolve().parents[1]
RULE = next(p for p in json.loads((HERE / "killi_collectors.json").read_text("utf-8"))["people"] if p["id"] == "tanganyika")["every_fish"]
TRIP = next(e for e in json.loads((HERE / "expeditions.json").read_text("utf-8"))["expeditions"] if e["id"] == "tanganyika")
TERVUREN, BRUSSELS = RULE["datasets"]


class Stations(unittest.TestCase):
    def test_a_members_fish_needs_a_station_of_this_journey(self):
        poll = lambda place, **more: {"datasetKey": TERVUREN, "recordedBy": "Poll Max (Dr.)", "locality": place, **more}
        self.assertFalse(k.lacking(poll("Kigoma, stat. 86", year=1947), RULE))
        self.assertTrue(k.lacking(poll("Kindu, fleuve Lualaba", year=1947), RULE))
        self.assertTrue(k.lacking(poll("Banana, stat. 12", decimalLongitude=12.0, decimalLatitude=-5.9), RULE))  # the Atlantic voyage
        self.assertTrue(k.lacking(poll("Kigoma, stat. 86"), RULE))  # neither a year nor a point
        self.assertTrue(k.lacking({"datasetKey": "another list of the same jars", "recordedBy": "Exploration Hydrobiologique du lac Tanganika"}, RULE))

    def test_the_part_of_the_place_with_the_station(self):
        self.assertEqual(k.at_station({"locality": "Congo;;île Kavala, stat. 93, baie de Bracone;Congo Belge"}, RULE["station"]), "île Kavala, stat. 93, baie de Bracone")
        self.assertEqual(k.at_station({"verbatimLocality": "Bwana n'denge, Congo Belge  ; congo ; Zaïre"}, RULE["station"]), "Bwana n'denge, Congo Belge")

    def test_a_suggestion_is_no_place_and_bis_is_another_station(self):
        row = lambda key, place, day, **more: {"key": key, "fieldNumber": "", "locality" if more.get("xy") else "verbatimLocality": place, "eventDate": day}
        rows = [row(1, "Kabimba, stat. 51bis", "1947-01-06", xy=1), row(2, "Kabimba, stat. 95", "1947-01-29", xy=1), row(3, "Albertville, st051", "1947-01-06"), row(4, "Kabimba, Station 95", "1947-01-29"), row(5, "Kabimba, st95", "1947-03-01")]
        records = {n: {"s": "Shuja horei", "m": "RMCA" if n < 3 else "RBINS", "p": "", **({"xy": [29.37, -5.53]} if n < 3 else {})} for n in range(1, 6)}
        stops = x.stops_of(rows, records, TRIP)
        self.assertEqual({s["n"] for s in stops}, {"51", "51bis", "95"})
        self.assertEqual([(s["g"], s["n"], s["day"]) for s in x.without_point(rows, records, stops)], [(4, "95", 1), (5, "95", 0)])
        self.assertNotIn("xy", records[4])


if __name__ == "__main__":
    unittest.main()
