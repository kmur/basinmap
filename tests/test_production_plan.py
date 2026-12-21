"""2026-12-11: scripts/production_plan.py prints production builds that copy staging's checked releases."""
from __future__ import annotations

import json
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import production_plan as pp  # noqa: E402

SITE = "https://staging.example.org"


def manifest(version, key, offshore=1.0, current=True):
    return {"current_version": version,
            "provenance": {"gbif_doi": "10.15468/dl.x", "gbif_download_key": key, "hydrobasins": {"level": 6},
                           "taxonomy": {"source": "Catalogue of Life 2026-10-16 XR"}},
            "counts": {"occurrences": 10, "offshore_max_km": offshore, "coastal_snap_km": 0, "land_snap_km": 2},
            "environment": {"scalars": {}},
            "layers": {"basin_levels": {"06": {}, "03": {}, "08": {}}, **({"group_bins": {}} if current else {})}}


FILES = {
    "/api/config": {"public_data_url": "/api/r2"},
    "/api/r2/releases/datasets.json": {"datasets": [
        {"id": "default", "title": "Killifish", "manifest_path": "/releases/manifest.json"},
        {"id": "cichlidae", "title": "Cichlids", "manifest_path": "/releases/datasets/cichlidae/manifest.json"},
        {"id": "tincidae", "title": "Minnows", "manifest_path": "/releases/datasets/tincidae/manifest.json"}]},
    "/api/r2/releases/manifest.json": manifest("v0.14.1", "0015596-261203113834103", offshore=10),
    "/api/r2/releases/datasets/cichlidae/manifest.json": manifest("v0.1.2-cichlidae", "0015663-261203113834103", offshore=10),
    "/api/r2/releases/datasets/tincidae/manifest.json": {"current_version": "v0.2.0", "provenance": {}, "counts": {}, "layers": {}},
}


def get(url):
    return FILES[url[len(SITE):]]


class TestProductionPlan(unittest.TestCase):
    def test_inputs_copy_the_staging_release(self) -> None:
        rows = pp.plan(SITE, None, ["tincidae"], get)
        self.assertEqual([r["dataset"] for r in rows], ["default", "cichlidae"])
        self.assertEqual(rows[1]["inputs"], {
            "version": "v0.1.2-cichlidae", "dataset": "cichlidae", "taxonomy": "col", "col_release": "2026-10-16",
            "hydrobasins_level": "6", "hydrobasins_region": "all", "extra_levels": "3 8", "basinatlas": "true",
            "basin_max_zoom": "7", "download_key": "0015663-261203113834103", "target": "production", "publish": "true"})
        self.assertEqual([r["problems"] for r in rows], [[], []], "built at 10 km, matching both definitions")
        cmd = pp.gh_command(rows[1]["inputs"])
        self.assertTrue(cmd.startswith("gh workflow run build-release.yml --ref main -f version=v0.1.2-cichlidae"))
        self.assertIn("'extra_levels=3 8'", cmd)

    def test_large_map_gets_max_records(self) -> None:  # 2026-12-16: swap and disk for maps over 1.5 M records
        m = manifest("v0.1.0-salmonidae", "0004206-261214114630708", offshore=10)
        m["counts"]["occurrences"] = 6_860_454
        self.assertEqual(pp.build_inputs("salmonidae", m)["max_records"], "9000000")
        self.assertEqual(pp.build_inputs("salmonidae", m)["download_key"], "0004206-261214114630708")
        m["counts"]["occurrences"] = 1_400_000
        self.assertNotIn("max_records", pp.build_inputs("siluriformes", m))

    def test_problems(self) -> None:
        old = dict(FILES)
        try:
            FILES["/api/r2/releases/manifest.json"] = manifest("v0.14.0", "0015596-261203113834103", offshore=1)
            FILES["/api/r2/releases/datasets/cichlidae/manifest.json"] = manifest("v0.1.1-cichlidae", "", current=False)
            rows = {r["dataset"]: r["problems"] for r in pp.plan(SITE, None, [], get)}
        finally:
            FILES.clear(); FILES.update(old)
        self.assertIn("offshore_max_km is 10 in the definition but the staging release used 1", rows["default"][0])
        self.assertEqual(len(rows["cichlidae"]), 3, "no download key, an old build, and built at 1 km (now 10 km)")
        self.assertTrue(any("before the current build system" in p for p in rows["tincidae"]))
        self.assertEqual([r["dataset"] for r in pp.plan(SITE, ["cichlidae"], [], get)], ["cichlidae"])

    def test_copy_without_definition_left_out(self) -> None:  # 2026-12-21: siluriformes-base stopped the rebuild queue
        old = dict(FILES)
        notes = []
        try:
            FILES["/api/r2/releases/datasets.json"] = {"datasets": old["/api/r2/releases/datasets.json"]["datasets"] + [
                {"id": "siluriformes-base", "title": "Catfishes (base trial)", "manifest_path": "/releases/datasets/siluriformes-base/manifest.json"}]}
            FILES["/api/r2/releases/datasets/siluriformes-base/manifest.json"] = manifest("v0.2.1-siluriformes-base", "1", offshore=10)
            for rebuild in (False, True):
                ids = [r["dataset"] for r in pp.plan(SITE, None, [], get, rebuild=rebuild, say=notes.append)]
                self.assertNotIn("siluriformes-base", ids)
                self.assertIn("cichlidae", ids)
        finally:
            FILES.clear(); FILES.update(old)
        self.assertTrue(notes and "siluriformes-base" in notes[0])

    def test_rebuild_on_staging(self) -> None:  # 2026-12-12
        self.assertEqual(pp.next_version("v0.14.1"), "v0.14.2")
        self.assertEqual(pp.next_version("v0.1.9-cichlidae"), "v0.1.10-cichlidae")
        with self.assertRaises(ValueError):
            pp.next_version("latest")
        rows = pp.plan(SITE, ["cichlidae"], [], get, rebuild=True)
        i = rows[0]["inputs"]
        self.assertEqual((i["version"], i["target"], i["download_key"]), ("v0.1.3-cichlidae", "staging", "0015663-261203113834103"))
        self.assertEqual(rows[0]["live"], "v0.1.2-cichlidae", "the heading names the release being rebuilt")
        self.assertTrue(pp.gh_command(i).startswith("gh workflow run build-release.yml --ref staging -f version=v0.1.3-cichlidae"))
        old = dict(FILES)
        try:  # an old build or a changed definition is what a rebuild is for: not a problem here
            FILES["/api/r2/releases/manifest.json"] = manifest("v0.14.0", "0015596-261203113834103", offshore=1)
            self.assertEqual(pp.plan(SITE, ["default"], [], get, rebuild=True)[0]["problems"], [])
        finally:
            FILES.clear(); FILES.update(old)

    def test_definition_changes(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            (Path(tmp) / "x.json").write_text(json.dumps({"id": "x", "land_snap_km": 2}))
            self.assertEqual(pp.definition_changes("x", {"offshore_max_km": 1, "land_snap_km": 2}, Path(tmp)), [])
            self.assertEqual(len(pp.definition_changes("x", {"offshore_max_km": 5}, Path(tmp))), 1)
            self.assertEqual(pp.definition_changes("x", {}, Path(tmp)), [], "older builds did not record the rules")
            self.assertEqual(pp.definition_changes("missing", {"offshore_max_km": 5}, Path(tmp)), [])

    def test_only_reads(self) -> None:
        src = (ROOT / "scripts" / "production_plan.py").read_text()
        for verb in ("method=", "POST", "subprocess", "os.system"):
            self.assertNotIn(verb, src)


if __name__ == "__main__":
    unittest.main()
