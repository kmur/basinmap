"""2026-12-11: link previews (Open Graph / Twitter), description and icons; the build copies the icons."""
from __future__ import annotations

import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FRONT = ROOT / "src" / "frontend"


class TestSiteMeta(unittest.TestCase):
    def test_index_head(self) -> None:
        html = (FRONT / "index.html").read_text()
        head = html[: html.index("</head>")]
        for needle in ('name="description"', 'property="og:title"', 'property="og:description"', 'property="og:url" content="https://basinmap.org/"',
                       'property="og:image" content="https://basinmap.org/og-image.jpg"', 'property="og:image:alt"',
                       'name="twitter:card" content="summary_large_image"', 'rel="icon" href="/favicon.svg"', 'rel="apple-touch-icon"'):
            self.assertIn(needle, head)
        desc = re.search(r'name="description" content="([^"]+)"', head).group(1)
        self.assertLessEqual(len(desc), 200, "search engines cut long descriptions")

    def test_files_exist_and_are_small(self) -> None:
        for name in ("favicon.svg", "favicon-32.png", "apple-touch-icon.png", "og-image.jpg"):
            f = FRONT / "static" / name
            self.assertTrue(f.is_file(), name)
            self.assertLess(f.stat().st_size, 600_000, name)
        jpg = (FRONT / "static" / "og-image.jpg").read_bytes()
        self.assertEqual(jpg[:2], b"\xff\xd8")
        i = 2
        while i < len(jpg) and not (jpg[i] == 0xFF and jpg[i + 1] in (0xC0, 0xC2)):  # start-of-frame marker holds the size
            i += 2 + int.from_bytes(jpg[i + 2:i + 4], "big")
        h, w = int.from_bytes(jpg[i + 5:i + 7], "big"), int.from_bytes(jpg[i + 7:i + 9], "big")
        self.assertEqual((w, h), (1200, 630), "the size link previews expect")

    def test_only_site_files_in_static(self) -> None:
        # Exports dropped here by hand must not be published with the site.
        names = {f.name for f in (FRONT / "static").iterdir() if f.is_file()}
        self.assertEqual(names, {"favicon.svg", "favicon-32.png", "apple-touch-icon.png", "og-image.jpg"})

    def test_readme_images_exist(self) -> None:
        readme = (ROOT / "README.md").read_text()
        for path in re.findall(r"\]\((docs/images/[^)]+)\)", readme):
            self.assertTrue((ROOT / path).is_file(), path)
            self.assertLess((ROOT / path).stat().st_size, 1_000_000, path)


if __name__ == "__main__":
    unittest.main()
