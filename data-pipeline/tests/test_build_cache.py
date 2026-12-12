"""2026-12-12: HydroBASINS and BasinATLAS are kept between build runs (Actions cache)."""
from __future__ import annotations

import hashlib
import sys
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parents[1]
ROOT = HERE.parent
sys.path.insert(0, str(HERE))
import ingest_gbif_download as ing  # noqa: E402


class FakeClient:
    def __init__(self, payload: bytes):
        self.payload = payload
        self.calls = 0

    def stream_to_file(self, url, dest):
        self.calls += 1
        dest.write_bytes(self.payload)
        return hashlib.sha256(self.payload).hexdigest(), len(self.payload)


class TestHydroBasinsCache(unittest.TestCase):
    def test_reuses_an_unchanged_file_only(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            work = Path(tmp)
            c = FakeClient(b"zip bytes v1")
            dest = ing.fetch_hydrobasins(c, "af", 6, work)
            self.assertEqual(c.calls, 1)
            self.assertTrue((work / "hydrobasins" / f"{dest.name}.source.json").is_file())
            ing.fetch_hydrobasins(c, "af", 6, work)
            self.assertEqual(c.calls, 1, "restored copy reused")
            dest.write_bytes(b"zip bytes v2")  # changed or damaged: same size would still fail the checksum
            ing.fetch_hydrobasins(c, "af", 6, work)
            self.assertEqual(c.calls, 2, "a file that no longer matches is downloaded again")
            (work / "hydrobasins" / f"{dest.name}.source.json").unlink()
            ing.fetch_hydrobasins(c, "af", 6, work)
            self.assertEqual(c.calls, 3, "no record of the download: fetch again")
            self.assertEqual(dest.read_bytes(), b"zip bytes v1")


class TestWorkflowCaches(unittest.TestCase):
    def test_both_copies(self) -> None:
        for rel in ("ops/github-workflows/build-release.yml", ".github/workflows/build-release.yml"):
            wf = (ROOT / rel).read_text()
            self.assertIn("- name: Cache HydroBASINS", wf, rel)
            self.assertIn("path: data-pipeline/work/hydrobasins", wf, rel)
            self.assertIn("key: basinatlas-v10-lev${{ inputs.hydrobasins_level }}-extra-${{ inputs.extra_levels }}-${{ hashFiles('data-pipeline/hydroatlas.py') }}", wf, rel)
            self.assertIn("if: inputs.basinatlas && steps.atlas_cache.outputs.cache-hit != 'true'", wf, rel)
            self.assertLess(wf.index("- name: Cache HydroBASINS"), wf.index("- name: Fetch HydroBASINS\n"), rel)
            self.assertLess(wf.index("- name: Cache the BasinATLAS extracts"), wf.index("- name: Fetch and extract BasinATLAS"), rel)


if __name__ == "__main__":
    unittest.main()
