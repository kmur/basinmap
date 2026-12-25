#!/usr/bin/env python3
"""Optional browser test: a host's points and the basins of an embed, clicked and tapped for real.

The host page is on another site (https://localhost) than the map (https://127.0.0.1), as on a partner's website, so the
frame runs in its own process and messages are truly cross-origin. The map's own projection says where a point should be;
the clicks and taps are browser input, and what is checked is what the host page received. window.basinmap.map is only
read here; the page has nothing extra for this test.

Skipped unless Python `playwright`, Chrome and `openssl` are available (as tests/test_prompt5_ui_e2e.py).
"""

from __future__ import annotations

import base64
import functools
import http.server
import json
import re
import shutil
import ssl
import subprocess
import sys
import tempfile
import threading
import unittest
from pathlib import Path
from urllib.parse import quote

ROOT_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT_DIR / "scripts"))
sys.path.insert(0, str(Path(__file__).resolve().parent))

from test_prompt5_ui_e2e import VENDOR, _chrome, sync_playwright  # noqa: E402

PNG = base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=")

HOST_PAGE = """<!doctype html><meta name=viewport content="width=device-width"><body style="margin:0;padding-top:40px"><script>
const site = "SITE", got = window.got = [];
const f = document.createElement("iframe"); f.allow = "fullscreen"; f.style.cssText = "width:100vw;height:560px;border:0;display:block";
const view = new URLSearchParams(location.search).get("at") || "-122.6,44.8,8";
f.src = site + "/?embed=1&controls=layers&dataset=default&v=" + view + "&overlayParent=" + encodeURIComponent(location.origin) + "&statusParent=" + encodeURIComponent(location.origin) + location.search.slice(1);
window.send = (m) => f.contentWindow.postMessage({ version: 1, ...m }, site);
addEventListener("message", (e) => { if (e.source === f.contentWindow && e.origin === site && /^basinmap:/.test(e.data && e.data.type)) got.push(e.data); });
document.body.append(f);
</script>"""

POINTS = {"alone-1": (-122.95, 44.55), "near-0": (-122.40, 44.95), "near-1": (-122.33, 44.95),
          "same-a": (-122.70, 45.05), "same-b": (-122.70, 45.05), "taxa_2": (-122.30, 44.60)}


def feature(pid, at, **props):
    return {"type": "Feature", "id": pid, "geometry": {"type": "Point", "coordinates": list(at)}, "properties": props}


@unittest.skipUnless(sync_playwright is not None and all(p.exists() for p in VENDOR.values()) and _chrome() and shutil.which("openssl"),
                     "playwright, Chrome, openssl and node_modules (npm install) required")
class TestEmbedInteraction(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        import backend_engine
        import build_dist
        import dev_server

        build_dist.build_dist()
        cls.tmp = tempfile.TemporaryDirectory()
        tmp = Path(cls.tmp.name)
        subprocess.run(["openssl", "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "2", "-subj", "/CN=localhost",
                        "-keyout", str(tmp / "k.pem"), "-out", str(tmp / "c.pem")], check=True, capture_output=True)
        ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        ctx.load_cert_chain(tmp / "c.pem", tmp / "k.pem")
        r2 = tmp / "public-r2"
        shutil.copytree(ROOT_DIR / "public-r2", r2)
        cls.backend = backend_engine.BasinmapBackend(tmp / "db.sqlite3", r2, tmp / "private-r2", enforce_turnstile=False)
        site = functools.partial(dev_server.LocalBasinmapHandler, dist_dir=ROOT_DIR / "dist", r2_dir=r2, backend=cls.backend, simulate_api_outage=False)
        host_dir = tmp / "host"
        host_dir.mkdir()

        class Quiet(http.server.SimpleHTTPRequestHandler):
            def log_message(self, *args):  # noqa: D102
                pass

        class Server(dev_server.ReusableThreadingHTTPServer):
            def handle_error(self, request, client_address):  # a closed tab is not an error
                pass

        cls.servers = []
        for handler in (site, functools.partial(Quiet, directory=str(host_dir))):
            server = Server(("127.0.0.1", 0), handler)
            server.socket = ctx.wrap_socket(server.socket, server_side=True)
            threading.Thread(target=server.serve_forever, daemon=True).start()
            cls.servers.append(server)
        cls.site = f"https://127.0.0.1:{cls.servers[0].server_address[1]}"
        cls.host = f"https://localhost:{cls.servers[1].server_address[1]}"
        (host_dir / "index.html").write_text(HOST_PAGE.replace("SITE", cls.site))

    @classmethod
    def tearDownClass(cls) -> None:
        for server in cls.servers:
            server.shutdown()
            server.server_close()
        cls.backend.close()
        cls.tmp.cleanup()

    def open(self, browser, mobile, extra="", context=None, prepare=None):
        ctx = browser.new_context(ignore_https_errors=True, **(context or {
            "viewport": {"width": 390, "height": 844} if mobile else {"width": 1200, "height": 760},
            "is_mobile": mobile, "has_touch": mobile, "device_scale_factor": 2 if mobile else 1}))
        # a choice left behind by an earlier visit (the finest basins, unseen from afar) does not reach an embed
        ctx.add_init_script("if (location.search.includes('embed=1')) { try { localStorage.setItem('bm.levels', '08'); } catch (e) {} }")
        page = ctx.new_page()
        self.errors = []
        page.on("pageerror", lambda e: self.errors.append(str(e)))

        def vendor(route):
            path = VENDOR.get(route.request.url.rsplit("/", 1)[-1])
            if not path:
                return route.abort()
            route.fulfill(status=200, body=path.read_bytes(), headers={"content-type": "text/css" if path.suffix == ".css" else "application/javascript"})

        page.route(re.compile(r"https://(?!127\.0\.0\.1|localhost)"), lambda r: r.fulfill(
            status=200, body=b"" if ".pbf" in r.request.url else PNG, headers={"content-type": "application/x-protobuf" if ".pbf" in r.request.url else "image/png", "access-control-allow-origin": "*"}))
        page.route(re.compile(r"https://unpkg\.com/.*"), vendor)
        if prepare:
            prepare(page)
        page.goto(self.host + "/index.html?" + extra)
        page.wait_for_function("got.some(m => m.type === 'basinmap:drawn')", timeout=40000)
        self.page, self.mobile = page, mobile
        self.frame = next(fr for fr in page.frames if "embed=1" in fr.url)
        return ctx

    def count(self, kind):
        return self.page.evaluate("t => got.filter(m => m.type === 'basinmap:' + t).length", kind)

    def overlay(self, features, spread=False, visible=True):
        before = self.count("overlayReady")
        self.page.evaluate("m => send(m)", {"type": "basinmap:setOverlay", "visible": visible, "fit": False, "spread": spread,
                                            "points": {"type": "FeatureCollection", "features": features}})
        self.page.wait_for_function("n => got.filter(m => m.type === 'basinmap:overlayReady').length > n", arg=before)
        self.page.wait_for_timeout(300)

    def at(self, lnglat):
        x, y = self.frame.evaluate("c => { const m = window.basinmap.map, p = m.project(c), r = m.getCanvas().getBoundingClientRect(); return [r.x + p.x, r.y + p.y]; }", list(lnglat))
        box = self.page.locator("iframe").bounding_box()
        return box["x"] + x, box["y"] + y

    def press(self, x, y, expect=False):
        """Real input; returns the messages the host page received for it."""
        self.page.evaluate("got.length = 0")
        if self.mobile:
            self.page.touchscreen.tap(x, y)
        else:
            self.page.mouse.click(x, y)
        self.page.wait_for_timeout(900)
        for _ in range(10):  # a slow machine: up to 3 s more for an answer, then what came is what counts
            if self.page.evaluate("got.some(m => ['basinmap:overlayClick', 'basinmap:basin'].includes(m.type))") or not expect:
                break
            self.page.wait_for_timeout(300)
        return self.page.evaluate("got.filter(m => ['basinmap:overlayClick', 'basinmap:basin'].includes(m.type))")

    def selects(self, pid, x, y):
        self.assertEqual(self.press(x, y, True), [{"type": "basinmap:overlayClick", "version": 1, "id": pid}])

    def basin(self, step=14, clear=30):
        """A place with a basin under it and no point or dot near."""
        find = """([step, clear]) => { const m = window.basinmap.map, s = window.basinmap.state, r = m.getCanvas().getBoundingClientRect();
          const fills = Object.values(s.levelLayers).flatMap(l => l.fill).filter(i => m.getLayer(i) && m.getLayoutProperty(i, 'visibility') !== 'none');
          for (let y = 130; y < r.height - 60; y += step) for (let x = 40; x < r.width - 70; x += step)
            if (m.queryRenderedFeatures([x, y], { layers: fills }).length && !m.queryRenderedFeatures([[x - clear, y - clear], [x + clear, y + clear]]).some(f => ['circle', 'symbol'].includes(f.layer.type))
              && document.elementFromPoint(r.x + x, r.y + y) === m.getCanvas()) return [r.x + x, r.y + y]; }"""
        x, y = self.frame.wait_for_function(find, arg=[step, clear], timeout=8000, polling=200).json_value()  # the last overlay may still be drawing
        box = self.page.locator("iframe").bounding_box()
        return box["x"] + x, box["y"] + y

    def opens_basin(self):
        got = self.press(*self.basin(), True)
        self.assertEqual([m["type"] for m in got], ["basinmap:basin"])
        self.assertTrue(got[0]["hybas_id"])
        self.assertTrue(self.frame.locator("#basin-inspector").is_visible())
        self.assertIn("RIVER BASIN", self.frame.locator("#basin-inspector").inner_text().upper())
        self.assertTrue(self.frame.evaluate("() => Boolean(window.basinmap.map.getLayer('basin-sel-line-0'))"), "the basin is outlined")
        self.close_details()

    def close_details(self):
        self.frame.evaluate("() => { const b = [...document.querySelectorAll('button')].find(x => /^Close/.test(x.innerText.trim()) && x.getClientRects().length); if (b) b.click(); }")
        self.page.wait_for_timeout(500)

    def check(self, browser, mobile):
        ctx = self.open(browser, mobile)
        points = [feature(k, v, **({"taxa": [{"name": "Aus primus"}, {"name": "Bus secundus"}]} if k == "taxa_2" else {})) for k, v in POINTS.items()]
        self.overlay(points)
        self.assertEqual(self.frame.evaluate("() => window.basinmap.state.levelMode"), "auto")
        self.assertEqual(self.frame.evaluate("() => window.basinmap.map.getSource('embed-host-points') !== undefined || window.basinmap.map.getStyle().layers.some(l => /host/.test(l.id))"), True)
        if not mobile:
            self.page.mouse.move(*self.at(POINTS["alone-1"]))
            self.page.wait_for_timeout(300)
            self.assertEqual(self.frame.evaluate("() => window.basinmap.map.getCanvas().style.cursor"), "pointer")
        for pid in ("alone-1", "near-0", "near-1", "taxa_2"):
            self.selects(pid, *self.at(POINTS[pid]))
        x, y = self.at(POINTS["alone-1"])
        self.selects("alone-1", x - 15, y)  # beside it, not on it
        first = self.press(*self.at(POINTS["same-a"]))
        self.assertEqual([m["type"] for m in first], ["basinmap:overlayClick"])  # one of the two, always the same
        self.assertEqual(self.press(*self.at(POINTS["same-a"])), first)
        self.opens_basin()

        # two on one spot can both be reached when the host asks for spreading
        self.overlay(points, spread=True)
        x, y = self.at(POINTS["same-a"])
        self.assertEqual(self.press(x, y), [], "the first press spreads them")
        found = set()
        for dx, dy in ((-36, 0), (36, 0), (0, -36), (0, 36)):
            got = self.press(x + dx, y + dy)
            found |= {m["id"] for m in got if m["type"] == "basinmap:overlayClick"}
            if len(found) == 2:
                break
            if not got or got[0]["type"] == "basinmap:basin":  # folded again: spread them once more
                self.press(x, y)
        self.assertEqual(found, {"same-a", "same-b"})

        # after a zoom and a move; near the edge; hidden and shown; other points
        self.overlay(points)
        self.close_details()
        self.frame.evaluate("() => window.basinmap.map.jumpTo({ center: [-122.8, 44.6], zoom: 9 })")
        self.page.wait_for_timeout(1200)
        self.selects("alone-1", *self.at(POINTS["alone-1"]))
        self.frame.evaluate("""c => { const m = window.basinmap.map; m.jumpTo({ center: c }); m.panBy([m.getCanvas().clientWidth / 2 - 14, 0], { duration: 0 }); }""", list(POINTS["alone-1"]))
        self.page.wait_for_timeout(1200)
        self.selects("alone-1", *self.at(POINTS["alone-1"]))
        self.frame.evaluate("() => window.basinmap.map.jumpTo({ center: [-122.6, 44.8], zoom: 8 })")
        self.page.wait_for_timeout(1200)
        self.overlay(points, visible=False)
        self.assertNotIn("basinmap:overlayClick", [m["type"] for m in self.press(*self.at(POINTS["alone-1"]))])
        self.overlay(points)
        self.close_details()
        self.selects("alone-1", *self.at(POINTS["alone-1"]))
        many = [feature(f"locality-{i}", (-124 + (i % 25) * 0.12, 43.6 + (i // 25) * 0.12)) for i in range(500)]
        self.overlay(many)
        self.selects("locality-262", *self.at(many[262]["geometry"]["coordinates"]))

        if not mobile:  # the host makes the frame fill its window, and puts it back
            self.overlay(points)
            self.page.evaluate("document.querySelector('iframe').style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;border:0'")
            self.page.wait_for_timeout(1200)
            self.selects("alone-1", *self.at(POINTS["alone-1"]))
            self.page.evaluate("document.querySelector('iframe').style.cssText = 'width:100vw;height:560px;border:0;display:block'")
            self.page.wait_for_timeout(1200)
            self.selects("alone-1", *self.at(POINTS["alone-1"]))
        self.overlay(points)
        self.opens_basin()
        self.assertEqual(self.errors, [])
        ctx.close()

    def launch(self, p, *more, mobile=False):
        # Chrome lays out a frame of another site at half its size when only the page emulates a 2x screen; a real one does not
        more += ("--force-device-scale-factor=2",) if mobile else ()
        return p.chromium.launch(executable_path=_chrome(), args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-certificate-errors", "--site-per-process", *more])

    def with_levels(self, slow=()):
        """The demo map with Levels 3 and 8 too (the same shapes; the shapes' tiles say which level asked for them)."""
        manifest = json.loads((ROOT_DIR / "public-r2/releases/manifest.json").read_text())
        basins = manifest["layers"]["basins"]
        path = basins.get("path") or basins["partitions"][0]["path"]
        manifest["layers"]["basin_levels"] = {key: {"level": int(key), "source_layer": basins.get("source_layer", "basins"), "min_zoom": lo, "max_zoom": hi,
                                                     "pmtiles": [{"path": f"{path}?l={key}", "min_zoom": lo, "max_zoom": hi}]} for key, lo, hi in (("03", 0, 5), ("08", 5, 9))}
        self.asked = []

        def prepare(page):
            page.route(re.compile(r"/releases/manifest\.json"), lambda r: r.fulfill(status=200, json=manifest))

            def tiles(route):
                level = (re.findall(r"l=(\d+)", route.request.url) or ["06"])[0]
                self.asked.append(level)
                if level in slow and "bytes=0-" not in route.request.headers.get("range", ""):
                    page.wait_for_timeout(1500)
                route.continue_()
            page.route(re.compile(r"basins[^/]*\.pmtiles"), tiles)
        return prepare

    def test_basins_at_each_level(self) -> None:
        """Levels 3, 6 and 8: a point inside a known basin opens that basin at that level, with or without records."""
        with sync_playwright() as p:
            for mobile in (False, True):
                browser = self.launch(p, mobile=mobile)
                ctx = self.open(browser, mobile, "&hide=records", prepare=self.with_levels())
                for zoom, level in ((3.4, "03"), (6, "06"), (8, "08"), (5, "06")):  # back out again too
                    with self.subTest(level=level, touch=mobile):
                        self.close_details()
                        self.frame.evaluate("z => window.basinmap.map.jumpTo({ center: [-122.6, 44.8], zoom: z })", zoom)
                        self.frame.wait_for_function("() => window.basinmap.map.areTilesLoaded()", timeout=15000)
                        self.page.wait_for_timeout(300)
                        x, y = self.basin(3, 2) if zoom < 6 else self.basin()
                        box = self.page.locator("iframe").bounding_box()
                        under = self.frame.evaluate("""([x, y]) => { const m = window.basinmap.map, r = m.getCanvas().getBoundingClientRect(), s = window.basinmap.state;
                          const f = m.queryRenderedFeatures([x - r.x, y - r.y], { layers: Object.values(s.levelLayers).flatMap(l => l.fill).filter(i => m.getLayer(i)) })[0];
                          return [f.layer.metadata.level, String(f.properties.hybas_id)]; }""", [x - box["x"], y - box["y"]])
                        self.assertEqual(under[0], level)
                        got = self.press(x, y, True)
                        self.assertEqual([(m["type"], m["level"], str(m["hybas_id"])) for m in got], [("basinmap:basin", level, under[1])])
                        self.assertTrue(self.frame.locator("#basin-inspector").is_visible())
                self.assertEqual(self.errors, [])
                ctx.close()
                browser.close()

    def test_click_while_the_finer_basins_are_coming(self) -> None:
        with sync_playwright() as p:
            browser = self.launch(p)
            ctx = self.open(browser, False, "&at=-122.6,44.8,6", prepare=self.with_levels(slow=("08",)))
            self.assertLessEqual(self.asked.count("08"), 1, "no more than Level 8's header at zoom 6")
            x, y = self.at((-122.75, 44.72))
            self.frame.evaluate("() => window.basinmap.map.jumpTo({ center: [-122.75, 44.72], zoom: 8 })")
            x, y = self.at((-122.75, 44.72))
            self.page.evaluate("got.length = 0")
            self.page.mouse.click(x, y)
            self.page.wait_for_function("got.some(m => m.type === 'basinmap:basin')", timeout=9000)
            self.page.wait_for_timeout(500)
            self.assertEqual([m["level"] for m in self.page.evaluate("got.filter(m => m.type === 'basinmap:basin')")], ["08"])
            self.assertEqual(self.errors, [])
            ctx.close()
            browser.close()

    def test_slow_start_and_reload(self) -> None:
        """A host that sends its points three times and stops: not lost on a slow start; a reloaded frame says it is new."""
        with sync_playwright() as p:
            browser = self.launch(p)
            points = {"type": "basinmap:setOverlay", "visible": True, "fit": True, "points": {"type": "FeatureCollection", "features": [feature("locality-0", (-122.6, 44.8))]}}

            def prepare(page):
                def late(route):
                    page.wait_for_timeout(3500)
                    route.continue_()
                page.route(re.compile(r"/assets/app\.js"), late, times=1)
                page.add_init_script("if (location.hostname === 'localhost') addEventListener('DOMContentLoaded', () => { let n = 0; const k = setInterval(() => { if (++n > 3) clearInterval(k); else send(%s); }, 700); });" % json.dumps(points))
            ctx = self.open(browser, False, prepare=prepare)
            self.page.wait_for_function("got.some(m => m.type === 'basinmap:overlayReady')", timeout=8000)
            seen = self.page.evaluate("got")
            ids = {m["instanceId"] for m in seen if m["type"] in ("basinmap:ready", "basinmap:mapReady", "basinmap:drawn", "basinmap:overlayReady")}
            self.assertEqual(len(ids), 1, "one document, one id")
            self.assertEqual({m["count"] for m in seen if m["type"] == "basinmap:overlayReady"}, {1})
            self.assertNotIn("instanceId", json.dumps([m for m in seen if m["type"] == "basinmap:view"]))
            camera = "() => { const c = window.basinmap.map.getCenter(); return [c.lng, c.lat]; }"
            self.assertAlmostEqual(self.frame.evaluate(camera)[0], -122.6, delta=0.2)
            self.selects("locality-0", *self.at((-122.6, 44.8)))

            self.page.evaluate("got.length = 0; document.querySelector('iframe').src += '&diag=1'")  # as a tester does
            self.page.wait_for_function("got.some(m => m.type === 'basinmap:drawn')", timeout=20000)
            ready = self.page.evaluate("got.find(m => m.type === 'basinmap:ready')")
            self.assertNotIn(ready["instanceId"], ids)
            self.frame = next(fr for fr in self.page.frames if "embed=1" in fr.url)
            self.page.evaluate("m => send(m)", points)  # a host that acts on the new id
            self.page.wait_for_function("id => got.some(m => m.type === 'basinmap:overlayReady' && m.instanceId === id)", arg=ready["instanceId"])
            self.page.wait_for_timeout(300)
            self.selects("locality-0", *self.at((-122.6, 44.8)))
            self.assertEqual(self.errors, [])
            ctx.close()
            browser.close()

    def test_points_during_the_start_decide_the_place(self) -> None:
        """Points with fit: true, sent over and over while the map starts: it ends on them, however the moments fall."""
        with sync_playwright() as p:
            browser = self.launch(p)
            points = {"type": "basinmap:setOverlay", "visible": True, "fit": True, "points": {"type": "FeatureCollection", "features": [feature("far-1", (-60.0, -3.0)), feature("far-2", (-58.0, -2.0))]}}
            for start, every in ((0, 40), (300, 40), (600, 25)):
                with self.subTest(start=start):
                    ctx = self.open(browser, False, prepare=lambda page: page.add_init_script(
                        "if (location.hostname === 'localhost') addEventListener('DOMContentLoaded', () => setTimeout(() => { const k = setInterval(() => { send(%s); if (got.some(m => m.type === 'basinmap:overlayReady')) clearInterval(k); }, %d); }, %d));" % (json.dumps(points), every, start)))
                    self.page.wait_for_timeout(1200)
                    lng, lat = self.frame.evaluate("() => { const c = window.basinmap.map.getCenter(); return [c.lng, c.lat]; }")
                    self.assertAlmostEqual(lng, -59.0, delta=0.6)
                    self.assertAlmostEqual(lat, -2.5, delta=0.6)
                    self.selects("far-1", *self.at((-60.0, -3.0)))
                    self.assertEqual(self.errors, [])
                    ctx.close()
            browser.close()

    def test_phone_screens(self) -> None:
        """A 3x phone, upright and on its side: sizes agree, and taps on +, a point among records, and a basin arrive."""
        with sync_playwright() as p:
            browser = self.launch(p, "--force-device-scale-factor=3")
            for size in ((390, 844), (844, 390)):
                with self.subTest(size=size):
                    ctx = self.open(browser, True, context={"viewport": {"width": size[0], "height": size[1]}, "is_mobile": True, "has_touch": True, "device_scale_factor": 3})
                    self.page.evaluate("h => { document.querySelector('iframe').style.height = h + 'px'; }", min(549, size[1] - 50))
                    self.page.wait_for_timeout(1500)
                    inner = self.frame.evaluate("() => { const c = window.basinmap.map.getCanvas(); return [innerWidth, devicePixelRatio, c.clientWidth, c.width]; }")
                    self.assertEqual(inner, [size[0], 3, size[0], size[0] * 3])
                    z = self.frame.evaluate("() => window.basinmap.map.getZoom()")
                    x, y = self.frame.evaluate("() => { const r = document.querySelector('.maplibregl-ctrl-zoom-in').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }")
                    box = self.page.locator("iframe").bounding_box()
                    self.page.touchscreen.tap(box["x"] + x, box["y"] + y)
                    self.frame.wait_for_function("z => window.basinmap.map.getZoom() > z + 0.9", arg=z, timeout=15000)
                    self.page.wait_for_timeout(500)
                    dot = self.frame.evaluate("() => { const m = window.basinmap.map, r = m.getContainer(), w = r.clientWidth, h = r.clientHeight; const f = m.queryRenderedFeatures({ layers: ['occurrences-circle'] }).find(f => { const p = m.project(f.geometry.coordinates); return p.x > 50 && p.x < w - 80 && p.y > 80 && p.y < h - 80; }); return f ? f.geometry.coordinates : null; }")
                    self.assertTrue(dot)
                    self.overlay([feature("country-0", dot)])  # on top of a record: the point answers, the record does not
                    self.selects("country-0", *self.at(dot))
                    self.overlay([])
                    self.opens_basin()
                    self.assertEqual(self.errors, [])
                    ctx.close()
            browser.close()

    def test_size_scale_and_controls(self) -> None:
        """The frame's size, the map's size and its picture agree at each screen scale, and clicks land where things are seen."""
        with sync_playwright() as p:
            for scale, size in ((1, (1280, 720)), (1.25, (1440, 900)), (1.5, (1920, 1080)), (2, (1280, 720))):
                with self.subTest(scale=scale, size=size):
                    # the screen's own scale: a simulated one (device_scale_factor) changes the page but not a frame from another site
                    browser = p.chromium.launch(executable_path=_chrome(), args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-certificate-errors",
                                                                                 "--site-per-process", f"--force-device-scale-factor={scale}"])
                    ctx = self.open(browser, False, "&diag=1", {"viewport": {"width": size[0], "height": size[1]}, "device_scale_factor": scale})
                    self.page.evaluate("document.querySelector('iframe').style.cssText = 'width:1232px;height:446.4px;border:1px solid;box-sizing:border-box;display:block'")
                    self.frame.wait_for_function("() => Math.abs(window.basinmap.map.getCanvas().clientWidth - innerWidth) < 2", timeout=15000)
                    self.page.wait_for_timeout(800)
                    outer = self.page.evaluate("(() => { const f = document.querySelector('iframe'); return [f.clientWidth, f.clientHeight, devicePixelRatio]; })()")
                    inner = self.frame.evaluate("""() => { const c = window.basinmap.map.getCanvas(), r = c.getBoundingClientRect();
                      return { size: [innerWidth, innerHeight], scale: devicePixelRatio, map: r.width, picture: c.width / r.width, diag: document.getElementById('bm-diag').innerText }; }""")
                    self.assertAlmostEqual(outer[0], 1230, delta=1)  # the 1 px border rounds to the screen's pixels
                    self.assertEqual(outer[2], scale)
                    self.assertAlmostEqual(inner["size"][0], outer[0], delta=1)
                    self.assertAlmostEqual(inner["size"][1], outer[1], delta=1)
                    self.assertAlmostEqual(inner["scale"], scale, delta=0.01)
                    self.assertAlmostEqual(inner["map"], outer[0], delta=2)
                    self.assertAlmostEqual(inner["picture"], scale, delta=0.02)
                    self.assertIn("agree", inner["diag"])
                    self.assertNotIn("do not agree", inner["diag"])
                    zoom = "() => window.basinmap.map.getZoom()"
                    before = self.frame.evaluate(zoom)
                    box = self.page.locator("iframe").bounding_box()
                    plus = self.frame.evaluate("() => { const r = document.querySelector('.maplibregl-ctrl-zoom-in').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }")
                    self.page.mouse.click(box["x"] + 1 + plus[0], box["y"] + 1 + plus[1])
                    self.frame.wait_for_function("z => window.basinmap.map.getZoom() > z + 0.9", arg=before, timeout=15000)
                    self.page.wait_for_timeout(600)
                    self.assertIn("click", self.frame.locator("#bm-diag").inner_text())
                    self.overlay([feature("country-0", (-122.6, 44.8))])
                    self.selects("country-0", *self.at((-122.6, 44.8)))
                    diag = self.frame.evaluate("() => new Promise(r => setTimeout(() => r(document.getElementById('bm-diag').innerText), 700))")
                    self.assertIn("points 1", diag)
                    self.assertIn("a point of the page", diag)
                    self.assertNotIn("country-0", diag)
                    self.assertEqual(self.errors, [])
                    ctx.close()
                    browser.close()

    def test_mouse_and_touch(self) -> None:
        with sync_playwright() as p:
            for mobile in (False, True):
                browser = self.launch(p, mobile=mobile)
                with self.subTest("touch" if mobile else "mouse"):
                    self.check(browser, mobile)
                browser.close()


if __name__ == "__main__":
    unittest.main()
