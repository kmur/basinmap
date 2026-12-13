import { test } from "node:test";
import assert from "node:assert/strict";
import { parseWork } from "../src/frontend/figurepanel.ts";

test("work files are read field by field and never carry the image", () => {
  const good = { schema: "basinmap-figure-work/1", image: { name: "fig1.png", w: 1000, h: 800 }, citation: "Smith (2011) Fig. 1",
    pairs: [{ px: 10, py: 20, lon: -12, lat: 8 }, { px: 5000, py: 1, lon: 0, lat: 0 }, { px: 1, py: 1, lon: 0, lat: 95 }],
    ticks: [{ axis: "lat", p: 30, value: 8.5 }, { axis: "x", p: 3, value: 1 }],
    marks: [{ x: 1, y: 2, sp: 2, doubt: true, why: "next to text" }, { x: -5, y: 2, sp: 1 }, { x: 3, y: 3, sp: 44 }],
    names: ["A b", "C d"], precision: "detailed", image_data: "data:image/png;base64,AAAA" };
  const w = parseWork(JSON.stringify(good))!;
  assert.equal(w.pairs.length, 1, "points outside the image or the globe are dropped");
  assert.deepEqual(w.ticks.map((t: any) => t.axis), ["lat", "lon"]);
  assert.equal(w.marks.length, 2);
  assert.equal(w.marks[1].sp, 9, "species numbers are kept to 1-9");
  assert.equal(w.precision, "detailed");
  assert.ok(!("image_data" in w), "nothing but the listed fields");
  assert.equal(parseWork("{}"), null);
  assert.equal(parseWork("not json"), null);
  assert.equal(parseWork(JSON.stringify({ ...good, image: { w: 0, h: 5 } })), null);
  assert.equal(parseWork(JSON.stringify({ ...good, precision: "<script>" }))!.precision, "town");
});

test("work files keep localities read from labels, checked", () => {
  const d = { schema: "basinmap-figure-work/1", image: { name: "f.png", w: 100, h: 100 },
    marks: [{ x: 1, y: 2, sp: 1, label: [5, 0, 40, 8], loc: "Salem Creek" }, { x: 3, y: 3, sp: 1, label: ["a", 1, 2, 3], loc: 7 }] };
  const w = parseWork(JSON.stringify(d))!;
  assert.deepEqual(w.marks[0].label, [5, 0, 40, 8]);
  assert.equal(w.marks[0].loc, "Salem Creek");
  assert.ok(!("label" in w.marks[1]) && !("loc" in w.marks[1]));
});

test("work files keep the figure's wording of names replaced by accepted names", () => {
  const w = parseWork(JSON.stringify({ schema: "basinmap-figure-work/1", image: { name: "f.png", w: 10, h: 10 }, marks: [],
    names: ["Aphyosemion ogoense"], written: ["Roloffia ogoensis", 5] }))!;
  assert.deepEqual(w.written, ["Roloffia ogoensis", "5"]);
  assert.deepEqual(parseWork(JSON.stringify({ schema: "basinmap-figure-work/1", image: { name: "f.png", w: 10, h: 10 }, marks: [], names: [] }))!.written, []);
});
