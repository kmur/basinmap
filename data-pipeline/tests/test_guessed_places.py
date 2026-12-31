"""Records whose place is only a country (guessed_places.py, far_records.only_country) and the coverage measures (coverage.py)."""
import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import far_records  # noqa: E402
from coverage import COUNTRY, NO_PLACE, NONE, OTHER, measure, reason, uneven  # noqa: E402
from guessed_places import by_basin, less, placed, sound, taxa_of  # noqa: E402

POINTS = [["CN", 38.07, 104.69, "4030000000", "4060000001", "4080000001", {"A": 3, "B": 2}]]
ROWS = {"A": [["4060000001", 0, 3, 0]], "B": [["4060000001", 1990, 5, 0], ["4060000002", 2000, 1, 0]], "C": [["4060000002", 1999, 8, 0]]}
DATASET = "040c5662-da76-4782-a48e-cdea1892d14c"


class GuessedPlaces(unittest.TestCase):
    def test_rows_without_them(self) -> None:
        guessed = by_basin(POINTS)
        out = sound(ROWS, guessed)
        self.assertEqual(out["A"], [])
        self.assertEqual(out["B"], [["4060000001", 1990, 3, 0], ["4060000002", 2000, 1, 0]])
        self.assertIs(out["C"], ROWS["C"])
        self.assertEqual([s["occurrence_count"] for s in placed([{"key": "A", "occurrence_count": 3}, {"key": "C", "occurrence_count": 8}], POINTS)], [0, 8])

    def test_what_the_basins_count_too_much(self) -> None:
        parent = {"4060000001": "4030000000", "4060000002": "4030000000"}
        out = less(ROWS, by_basin(POINTS), POINTS, parent, {"A"})
        self.assertEqual(out["4060000001"], [5, 1, 1])
        self.assertEqual(out["4080000001"], [5, 1, 1])
        self.assertEqual(out["4030000000"], [5, 1, 1])
        self.assertNotIn("4060000002", out)

    def test_a_build_tells_them(self) -> None:
        self.assertTrue(far_records.only_country(DATASET, 104.69114, 38.073254))
        self.assertTrue(far_records.only_country(DATASET, 104.6911, 38.0733))
        self.assertFalse(far_records.only_country(DATASET, 104.75, 38.073254))
        self.assertFalse(far_records.only_country("another", 104.69114, 38.073254))

    def test_the_groups_of_a_download(self) -> None:
        q = {"type": "and", "predicates": [{"type": "in", "key": "TAXON_KEY", "values": ["X", "Y"]}, {"type": "not", "predicate": {"key": "TAXON_KEY", "value": "Z"}}, {"type": "equals", "key": "HAS_COORDINATE", "value": "true"}]}
        self.assertEqual(taxa_of(q), ["X", "Y"])


class Coverage(unittest.TestCase):
    def test_reasons(self) -> None:
        self.assertEqual([reason(0, 0, 0), reason(4, 0, 0), reason(4, 2, 2), reason(4, 2, 0), reason(4, 2, 1)], [NONE, NO_PLACE, COUNTRY, OTHER, OTHER])

    def test_measures_and_the_rule(self) -> None:
        rows = [["A", 90, 95, 90, None], ["B", 8, 8, 8, None], ["C", 2, 4, 2, None], ["D", 0, 0, 0, NONE], ["E", 0, 3, 0, NO_PLACE], ["F", 5, 5, 5, None]]
        basins = {"A": {"1": 88, "2": 2}, "B": {"1": 8}, "C": {"3": 2}, "F": {"4": 3, "5": 2}}
        m = measure(rows, basins)
        self.assertEqual([m["n"], m["on"], m["why"], m["rec"], m["basins"], m["most"], m["in"], m["gbif"], m["usable"]], [6, 4, [1, 1, 0, 0], 105, 5, ["1", 96], 105, 115, 105])
        self.assertTrue(uneven(m))
        self.assertFalse(uneven(measure(rows[:4], basins)))  # four species: too few to say
        spread = {k: {str(i): 1 for i in range(9)} for k in "ABCF"}
        self.assertFalse(uneven(measure(rows, spread)))

    def test_the_file_has_every_flagged_group_with_its_sources(self) -> None:
        doc = json.loads((Path(__file__).resolve().parents[2] / "src/frontend/data/coverage.json").read_text(encoding="utf-8"))
        for part in ("genera", "families"):
            for name, m in doc[part].items():
                self.assertEqual("src" in m, m["n"] > 0 and uneven(m) and m["usable"] > 0, name)
        self.assertEqual(sum(v[2] == NONE for v in doc["species"].values()), sum(v[2] == 0 and v[0] == 0 for v in doc["species"].values()))


if __name__ == "__main__":
    unittest.main()
