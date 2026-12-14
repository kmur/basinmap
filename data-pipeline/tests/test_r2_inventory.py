#!/usr/bin/env python3
"""Large-maps plan stage 0: the read-only R2 inventory's summary (data-pipeline/r2_inventory.py)."""

from __future__ import annotations

import sys
import unittest
from pathlib import Path

PIPELINE_DIR = Path(__file__).resolve().parents[1]
if str(PIPELINE_DIR) not in sys.path:
    sys.path.insert(0, str(PIPELINE_DIR))

import r2_inventory as inv  # noqa: E402


class TestInventory(unittest.TestCase):
    def test_groups(self) -> None:
        self.assertEqual(inv.group_of("releases/v0.14.3/basins.pmtiles"), ("version", "v0.14.3"))
        self.assertEqual(inv.group_of("releases/v0.1.0-siluriformes/basins/1.json"), ("version", "v0.1.0-siluriformes"))
        self.assertEqual(inv.group_of("releases/previews/index.json"), ("prefix", "releases/previews/"))
        self.assertEqual(inv.group_of("releases/datasets/cichlidae/manifest.json"), ("prefix", "releases/datasets/"))
        self.assertEqual(inv.group_of("releases/manifest.json"), ("prefix", "releases/"))
        self.assertEqual(inv.group_of("vendor/gshhg/x.zip"), ("prefix", "vendor/"))
        self.assertEqual(inv.group_of("robots.txt"), ("prefix", "(top level files)"))
        self.assertEqual(inv.dataset_of_version("v0.1.4-cichlidae"), "cichlidae")
        self.assertEqual(inv.dataset_of_version("v0.14.3"), "default")

    def test_summary(self) -> None:
        objs = [
            {"key": "releases/v0.14.3/a", "size": 100, "last_modified": "2026-12-10"},
            {"key": "releases/v0.14.2/a", "size": 90},
            {"key": "releases/v0.13.0/a", "size": 80},
            {"key": "releases/v0.13.0/b", "size": 5},
            {"key": "releases/v0.1.4-cichlidae/a", "size": 50},
            {"key": "releases/v0.1.3-cichlidae/a", "size": 40},
            {"key": "releases/manifest.json", "size": 1},
            {"key": "media/x.jpg", "size": 7},
        ]
        manifests = {"default": {"current_version": "v0.14.3", "previous_version": "v0.14.2"},
                     "cichlidae": {"current_version": "v0.1.4-cichlidae", "previous_version": "v0.1.2-cichlidae"}}
        s = inv.summarize(objs, manifests, bucket="b")
        self.assertEqual(s["totals"], {"objects": 8, "bytes": 373})
        st = s["release_versions_by_status"]
        self.assertEqual(st["current"], {"versions": 2, "objects": 2, "bytes": 150})
        self.assertEqual(st["previous"], {"versions": 1, "objects": 1, "bytes": 90})
        self.assertEqual(st["unreferenced"], {"versions": 2, "objects": 3, "bytes": 125})
        d = s["maps"]["default"]
        self.assertEqual(d["current"]["version"], "v0.14.3")
        self.assertEqual((d["unreferenced_versions"], d["unreferenced_bytes"]), (1, 85))
        c = s["maps"]["cichlidae"]
        self.assertIsNone(c["previous"])  # its manifest's previous version is not in the bucket
        self.assertEqual(c["unreferenced_versions"], 1)
        self.assertEqual(s["manifest_versions_missing_from_bucket"], ["v0.1.2-cichlidae"])
        self.assertEqual(s["other_prefixes"]["media/"], {"objects": 1, "bytes": 7})
        md = inv.markdown(s)
        self.assertIn("| cichlidae | v0.1.4-cichlidae (50 B) | – | 1 |", md)
        self.assertIn("never deleted by this script", md)

    def test_manifests_and_read_only(self) -> None:
        calls = []

        def lister(account, bucket, token, prefix=""):
            calls.append(("list", prefix))
            return iter([{"key": "releases/datasets/cichlidae/manifest.json", "size": 1},
                         {"key": "releases/datasets/cichlidae/other.json", "size": 1}])

        def getter(account, bucket, token, key):
            calls.append(("get", key))
            return b'{"current_version": "v1"}' if key.endswith("manifest.json") else None

        m = inv.read_manifests("acc", "b", "t", lister=lister, getter=getter)
        self.assertEqual(sorted(m), ["cichlidae", "default"])
        self.assertTrue(all(c[0] in ("list", "get") for c in calls))
        src = (PIPELINE_DIR / "r2_inventory.py").read_text(encoding="utf-8")
        for verb in ("method=\"PUT\"", "method=\"DELETE\"", "method=\"POST\"", ".delete(", "wrangler"):
            self.assertNotIn(verb, src)  # GET only


    def test_breakdown(self) -> None:
        pre = "releases/v0.1.0-galaxiidae/"
        objs = [{"key": pre + "basins.pmtiles", "size": 500}, {"key": pre + "basins/1.json", "size": 2},
                {"key": pre + "basins/2.json", "size": 3}, {"key": pre + "localities/ab.json", "size": 4},
                {"key": pre + "levels/08/x/1.sqlite", "size": 9}]
        b = inv.breakdown(objs, pre)
        self.assertEqual(b["totals"], {"objects": 5, "bytes": 518})
        self.assertEqual(list(b["kinds"])[0], "basins.pmtiles")
        self.assertEqual(b["kinds"]["basins/*.json"], {"objects": 2, "bytes": 5})
        self.assertEqual(b["kinds"]["levels/**/*.sqlite"], {"objects": 1, "bytes": 9})
        self.assertIn("| basins.pmtiles | 1 | 500 B | 96.5% |", inv.breakdown_markdown(b, "bk"))


if __name__ == "__main__":
    unittest.main()
