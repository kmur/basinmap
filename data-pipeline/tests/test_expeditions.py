import sys
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import expeditions as ex  # noqa: E402
import killi_collectors as kc  # noqa: E402

RULE = {"station": r"^THAYER ?0*([1-9]\d{0,2})(?!\d)", "skip": ["33"], "years": [1865, 1866]}


class Stops(unittest.TestCase):
    def test_precision(self):
        given = ["1865-09-04/1865-09-07", "1865-07-31", "1865-10-01/1865-10-31", "1866-02-01/1866-02-28", "1865-10", "1865", "1865-07-01/1866-04-30", "", "1865-08-30/1865-09-02"]
        self.assertEqual([ex.precision(d) for d in given], ["day", "day", "month", "month", "month", "year", "", "", "day"])

    def test_stops(self):
        row = lambda key, station, date="1865": {"key": key, "fieldNumber": station, "eventDate": date, "locality": "Obidos"}
        rows = [row(1, "THAYER080A"), row(2, "THAYER080", "1865-08-10"), row(3, "THAYER 1865"), row(4, "THAYER033"), row(5, "THAYER000"), row(6, "THAYER007", "1867"), row(7, "THAYER009")]
        records = {k: {"s": "A b", "xy": [-55.5, -1.9], "w": ["Bourget"]} for k in range(1, 7)}  # 7 is withheld
        self.assertEqual([(s["n"], s["d"], s["how"], s["g"]) for s in ex.stops_of(rows, records, RULE)], [("80", "1865-08-10", "day", [1, 2]), ("7", "", "", [6])])

    def test_stops_with_a_letter(self):
        rule = {"station": r"^P55-0*(\d+[A-Z]?)$", "skip": ["15"], "years": [1955]}
        row = lambda key, station, date: {"key": key, "fieldNumber": station, "eventDate": date, "locality": "Iquitos"}
        rows = [row(1, "P55-17B", "1955-10-17"), row(2, "P55-17A", "1955-10-17"), row(3, "P55-9", "1955-10-09"), row(4, "P55-15", "1955-09-15"), row(5, "Z138944", "1955-09-24"), row(6, "P55-Q", "1955")]
        self.assertEqual([s["n"] for s in ex.stops_of(rows, {k: {"s": "A b"} for k in range(1, 7)}, rule)], ["9", "17A", "17B"])

    def test_stops_from_places(self):
        """Without numbers: the longest words win, a listed date holds for the whole place, others are a stop a month."""
        rule = {"years": [1908, 1913], "number_date": r"^LC-(\d\d)-([IVX]+)(?:-(\d\d))?(?= |$)",
                "places": [["rio preto", "Rio Preto", "1908-02-15", None], ["santa rita de rio preto", "Santa Rita", "1908-01-24", None], ["poko", "Poko", "", [26.88, 3.15]]]}
        row = lambda key, place, number="", date="": {"key": key, "locality": place, "fieldNumber": number, "eventDate": date}
        rows = [row(1, "Rio Preto"), row(2, "Santa Rita de Rio Prêto"), row(3, "POKO", "LC-13-VIII"), row(4, "POKO", "LC-13-VIII-02"), row(5, "POKO", "LC-09=15"), row(6, "Elsewhere"), row(7, "Poko", "", "1716-01-01")]
        got = ex.stops_by_place(rows, {k: {"s": "A b", "xy": [-44.5, -11.1]} for k in range(1, 8)}, rule)
        self.assertEqual([(s["p"], s["d"], s["how"], s["g"]) for s in got], [("Santa Rita", "1908-01-24", "day", [2]), ("Rio Preto", "1908-02-15", "day", [1]), ("Poko", "1913-08", "month", [3, 4]), ("Poko", "", "", [5, 7])])
        self.assertEqual((got[0]["xy"], got[2]["xy"]), ([-44.5, -11.1], [26.88, 3.15]))

    def test_stops_from_days(self):
        rule = {"years": [1993], "day": [["^.{0,9}rio negro", "Rio Negro"], ["^.{0,30}rio branco", "Rio Branco"]]}
        row = lambda key, place, number, date: {"key": key, "locality": place, "fieldNumber": number, "eventDate": date}
        rows = [row(1, "Rio Negro above the Rio Branco", "JGL-93-1", "1993-11-02"), row(2, "Rio Negro", "JGL 93 1", "1993"), row(3, "Rio Branco", "JGL-93-9", "1993-11-02"), row(4, "Rio Negro", "JGL-93-7", "1993")]
        self.assertEqual([(s["p"].split(" [")[0], s["d"], s["g"]) for s in ex.stops_by_day(rows, {k: {"s": "A b"} for k in range(1, 5)}, rule)], [("Rio Negro", "1993-11-02", [1, 2]), ("Rio Branco", "1993-11-02", [3])])


class Philadelphia(unittest.TestCase):
    def test_names_given_back(self):
        """The museum's family stands where the species belongs; the record as sent still has the name."""
        sent = {"http://rs.tdwg.org/dwc/terms/genus": "Colomesus", "http://rs.tdwg.org/dwc/terms/specificEpithet": "n. sp. 2"}
        found = {"usage": {"name": "Colomesus Gill, 1884"}, "acceptedUsage": {"name": "Sphoeroides"}, "diagnostics": {"matchType": "EXACT"}, "classification": [{"rank": "GENUS", "name": "Sphoeroides", "key": "KVTTG"}]}
        with patch.object(kc, "patient", lambda url: sent if "verbatim" in url else found), ThreadPoolExecutor(1) as pool:
            got = kc.given_back([{"key": 1, "datasetKey": kc.PHILADELPHIA, "family": "Tetraodontidae"}, {"key": 2, "datasetKey": "x"}], pool)
        self.assertEqual((got[0]["genus"], got[0]["species"], kc.ranks(got[0])["GENUS"]["name"], got[1]), ("Colomesus", None, "Colomesus", {"key": 2, "datasetKey": "x"}))


if __name__ == "__main__":
    unittest.main()
