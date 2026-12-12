"""2026-12-11: scripts/check_release.py against a fake site shaped like staging."""
from __future__ import annotations

import copy
import hashlib
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import check_release as cr  # noqa: E402

SITE = "https://staging.example.org"
SHARD = b'{"hybas_id":"1","species":[]}'


def fake_site():
    files = {
        "/api/health": {"status": "ok", "environment": "staging", "bindings": {"d1": True, "public_r2": True}},
        "/api/config": {"public_data_url": "/api/r2", "submissions_enabled": True},
        "/api/r2/releases/datasets.json": {"datasets": [
            {"id": "default", "version": "v0.14.1", "manifest_path": "/releases/manifest.json"},
            {"id": "frogs", "version": "v0.1.0-frogs", "manifest_path": "/releases/datasets/frogs/manifest.json"}]},
        "/api/r2/releases/v0.14.1/species_index.json": {"species": [{"key": "1", "occurrence_count": 5}, {"key": "2"}]},
        "/api/r2/releases/v0.14.1/localities/ab.json": [["Cap Esterias", 9.4, 0.6, 7]],
        "/api/r2/releases/v0.14.1/alerts.json": {"alerts": []},
        "/api/r2/releases/v0.14.1/species_basins.json": {"basin_info": {}},
        "/api/r2/releases/v0.14.1/states.json": {"schema": "basinmap-states/1", "states": [{"code": "US-TX"}],
                                                 "assignment": {"inside": 90, "near": 5, "none": 5, "no_divisions": 0, "no_country": 0}},
    }
    default = {"current_version": "v0.14.1", "provenance": {"gbif_doi": "10.15468/dl.x"},
               "counts": {"occurrences": 1000, "species": 2, "basins": 3, "download_rows": 1100, "dropped_offshore": 50,
                          "offshore_max_km": 10, "dropped_offshore_species": [["Lucania parva", 40]]},
               "record_drops": {"flagged": 1, "previous_version": "v0.14.0", "listed": [["Lucania parva", "F", 300, 100]]},
               "layers": {
                   "basins": {"partitions": [{"path": "/releases/v0.14.1/basins.pmtiles", "bytes": 4096}]},
                   "occurrences": {"partitions": [{"path": "/releases/v0.14.1/occurrences.pmtiles", "bytes": 8192}]},
                   "basin_shards": [{"hybas_id": "1", "path": "/releases/v0.14.1/basins/1.json",
                                     "sha256": hashlib.sha256(SHARD).hexdigest()}],
                   "species_index": "/releases/v0.14.1/species_index.json",
                   "localities": {"template": "/releases/v0.14.1/localities/{prefix}.json", "sizes": {"ab": 10, "c": 0},
                                  "places": 1},
                   "alerts": {"json": "/releases/v0.14.1/alerts.json", "alerts": 0},
                   "group_bins": {}, "occurrence_point_fields": ["photo", "cc", "adm1"],
                   "species_basins": {"path": "/releases/v0.14.1/species_basins.json"},
                   "states": {"path": "/releases/v0.14.1/states.json"}}}
    frogs = {"current_version": "v0.1.0-frogs", "counts": {"occurrences": 10}, "layers": {
        "basins": {"path": "/releases/v0.1.0-frogs/basins.pmtiles", "bytes": 4096},
        "occurrences": {"path": "/releases/v0.1.0-frogs/occurrences.pmtiles", "bytes": 4096}}}
    files["/api/r2/releases/manifest.json"] = default
    files["/api/r2/releases/datasets/frogs/manifest.json"] = frogs
    sizes = {"/api/r2/releases/v0.14.1/basins.pmtiles": 4096, "/api/r2/releases/v0.14.1/occurrences.pmtiles": 8192,
             "/api/r2/releases/v0.1.0-frogs/basins.pmtiles": 4096, "/api/r2/releases/v0.1.0-frogs/occurrences.pmtiles": 4096}
    raw = {"/": b"<html>basinmap</html>", "/api/r2/releases/v0.14.1/basins/1.json": SHARD}
    return files, sizes, raw


def fetcher(files, sizes, raw, seen=None):
    def fetch(url, byte_range=None):
        assert url.startswith(SITE), url
        path, _, query = url[len(SITE):].partition("?")
        if seen is not None:
            seen.append(url)
        if path == "/api/oembed":
            return 200, {}, json.dumps({"type": "rich", "html": "<iframe src=x></iframe>"}).encode()
        if path in sizes:
            assert byte_range == (0, 15)
            return 206, {"content-range": f"bytes 0-15/{sizes[path]}"}, b"PMTiles\x03" + bytes(8)
        if path in raw:
            return 200, {}, raw[path]
        if path in files:
            return 200, {}, json.dumps(files[path]).encode()
        return 404, {}, b""
    return fetch


class TestCheckRelease(unittest.TestCase):
    def run_site(self, files, sizes, raw, datasets=None):
        lines = []
        rep = cr.run(SITE, datasets, fetch=fetcher(files, sizes, raw), out=lines.append)
        return rep, {(r[1], r[2]): (r[0], r[3]) for r in rep.rows}

    def test_healthy_site(self) -> None:
        rep, rows = self.run_site(*fake_site())
        self.assertEqual(rep.failed, 0, [r for r in rep.rows if r[0] == "FAIL"])
        self.assertEqual(rows[("default", "basin shard")][0], "OK")
        self.assertIn("shard 'ab' loads", rows[("default", "locality search")][1])
        self.assertEqual(rows[("default", "left out at sea")][0], "WARN", "50 of 1,100 is above 1%")
        self.assertIn("Lucania parva 40", rows[("default", "left out at sea")][1])
        self.assertEqual(rows[("default", "record drops")][0], "WARN")
        self.assertIn("Lucania parva 300->100", rows[("default", "record drops")][1])
        self.assertEqual(rows[("default", "newer features")], ("OK", "all present"))
        self.assertEqual(rows[("frogs", "newer features")][0], "WARN")
        self.assertIn("states and provinces", rows[("frogs", "newer features")][1])
        self.assertEqual(rows[("default", "states")], ("OK", "1 states and provinces; 5 records in none (5%)"))
        self.assertEqual(rows[("frogs", "species index")][0], "WARN")

    def test_failures(self) -> None:
        files, sizes, raw = fake_site()
        files = copy.deepcopy(files)
        files["/api/r2/releases/datasets.json"]["datasets"][0]["version"] = "v0.14.0"
        raw = {**raw, "/api/r2/releases/v0.14.1/basins/1.json": b"changed"}
        sizes = {**sizes, "/api/r2/releases/v0.14.1/occurrences.pmtiles": 1}
        del files["/api/r2/releases/v0.14.1/localities/ab.json"]
        rep, rows = self.run_site(files, sizes, raw, ["default", "nope"])
        self.assertEqual(rows[("default", "catalogue matches manifest")], ("FAIL", "v0.14.1 (catalogue says v0.14.0)"))
        self.assertIn("SHA-256", rows[("default", "basin shard")][1])
        self.assertIn("manifest says 8,192", rows[("default", "occurrences tiles")][1])
        self.assertEqual(rows[("default", "locality search")][0], "FAIL")
        self.assertEqual(rows[("nope", "dataset")][0], "FAIL")
        self.assertNotIn(("frogs", "records"), rows, "only the datasets asked for")
        self.assertEqual(cr.main.__module__, "check_release")

    def test_worker_down(self) -> None:
        rep = cr.run(SITE, fetch=lambda url, byte_range=None: (0, {"error": "refused"}, b""), out=lambda s: None)
        self.assertEqual([(r[0], r[2]) for r in rep.rows], [("FAIL", "worker health")])

    def test_only_reads_and_needs_https(self) -> None:
        src = (ROOT / "scripts" / "check_release.py").read_text()
        for verb in ("POST", "PUT", "DELETE", "method="):
            self.assertNotIn(verb, src)
        with self.assertRaises(SystemExit):
            cr.main(["--site", "http://staging.basinmap.org"])


if __name__ == "__main__":
    unittest.main()
