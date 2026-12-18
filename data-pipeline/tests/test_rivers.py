"""2026-12-18: river lines upload and copy (HydroRIVERS roadmap step 3)."""
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import rivers  # noqa: E402


class FakeS3:
    def __init__(self):
        self.calls = []

    def upload_file(self, path, bucket, key, ExtraArgs=None):
        self.calls.append(("upload", bucket, key, ExtraArgs))

    def head_object(self, Bucket, Key):
        self.calls.append(("head", Bucket, Key))

    def copy(self, src, bucket, key, ExtraArgs=None):
        self.calls.append(("copy", src["Bucket"], bucket, key, ExtraArgs))


class RiversTest(unittest.TestCase):
    def test_key_checked(self):
        self.assertEqual(rivers.check_key("releases/rivers/rivers-riveratlas-v10-r1.pmtiles"),
                         "releases/rivers/rivers-riveratlas-v10-r1.pmtiles")
        self.assertEqual(rivers.check_key("releases/lakes/lakes-lakeatlas-v10-r1.pmtiles"),
                         "releases/lakes/lakes-lakeatlas-v10-r1.pmtiles")
        for bad in ("releases/lakes/x/y.pmtiles", "releases/datasets.json", "releases/rivers/x/y.pmtiles", "releases/rivers/a.json", "x.pmtiles"):
            with self.assertRaises(SystemExit):
                rivers.check_key(bad)

    def test_upload_and_copy(self):
        s3 = FakeS3()
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "r.pmtiles"
            p.write_bytes(b"x" * 10)
            rivers.upload(p, "basinmap-public-data-staging", "releases/rivers/r.pmtiles", client=s3)
        rivers.copy("basinmap-public-data-staging", "basinmap-public-data", "releases/rivers/r.pmtiles", client=s3)
        self.assertEqual(s3.calls[0][:3], ("upload", "basinmap-public-data-staging", "releases/rivers/r.pmtiles"))
        self.assertIn("immutable", s3.calls[0][3]["CacheControl"])
        self.assertEqual(s3.calls[1], ("head", "basinmap-public-data-staging", "releases/rivers/r.pmtiles"))
        self.assertEqual(s3.calls[2][:4], ("copy", "basinmap-public-data-staging", "basinmap-public-data", "releases/rivers/r.pmtiles"))


if __name__ == "__main__":
    unittest.main()
