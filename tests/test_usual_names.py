"""The site's list of usual fish names is the data scripts' list (species_lite.USUAL)."""
import json
import re
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "data-pipeline"))
from species_lite import USUAL  # noqa: E402


class TestUsualNames(unittest.TestCase):
    def test_same_list(self):
        text = (ROOT / "src/frontend/usualnames.ts").read_text(encoding="utf-8")
        rows = re.findall(r'^  ("(?:[^"\\]|\\.)*"): ("(?:[^"\\]|\\.)*"),$', text, re.M)
        self.assertEqual({json.loads(k): json.loads(v) for k, v in rows}, USUAL)


if __name__ == "__main__":
    unittest.main()
