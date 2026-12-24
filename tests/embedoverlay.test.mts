import { test } from "node:test";
import assert from "node:assert/strict";
import { styleUsable, bindHostOverlay, hostDiamondColour, hostFitBounds, parseHostOverlay, parsePointsFile, pointsFileHost } from "../src/frontend/embed-overlay.ts";

test("a host fit takes in the taxon's records as well as the host's points", () => {
  const florida = [[-82.4, 28.5], [-81.6, 29.1], [-80.9, 26.2]];
  assert.deepEqual(hostFitBounds(florida, null), [[-82.4, 26.2], [-80.9, 29.1]]);
  // records reach Texas and California: the view widens to them
  assert.deepEqual(hostFitBounds(florida, [-118.2, 25.1, -80.1, 34.0]), [[-118.2, 25.1], [-80.1, 34.0]]);
});

test("bad record boxes are ignored and a single point gets a small box", () => {
  assert.deepEqual(hostFitBounds([[10, 20]], [5, 5, 1, 1]), [[9.5, 19.5], [10.5, 20.5]]);
  assert.deepEqual(hostFitBounds([[10, 20]], [NaN, 0, 1, 1]), [[9.5, 19.5], [10.5, 20.5]]);
  assert.equal(hostFitBounds([], [0, 0, 1, 1]), null);
});

test("host longitudes are unwrapped around the first point", () => {
  assert.deepEqual(hostFitBounds([[179, 0], [-179, 1]], null), [[179, 0], [181, 1]]);
});

const orange = "#d97706";
const blue = "#0284c7";
const neutral = "#7f377b";
const first = { key: "A12", name: "test first" };
const second = { key: "B34", name: "test second" };

function pointMessage(taxa?: unknown) {
  return { type: "basinmap:setOverlay", version: 1, visible: true, fit: false, points: {
    type: "FeatureCollection", features: [{ type: "Feature", id: "test-1",
      geometry: { type: "Point", coordinates: [10, 20] }, properties: { taxa } }]
  } };
}

test("host metadata preserves exact identities and tolerates older callers", () => {
  const parsed = parseHostOverlay(pointMessage([{ key: "a12", name: " Test  first " }]));
  assert.deepEqual(parsed.points.features[0].properties.taxa, [first]);
  for (const invalid of [undefined, [{ key: "?" }], Array(17).fill(first)]) {
    assert.deepEqual(parseHostOverlay(pointMessage(invalid)).points.features[0].properties.taxa, []);
  }
});

test("a shared diamond uses its group colour only if all taxa have that colour", () => {
  assert.equal(hostDiamondColour([first], () => blue), blue);
  assert.equal(hostDiamondColour([first, second], () => orange), orange);
  assert.equal(hostDiamondColour([first, second], taxon => taxon.key === first.key ? blue : orange), neutral);
  assert.equal(hostDiamondColour([first, second], taxon => taxon.key === first.key ? blue : null), neutral);
  assert.equal(hostDiamondColour([], () => orange), neutral);
});

test("changing the active dot colours updates icons without refitting or re-acknowledging", () => {
  let listen: (event: any) => void = () => {};
  let data: any;
  let fits = 0;
  const images = new Set();
  const acks: any[] = [];
  const source = { setData(value: any) { data = value; } };
  const parent = { postMessage(message: any) { acks.push(message); } };
  const globals = globalThis as any;
  globals.window = { parent, addEventListener(_: string, callback: typeof listen) { listen = callback; } };
  globals.ImageData = class { data = new Uint8ClampedArray(18 * 18 * 4); };
  const mockMap = {
    isStyleLoaded: () => true,
    getSource: () => data ? source : null,
    addSource(_: string, next: any) { data = next.data; },
    hasImage: (id: string) => images.has(id),
    addImage: (id: string) => images.add(id),
    getLayer: () => false,
    addLayer() {}, setLayoutProperty() {}, on() {},
    fitBounds() { fits += 1; }
  };
  let colour = orange;
  const origin = "https://example.org";
  try {
    const refresh = bindHostOverlay(origin, () => mockMap, () => null, () => colour);
    listen({ origin, source: {}, data: pointMessage([first]) });
    assert.equal(data, undefined);
    listen({ origin, source: parent, data: { ...pointMessage([first]), fit: true } });
    assert.match(data.features[0].properties.icon, /#d97706$/);
    colour = blue;
    refresh();
    assert.match(data.features[0].properties.icon, /#0284c7$/);
    assert.equal(fits, 1);
    assert.equal(acks.length, 1);
  } finally {
    delete globals.window;
    delete globals.ImageData;
  }
});

test("a points file keeps valid points, skips the rest and caps the count", () => {
  const pt = (x: number, y: number, properties: any = {}, id?: any) => ({ type: "Feature", ...(id !== undefined ? { id } : {}), geometry: { type: "Point", coordinates: [x, y] }, properties });
  const doc = { type: "FeatureCollection", features: [
    pt(10, 20, { name: "Stream <b>A</b>", species: "Lucania goodei" }, "a"),
    pt(11, 21, { title: "B", speciesKey: "339q4" }, "a"),
    pt(200, 0),
    { type: "Feature", geometry: { type: "LineString", coordinates: [[0, 0], [1, 1]] } },
    pt(12, 22, { taxa: [{ key: "FL4R", name: "Aphyosemion batesii" }] }),
  ] };
  const r: any = parsePointsFile(doc);
  assert.equal(r.count, 3);
  assert.equal(r.skipped, 2);
  assert.equal(r.capped, 0);
  const f = r.points.features;
  assert.equal(f[0].properties.name, "Stream b A /b");
  assert.deepEqual(f[0].properties.taxa, [{ key: "", name: "lucania goodei" }]);
  assert.equal(f[1].id, "p1"); // a repeated id gets its own
  assert.deepEqual(f[1].properties.taxa, [{ key: "339Q4", name: "" }]);
  assert.deepEqual(f[2].properties.taxa, [{ key: "FL4R", name: "aphyosemion batesii" }]);
  const many = { type: "FeatureCollection", features: Array.from({ length: 5 }, (_, i) => pt(i, i)) };
  const c: any = parsePointsFile(many, 3);
  assert.equal(c.count, 3);
  assert.equal(c.capped, 2);
  assert.equal(parsePointsFile({ type: "Feature" }), null);
  assert.equal(parsePointsFile(null), null);
});

test("a points file's site is its host name", () => {
  assert.equal(pointsFileHost("https://www.example.org/data/points.geojson"), "example.org");
  assert.equal(pointsFileHost("nonsense"), "");
});

test("a fit waits until the frame has a size (a map in a hidden tab)", async () => {
  const { createPointLayer } = await import("../src/frontend/embed-overlay.ts");
  const globals = globalThis as any;
  globals.ImageData = class { data = new Uint8ClampedArray(18 * 18 * 4); };
  const box = { clientWidth: 0, clientHeight: 0 };
  let onResize: () => void = () => {};
  let fits = 0;
  let data: any;
  const map = {
    getContainer: () => box, isStyleLoaded: () => true,
    getSource: () => (data ? { setData(v: any) { data = v; } } : null), addSource(_: string, n: any) { data = n.data; },
    hasImage: () => true, addImage() {}, getLayer: () => true, addLayer() {}, setLayoutProperty() {}, setFilter() {}, on() {},
    once(ev: string, cb: () => void) { if (ev === "resize") onResize = cb; }, fitBounds() { fits += 1; },
  };
  try {
    const layer = createPointLayer("t", () => map, () => null, () => null);
    layer.set({ visible: true, fit: true, points: { type: "FeatureCollection", features: [
      { type: "Feature", id: "a", geometry: { type: "Point", coordinates: [31.5, 3.6] }, properties: { point_id: "a", taxa: [] } }] } });
    assert.equal(fits, 0);
    box.clientWidth = 800; box.clientHeight = 500;
    onResize();
    assert.equal(fits, 1);
  } finally { delete globals.ImageData; }
});


// --- 2026-12-21: host point styles, a host-selected point, and markers taking the click from the basins -------------

import { HOST_LAYER, OVERLAY_CAPABILITIES, suspendHostPointSpread, hostPointEditActive, POINT_SHAPES, labelColourFor, parsePointStyle, parseSelectPoint, pointLayerHit, styledMarker } from "../src/frontend/embed-overlay.ts";

class SizedImageData { width: number; height: number; data: Uint8ClampedArray;
  constructor(w: number, h: number) { this.width = w; this.height = h; this.data = new Uint8ClampedArray(w * h * 4); } }

function styledMessage(features: any[], extra: any = {}) {
  return { type: "basinmap:setOverlay", version: 1, visible: true, fit: false, ...extra, points: { type: "FeatureCollection", features } };
}
const pt = (id: string, x: number, y: number, properties: any = {}) => ({ type: "Feature", id, geometry: { type: "Point", coordinates: [x, y] }, properties });

/** A small stand-in for a MapLibre map: layers, sources, images, filters, visibility, click listeners and a 1:1 projection. */
function fakeMap() {
  const layers = new Map<string, any>();
  const images = new Map<string, any>();
  const listeners: Record<string, Function[]> = {};
  const sources = new Map<string, any>();
  const m: any = {
    layers, images, listeners, filters: new Map<string, any>(), visibility: new Map<string, string>(), fits: 0,
    get data() { return sources.get(HOST_LAYER) ?? null; },
    center: {lng:0,lat:0}, zoom:4, bearing:0, pitch:0,
    getCenter() { return m.center; },
    getZoom() { return m.zoom; },
    getBearing() { return m.bearing; },
    getPitch() { return m.pitch; },
    sources,
    isStyleLoaded: () => true,
    getSource: (id: string) => (sources.has(id) ? { setData(v: any) { sources.set(id, v); } } : null),
    addSource(id: string, n: any) { sources.set(id, n.data); },
    hasImage: (id: string) => images.has(id),
    addImage(id: string, img: any, opts: any) { images.set(id, { img, opts }); },
    getLayer: (id: string) => layers.get(id),
    addLayer(l: any) { layers.set(l.id, l); },
    setLayoutProperty(id: string, k: string, v: any) { if (k === "visibility") m.visibility.set(id, v); },
    getLayoutProperty: (id: string, k: string) => (k === "visibility" ? m.visibility.get(id) : undefined),
    setFilter(id: string, f: any) { m.filters.set(id, f); },
    on(ev: string, a: any, b?: any) { (listeners[ev] ||= []).push(typeof a === "function" ? a : b); },
    once() {}, fitBounds() { m.fits += 1; },
    project: (c: number[]) => ({ x: c[0], y: c[1] }),
    unproject: ([x, y]: number[]) => ({lng: x, lat: y}),
    queryRenderedFeatures(box: number[][], opts: any) {
      const data = sources.get(opts.layers[0]);
      if (!opts.layers.every((id: string) => layers.has(id)) || !data) return [];
      return data.features.filter((f: any) => {
        const [x, y] = f.geometry.coordinates;
        return x >= box[0][0] && x <= box[1][0] && y >= box[0][1] && y <= box[1][1];
      });
    },
    click(x: number, y: number) {
      const event = { point: {x,y}, lngLat: {lng:x,lat:y}, originalEvent: {} };
      for (const fn of listeners.click || []) fn(event);
    },
  };
  return m;
}

function withHost(run: (send: (data: any, opts?: any) => void, map: any, sent: any[], refresh: () => void) => void, colour: string | null = null) {
  const globals = globalThis as any;
  let listen: (event: any) => void = () => {};
  const sent: any[] = [];
  const parent = { postMessage(message: any, origin: string) { sent.push({ message, origin }); } };
  globals.window = { parent, addEventListener(_: string, cb: typeof listen) { listen = cb; } };
  globals.ImageData = SizedImageData;
  const map = fakeMap();
  const origin = "https://club.example";
  try {
    const refresh = bindHostOverlay(origin, () => map, () => null, () => colour);
    run((data, opts = {}) => listen({ origin: opts.origin ?? origin, source: opts.source ?? parent, data }), map, sent, refresh);
  } finally { delete globals.window; delete globals.ImageData; }
}

test("old payloads parse exactly as before: no style, diamond icons", () => {
  const parsed = parseHostOverlay(styledMessage([pt("a", 10, 20, { taxa: [{ key: "A12" }] })]));
  assert.deepEqual(parsed.points.features[0].properties, { point_id: "a", taxa: [{ key: "A12", name: "" }] });
  withHost((send, map) => {
    send(styledMessage([pt("a", 10, 20)]));
    assert.match(map.data.features[0].properties.icon, /^embed-host-diamond#7f377b$/);
    assert.equal(map.data.features[0].properties.label, undefined);
  });
});

test("each style field is checked on its own; a bad field is dropped, the point kept", () => {
  assert.deepEqual(parsePointStyle({ color: "#1A2b3C", shape: "triangle", label: " K " }), { color: "#1a2b3c", shape: "triangle", label: "K" });
  assert.deepEqual(parsePointStyle({ color: "red", shape: "triangle", label: "AB" }), { shape: "triangle", label: "AB" });
  assert.deepEqual(parsePointStyle({ color: "#12345", shape: "hexagon", label: "ABC" }), {});
  assert.deepEqual(parsePointStyle({ color: "#123456", label: "<b>" }), { color: "#123456" });
  assert.deepEqual(parsePointStyle({ label: "Ä1" }), { label: "Ä1" });
  assert.deepEqual(parsePointStyle("#123456"), {});
  assert.deepEqual(parsePointStyle(null), {});
  const parsed = parseHostOverlay(styledMessage([pt("a", 1, 2, { style: { color: "url(x)", shape: "circle" } })]));
  assert.equal(parsed.points.features.length, 1);
  assert.deepEqual(parsed.points.features[0].properties.style, { shape: "circle" });
});

test("the host's colour wins over the taxon colour; without one the taxon colour or purple stays", () => {
  withHost((send, map) => {
    send(styledMessage([
      pt("a", 10, 20, { taxa: [{ key: "A12" }], style: { color: "#0284c7", shape: "circle", label: "A" } }),
      pt("b", 11, 21, { taxa: [{ key: "A12" }], style: { shape: "square", label: "B" } }),
      pt("c", 12, 22, { taxa: [{ key: "A12" }] }),
    ]));
    const [a, b, c] = map.data.features.map((f: any) => f.properties);
    assert.equal(a.icon, "embed-host-circle-#0284c7");
    assert.equal(b.icon, "embed-host-square-#d97706"); // taxon colour, host's shape
    assert.equal(c.icon, "embed-host-diamond#d97706"); // unstyled: as before
    assert.equal(a.label, "A");
    assert.equal(a.label_color, "#ffffff"); // dark-ish blue: white letters
    assert.equal(map.images.get("embed-host-circle-#0284c7").opts.pixelRatio, 2);
  }, "#d97706");
});

test("letters are dark on light markers and white on dark ones", () => {
  assert.equal(labelColourFor("#ffffff"), "#111827");
  assert.equal(labelColourFor("#facc15"), "#111827");
  assert.equal(labelColourFor("#1e3a8a"), "#ffffff");
  assert.equal(labelColourFor("#7f377b"), "#ffffff");
});

test("every shape draws a filled marker with a see-through corner", () => {
  (globalThis as any).ImageData = SizedImageData;
  try {
    for (const shape of POINT_SHAPES) {
      const img: any = styledMarker(shape, "#0284c7");
      const w = img.width;
      const at = (x: number, y: number) => img.data.slice((y * w + x) * 4, (y * w + x) * 4 + 4);
      const c = Math.floor(w / 2);
      assert.equal(at(0, 0)[3], 0, `${shape}: corner`);
      assert.equal(at(c, c + 1)[3], 255, `${shape}: centre`);
      assert.deepEqual([...at(c, c + 1)].slice(0, 3), [2, 132, 199], `${shape}: fill colour`);
    }
  } finally { delete (globalThis as any).ImageData; }
});

test("icons stay bounded at the 500-point limit", () => {
  withHost((send, map) => {
    const colours = ["#111111", "#222222", "#333333"];
    send(styledMessage(Array.from({ length: 500 }, (_, i) => pt(`p${i}`, i % 50, Math.floor(i / 50),
      { style: { color: colours[i % 3], shape: POINT_SHAPES[i % POINT_SHAPES.length], label: String(i % 10) } }))));
    assert.equal(map.data.features.length, 500);
    assert.ok(map.images.size <= colours.length * POINT_SHAPES.length);
  });
  assert.equal(parseHostOverlay(styledMessage(Array.from({ length: 501 }, (_, i) => pt(`p${i}`, 0, 0)))), null);
});

test("selection: highlighted without moving the map, kept through refreshes, cleared when its point goes", () => {
  withHost((send, map, sent, refresh) => {
    send({ type: "basinmap:selectOverlayPoint", version: 1, id: "b" }); // before any points: applied when they come
    send(styledMessage([pt("a", 10, 20), pt("b", 30, 40)], { fit: true }));
    const fitsAfterLoad = map.fits;
    const ring = `${HOST_LAYER}-sel-inner`;
    assert.deepEqual(map.filters.get(ring), ["==", ["get", "point_id"], "b"]);
    assert.equal(map.visibility.get(ring), "visible");
    send({ type: "basinmap:selectOverlayPoint", version: 1, id: "a" });
    assert.deepEqual(map.filters.get(ring), ["==", ["get", "point_id"], "a"]);
    assert.equal(map.fits, fitsAfterLoad, "no fit or move on selection");
    send({ type: "basinmap:selectOverlayPoint", version: 1, id: "zzz" }); // not shown: ignored
    assert.deepEqual(map.filters.get(ring), ["==", ["get", "point_id"], "a"]);
    send(styledMessage([pt("a", 10, 20, { style: { color: "#112233" } }), pt("c", 1, 1)])); // refresh still has a
    assert.deepEqual(map.filters.get(ring), ["==", ["get", "point_id"], "a"]);
    for (const fn of map.listeners["style.load"]) fn(); // a basemap change: the rings come back with the selection
    assert.deepEqual(map.filters.get(ring), ["==", ["get", "point_id"], "a"]);
    refresh();
    send(styledMessage([pt("c", 1, 1)])); // filtered out: cleared
    assert.deepEqual(map.filters.get(ring), ["==", ["get", "point_id"], ""]);
    assert.equal(map.visibility.get(ring), "none");
    send(styledMessage([pt("a", 10, 20)]));
    assert.equal(map.visibility.get(ring), "none", "a cleared selection does not come back by itself");
    send({ type: "basinmap:selectOverlayPoint", version: 1, id: "a" });
    send({ type: "basinmap:selectOverlayPoint", version: 1, id: null });
    assert.equal(map.visibility.get(ring), "none");
  });
});

test("points show as soon as the style is read, not when every tile has come", () => {
  withHost((send, map) => {
    map.isStyleLoaded = () => false; // tiles still loading
    map.style = { _loaded: true };
    send(styledMessage([pt("a", 10, 20)]));
    assert.ok(map.getSource(HOST_LAYER));
    assert.equal(styleUsable({ style: { _loaded: false }, isStyleLoaded: () => false }), false);
    assert.equal(styleUsable(null), false);
  });
});

test("a selection made while tiles still load is applied at once", () => {
  withHost((send, map) => {
    send(styledMessage([pt("a", 10, 20)]));
    map.isStyleLoaded = () => false; // MapLibre says so while tiles load
    send({ type: "basinmap:selectOverlayPoint", version: 1, id: "a" });
    assert.deepEqual(map.filters.get(`${HOST_LAYER}-sel-inner`), ["==", ["get", "point_id"], "a"]);
    assert.equal(map.visibility.get(`${HOST_LAYER}-sel-inner`), "visible");
  });
});

test("select messages: version 1, a valid id or null", () => {
  assert.deepEqual(parseSelectPoint({ type: "basinmap:selectOverlayPoint", version: 1, id: "k-12_a" }), { id: "k-12_a" });
  assert.deepEqual(parseSelectPoint({ type: "basinmap:selectOverlayPoint", version: 1, id: null }), { id: null });
  for (const bad of [{ type: "basinmap:selectOverlayPoint", version: 2, id: "a" }, { type: "basinmap:selectOverlayPoint", version: 1, id: "a b" },
    { type: "basinmap:selectOverlayPoint", version: 1 }, { type: "basinmap:selectOverlayPoint", version: 1, id: 5 }, null]) {
    assert.equal(parseSelectPoint(bad), null);
  }
});

test("commands from another origin or window are ignored", () => {
  withHost((send, map) => {
    send(styledMessage([pt("a", 10, 20)]), { origin: "https://evil.example" });
    send(styledMessage([pt("a", 10, 20)]), { source: {} });
    assert.equal(map.data, null);
    send(styledMessage([pt("a", 10, 20)]));
    send({ type: "basinmap:selectOverlayPoint", version: 1, id: "a" }, { origin: "https://evil.example" });
    assert.notEqual(map.visibility.get(`${HOST_LAYER}-sel-inner`), "visible");
  });
});

test("a click on a marker sends one overlayClick with its id; hidden markers and misses send none", () => {
  withHost((send, map, sent) => {
    send(styledMessage([pt("a", 10, 10), pt("b", 60, 60)]));
    const clicks = () => sent.filter((s) => s.message.type === "basinmap:overlayClick");
    map.click(13, 8);
    assert.deepEqual(clicks().map((s) => s.message), [{ type: "basinmap:overlayClick", version: 1, id: "a" }]);
    assert.equal(clicks()[0].origin, "https://club.example");
    map.click(35, 35); // off the markers
    assert.equal(clicks().length, 1);
    send(styledMessage([pt("a", 10, 10), pt("b", 60, 60)], { visible: false }));
    map.click(60, 60);
    assert.equal(clicks().length, 1);
    assert.equal(pointLayerHit(map, HOST_LAYER, { x: 60, y: 60 }, 6), null, "a hidden overlay never takes a basin click");
  });
});

test("the basin handlers' test: a marker under the click wins; coincident points give one stable id", () => {
  withHost((send, map, sent) => {
    send(styledMessage([pt("first", 50, 50), pt("second", 50, 50), pt("near", 58, 50)]));
    const hit = pointLayerHit(map, HOST_LAYER, { x: 51, y: 50 }, 6);
    assert.equal(hit.properties.point_id, "first");
    assert.equal(pointLayerHit(map, HOST_LAYER, { x: 51, y: 50 }, 6).properties.point_id, "first", "the same each time");
    assert.equal(pointLayerHit(map, HOST_LAYER, { x: 57, y: 50 }, 6).properties.point_id, "near", "the nearest");
    assert.equal(pointLayerHit(map, HOST_LAYER, { x: 90, y: 90 }, 6), null, "away from the markers: the basin's click");
    map.click(50, 50);
    assert.equal(sent.filter((s) => s.message.type === "basinmap:overlayClick").length, 1);
  });
});

test("overlayReady announces what the map supports; older hosts can ignore it", () => {
  withHost((send, map, sent) => {
    send(styledMessage([pt("a", 10, 20)]));
    const ready = sent.find((s) => s.message.type === "basinmap:overlayReady").message;
    assert.equal(ready.count, 1);
    assert.deepEqual(ready.overlay, OVERLAY_CAPABILITIES);
    assert.deepEqual(OVERLAY_CAPABILITIES.style.shapes, ["circle", "square", "diamond", "triangle", "triangle-down", "star"]);
  });
});

// --- 2026-12-21: host commands with request ids (saved views use them) ------------------------------------------------

test("commands answer with the same requestId, only to the host's origin; others are ignored", async () => {
  const globals = globalThis as any;
  let listen: (event: any) => void = () => {};
  const sent: any[] = [];
  const parent = { postMessage(message: any, origin: string) { sent.push({ message, origin }); } };
  globals.window = { parent, addEventListener(_: string, cb: typeof listen) { listen = cb; } };
  globals.ImageData = SizedImageData;
  const origin = "https://club.example";
  let runs = 0;
  try {
    bindHostOverlay(origin, () => fakeMap(), () => null, () => null, {
      commands: {
        "basinmap:getViewState": { reply: "basinmap:viewState", run: () => { runs += 1; return { ok: true, state: { schema: 1 } }; } },
        "basinmap:boom": { reply: "basinmap:boomed", run: () => { throw new Error("x"); } },
      },
      capabilities: { viewState: { schema: 1 } },
    });
    const ask = (data: any, opts: any = {}) => listen({ origin: opts.origin ?? origin, source: opts.source ?? parent, data });
    ask({ type: "basinmap:getViewState", version: 1, requestId: "r-1" });
    ask({ type: "basinmap:getViewState", version: 1, requestId: 7 });
    ask({ type: "basinmap:getViewState", version: 1, requestId: "r-2" }, { origin: "https://evil.example" });
    ask({ type: "basinmap:getViewState", version: 1, requestId: "r-3" }, { source: {} });
    ask({ type: "basinmap:getViewState", version: 2, requestId: "r-4" });
    ask({ type: "basinmap:getViewState", version: 1, requestId: "bad id" });
    ask({ type: "basinmap:getViewState", version: 1 });
    ask({ type: "basinmap:boom", version: 1, requestId: "b-1" });
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(runs, 2);
    assert.deepEqual(sent.map((s) => [s.message.type, s.message.requestId]), [["basinmap:viewState", "r-1"], ["basinmap:viewState", 7], ["basinmap:boomed", "b-1"]]);
    assert.ok(sent.every((s) => s.origin === origin));
    assert.deepEqual(sent[2].message.error, { code: "failed", message: "the map could not do this" });
    ask({ type: "basinmap:setOverlay", version: 1, visible: true, fit: false, points: { type: "FeatureCollection", features: [] } });
    const ready = sent.find((s) => s.message.type === "basinmap:overlayReady");
    assert.deepEqual(ready.message.overlay.viewState, { schema: 1 }, "each feature is announced on its own key");
    assert.equal(ready.message.overlay.select, true);
  } finally { delete globals.window; delete globals.ImageData; }
});

test("a command that cancels fits stops a host fit still waiting for the frame's size", async () => {
  const globals = globalThis as any;
  let listen: (event: any) => void = () => {};
  const parent = { postMessage() {} };
  globals.window = { parent, addEventListener(_: string, cb: typeof listen) { listen = cb; } };
  globals.ImageData = SizedImageData;
  const map = fakeMap();
  const box = { clientWidth: 0, clientHeight: 0 };
  let onResize: () => void = () => {};
  map.getContainer = () => box;
  map.once = (ev: string, cb: () => void) => { if (ev === "resize") onResize = cb; };
  const origin = "https://club.example";
  try {
    bindHostOverlay(origin, () => map, () => null, () => null, {
      commands: { "basinmap:restoreViewState": { reply: "basinmap:viewStateRestored", cancelsFit: true, run: () => ({ ok: true }) } },
    });
    listen({ origin, source: parent, data: { type: "basinmap:setOverlay", version: 1, visible: true, fit: true,
      points: { type: "FeatureCollection", features: [pt("a", 10, 20)] } } });
    listen({ origin, source: parent, data: { type: "basinmap:restoreViewState", version: 1, requestId: "x", state: { schema: 1 } } });
    box.clientWidth = 800; box.clientHeight = 500;
    onResize();
    assert.equal(map.fits, 0, "the saved camera is not replaced by the waiting fit");
    await new Promise((r) => setTimeout(r, 10)); // let the reply go out before the window stand-in is removed
  } finally { delete globals.window; delete globals.ImageData; }
});

test("an answer can hand over binary data: moved with the message, not left in its fields", async () => {
  const globals = globalThis as any;
  let listen: (event: any) => void = () => {};
  const sent: any[] = [];
  const parent = { postMessage(message: any, origin: string, transfer: any[]) { sent.push({ message, origin, transfer }); } };
  globals.window = { parent, addEventListener(_: string, cb: typeof listen) { listen = cb; } };
  globals.ImageData = SizedImageData;
  const origin = "https://club.example";
  const bytes = new ArrayBuffer(8);
  try {
    bindHostOverlay(origin, () => fakeMap(), () => null, () => null, {
      commands: { "basinmap:exportImage": { reply: "basinmap:imageExported", run: () => ({ ok: true, mime: "image/png", data: bytes, __transfer: [bytes] }) } },
    });
    listen({ origin, source: parent, data: { type: "basinmap:exportImage", version: 1, requestId: "png-1" } });
    listen({ origin: "https://evil.example", source: parent, data: { type: "basinmap:exportImage", version: 1, requestId: "png-2" } });
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(sent.length, 1);
    assert.equal(sent[0].origin, origin);
    assert.deepEqual(sent[0].transfer, [bytes]);
    assert.equal(sent[0].message.data, bytes);
    assert.equal("__transfer" in sent[0].message, false);
  } finally { delete globals.window; delete globals.ImageData; }
});

test("opt-in overlapping points spread, preserve true coordinates, and still select with normal ids", () => {
  withHost((send, map, sent) => {
    const msg = styledMessage([pt("a", 50, 50, {style:{label:"A"}}), pt("b", 55, 52), pt("other", 100, 50)], {spread: true});
    send(msg);
    map.click(50, 50);
    assert.deepEqual(map.data.features[2].geometry.coordinates, [100, 50]);
    const lines = map.sources.get(HOST_LAYER + "-spread-lines").features;
    assert.equal(lines.length, 2);
    assert.deepEqual(lines.map((line: any) => line.geometry.coordinates[0]), [[50, 50], [55, 52]]);
    assert.equal(map.data.features[0].properties.label, "A");
    assert(!sent.some(s => s.message.type === "basinmap:overlayClick"));
    const [x,y] = map.data.features[1].geometry.coordinates;
    map.click(x,y);
    assert.equal(sent.at(-1).message.id, "b");
    assert.deepEqual(msg.points.features[1].geometry.coordinates, [55,52]);
    const resume = suspendHostPointSpread(map);
    assert.deepEqual(map.data.features[1].geometry.coordinates, [55,52], "export uses true positions");
    assert.equal(map.sources.get(HOST_LAYER + "-spread-lines").features.length, 0);
    resume();
    assert.deepEqual(map.data.features[1].geometry.coordinates, [x,y], "the live spider view is restored");
    const afterPan = suspendHostPointSpread(map);
    map.center = {lng:1,lat:0};
    map.listeners.move[0]();
    afterPan();
    assert.deepEqual(map.data.features[1].geometry.coordinates, [55,52], "panning during export keeps the group collapsed");
    map.click(50,50);
    map.zoom = 5;
    map.listeners.move[0]();
    assert.deepEqual(map.data.features[1].geometry.coordinates, [55,52]);
    assert.equal(map.sources.get(HOST_LAYER + "-spread-lines").features.length, 0);
  });
});

test("a resize while capturing a PNG does not dismiss the live fan-out", () => {
  withHost((send, map) => {
    send(styledMessage([pt("a",50,50),pt("b",55,52)], {spread:true}));
    map.click(50,50);
    const fanned = map.data.features[1].geometry.coordinates;
    assert.notDeepEqual(fanned,[55,52]);
    const resume = suspendHostPointSpread(map);
    assert.deepEqual(map.data.features[1].geometry.coordinates,[55,52],"PNG sees the true coordinate");
    // MapLibre resize(), including setPixelRatio(), sends movement notifications even when the camera is unchanged.
    for (const type of ["movestart","move","resize","moveend"]) {
      for (const handler of map.listeners[type] || []) handler({type});
    }
    resume();
    assert.deepEqual(map.data.features[1].geometry.coordinates,fanned,"live map restores the same fan-out");
    assert.equal(map.sources.get(HOST_LAYER+"-spread-lines").features.length,2);
  });
});

test("large overlapping groups send their stable ids for the host record list", () => {
  withHost((send, map, sent) => {
    const pts = Array.from({length:17}, (_,i) => pt("p-" + i, 50, 50));
    send(styledMessage(pts, {spread:true}));
    map.click(50,50);
    assert.deepEqual(sent.at(-1), {origin:"https://club.example",message:{type:"basinmap:overlayGroup",version:1,ids:pts.map(p=>p.id)}});
    assert.equal(map.sources.get(HOST_LAYER + "-spread-lines").features.length,0);
    send(styledMessage(pts, {spread:true,visible:false}));
    map.click(50,50);
    assert.equal(sent.filter(s => s.message.type === "basinmap:overlayGroup").length,1);
  });
});

test("host point placement is explicit, one-shot and does not mutate or select source points", () => {
  withHost((send,map,sent) => {
    const arm={type:"basinmap:setPointEditMode",version:1,requestId:"place",mode:"add"};
    send(styledMessage([pt("a",10,20)]));
    let basinClicks = 0;
    map.on("click",(event: any) => {
      if (!hostPointEditActive(map) && !event.originalEvent.bmPointEditing) basinClicks++;
    });
    send(arm,{origin:"https://other.example"});
    send(arm,{source:{}});
    assert.equal(hostPointEditActive(map),false);
    send(arm);
    assert.equal(hostPointEditActive(map),true);
    map.click(11,21);
    assert.deepEqual(sent.at(-1).message,{type:"basinmap:pointEditProposed",version:1,requestId:"place",mode:"add",latitude:21,longitude:11});
    assert.deepEqual(map.data.features[0].geometry.coordinates,[10,20]);
    assert.equal(basinClicks,0);
    map.click(11,21);
    assert.equal(basinClicks,1);
    assert.equal(sent.filter(s=>s.message.type==="basinmap:pointEditProposed").length,1);
  });
});

test("moves require a visible target; cancellation and overlay replacement do not propose a move", () => {
  withHost((send,map,sent) => {
    const arm={type:"basinmap:setPointEditMode",version:1,requestId:"move-1",mode:"move",id:"a"};
    send(styledMessage([pt("a",10,20)],{visible:false}));
    send(arm);
    assert.equal(sent.at(-1).message.error,"overlay_unavailable");
    send(styledMessage([pt("a",10,20)]));
    send(arm);
    map.click(15,25);
    assert.deepEqual(sent.at(-1).message,{type:"basinmap:pointEditProposed",version:1,requestId:"move-1",mode:"move",id:"a",longitude:15,latitude:25});
    send({...arm,requestId:"move-2"});
    send({...arm,requestId:"cancel",mode:"off"});
    assert(sent.some(s=>s.message.type==="basinmap:pointEditCancelled"&&s.message.requestId==="move-2"));
    send({...arm,requestId:"move-3"});
    send(styledMessage([pt("b",30,40)]));
    assert.equal(sent.at(-1).message.type,"basinmap:pointEditCancelled");
    assert.equal(sent.at(-1).message.reason,"point_unavailable");
    assert.equal(hostPointEditActive(map),false);
  });
});

test("a fan-out click marks the gesture as a host point's, whatever runs after it", () => {
  withHost((send, map) => {
    send(styledMessage([pt("a", 50, 50), pt("b", 51, 50)], { spread: true }));
    const event: any = { point: { x: 50, y: 50 }, lngLat: { lng: 50, lat: 50 }, originalEvent: {} };
    for (const fn of map.listeners.click || []) fn(event);
    assert.equal(event.originalEvent.bmHostPoint, true, "a basin handler running later must not open the basin");
    const away: any = { point: { x: 90, y: 90 }, lngLat: { lng: 90, lat: 90 }, originalEvent: {} };
    for (const fn of map.listeners.click || []) fn(away);
    assert.notEqual(away.originalEvent.bmHostPoint, true);
  });
});

test("a spread ring stays inside the frame and above the credits", async () => {
  const { hostSpreadPositions, hostFitPadding } = await import("../src/frontend/embed-overlay.ts");
  const view = { clientWidth: 600, clientHeight: 430 };
  const ring = hostSpreadPositions({ x: 300, y: 420 }, 6, view, { top: 0, right: 0, bottom: 30, left: 0 });
  for (const p of ring) assert.ok(p.y + 13 <= 430 - 30, `pin at ${p.y} clears the credits`);
  const corner = hostSpreadPositions({ x: 2, y: 3 }, 6, view);
  for (const p of corner) assert.ok(p.x >= 13 && p.y >= 13, "pins clear the top-left edges");
  const free = hostSpreadPositions({ x: 300, y: 200 }, 6, view, { top: 0, right: 0, bottom: 30, left: 0 });
  assert.equal(Math.round(free[0].x), 300, "a ring with room is not moved");
  const tiny = hostSpreadPositions({ x: 10, y: 10 }, 6, { clientWidth: 80, clientHeight: 80 });
  assert.ok(tiny.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)), "a frame too small for the ring centres it");
  assert.deepEqual(hostFitPadding(view, { top: 0, right: 0, bottom: 30, left: 0 }), { top: 56, bottom: 86, left: 56, right: 56 });
  assert.deepEqual(hostFitPadding({ clientWidth: 200, clientHeight: 160 }), { top: 40, bottom: 40, left: 50, right: 50 }, "never more than a quarter of a small frame");
});

test("piles of points carry the count a click would spread; hidden while spread and in a PNG", async () => {
  const { hostStacks } = await import("../src/frontend/embed-overlay.ts");
  const f = (x: number, y: number) => ({ geometry: { coordinates: [x, y] } });
  const at = (c: number[]) => ({ x: c[0], y: c[1] });
  assert.deepEqual(hostStacks([f(0, 0), f(10, 0), f(20, 0), f(200, 0)], at), [{ coordinates: [0, 0], count: 3 }]);
  assert.deepEqual(hostStacks([f(0, 0), f(100, 0)], at), []);
  withHost((send, map) => {
    const counts = () => map.sources.get(HOST_LAYER + "-stacks").features.map((x: any) => x.properties.count);
    send(styledMessage([pt("a", 50, 50), pt("b", 55, 52), pt("c", 120, 60)], { spread: true }));
    assert.deepEqual(counts(), ["2"]);
    const resume = suspendHostPointSpread(map);
    assert.deepEqual(counts(), [], "no counts in the picture");
    resume();
    assert.deepEqual(counts(), ["2"]);
    map.click(50, 50);
    assert.deepEqual(counts(), [], "none while the pile is spread");
  });
});

// --- 2026-12-24: the same points sent again, fitMode, and points that come before the map ----------------------------

test("the same points again are answered but not drawn or fitted again", () => {
  withHost((send, map, sent) => {
    let writes = 0;
    const get = map.getSource;
    map.getSource = (id: string) => { const s = get(id); return s && { setData(v: any) { writes += 1; s.setData(v); } }; };
    const message = styledMessage([pt("a", 10, 20)], { fit: true });
    send(message);
    const drawn = writes;
    send(message); send(message);
    assert.equal(map.fits, 1);
    assert.equal(writes, drawn);
    assert.equal(sent.filter((s) => s.message.type === "basinmap:overlayReady").length, 3);
    map.center = { lng: 50, lat: 5 }; // the visitor moved: a retry while the frame starts leaves the map there
    send(message);
    assert.equal(map.fits, 1);
    send(styledMessage([pt("a", 10, 20), pt("b", 11, 21)], { fit: true })); // other points: drawn and fitted
    assert.equal(map.fits, 2);
    assert.ok(writes > drawn);
  });
});

test("a fit asked for again later works, and fitMode says it exactly", () => {
  const now = Date.now;
  try {
    withHost((send, map) => {
      const message = styledMessage([pt("a", 10, 20)], { fit: true });
      send(message);
      map.center = { lng: 50, lat: 5 };
      send({ ...message, fitMode: "never" }); assert.equal(map.fits, 1);
      send({ ...message, fitMode: "initial" }); assert.equal(map.fits, 1);
      send({ ...message, fitMode: "sideways" }); assert.equal(map.fits, 1); // unknown: as without it
      send({ ...message, fitMode: "always" }); assert.equal(map.fits, 2);
      map.center = { lng: 60, lat: 5 };
      Date.now = () => now() + 11000;
      send(message); assert.equal(map.fits, 3);
      map.center = { lng: 70, lat: 5 };
      send(styledMessage([pt("c", 1, 2)], { fit: true, fitMode: "initial" })); assert.equal(map.fits, 3);
    });
  } finally { Date.now = now; }
});

test("points sent before the map exists are kept, and say where it should open", async () => {
  const { createPointLayer } = await import("../src/frontend/embed-overlay.ts");
  const globals = globalThis as any;
  const before = globals.ImageData;
  globals.ImageData = SizedImageData;
  try {
    let map: any = null;
    let ready = 0;
    const layer = createPointLayer("t", () => map, () => null, () => null, { ready: () => { ready += 1; } } as any);
    const box = { clientWidth: 800, clientHeight: 500 };
    assert.equal(layer.openingFit(null, box), null);
    layer.set(parseHostOverlay(styledMessage([pt("a", 10, 20), pt("b", 12, 24)], { fit: true })));
    assert.deepEqual(layer.openingFit([9, 19, 13, 22], box)?.bounds, [[9, 19], [13, 24]]);
    assert.equal(layer.openingFit(null, { clientWidth: 0, clientHeight: 0 }), null); // a hidden tab: fitted once it has a size
    map = fakeMap();
    layer.opened();
    layer.attach();
    assert.equal(map.fits, 0); // it opened there
    assert.equal(ready, 1);
    layer.attach();
    assert.equal(ready, 1);
  } finally { globals.ImageData = before; }
});
