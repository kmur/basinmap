"""The map's locality search must split words exactly as the build indexes them (2026-12-11)."""
import re
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "data-pipeline"))
import locality_index  # noqa: E402


class TestSameWords(unittest.TestCase):
    def test_filler_words_match(self):
        ts = (ROOT / "src" / "frontend" / "locsearch.ts").read_text("utf-8")
        block = re.search(r"LOC_STOPWORDS = new Set\(`(.*?)`", ts, re.S).group(1)
        self.assertEqual(set(block.split()), set(locality_index.STOPWORDS))


if __name__ == "__main__":
    unittest.main()
