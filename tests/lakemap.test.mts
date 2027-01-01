import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { flowFeatures, lakeArea, mainMapUrl, topoFeatures, speciesAt, wayOf } from "../src/frontend/lakemap.ts";
import { craterSays, cutSvg, flowSays, liveData, mainMapOf } from "../src/frontend/lakepage.ts";
import { parseView } from "../src/frontend/viewstate.ts";

const read = (f: string) => JSON.parse(readFileSync(new URL(`../src/frontend/data/${f}`, import.meta.url), "utf8"));
const pages = read("lake-pages.json"), docs = new Map<string, any>(pages.lakes.map((l: any) => [l.id, read(`lake-${l.id}.json`)]));
const malawi = pages.lakes.find((l: any) => l.id === "bl-0002");

test("islands are holes in the lake, and the basins carry which way the water runs", () => {
  const rings = lakeArea(docs.get("bl-0003").outline).geometry.coordinates;
  assert.ok(rings[0].length > 1);
  assert.deepEqual(flowFeatures(docs.get("bl-0002").flow).features.map((f: any) => f.properties.way), ["in", "out"]);
  assert.deepEqual(flowFeatures(docs.get("bl-0004").flow).features.map((f: any) => f.properties.way), ["out"]); // a crater: its own land is too small
  assert.deepEqual(flowFeatures(undefined).features, []);
  const flow = docs.get("bl-0002").flow;
  assert.equal(wayOf(String(flow.way[0][0]), flow), "out");
  assert.equal(wayOf("1", flow), "in");
});

test("the main map opens on the lake, on a map it has, with rivers and lakes on", () => {
  for (const l of pages.lakes) {
    const v = parseView(new URL(mainMapUrl(l, mainMapOf(docs.get(l.id))), "https://x.org").search) as any;
    assert.equal(v.lake, l.id);
    assert.deepEqual(v.show, ["rivers", "lakes"]);
    assert.ok(v.camera.lng > l.box[0] && v.camera.lng < l.box[2] && v.camera.lat > l.box[1] && v.camera.lat < l.box[3], l.id);
  }
  assert.equal(mainMapOf(docs.get("bl-0002")), "cichlidae");
  assert.match(mainMapUrl(malawi, "cichlidae", "Lethrinops lethrinus"), /taxon=species:Lethrinops%20lethrinus/);
});

test("a place lists its species, and the map draws what the page shows", () => {
  assert.deepEqual([...speciesAt([{ p: [0, 2] }, {}, { p: [2] }])], [[0, [0]], [2, [0, 2]]]);
  const d = liveData(docs.get("bl-0002"), { mode: "shore", one: -1, shoals: true } as any);
  assert.ok(d.shore.features.length > 100 && !d.dots.features.length);
  assert.equal(liveData(docs.get("bl-0003"), { mode: "dots", one: -1, shoals: true } as any).shoals.features.some((f: any) => f.geometry.type === "Point"), true);
  assert.match(flowSays(pages.lakes.find((l: any) => l.id === "bl-0006"), docs.get("bl-0006")), /upper Great Lakes/);
});

test("a crater lake shows its edge and heights instead of rivers in and out", () => {
  for (const l of pages.lakes) assert.equal(Boolean(docs.get(l.id).topo), l.catchment === "crater", l.id);
  const l = pages.lakes.find((x: any) => x.id === "bl-0005"), t = docs.get("bl-0005").topo;
  assert.ok(t.level < t.low && t.low < t.high);
  const f = topoFeatures(t).features;
  assert.equal(f.filter((x: any) => x.properties.rim).length, 1);
  assert.ok(f.some((x: any) => x.properties.big));
  assert.match(craterSays(l, t), /^Only rain that falls inside the red line can reach the lake: [\d.]+ km² of slopes beside 4\.1 km² of water/);
  assert.match(cutSvg(l, t), /cut from west to east/);
  assert.match(mainMapUrl(l, "cichlidae", "", t), /lake=bl-0005&relief=hs&v=/);
});
