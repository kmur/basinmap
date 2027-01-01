import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { flowFeatures, lakeArea, seasonFeatures, seasonFilter, mainMapUrl, topoFeatures, speciesAt, wayOf } from "../src/frontend/lakemap.ts";
import { craterSays, cutSvg, flowSays, liveData, riversOf, seasonHtml, seasonSays, waterHtml, mainMapOf } from "../src/frontend/lakepage.ts";
import { parseView } from "../src/frontend/viewstate.ts";

const read = (f: string) => JSON.parse(readFileSync(new URL(`../src/frontend/data/${f}`, import.meta.url), "utf8"));
const pages = read("lake-pages.json"), docs = new Map<string, any>(pages.lakes.map((l: any) => [l.id, read(`lake-${l.id}.json`)]));
for (const l of pages.lakes) Object.assign(l, docs.get(l.id).about.lake);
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
const lake = (id: string) => pages.lakes.find((l: any) => l.id === id);
  assert.match(flowSays(lake("bl-0006"), docs.get("bl-0006")), /River out: Niagara/);
  assert.match(flowSays(lake("bl-0009"), docs.get("bl-0009")), /No river leaves it/);
  assert.ok(!/basin at the outlet/.test(flowSays(lake("bl-0009"), docs.get("bl-0009"))));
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

test("a seasonal lake is drawn by how long the water stays", () => {
  const s = docs.get("bl-0010").seasons, l = pages.lakes.find((x: any) => x.id === "bl-0010");
  const f = seasonFeatures(s).features;
  assert.equal(f.length, s.months.length + 1);
  assert.deepEqual([f[1].properties.m, f[f.length - 1].properties.m], [1, 12]); // the longest stay lies on top
  assert.deepEqual(seasonFilter(6), [">=", ["coalesce", ["get", "m"], 0], 6]);
  assert.match(seasonSays(s, 12), /^Water all through 2021: about [\d,]+ km²\.$/);
  assert.match(seasonSays(s, 1), /a month or more of 2021/);
  assert.match(seasonHtml(l, s), /not one month after another/);
  assert.deepEqual(seasonFeatures(undefined).features, []);
});

test("rivers in and out link to their basin, lakes to their page", () => {
  const names: any = { 1: "Ruzizi at Bukavu", 2: "Ruzizi River", 3: "Tributary of the Omo near Lodwar", 4: "Lower Semliki", 5: "Lake Kivu, northern shore", 6: "Upper Shire basin near Mwaya", 7: "" };
  const rivers = riversOf([1, 2, 3, 4, 5, 6, 7].map((i): [number, string] => [i, String(i)]), (id) => names[id]);
  assert.deepEqual([...rivers], [["ruzizi", 2], ["semliki", 4]]); // the plain name comes first
  assert.equal(waterHtml("Ruzizi, to Lake Tanganyika", 2, pages), '<a href="/river?basin=2">Ruzizi</a>, to <a href="/lake?id=bl-0001">Lake Tanganyika</a>');
  assert.equal(waterHtml("A stream <b>", undefined, pages), "A stream &lt;b&gt;");
});
