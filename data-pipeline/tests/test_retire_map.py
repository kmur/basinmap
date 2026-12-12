"""2026-12-12: taking a map out of the dataset menu ("Retire a map"); its files stay in the bucket."""
from __future__ import annotations

import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parents[1]
ROOT = HERE.parent
sys.path.insert(0, str(HERE))
import publish_release as pr  # noqa: E402

CAT = {"schema": "basinmap-datasets/1", "datasets": [
    {"id": "default", "title": "Killifish", "manifest_path": "/releases/manifest.json", "version": "v0.14.1", "default": True},
    {"id": "cichlidae", "title": "Cichlids", "manifest_path": "/releases/datasets/cichlidae/manifest.json", "version": "v0.1.2-cichlidae", "default": False},
    {"id": "willamette", "title": "Willamette", "manifest_path": "/releases/datasets/willamette/manifest.json", "version": "v0.2.0", "default": False}]}


class TestRetire(unittest.TestCase):
    def test_remove(self) -> None:
        out = pr.remove_dataset_from_catalog(CAT, "willamette")
        self.assertEqual([e["id"] for e in out["datasets"]], ["default", "cichlidae"])
        self.assertEqual(out["schema"], "basinmap-datasets/1")
        self.assertEqual(len(CAT["datasets"]), 3, "the input is not changed")
        for bad in ("default", "", "nope", "Bad Id"):
            with self.assertRaises(ValueError, msg=bad):
                pr.remove_dataset_from_catalog(CAT, bad)
        # a retired map comes back with Switch live release (catalog upsert)
        back = pr.update_dataset_catalog(out, "willamette", "Willamette", "v0.2.0")
        self.assertIn("willamette", [e["id"] for e in back["datasets"]])

    def test_cli(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            cat, new = Path(tmp) / "datasets.json", Path(tmp) / "new.json"
            cat.write_text(json.dumps(CAT))
            r = subprocess.run([sys.executable, str(HERE / "publish_release.py"), "catalog-remove", "--catalog", str(cat),
                                "--dataset-id", "willamette", "--out", str(new)], capture_output=True, text=True)
            self.assertEqual(r.returncode, 0, r.stderr)
            self.assertEqual([e["id"] for e in json.loads(new.read_text())["datasets"]], ["default", "cichlidae"])
            r = subprocess.run([sys.executable, str(HERE / "publish_release.py"), "catalog-remove", "--catalog", str(cat),
                                "--dataset-id", "default", "--out", str(new)], capture_output=True, text=True)
            self.assertNotEqual(r.returncode, 0)
            self.assertIn("cannot be retired", r.stderr)

    def test_workflow(self) -> None:
        for rel in ("ops/github-workflows/retire-map.yml", ".github/workflows/retire-map.yml"):
            wf = (ROOT / rel).read_text()
            self.assertIn("catalog-remove", wf, rel)
            self.assertIn('[ "$DATASET" = "$CONFIRM" ]', wf, rel)
            self.assertIn('[ "$DATASET" != "default" ]', wf, rel)
            self.assertNotIn("r2 object delete", wf, "retiring never deletes files")


if __name__ == "__main__":
    unittest.main()
