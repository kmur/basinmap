#!/usr/bin/env python3
"""Browser regression tests of round 3 (docs/quality-round-3.md), with WebGL and without.

They need a running site with its published data, so they are skipped unless one is named:

    BASINMAP_URL=http://localhost:8787 python3 -m unittest tests.test_round3_browser -v

CHROMIUM_PATH names a browser of your own, where Playwright brought none.

Do not point them at staging or production: a run asks for thousands of files. The WebGL part uses the software renderer
(SwiftShader), which draws the same tiles and layers as a graphics card, only slower.
"""

from __future__ import annotations

import os
import re
import unittest

try:
    from playwright.sync_api import sync_playwright
except ImportError:  # pragma: no cover - optional dependency
    sync_playwright = None

BASE = os.environ.get("BASINMAP_URL", "").rstrip("/")
GL_ON = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"]
GL_OFF = ["--disable-gpu", "--disable-webgl", "--disable-webgl2", "--disable-3d-apis"]
DARTERS = "genus:Etheostoma,genus:Percina,genus:Ammocrypta,genus:Crystallaria"
DRAWN = "() => { const m = window.basinmap && window.basinmap.map; return Boolean(m && m.loaded() && m.areTilesLoaded()); }"
# the dots on the screen: [lon, lat]
DOTS = """() => { const m = window.basinmap.map, ids = m.getStyle().layers.filter((l) => l.type === 'circle' && /bins|^occurrences/.test(l.id) && m.getLayoutProperty(l.id, 'visibility') !== 'none').map((l) => l.id);
  return m.queryRenderedFeatures({ layers: ids }).filter((f) => f.geometry.type === 'Point').map((f) => f.geometry.coordinates); }"""
NO_GL_LINE = "() => document.querySelector('#hud-engine').innerText"


@unittest.skipUnless(sync_playwright and BASE, "set BASINMAP_URL to a running copy of the site")
class Browser(unittest.TestCase):
    flags: list[str] = GL_OFF

    @classmethod
    def setUpClass(cls):
        if cls is Browser:
            raise unittest.SkipTest("the two classes below run")
        cls.play = sync_playwright().start()
        cls.addClassCleanup(cls.play.stop)
        cls.browser = cls.play.chromium.launch(args=cls.flags, executable_path=os.environ.get("CHROMIUM_PATH") or None)

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()

    def open(self, path, hold="", width=1280, height=900, mobile=False):
        """`hold`: a pattern of addresses that never answer."""
        ctx = self.browser.new_context(viewport={"width": width, "height": height}, is_mobile=mobile, has_touch=mobile)
        page = ctx.new_page()
        page.errors = []
        page.on("pageerror", lambda e: page.errors.append(str(e)))
        if hold:
            page.route(re.compile(hold), lambda route: None)
        page.goto(BASE + path, wait_until="commit")
        self.addCleanup(ctx.close)
        return page

    def search(self, page, words, box="#gsearch-q"):
        page.fill(box, words)
        page.wait_for_selector("[role=listbox] [role=option]", timeout=20000)
        return page.evaluate("() => [...document.querySelectorAll('[role=listbox] [role=option]')].filter((e) => e.offsetParent).map((e) => e.innerText)")


class WithWebGL(Browser):
    flags = GL_ON

    def drawn(self, page):
        page.wait_for_function(DRAWN, timeout=60000)
        page.wait_for_timeout(1200)
        self.assertEqual(page.errors, [])
        self.assertTrue(page.evaluate("() => !document.body.classList.contains('simple-map-on')"), "fell back to the simplified map")

    def test_tiles_arrive_in_pieces_and_dots_stand_where_the_fish_lives(self):
        page = self.open("/?dataset=default&taxon=species:Nothobranchius%20furzeri")
        pieces = []
        page.on("response", lambda r: pieces.append(r.status) if ".pmtiles" in r.url else None)
        self.drawn(page)
        dots = page.evaluate(DOTS)
        self.assertGreater(len(dots), 3)
        for lon, lat in dots:  # southern Mozambique and the southeast of Zimbabwe
            self.assertTrue(30 < lon < 36 and -27 < lat < -17, (lon, lat))
        self.assertTrue(pieces and set(pieces) <= {206, 304}, set(pieces))

    def test_a_fossil_has_no_dot(self):
        page = self.open("/?dataset=crocodilians&v=-70,-9,4.2")
        self.drawn(page)
        self.assertGreater(len(page.evaluate(DOTS)), 10)
        keys = page.evaluate("() => window.basinmap.map.queryRenderedFeatures().map((f) => String(f.properties.speciesKey || ''))")
        self.assertNotIn("QX67P", keys)

    def test_filters_change_the_dots_and_the_address(self):
        page = self.open("/?dataset=default&report=country&country=DE")
        self.drawn(page)
        page.click("#country-place")
        self.assertIn("pl=DE", page.url)
        self.drawn(page)
        page.reload()
        self.drawn(page)
        self.assertIn("pl=DE", page.url)
        dots = page.evaluate(DOTS)
        self.assertTrue(dots)
        for lon, lat in dots:
            self.assertTrue(5 < lon < 16 and 46.5 < lat < 55.6, (lon, lat))
        page.click("#report-close")
        self.assertIn("only Germany", page.title())

    def test_darters_then_search(self):
        page = self.open(f"/?dataset=percidae&taxon={DARTERS}")
        self.drawn(page)
        self.assertTrue(page.evaluate("() => document.querySelector('#basins-loading').classList.contains('hidden')"))
        self.search(page, "Brazil")
        page.wait_for_function("() => /Brazil/.test(document.querySelector('#gsearch-results').innerText)", timeout=15000)

    def test_a_watershed_by_its_address(self):
        page = self.open("/?huc=12100204")
        page.wait_for_selector(".huc-pick", timeout=40000)
        self.assertIn("Middle Guadalupe", page.inner_text(".huc-pick"))
        self.drawn(page)
        c = page.evaluate("() => { const c = window.basinmap.map.getCenter(); return [c.lng, c.lat]; }")
        self.assertTrue(-98 < c[0] < -96.5 and 28 < c[1] < 29.8, c)


class WithoutWebGL(Browser):
    def simple(self, page):
        page.wait_for_function("() => /^Simplified map: /.test(document.querySelector('#hud-engine').innerText)", timeout=40000)
        return page.evaluate(NO_GL_LINE)

    def test_darters_on_the_simplified_map(self):
        page = self.open(f"/?dataset=percidae&taxon={DARTERS}")
        self.assertRegex(self.simple(page), r"river basins with records")
        self.search(page, "Brazil")
        page.wait_for_function("() => /Brazil/.test(document.querySelector('#gsearch-results').innerText)", timeout=15000)

    def test_basins_that_never_come_hold_nothing_up(self):
        page = self.open(f"/?dataset=percidae&taxon={DARTERS}", hold=r"percidae.*species[_-]basins")
        page.wait_for_function("() => /still on their way/.test(document.querySelector('#hud-engine').innerText)", timeout=30000)
        self.assertTrue(self.search(page, "Brazil"))

    def test_a_map_without_its_own_file_says_so(self):
        page = self.open("/?dataset=percidae", hold=r"percidae/manifest")
        page.wait_for_function("() => /could not start/.test(document.querySelector('#hud-engine').innerText)", timeout=30000)
        self.assertTrue(page.evaluate("() => document.querySelector('#basins-loading').classList.contains('hidden')"))

    def test_search_on_a_lake_page_while_a_map_hangs(self):
        page = self.open("/lake?id=bl-0022", hold=r"gobies/.*species")
        page.wait_for_selector("input[type=search]:visible", timeout=20000)
        page.click("input[type=search]:visible")
        page.keyboard.type("Brazil", delay=40)
        page.wait_for_function("() => [...document.querySelectorAll('[role=listbox]')].some((e) => e.offsetParent && /Brazil/.test(e.innerText) && !/Looking in every map/.test(e.innerText))", timeout=20000)

    def test_the_mekong_opens_from_a_link_and_from_the_search(self):
        page = self.open("/")
        page.wait_for_timeout(3000)
        self.assertRegex(self.search(page, "Mekong")[0], "^Mekong")
        page.wait_for_timeout(3000)
        page.click("#gsearch-results [role=option] >> nth=0")
        page.wait_for_function("() => /South China Sea/.test(document.querySelector('#river-body')?.innerText || '')", timeout=30000)
        page.go_back()
        page.wait_for_timeout(2500)
        self.assertEqual(page.evaluate("() => document.querySelector('#gsearch-q').value"), "")

    def test_signs_alone_are_answered(self):
        page = self.open("/")
        page.wait_for_timeout(3000)
        page.fill("#gsearch-q", "???")
        page.wait_for_function("() => /Type letters or numbers/.test(document.querySelector('#gsearch-results').innerText)", timeout=8000)

    def test_the_story_maker_shows_one_header(self):
        page = self.open("/story-maker")
        page.wait_for_timeout(8000)
        shown = [f.evaluate("() => [...document.querySelectorAll('.brand-title, header nav')].filter((e) => e.checkVisibility()).length") for f in page.frames[1:]]
        self.assertEqual(shown, [0])  # the map inside keeps its search, not the name of the site or its menu

    def test_a_phone_does_not_scroll_sideways(self):
        for path in ("/", "/lake?id=bl-0042", "/river?basin=6030007000", "/place?in=AU", "/stories", "/collector?role=expeditions"):
            page = self.open(path, width=390, height=844, mobile=True)
            page.wait_for_timeout(4000)
            self.assertLessEqual(page.evaluate("() => document.documentElement.scrollWidth"), 391, path)
            self.assertEqual(page.errors, [], path)


if __name__ == "__main__":
    unittest.main()
