import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import expeditions as ex  # noqa: E402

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


if __name__ == "__main__":
    unittest.main()
