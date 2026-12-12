"""2026-12-11: species whose record count fell sharply since the live release."""
from __future__ import annotations

import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import record_drops  # noqa: E402
import release_summary as rs  # noqa: E402


class TestCompare(unittest.TestCase):
    PREV = {"1": {"key": "1", "name": "Lucania parva", "family": "Fundulidae", "occurrence_count": 30405},
            "2": {"key": "2", "name": "Small loss", "family": "F", "occurrence_count": 1000},
            "3": {"key": "3", "name": "Rare", "family": "F", "occurrence_count": 150},
            "4": {"key": "4", "name": "Gone", "family": "G", "occurrence_count": 400},
            "5": {"key": "5", "name": "Grew", "family": "G", "occurrence_count": 100}}

    def test_flags_only_sharp_drops(self) -> None:
        cur = {"1": 20367, "2": 950, "3": 60, "5": 900}
        r = record_drops.compare(self.PREV, cur, "v0.13.0")
        # Lucania lost a third; "Gone" vanished; 5% (2) is too small a share; 90 of 150 (3) is too few records.
        self.assertEqual(r["listed"], [["Lucania parva", "Fundulidae", 30405, 20367], ["Gone", "G", 400, 0]])
        self.assertEqual((r["flagged"], r["previous_version"]), (2, "v0.13.0"))
        self.assertEqual(r["records_before"], 30405 + 1000 + 150 + 400 + 100)
        self.assertEqual(r["records_after"], 20367 + 950 + 60 + 900)
        self.assertEqual(record_drops.compare(self.PREV, {k: v["occurrence_count"] for k, v in self.PREV.items()})["flagged"], 0)
        self.assertEqual(len(record_drops.compare(self.PREV, {}, max_listed=1)["listed"]), 1)

    def test_load_previous(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp) / "species_index.json"
            self.assertIsNone(record_drops.load_previous(p))
            self.assertIsNone(record_drops.load_previous(None))
            p.write_text("not json")
            self.assertIsNone(record_drops.load_previous(p))
            p.write_text(json.dumps({"species": [{"key": 7, "name": "A", "occurrence_count": 3}, {"name": "no key"}]}))
            self.assertEqual(list(record_drops.load_previous(p)), ["7"])

    def test_summary(self) -> None:
        base = {"current_version": "v0.14.1", "counts": {}, "provenance": {}}
        self.assertNotIn("far fewer records", rs.summary_markdown(base))
        r = record_drops.compare(self.PREV, {"1": 20367, "2": 1000, "3": 150, "4": 0, "5": 100}, "v0.14.0")
        md = rs.summary_markdown({**base, "record_drops": r})
        self.assertIn("**Warning: 2 species have far fewer records than in v0.14.0**", md)
        self.assertIn("| Lucania parva | Fundulidae | 30,405 | 20,367 | -33.0% |", md)
        ok = rs.summary_markdown({**base, "record_drops": record_drops.compare(self.PREV, {k: 10**6 for k in self.PREV})})
        self.assertIn("No species lost more than 10% of its records since the live release.", ok)

    def test_workflow_fetches_and_passes_the_live_index(self) -> None:
        root = Path(__file__).resolve().parents[2]
        for rel in (".github/workflows/build-release.yml", "ops/github-workflows/build-release.yml"):
            wf = (root / rel).read_text()
            self.assertIn('--file "$WORK/previous/species_index.json"', wf, rel)
            self.assertIn('--previous-species-counts "$WORK/previous/species_index.json"', wf, rel)
            self.assertIn('--previous-counts-version "${PREV_COUNTS_VERSION:-}"', wf, rel)


if __name__ == "__main__":
    unittest.main()
