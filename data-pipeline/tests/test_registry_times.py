"""2026-12-31: years that do not fit a person are listed for review; an expedition's years are no life."""
from __future__ import annotations

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import registry_times as t  # noqa: E402

LIFE = {"bm-1": {"of": "life", "from": 1850, "to": 1900}, "bm-2": {}, "bm-3": {"of": "life", "from": 1865, "to": 1866}}


def run(**more):
    reg = {"entities": [{"id": "bm-1", "type": "person", "pages": [["collector", "ada"]]}, {"id": "bm-2", "type": "person", "pages": [["collector", "bo"]]},
                        {"id": "bm-3", "type": "expedition", "pages": [["collector", "trip"]]}], "names": [], "eponyms": more.get("eponyms", [])}
    people = [{"id": i, "records": more.get(i, []), "named": more.get("named", []) if i == "ada" else []} for i in ("ada", "bo", "trip")]
    return [(k, i, y) for k, i, y, *_ in t.rows(reg, LIFE, people, {}, {}, {})]


class Times(unittest.TestCase):
    def test_before_and_after_a_life(self):
        rows = [{"s": "A b", "y": y} for y in (1855, 1880, 1905)] + [{"s": "A b"}]
        self.assertEqual(run(ada=rows, trip=[{"s": "A b", "y": 1865}]), [("collecting", "bm-1", 1855), ("collecting", "bm-1", 1905)])

    def test_a_gift_and_a_late_paper(self):
        self.assertEqual(run(ada=[{"s": "A b", "y": 1905, "d": 1}]), [("giving", "bm-1", 1905)])
        self.assertEqual(run(named=[{"s": "A b", "by": "Ada, 1902"}, {"s": "A c", "by": "Ada, 1910"}]), [("naming", "bm-1", 1910)])  # in the press at death

    def test_honored_long_before_any_known_work(self):
        eponym = {"entity": "bm-2", "name": "Epiplatys ansorgii", "by": "Boulenger, 1911"}
        self.assertEqual(run(bo=[{"s": "A b", "y": 1964}], eponyms=[eponym]), [("honored", "bm-2", 1911)])  # the Berkenkamp error, where no birth is known
        self.assertEqual(run(bo=[{"s": "A b", "y": 1964}], eponyms=[{**eponym, "by": "Neumann, 1978"}]), [])


if __name__ == "__main__":
    unittest.main()
