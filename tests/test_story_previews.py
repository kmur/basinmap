"""2026-12-14: a preview picture per story (scripts/make_previews.py --stories, dist/stories.json)."""

from __future__ import annotations

import json
import shutil
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

import make_previews as mp  # noqa: E402


class TestStoryPreviews(unittest.TestCase):
    def test_story_url_drops_the_tour(self) -> None:
        url = mp.story_preview_url("https://s", "/?dataset=default&taxon=species:A%20b&v=1,2,3&tb=1,2&tt=Hi&caption=C&demo=1")
        self.assertEqual(url, "https://s/?dataset=default&taxon=species:A%20b&v=1,2,3&caption=C&embed=1&preview=1")

    def test_relative_data_address(self) -> None:
        seen = []
        real = mp.get_json
        def fake(url):
            seen.append(url)
            return {"public_data_url": "/api/r2"} if url.endswith("/api/config") else {"datasets": [{"id": "default"}, {"id": "Bad id"}]}
        mp.get_json = fake
        try:
            self.assertEqual(mp.live_ids("https://staging.basinmap.org"), ["default"])
        finally:
            mp.get_json = real
        self.assertEqual(seen[-1], "https://staging.basinmap.org/api/r2/releases/datasets.json")

    def test_story_map(self) -> None:
        self.assertEqual(mp.story_map("/?dataset=cichlidae&m=none"), "cichlidae")
        self.assertEqual(mp.story_map("/?taxon=genus:Apistogramma"), "default")

    def test_index_keeps_both_lists(self) -> None:
        doc = mp.merge_index({"maps": {"a": {"updated": "old"}}, "stories": {"s1": {"updated": "old"}}}, ["b"], "T", ["s2"])
        self.assertEqual(sorted(doc["maps"]), ["a", "b"])
        self.assertEqual(doc["stories"]["s2"], {"updated": "T", "width": 1280, "height": 720})
        self.assertEqual(doc["stories"]["s1"], {"updated": "old"})
        self.assertNotIn("stories", mp.merge_index(None, ["a"], "T"))

    @unittest.skipUnless(shutil.which("node") and (ROOT / "node_modules" / "typescript").exists(), "needs Node and npm install")
    def test_build_lists_the_stories(self) -> None:
        sys.path.insert(0, str(ROOT / "scripts"))
        import build_dist
        build_dist.build_dist()
        doc = json.loads((ROOT / "dist" / "stories.json").read_text("utf-8"))
        self.assertEqual(doc["schema"], "basinmap-stories/1")
        self.assertGreaterEqual(len(doc["stories"]), 10)
        for s in doc["stories"]:
            self.assertTrue(s["view"].startswith("/?"), s)
            self.assertRegex(s["id"], r"^[a-z0-9][a-z0-9-]*$")


if __name__ == "__main__":
    unittest.main()
