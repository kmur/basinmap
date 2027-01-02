// The simplified map of a browser without WebGL (simplemap.ts), and our own land under tiles that do not come (minimap.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import { landSvg, tileLayers } from "../src/frontend/minimap.ts";
import { bandOf, basinsIn, basinsSvg, basinsWith, boxRing, closeFrame, MOST_OUTLINES, SIMPLE_BANDS, simpleKeyHtml, type SimpleView } from "../src/frontend/simplemap.ts";

const view = (basins: SimpleView["basins"]): SimpleView => ({ box: [-83, 7, -77, 10], places: [], basins, width: 900, height: 700, centre: () => [-80, 9], name: (id) => (id === "1" ? "Chagres & coast" : "") });

test("records of several species are added up basin by basin", () => {
  const doc = { species: { a: [[1, 1900, 5], [2, 1950, 1]], b: [[2, 1990, 9]] } };
  assert.deepEqual(basinsWith(doc, ["a", "b", "none"]), [{ id: "2", records: 10 }, { id: "1", records: 5 }]);
  assert.deepEqual(basinsWith(null, ["a"]), []);
});

test("one country's basins: most records made there, or the middle inside it", async () => {
  const doc = { basin_info: { "1": ["A", "MY"], "2": ["B", "TH"], "3": ["C", "ID"] } };
  const at: Record<string, [number, number]> = { "1": [50, 50], "2": [102, 4], "3": [110, -7] };
  const square = async () => [[[[100, 1], [104, 1], [104, 6], [100, 6], [100, 1]]]] as any;
  const all = ["1", "2", "3"].map((id) => ({ id, records: 4 }));
  assert.deepEqual((await basinsIn(all, doc, ["MY"], (id) => at[id], square)).map((b) => b.id), ["1", "2"]);
  assert.deepEqual(await basinsIn(all, doc, ["BN"], () => null, async () => []), []);
});

test("the frame holds the box and is no larger than its zoom step needs", () => {
  const f = closeFrame([boxRing([-83, 7, -77, 10])], 900, 700), world = closeFrame([boxRing(null)], 1160, 850);
  assert.ok(f.w <= 900 && f.w >= 440);
  assert.ok(world.z >= 1 && world.w < 1160);
  assert.equal(tileLayers(f).length, 2);
});

test("few basins are outlines, many are dots; each leads to its river", () => {
  const f = closeFrame([boxRing([-83, 7, -77, 10])], 900, 700);
  const shapes = new Map([["1", [[[-81, 8], [-80, 8], [-80, 9]]] as any]]);
  const few = basinsSvg(view([{ id: "1", records: 1 }, { id: "9", records: 3 }]), shapes, f);
  assert.match(few, /href="\/river\?basin=1" data-basin="1" aria-label="Chagres &amp; coast: 1 record\. Open its river page\."/);
  assert.equal((few.match(/<path/g) || []).length, 1);
  assert.equal((few.match(/<circle/g) || []).length, 1, "a basin without an outline is a dot");
  const many = basinsSvg(view(Array.from({ length: MOST_OUTLINES + 1 }, (_, i) => ({ id: String(i), records: 4 }))), shapes, f);
  assert.ok(!many.includes("<path"));
});

test("our own land: countries in the frame, with a name where it fits", () => {
  const f = closeFrame([boxRing([-83, 7, -77, 10])], 900, 700);
  const square = "1 " + ["GzN", "?KM??J"].join(""); // one ring, encoded in whole degrees
  const { land, names } = landSvg({ PA: square }, f, () => "Panama");
  assert.equal(typeof land, "string");
  assert.ok((names.match(/<text/g) || []).length <= 1);
});

test("2027-01-01: the basins are colored by their records, and the key names the same bands", () => {
  assert.deepEqual([1, 9, 10, 99, 100, 1000, 50000].map(bandOf), [0, 0, 1, 1, 2, 3, 3]);
  const svg = basinsSvg(view([{ id: "1", records: 5 }, { id: "2", records: 2000 }]), new Map(), closeFrame([boxRing([-83, 7, -77, 10])], 900, 700));
  for (const i of [0, 3]) assert.ok(svg.includes(SIMPLE_BANDS[i].color) && simpleKeyHtml().includes(SIMPLE_BANDS[i].color));
});
