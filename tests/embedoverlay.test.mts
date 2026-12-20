import { test } from "node:test";
import assert from "node:assert/strict";
import { bindHostOverlay, hostDiamondColour, hostFitBounds, parseHostOverlay, parsePointsFile, pointsFileHost } from "../src/frontend/embed-overlay.ts";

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
    hasImage: () => true, addImage() {}, getLayer: () => true, addLayer() {}, setLayoutProperty() {}, on() {},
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
