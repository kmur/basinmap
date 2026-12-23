import json
import re
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import refresh_descriptions as rd  # noqa: E402


class RefreshDescriptions(unittest.TestCase):
    def test_only_changed_maps_at_their_live_version(self) -> None:
        with tempfile.TemporaryDirectory() as t:
            defs = Path(t)
            (defs / "a.json").write_text(json.dumps({"description": "New text."}))
            (defs / "b.json").write_text(json.dumps({"description": "Same."}))
            files = {"https://x/api/config": {"public_data_url": "/api/r2"},
                     "https://x/api/r2/releases/datasets.json": {"datasets": [
                         {"id": "a", "description": "Old.", "manifest_path": "/m/a.json"},
                         {"id": "b", "description": "Same.", "manifest_path": "/m/b.json"},
                         {"id": "c", "description": "No file here.", "manifest_path": "/m/c.json"}]},
                     "https://x/api/r2/m/a.json": {"current_version": "v0.1.1-a"}}
            self.assertEqual(rd.changed("https://x", files.__getitem__, defs), [{"dataset": "a", "version": "v0.1.1-a"}])

    def test_one_after_another_and_stops_at_a_failure(self) -> None:
        rows = [{"dataset": d, "version": "v1"} for d in "abc"]
        with mock.patch.object(rd.rb, "switch_live", side_effect=["success", "failure"]) as sw:
            self.assertEqual(rd.refresh(rows, "production", run=lambda a: "", say=lambda s: None), 1)
        self.assertEqual([c.args[1]["dataset"] for c in sw.call_args_list], ["a", "b"])

    def test_no_build_notes_in_public_descriptions(self) -> None:
        for p in (ROOT / "data-pipeline" / "datasets").glob("*.json"):
            text = str(json.loads(p.read_text(encoding="utf-8")).get("description") or "")
            self.assertIsNone(re.search(r"\bstage \d|build-size|scaling test|per-group|taxonomy pack", text, re.I), p.name)


if __name__ == "__main__":
    unittest.main()
