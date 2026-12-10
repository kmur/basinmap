"""Stage 14 part 2: GRIIS country checklists as a country-level flag."""
import json
import sys
import tempfile
import unittest
from pathlib import Path
from urllib.parse import parse_qs, urlparse

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import griis  # noqa: E402

US, CO, OTHER = "us-griis", "co-griis", "some-other-checklist"


class FakeApi:
    def __init__(self):
        self.calls = []

    def __call__(self, path):
        self.calls.append(path)
        u = urlparse(path)
        q = {k: v[0] for k, v in parse_qs(u.query).items()}
        off = int(q.get("offset", 0))
        if u.path == "/dataset/search":
            assert q["publishingOrg"] == griis.GRIIS_PUBLISHER
            rows = [{"key": US, "title": "Global Register of Introduced and Invasive Species - United States (Contiguous) (ver.2.0, 2022)"},
                    {"key": CO, "title": "GRIIS Checklist of Introduced and Invasive Species - Colombia"},
                    {"key": "no", "title": "Global Register of Invasive and Introduced Species - Norway"},
                    {"key": "x", "title": "ISSG something else"}]
            return {"results": rows[off:off + 2], "endOfRecords": off + 2 >= len(rows)}
        if u.path == "/species":
            name = q["name"]
            table = {
                "Gambusia affinis": [{"key": 1, "datasetKey": US, "canonicalName": "Gambusia affinis"},
                                     {"key": 2, "datasetKey": OTHER, "canonicalName": "Gambusia affinis"},
                                     {"key": 9, "datasetKey": US, "canonicalName": "Gambusia affinis holbrooki"}],
                "Xiphophorus helleri": [{"key": 3, "datasetKey": CO, "canonicalName": "Xiphophorus helleri"}],
            }
            return {"results": table.get(name, []), "endOfRecords": True}
        if u.path.endswith("/distributions"):
            k = int(u.path.split("/")[2])
            return {"results": {1: [{"country": "US", "establishmentMeans": "INTRODUCED", "status": "PRESENT"},
                                    {"country": "PR", "establishmentMeans": "INTRODUCED", "status": "ABSENT"}],
                                3: [{"country": "CO", "establishmentMeans": "INTRODUCED"}]}.get(k, [])}
        if u.path.endswith("/speciesProfiles"):
            k = int(u.path.split("/")[2])
            return {"results": [{"isInvasive": True}] if k == 1 else [{"habitat": "Freshwater"}]}
        raise AssertionError(path)


class Griis(unittest.TestCase):
    def test_build_and_cache(self) -> None:
        api = FakeApi()
        with tempfile.TemporaryDirectory() as tmp:
            doc = griis.build_griis(api, {"Gambusia affinis": "G1", "Rivulus hartii": "R1"},
                                    {"xiphophorus helleri": "X1", "gambusia affinis": "G1", "bad name here": "Z"},
                                    Path(tmp), workers=2, log=lambda m: None)
            self.assertEqual(doc["checklists"], 3)
            self.assertEqual(doc["species"]["G1"], {"US": {"em": "introduced", "status": "present", "invasive": True,
                                                           "names": ["Gambusia affinis"]}})
            self.assertNotIn("PR", doc["species"]["G1"], "absent listings are dropped")
            self.assertEqual(doc["species"]["X1"]["CO"]["names"], ["Xiphophorus helleri"], "found through a synonym")
            self.assertNotIn("R1", doc["species"])
            self.assertIn("does not say", griis.ABOUT)
            first = len(api.calls)
            api2 = FakeApi()
            doc2 = griis.build_griis(api2, {"Gambusia affinis": "G1"}, None, Path(tmp), log=lambda m: None)
            self.assertEqual(doc2["species"]["G1"]["US"]["invasive"], True)
            self.assertTrue(all(c.startswith("/dataset/search") for c in api2.calls), "names and details come from the cache")
            self.assertGreater(first, len(api2.calls))

    def test_old_cache_is_refreshed(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            (Path(tmp) / "griis_cache.json").write_text(json.dumps({"usages": {"Gambusia affinis": []}, "details": {}}))
            doc = griis.build_griis(FakeApi(), {"Gambusia affinis": "G1"}, None, Path(tmp), log=lambda m: None)
            self.assertIn("G1", doc["species"], "a v1 cache filtered with fewer checklists is not trusted")

    def test_failures_do_not_stop(self) -> None:
        def flaky(path):
            if path.startswith("/species?name=Bad"):
                raise RuntimeError("HTTP 500")
            return FakeApi()(path)
        doc = griis.build_griis(flaky, {"Bad fish": "B", "Gambusia affinis": "G1"}, None, None, workers=1, log=lambda m: None)
        self.assertIn("G1", doc["species"])

    def test_lookup_names(self) -> None:
        self.assertEqual(griis.lookup_names({"gambusia  AFFINIS": 1, "Aphanius": 2, "Nothobranchius sp. A": 3}),
                         [("Gambusia affinis", 1)])


if __name__ == "__main__":
    unittest.main()
