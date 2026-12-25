import { test } from "node:test";
import assert from "node:assert/strict";
import { spreadBasins, spreadByDecade, spreadColor, spreadExpression, spreadOutline, spreadRange, spreadStats, SPREAD_BANDS } from "../src/frontend/spread.ts";

const doc = { species: {
  A: [["7060000001", 1885, 3, 0], ["7060000002", 2015, 1, 1], ["7060000003", 0, 2, 0]],
  B: [["7060000002", 1999, 4, 0], ["bad", 1990, 1, 0]],
} };

test("merge the selection: earliest year and summed records per basin", () => {
  const b = spreadBasins(doc, ["A", "B", "missing"]);
  assert.deepEqual(b.map((x) => [x.id, x.first, x.records, x.introduced]),
    [["7060000001", 1885, 3, 0], ["7060000002", 1999, 5, 1], ["7060000003", 0, 2, 0]]);
  assert.deepEqual(spreadBasins(null, ["A"]), []);
});

test("colours, range, stats and decades", () => {
  assert.equal(spreadColor(1885), SPREAD_BANDS.colors[0]);
  assert.equal(spreadColor(1999), SPREAD_BANDS.colors[3]);
  assert.equal(spreadColor(2024), SPREAD_BANDS.colors[6]);
  const b = spreadBasins(doc, ["A", "B"]);
  assert.deepEqual(spreadRange(b), [1885, 1999]);
  assert.deepEqual(spreadStats(b, 1950), { shown: 1, total: 3, dated: 2, introduced: 1 });
  assert.deepEqual(spreadStats(b, 0).shown, 3);
  assert.deepEqual(spreadByDecade(b), [{ decade: 1880, basins: 1 }, { decade: 1990, basins: 1 }]);
});

test("map expression: reached basins only when playing a year", () => {
  const b = spreadBasins(doc, ["A", "B"]);
  const all = spreadExpression(b, 0);
  assert.equal(all[0], "match");
  assert.equal(all.length, 3 + 3 * 2);
  const early = spreadExpression(b, 1900);
  assert.deepEqual(early.slice(2, 4), ["7060000001", SPREAD_BANDS.colors[0]]);
  assert.equal(early.length, 5);
  assert.equal(spreadExpression([], 0), "rgba(0,0,0,0)");
});

test("outlines: from afar only reached basins have one, in their colour", () => {
  const b = spreadBasins(doc, ["A", "B"]);
  const o = spreadOutline(b, 1900, "#0b2538");
  assert.deepEqual(o.color.slice(3), [3, spreadExpression(b, 1900), 4.5, "#0b2538"]);
  assert.equal(spreadOutline([], 0, "#000").color[4], "rgba(0,0,0,0)");
});
