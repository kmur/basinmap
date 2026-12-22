"""The WordPress plugin (integrations/wordpress/basinmap-embed): PHP lint, output, and the download zip."""

import json
import re
import shutil
import subprocess
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PLUGIN = ROOT / "integrations" / "wordpress" / "basinmap-embed"
PHP = shutil.which("php")
sys.path.insert(0, str(ROOT / "scripts"))


def run_php(cases):
    proc = subprocess.run([PHP, str(ROOT / "tests" / "php" / "wp_stubs.php")], input=json.dumps(cases),
                          capture_output=True, text=True, timeout=30, check=True)
    return json.loads(proc.stdout)


class PluginFilesTest(unittest.TestCase):
    def test_files_and_header(self):
        for name in ("basinmap-embed.php", "block.js", "readme.txt", "resize.js"):
            self.assertTrue((PLUGIN / name).is_file(), name)
        php = (PLUGIN / "basinmap-embed.php").read_text(encoding="utf-8")
        version = re.search(r"\* Version:\s+(\S+)", php).group(1)
        self.assertIn(f"Stable tag: {version}", (PLUGIN / "readme.txt").read_text(encoding="utf-8"))
        self.assertIn(f"define( 'BASINMAP_EMBED_VERSION', '{version}' );", php)
        self.assertIn("if ( ! defined( 'ABSPATH' ) )", php)

    def test_zip_is_repeatable(self):
        from build_dist import build_wordpress_zip

        with tempfile.TemporaryDirectory() as tmp:
            a = build_wordpress_zip(PLUGIN, Path(tmp) / "a.zip").read_bytes()
            b = build_wordpress_zip(PLUGIN, Path(tmp) / "b.zip").read_bytes()
            self.assertEqual(a, b)
            names = zipfile.ZipFile(Path(tmp) / "a.zip").namelist()
            self.assertEqual(names, ["basinmap-embed/LICENSE", "basinmap-embed/basinmap-embed.php", "basinmap-embed/block.js", "basinmap-embed/readme.txt", "basinmap-embed/resize.js"])


@unittest.skipUnless(PHP, "php is not installed here")
class PluginOutputTest(unittest.TestCase):
    def test_lint(self):
        out = subprocess.run([PHP, "-l", str(PLUGIN / "basinmap-embed.php")], capture_output=True, text=True)
        self.assertEqual(out.returncode, 0, out.stdout + out.stderr)

    def test_links(self):
        got = run_php([
            {"fn": "basinmap_embed_clean_view", "args": ["https://basinmap.org/?d=cichlidae&embed=1&tour=1&v=1.2.3#b=06"]},
            {"fn": "basinmap_embed_clean_view", "args": ["https://staging.basinmap.org/?d=x"]},
            {"fn": "basinmap_embed_clean_view", "args": ["http://basinmap.org/?d=x"]},
            {"fn": "basinmap_embed_clean_view", "args": ["https://basinmap.org.evil.example/?d=x"]},
            {"fn": "basinmap_embed_clean_view", "args": ["https://evil.example/basinmap.org/"]},
            {"fn": "basinmap_embed_clean_view", "args": ["javascript:alert(1)//basinmap.org/"]},
            {"fn": "basinmap_embed_clean_view", "args": ["https://basinmap.org:8443/"]},
            {"fn": "basinmap_embed_clean_view", "args": [""]},
            {"fn": "basinmap_embed_frame_url", "args": ["https://basinmap.org/?d=a#x"]},
            {"fn": "basinmap_embed_frame_url", "args": ["https://basinmap.org/"]},
            {"fn": "basinmap_embed_height", "args": ["90"]},
            {"fn": "basinmap_embed_height", "args": ["5000"]},
            {"fn": "basinmap_embed_height", "args": ["abc"]},
        ])
        self.assertEqual(got, [
            "https://basinmap.org/?d=cichlidae&v=1.2.3#b=06", "https://staging.basinmap.org/?d=x",
            "", "", "", "", "", "https://basinmap.org/",
            "https://basinmap.org/?d=a&embed=1#x", "https://basinmap.org/?embed=1",
            300, 1200, 500,
        ])

    def test_render(self):
        resp, fixed, bad_reader, bad_editor, hostile = run_php([
            {"fn": "basinmap_embed_render", "args": [{"view": "https://basinmap.org/?d=cichlidae&v=1", "title": "Cichlids"}]},
            {"fn": "basinmap_embed_render", "args": [{"view": "https://basinmap.org/?d=x", "height": "650"}]},
            {"fn": "basinmap_embed_render", "args": [{"view": "https://example.com/"}]},
            {"fn": "basinmap_embed_render", "args": [{"view": "https://example.com/"}], "can_edit": True},
            {"fn": "basinmap_embed_render", "args": [{"view": "https://basinmap.org/?d=x\" onload=\"alert(1)",
                                                       "title": "<script>x</script>\"><b>", "layout": "fixed", "height": "1e9"}]},
        ])
        self.assertIn('src="https://basinmap.org/?d=cichlidae&amp;v=1&amp;embed=1"', resp)
        self.assertIn("aspect-ratio:16/10;min-height:400px", resp)
        self.assertIn('title="Cichlids, basinmap.org"', resp)
        self.assertIn('loading="lazy"', resp)
        self.assertIn('<a href="https://basinmap.org/?d=cichlidae&amp;v=1" target="_blank" rel="noopener">Cichlids</a>', resp)
        self.assertIn("GBIF.org", resp)
        self.assertIn('height="650"', fixed)
        self.assertNotIn("aspect-ratio", fixed)
        self.assertEqual(bad_reader, "")
        self.assertIn("must start with https://basinmap.org/", bad_editor)
        self.assertNotIn("<script", hostile)
        self.assertNotIn('" onload=', hostile)
        self.assertNotIn("<b>", hostile)
        self.assertIn('height="1200"', hostile)

    def test_shortcode_from_share_dialog(self):
        # The share dialog writes [basinmap view="..." height="500" title="..."]: a height alone means fixed.
        (out,) = run_php([{"fn": "basinmap_embed_shortcode", "args": [{"view": "https://basinmap.org/?d=a", "height": "500"}]}])
        self.assertIn('height="500"', out)
        (out,) = run_php([{"fn": "basinmap_embed_block_render", "args": [{"view": ""}]}])
        self.assertEqual(out, "")


if __name__ == "__main__":
    unittest.main()


@unittest.skipUnless(PHP, "php is not installed here")
class PluginColourTest(unittest.TestCase):
    def test_colour_option(self):
        fam, gen_over_link, bad, frag = run_php([
            {"fn": "basinmap_embed_render", "args": [{"view": "https://basinmap.org/?d=a", "colour": "family"}]},
            {"fn": "basinmap_embed_render", "args": [{"view": "https://basinmap.org/?d=a&dc=one", "color": "genus"}]},
            {"fn": "basinmap_embed_render", "args": [{"view": "https://basinmap.org/?d=a", "colour": "rainbow"}]},
            {"fn": "basinmap_embed_with_param", "args": ["https://basinmap.org/?d=a&dc=one#x", "dc", "family"]},
        ])
        self.assertIn('src="https://basinmap.org/?d=a&amp;dc=family&amp;embed=1"', fam)
        self.assertIn("dc=genus", gen_over_link)
        self.assertNotIn("dc=one", gen_over_link)
        self.assertNotIn("dc=", bad)
        self.assertEqual(frag, "https://basinmap.org/?d=a&dc=family#x")


@unittest.skipUnless(PHP, "php is not installed here")
class PluginLoadingTest(unittest.TestCase):
    def test_picture_behind_the_frame(self):
        resp, fixed, ds, bad, url = run_php([
            {"fn": "basinmap_embed_render", "args": [{"view": "https://basinmap.org/?d=a"}]},
            {"fn": "basinmap_embed_render", "args": [{"view": "https://basinmap.org/?d=a", "height": "650"}]},
            {"fn": "basinmap_embed_render", "args": [{"dataset": "cichlidae", "genus": "Tropheus"}]},
            {"fn": "basinmap_embed_preview_url", "args": ["https://basinmap.org/?dataset=../../x"]},
            {"fn": "basinmap_embed_preview_url", "args": ["https://staging.basinmap.org/?taxon=genus:X&dataset=melanotaeniidae#b"]},
        ])
        self.assertIn("url(https://data.basinmap.org/releases/previews/default.png) center/cover", resp)
        self.assertIn("Loading the map…", resp)
        self.assertIn("z-index:1;background:transparent", resp)
        self.assertIn('height="650"', fixed)
        self.assertIn("previews/default.png", fixed)
        self.assertIn("previews/cichlidae.png", ds)
        self.assertEqual(bad, "https://data.basinmap.org/releases/previews/default.png")
        self.assertEqual(url, "https://data.basinmap.org/releases/previews/melanotaeniidae.png")


@unittest.skipUnless(PHP, "php is not installed here")
class PluginResizeTest(unittest.TestCase):
    def test_resizable_option(self):
        resp, fixed, off, block = run_php([
            {"fn": "basinmap_embed_render", "args": [{"view": "https://basinmap.org/?d=a", "resizable": "1"}]},
            {"fn": "basinmap_embed_render", "args": [{"view": "https://basinmap.org/?d=a", "height": "650", "resizable": "yes"}]},
            {"fn": "basinmap_embed_render", "args": [{"view": "https://basinmap.org/?d=a", "resizable": "maybe"}]},
            {"fn": "basinmap_embed_block_render", "args": [{"view": "https://basinmap.org/?d=a", "resizable": True}]},
        ])
        self.assertIn('data-basinmap-resize="1"', resp)
        self.assertIn("aspect-ratio:16/10;min-height:400px", resp)
        self.assertIn('data-basinmap-height="650"', fixed)
        self.assertIn("height:650px", fixed)
        self.assertNotIn("data-basinmap-resize", off)
        self.assertIn('data-basinmap-resize="1"', block)

    def test_script_has_the_guards(self):
        js = (PLUGIN / "resize.js").read_text(encoding="utf-8")
        for needle in ("MIN_W = 280", "MIN_H = 300", "setPointerCapture", "shield", "localStorage", "keydown"):
            self.assertIn(needle, js)


@unittest.skipUnless(PHP, "php is not installed here")
class PluginTaxonTest(unittest.TestCase):
    def test_species_genus_family_dataset(self):
        genus, species, both, bad, ds, badds = run_php([
            {"fn": "basinmap_embed_render", "args": [{"genus": "Fundulopanchax"}]},
            {"fn": "basinmap_embed_render", "args": [{"species": "Aphyosemion  australe", "dataset": "default"}]},
            {"fn": "basinmap_embed_render", "args": [{"view": "https://basinmap.org/?taxon=genus:Old&v=1,2,3", "family": "Nothobranchiidae"}]},
            {"fn": "basinmap_embed_render", "args": [{"genus": "<script>alert(1)</script>"}]},
            {"fn": "basinmap_embed_render", "args": [{"dataset": "cichlidae", "genus": "Tropheus", "colour": "genus"}]},
            {"fn": "basinmap_embed_render", "args": [{"dataset": "../../x"}]},
        ])
        self.assertIn('src="https://basinmap.org/?taxon=genus%3AFundulopanchax&amp;embed=1"', genus)
        self.assertIn("dataset=default", species)
        self.assertIn("taxon=species%3AAphyosemion%20australe", species)
        self.assertIn("taxon=family%3ANothobranchiidae", both)
        self.assertNotIn("genus:Old", both)
        self.assertIn("v=1,2,3", both, "the link's position is kept")
        self.assertNotIn("taxon=", bad)
        self.assertNotIn("script", bad)
        self.assertIn("dataset=cichlidae&amp;taxon=genus%3ATropheus&amp;dc=genus&amp;embed=1", ds)
        self.assertNotIn("dataset=", badds)

    def test_block_attributes(self):
        (out,) = run_php([{"fn": "basinmap_embed_block_render", "args": [{"view": "https://basinmap.org/", "taxonKind": "species", "taxonName": "Aphyosemion australe"}]}])
        self.assertIn("taxon=species%3AAphyosemion%20australe", out)

    def test_block_with_only_a_name(self):
        (out,) = run_php([{"fn": "basinmap_embed_block_render", "args": [{"view": "", "taxonKind": "genus", "taxonName": "Nothobranchius"}]}])
        self.assertIn('src="https://basinmap.org/?taxon=genus%3ANothobranchius&amp;embed=1"', out)
