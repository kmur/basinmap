"""Climate table addon of the shared base (2026-12-15)."""
import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import base_build  # noqa: E402
import climate_table  # noqa: E402


def atlas(basins):
    return {"fields": {"scalars": {}, "monthly": {"air_temp_c": {"scale": 10}, "precip_mm": {"scale": 1}}},
            "count": len(basins), "basins": basins}


def row(t, p):
    return {"s": {}, "c": {}, "m": {"air_temp_c": t, "precip_mm": p}}


T = [-52, -40, 0, 61, 125, 180, 214, 200, 151, 80, 10, -38]  # tenths of a degree, as BasinATLAS stores them
P = [10, 12, 20, 35, 60, 90, 120, 110, 70, 30, 15, 11]


class FakeS3:
    def __init__(self, keys):
        self.keys = dict(keys)
        self.put = []

    def list_objects_v2(self, Bucket, Prefix, MaxKeys, ContinuationToken=None):
        return {"Contents": [{"Key": k, "Size": n} for k, n in self.keys.items() if k.startswith(Prefix)],
                "IsTruncated": False}

    def put_object(self, Bucket, Key, Body, **kw):
        self.put.append((Bucket, Key, len(Body), kw))
        self.keys[Key] = len(Body)


class ClimateTableTest(unittest.TestCase):
    def test_rows_in_tenths_and_mm_sorted_missing_left_out(self):
        doc = climate_table.climate_table(atlas({
            "2060000020": row(T, P),
            "1060000010": row(T, [None] + P[1:]),  # a missing month: left out
            "1060000005": row([v + 5 for v in T], [v * 2 for v in P]),
        }), "hb-test-1")
        self.assertEqual(doc["schema"], "basinmap-climate/1")
        self.assertEqual(doc["basins"], 2)
        self.assertEqual(len(doc["columns"]), 25)
        self.assertEqual([r[0] for r in doc["rows"]], [1060000005, 2060000020])
        self.assertEqual(doc["rows"][1][1:13], T)
        self.assertEqual(doc["rows"][1][13:], P)
        self.assertEqual(doc["rows"][0][1], -47)

    def test_build_and_publish_addon(self):
        with tempfile.TemporaryDirectory() as d:
            ha = Path(d) / "ha"
            ha.mkdir()
            (ha / "basinatlas_lev06.json").write_text(json.dumps(atlas({"1060000005": row(T, P)})))
            out = base_build.build_climate_addon(ha, "hb-test-1", Path(d) / "root")
            self.assertEqual(out["basins"], 1)
            f = Path(d) / "root/base/hb-test-1/addons/climate_l06.json"
            self.assertTrue(f.exists())
            key = "base/hb-test-1/addons/climate_l06.json"
            # no base in the bucket: refused
            with self.assertRaises(ValueError):
                base_build.publish_addons(Path(d) / "root", "hb-test-1", "b", FakeS3({}))
            s3 = FakeS3({"base/hb-test-1/base_manifest.json": 10})
            res = base_build.publish_addons(Path(d) / "root", "hb-test-1", "b", s3)
            self.assertEqual(res["to_upload"], [key])
            self.assertEqual(s3.put[0][1], key)
            self.assertIn("immutable", s3.put[0][3]["CacheControl"])
            # again: already there with the same size, nothing uploaded
            again = base_build.publish_addons(Path(d) / "root", "hb-test-1", "b", s3)
            self.assertEqual(again["to_upload"], [])
            # there with other content: refused
            s3.keys[key] = 3
            with self.assertRaises(ValueError):
                base_build.publish_addons(Path(d) / "root", "hb-test-1", "b", s3)


if __name__ == "__main__":
    unittest.main()
