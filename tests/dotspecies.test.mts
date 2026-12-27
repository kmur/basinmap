import assert from "node:assert/strict";
import { test } from "node:test";
import { cellOfDot, speciesInCell, spotRange } from "../src/frontend/dotspecies.ts";
import { autoDotMode } from "../src/frontend/dotcolor.ts";

// a small vector tile: one layer of points
const varint = (n: number): number[] => (n < 128 ? [n] : [(n & 127) | 128, ...varint(Math.floor(n / 128))]);
const field = (no: number, bytes: number[]) => [...varint(no * 8 + 2), ...varint(bytes.length), ...bytes];
const text = (s: string) => [...new TextEncoder().encode(s)];
function tile(name: string, pts: { x: number; y: number; key: string; count: number }[]): Uint8Array {
  const out = [...field(1, text(name)), ...field(3, text("speciesKey")), ...field(3, text("count"))];
  pts.forEach((p, i) => out.push(...field(2, [...field(2, [0, i * 2, 1, i * 2 + 1]), 0x18, 1, ...field(4, [9, ...varint(p.x * 2), ...varint(p.y * 2)])])));
  for (const p of pts) out.push(...field(4, field(1, text(p.key))), ...field(4, [0x28, ...varint(p.count)]));
  out.push(0x28, ...varint(4096), 0x78, 2);
  return new Uint8Array(field(3, out));
}

test("a dot by genus is one cell of the species dots one zoom further in", () => {
  const c = cellOfDot(-80.9, 25.7, 5, "group", 8);
  assert.equal(c.z, 6);
  assert.ok(Math.abs(c.x1 - c.x0 - 1 / 16) < 1e-9 && Math.abs(c.y1 - c.y0 - 1 / 16) < 1e-9);
  const u = (-80.9 / 360 + 0.5) * 64 - c.x;
  assert.ok(u >= c.x0 && u < c.x1);
});

test("a plain dot reads two zooms further in; at the last overview zoom the wider cell around it", () => {
  assert.equal(cellOfDot(10, 5, 3, "count", 8).z, 5);
  const c = cellOfDot(10, 5, 8, "group", 8);
  assert.equal(c.z, 8);
  assert.ok(Math.abs(c.x1 - c.x0 - 1 / 16) < 1e-9);
  const u = (10 / 360 + 0.5) * 256 - c.x;
  assert.ok(u >= c.x0 && u < c.x1);
});

test("only the species of the clicked cell are counted", () => {
  const cell = { z: 6, x: 0, y: 0, x0: 0.25, y0: 0.25, x1: 0.3125, y1: 0.3125 };
  const t = tile("species_bins", [{ x: 1030, y: 1100, key: "A", count: 3 }, { x: 1200, y: 1270, key: "A", count: 2 }, { x: 1100, y: 1100, key: "B", count: 1 }, { x: 1400, y: 1100, key: "C", count: 9 }]);
  assert.deepEqual([...speciesInCell(t, cell, "species_bins", () => true)], [["A", 5], ["B", 1]]);
  assert.deepEqual([...speciesInCell(t, cell, "species_bins", (p) => p.speciesKey !== "A")], [["B", 1]]);
  assert.equal(speciesInCell(null, cell, "species_bins", () => true).size, 0);
  assert.equal(speciesInCell(t, cell, "other", () => true).size, 0);
});

test("the spot asked of GBIF is about a tile pixel", () => {
  const r = spotRange(-80.9, 25.7, 14);
  const [w, e] = r.lon.split(",").map(Number);
  assert.ok(e > w && e - w < 0.0001);
});

test("the automatic view goes from families to genera to species", () => {
  assert.deepEqual([2, 5, 6.9, 7, 12].map((z) => autoDotMode(z, "family", true)), ["family", "genus", "genus", "species", "species"]);
  assert.deepEqual([2, 6, 8].map((z) => autoDotMode(z, "genus", true)), ["genus", "genus", "species"]);
  assert.deepEqual([2, 6, 8].map((z) => autoDotMode(z, "one", true)), ["one", "one", "species"]);
  assert.equal(autoDotMode(9, "one", false), "one");
});

test("a zoom resting on a border keeps its colours", () => {
  assert.equal(autoDotMode(6.9, "family", true, "species"), "species");
  assert.equal(autoDotMode(7.1, "family", true, "genus"), "genus");
  assert.equal(autoDotMode(7.3, "family", true, "genus"), "species");
  assert.equal(autoDotMode(6.7, "family", true, "species"), "genus");
  assert.equal(autoDotMode(2, "family", true, "species"), "family");
});
