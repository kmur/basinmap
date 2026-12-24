#!/usr/bin/env python3
"""Optional browser test: an embed on a phone (390 x 844) that starts, or goes, out of sight while it loads.

Chrome stops the animation frames of a cross-site frame that is out of sight, and MapLibre reads its style and draws in
them. The host page is on another site than the map and sends its points on basinmap:ready, as embed.html tells it to.
The pages of the waiting scenarios are open side by side, so the long waits are made once.

Set BASINMAP_OFFSCREEN_REPORT=<file> to write the times. Skipped like tests/test_embed_interaction_e2e.py.
"""

from __future__ import annotations

import json
import os
import re
import shutil
import unittest
from pathlib import Path

import sys
sys.path.insert(0, str(Path(__file__).resolve().parent))

import test_embed_interaction_e2e as embeds  # noqa: E402

try:
    from playwright.sync_api import TimeoutError as PlaywrightTimeout
except ImportError:  # pragma: no cover - optional dependency
    PlaywrightTimeout = None

OUT_OF_SIGHT_MS = 45000

HOST_PAGE = """<!doctype html><meta name=viewport content="width=device-width"><body style="margin:0"><div id=above></div><script>
const site = "SITE", q = new URLSearchParams(location.search), got = window.got = [], start = performance.now();
window.now = () => Math.round(performance.now() - start);
document.getElementById("above").style.height = (q.get("above") || 0) + "px";
const f = document.createElement("iframe"); f.style.cssText = "width:100%;height:500px;border:0;display:block";
const me = encodeURIComponent(location.origin);
f.src = site + "/?embed=1&dataset=default&v=-122.6,44.8,8&overlayParent=" + me + "&statusParent=" + me;
const features = [[-122.95, 44.55], [-122.4, 44.95], [-122.7, 45.05], [-122.3, 44.6]].map((c, i) => ({ type: "Feature", id: "p" + i, geometry: { type: "Point", coordinates: c }, properties: {} }));
addEventListener("message", (e) => {
  if (e.source !== f.contentWindow || e.origin !== site || !/^basinmap:/.test(e.data && e.data.type)) return;
  if (e.data.type !== "basinmap:view") got.push({ ...e.data, type: e.data.type.slice(9), at: now() });
  if (e.data.type === "basinmap:ready") f.contentWindow.postMessage({ type: "basinmap:setOverlay", version: 1, visible: true, fit: false, points: { type: "FeatureCollection", features } }, site);
});
const below = document.createElement("div"); below.style.height = "2500px";
document.body.append(f, below);
</script>"""

# in the frame: when the first picture with a read style was made (epoch ms), animation frames, and a switch that stops all drawing
PROBE = """(() => {
  if (!location.search.includes("embed=1")) return;
  const p = window.probe = { frames: 0, drawnAt: 0, stall: STALL };
  const count = () => { p.frames++; requestAnimationFrame(count); };
  requestAnimationFrame(count);
  let lib;
  Object.defineProperty(window, "maplibregl", { configurable: true, get: () => lib, set: (v) => {
    lib = v;
    const render = v.Map.prototype._render;
    v.Map.prototype._render = function (...a) {
      if (p.stall) { this._frameRequest = null; return this; }
      const r = render.apply(this, a);
      if (!p.drawnAt && this.style && this.style._loaded) p.drawnAt = performance.timeOrigin + performance.now();
      return r;
    };
  } });
})()"""


@unittest.skipUnless(embeds.sync_playwright is not None and all(p.exists() for p in embeds.VENDOR.values()) and embeds._chrome() and shutil.which("openssl"),
                     "playwright, Chrome, openssl and node_modules (npm install) required")
class TestEmbedOutOfSight(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.base = embeds.TestEmbedInteraction
        cls.base.setUpClass()
        (Path(cls.base.tmp.name) / "host" / "offscreen.html").write_text(HOST_PAGE.replace("SITE", cls.base.site))
        cls.report: dict = {}

    @classmethod
    def tearDownClass(cls) -> None:
        cls.base.tearDownClass()
        if os.environ.get("BASINMAP_OFFSCREEN_REPORT"):
            Path(os.environ["BASINMAP_OFFSCREEN_REPORT"]).write_text(json.dumps(cls.report, indent=1))

    def launch(self, p):
        return p.chromium.launch(executable_path=embeds._chrome(), args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-certificate-errors", "--site-per-process",
                                       "--force-device-scale-factor=2"])  # the screen's own scale: a simulated one does not reach a frame from another site

    def open(self, browser, above=0, stall=False, hang=None):
        ctx = browser.new_context(ignore_https_errors=True, viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, device_scale_factor=2)
        ctx.add_init_script(PROBE.replace("STALL", "true" if stall else "false"))
        page = ctx.new_page()
        page.route(re.compile(r"https://(?!127\.0\.0\.1|localhost)"), lambda r: r.fulfill(
            status=200, body=b"" if ".pbf" in r.request.url else embeds.PNG,
            headers={"content-type": "application/x-protobuf" if ".pbf" in r.request.url else "image/png", "access-control-allow-origin": "*"}))
        if hang:
            page.route(re.compile(hang), lambda r: None)  # never answered
        page.goto(f"{self.base.host}/offscreen.html?above={above}")
        page.wait_for_function("document.querySelector('iframe')")
        frame = next(f for f in page.frames if f != page.main_frame)
        frame.wait_for_function("() => window.probe")
        self.assertEqual(frame.evaluate("[innerWidth, devicePixelRatio]"), [390, 2])
        return page, frame

    def scroll(self, page, y):
        return page.evaluate("y => { scrollTo(0, y); return now(); }", y)

    def types(self, page):
        return page.evaluate("got.map(m => m.type)")

    def finished(self, name, page, frame, since=0):
        """The messages of a map that worked: each once, the points counted, and a picture before drawn."""
        try:
            page.wait_for_function("['drawn', 'overlayReady', 'mapReady'].every(t => got.some(m => m.type === t))", timeout=20000)
        except PlaywrightTimeout:
            pass  # the comparison below says what came
        page.wait_for_timeout(1500)
        got = page.evaluate("got.filter(m => m.type !== 'viewState')")
        types = [m["type"] for m in got]
        self.assertEqual(sorted(types), ["drawn", "mapReady", "overlayReady", "ready"], name)
        by = {m["type"]: m for m in got}
        self.assertEqual(by["overlayReady"]["count"], 4, name)
        self.assertTrue(all(m["version"] == 1 for m in got), name)
        self.assertRegex(by["ready"]["build"], r"^([0-9a-f]{10}(\+[0-9a-f]{8})?|src-[0-9a-f]{8})$")
        picture = frame.evaluate("probe.drawnAt") - page.evaluate("performance.timeOrigin + start")
        self.assertGreater(picture, 0, name)
        self.assertLessEqual(picture, by["drawn"]["at"], f"{name}: drawn before a picture was made")
        self.assertGreaterEqual(by["drawn"]["at"], since, name)
        self.assertFalse(frame.evaluate("document.documentElement.classList.contains('embed-boot')"))
        self.report[name] = {"in sight from": since, "picture": round(picture), **{t: m["at"] for t, m in by.items()}}

    def test_on_screen_below_it_and_scrolled_away(self) -> None:
        with embeds.sync_playwright() as p:
            browser = self.launch(p)
            page, frame = self.open(browser)
            self.finished("on screen", page, frame)
            page.context.close()

            below = self.open(browser, above=900)
            early = self.open(browser)  # away as soon as the frame's page is there
            early[1].wait_for_function("() => probe.frames > 0", polling=20)
            self.scroll(early[0], 1600)
            later = self.open(browser)  # away once the map has been made
            later[1].wait_for_function("() => window.basinmap && window.basinmap.map", polling=5)
            self.scroll(later[0], 1600)
            for page, _frame in (below, early):  # a host that hears nothing for long gives up on the map
                page.wait_for_function("got.some(m => m.type === 'ready')", timeout=15000)
            below[0].evaluate("""() => { const say = (m) => f.contentWindow.postMessage({ version: 1, ...m }, site);
                say({ type: "basinmap:setView", lng: -122.5, lat: 44.9, zoom: 9 }); say({ type: "basinmap:getViewState", requestId: 1 }); }""")
            below[0].wait_for_timeout(OUT_OF_SIGHT_MS)
            self.assertEqual(self.types(below[0]), ["ready"], "the points, the view and the question wait for the reader")
            for name, (page, frame), y in (("below the screen for 45 s", below, 850), ("scrolled away at once", early, 0), ("scrolled away with the map made", later, 0)):
                with self.subTest(name):
                    if not frame.evaluate("probe.drawnAt"):
                        self.assertNotIn("drawn", self.types(page), "no picture, no drawn")
                        self.assertNotIn("mapUnavailable", self.types(page), "out of sight is not a failure")
                        self.assertTrue(frame.evaluate("document.documentElement.classList.contains('embed-boot')"), "still see-through")
                    since = self.scroll(page, y) if "drawn" not in self.types(page) else 0
                    self.finished(name, page, frame, since)
            asked = below[0].evaluate("got.find(m => m.type === 'viewState')")
            self.assertTrue(asked["ok"])
            self.assertEqual([asked["state"]["camera"][k] for k in ("lng", "lat", "zoom")], [-122.5, 44.9, 9])
            browser.close()

    def test_on_screen_and_failing(self) -> None:
        with embeds.sync_playwright() as p:
            browser = self.launch(p)
            slow = self.open(browser, hang=r"basins[^/]*\.pmtiles")  # the basins never come
            dead = self.open(browser, stall=True)  # nothing is ever drawn
            slow[0].wait_for_function("got.some(m => m.type === 'drawn')", timeout=20000)
            at = slow[0].evaluate("got.find(m => m.type === 'drawn').at")
            self.assertGreater(at, 8500)
            self.assertTrue(slow[1].evaluate("probe.drawnAt"))
            dead[0].wait_for_function("got.some(m => m.type === 'mapUnavailable')", timeout=30000)
            self.assertGreater(dead[0].evaluate("got.find(m => m.type === 'mapUnavailable').at"), 19000)
            self.assertNotIn("drawn", self.types(dead[0]))
            self.assertFalse(dead[1].evaluate("document.documentElement.classList.contains('embed-boot')"), "shown as it is")
            self.report["basins never come"] = {"drawn": at}
            self.report["nothing drawn"] = {"mapUnavailable": dead[0].evaluate("got.find(m => m.type === 'mapUnavailable').at")}
            dead[1].evaluate("() => { probe.stall = false; window.basinmap.map.triggerRepaint(); }")  # it recovers
            dead[0].wait_for_function("got.some(m => m.type === 'drawn')", timeout=8000)
            self.assertEqual(self.types(dead[0]).count("mapUnavailable"), 1)
            browser.close()


if __name__ == "__main__":
    unittest.main()
