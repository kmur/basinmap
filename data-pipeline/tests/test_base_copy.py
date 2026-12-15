"""2026-12-14: copying a published shared base from staging to production unchanged (base_build.py copy)."""
import io
import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import base_build  # noqa: E402

M = "base/b1/base_manifest.json"


class FakeR2:
    """Two buckets in memory; list_objects_v2 pages of 2 to exercise the continuation token."""
    def __init__(self, buckets, copy_ok=True):
        self.b = buckets
        self.copy_ok = copy_ok
        self.order = []

    def list_objects_v2(self, Bucket, Prefix, MaxKeys=1000, ContinuationToken=None):
        keys = sorted(k for k in self.b.get(Bucket, {}) if k.startswith(Prefix))
        start = int(ContinuationToken or 0)
        page = keys[start:start + 2]
        more = start + 2 < len(keys)
        return {"Contents": [{"Key": k, "Size": len(self.b[Bucket][k]["body"])} for k in page],
                "IsTruncated": more, "NextContinuationToken": str(start + 2) if more else None}

    def copy_object(self, Bucket, Key, CopySource, MetadataDirective):
        if not self.copy_ok:
            raise RuntimeError("no cross-bucket copy")
        self.b.setdefault(Bucket, {})[Key] = dict(self.b[CopySource["Bucket"]][CopySource["Key"]])
        self.order.append(Key)

    def get_object(self, Bucket, Key):
        o = self.b[Bucket][Key]
        return {"Body": io.BytesIO(o["body"]), "CacheControl": o.get("cc"), "ContentType": o.get("ct")}

    def put_object(self, Bucket, Key, Body, CacheControl=None, ContentType=None):
        self.b.setdefault(Bucket, {})[Key] = {"body": Body, "cc": CacheControl, "ct": ContentType}
        self.order.append(Key)


def staging():
    objs = {f"base/b1/l6/{i}.json": {"body": b"x" * (i + 1), "cc": "immutable", "ct": "application/json"} for i in range(5)}
    objs[M] = {"body": b"{}", "cc": "immutable", "ct": "application/json"}
    objs["base/b10/other.json"] = {"body": b"not this base", "cc": "", "ct": ""}
    return objs


class TestCopyBase(unittest.TestCase):
    def test_copies_everything_manifest_last_and_nothing_else(self):
        r2 = FakeR2({"stg": staging(), "prod": {"releases/keep.json": {"body": b"k"}}})
        out = base_build.copy_base("b1", "stg", "prod", r2, jobs=3, sleep=lambda s: None)
        self.assertEqual(out["copied"], 6)
        self.assertEqual(r2.order[-1], M, "the manifest goes last")
        self.assertEqual({k for k in r2.b["prod"] if k.startswith("base/")}, {k for k in staging() if k.startswith("base/b1/")})
        self.assertIn("releases/keep.json", r2.b["prod"], "nothing in the target is removed")
        self.assertEqual(r2.b["prod"][M]["cc"], "immutable")

    def test_falls_back_to_read_and_write_with_the_same_headers(self):
        r2 = FakeR2({"stg": staging(), "prod": {}}, copy_ok=False)
        base_build.copy_base("b1", "stg", "prod", r2, jobs=2, sleep=lambda s: None)
        o = r2.b["prod"]["base/b1/l6/3.json"]
        self.assertEqual((o["body"], o["cc"], o["ct"]), (b"xxxx", "immutable", "application/json"))

    def test_a_rerun_skips_what_is_already_there(self):
        src = staging()
        part = {k: dict(v) for k, v in src.items() if k in ("base/b1/l6/0.json", "base/b1/l6/1.json")}
        r2 = FakeR2({"stg": src, "prod": part})
        out = base_build.copy_base("b1", "stg", "prod", r2, jobs=2, sleep=lambda s: None)
        self.assertEqual((out["already_there"], out["to_copy"]), (2, 4))

    def test_refuses_an_existing_or_unfinished_base(self):
        with self.assertRaises(ValueError):  # immutable in the target
            base_build.copy_plan({M: 2}, {M: 2}, "b1")
        with self.assertRaises(ValueError):  # no manifest in the source
            base_build.copy_plan({"base/b1/l6/0.json": 1}, {}, "b1")

    def test_dry_run_copies_nothing(self):
        r2 = FakeR2({"stg": staging(), "prod": {}})
        out = base_build.copy_base("b1", "stg", "prod", r2, dry_run=True)
        self.assertTrue(out["dry_run"])
        self.assertEqual((out["objects"], out["to_copy"]), (6, 6))
        self.assertEqual(r2.b["prod"], {})


if __name__ == "__main__":
    unittest.main()
