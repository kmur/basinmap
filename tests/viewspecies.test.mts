// 2026-12-13: species in the basins on screen (src/frontend/viewspecies.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
import { basinsInBounds, gridOver, joinBasins, speciesInBasins, viewSpeciesCsv } from "../src/frontend/viewspecies.ts";

const pts: [string, number, number][] = [["1", 10, 0], ["2", 12, 1], ["3", 40, 0], ["4", 179, 5], ["5", -179, 5], ["6", 10, 60]];

test("basins whose centre is in view, including across the antimeridian and wider than the world", () => {
  assert.deepEqual([...basinsInBounds(pts, { west: 5, south: -5, east: 15, north: 5 })].sort(), ["1", "2"]);
  assert.deepEqual([...basinsInBounds(pts, { west: 170, south: 0, east: 190, north: 10 })].sort(), ["4", "5"]);
  assert.equal(basinsInBounds(pts, { west: -300, south: -90, east: 300, north: 90 }).size, 6);
  assert.equal(basinsInBounds(pts, { west: 5, south: -5, east: 15, north: 5 }).has("6"), false, "latitude counts");
});

test("species with records in those basins, most records first; CSV quotes names", () => {
  const species = { A: [["1", 2000, 5, 0], ["3", 2001, 9, 0]], B: [["2", 1999, 7, 0], ["1", 1999, 1, 0]], C: [["6", 1990, 2, 0]] };
  const list = speciesInBasins(species, new Set(["1", "2"]));
  assert.deepEqual(list, [{ key: "B", basins: 2, records: 8 }, { key: "A", basins: 1, records: 5 }]);
  assert.deepEqual(speciesInBasins(species, new Set()), []);
  const csv = viewSpeciesCsv(list, (k) => ({ name: k === "B" ? 'Name, "x"' : "A a", authorship: k === "B" ? "(Smith, 1900)" : "", family: "F", iucn: "LC" }), "head");
  assert.match(csv, /^# head\nspecies_key,scientific_name/);
  assert.match(csv, /B,"Name, ""x""","\(Smith, 1900\)",F,LC,2,8/); // 2026-12-14: authority column
  assert.match(csv, /\nA,A a,,F,LC,1,5/);
});

test("a view inside one basin is covered by a grid; basins over every map are joined (2026-12-25)", () => {
  const g = gridOver({ west: 179, south: 0, east: 181, north: 1 }, 3);
  assert.equal(g.length, 9);
  assert.ok(g.every(([x]) => x >= -180 && x <= 180));
  const s = (key: string, count: number) => ({ key, name: `N ${key}`, family: "F", iucn: "LC", count, map: "m" });
  const j = joinBasins([[s("1", 5), s("2", 1)], [s("1", 2)]]);
  assert.deepEqual(j.list, [{ key: "1", basins: 2, records: 7 }, { key: "2", basins: 1, records: 1 }]);
  assert.equal(j.rows.get("2").name, "N 2");
});

test("the everyday name goes with a species, on screen and in the CSV", () => {
  const { list, rows } = joinBasins([[{ key: "A", name: "Morone saxatilis", common: "striped bass", family: "Moronidae", iucn: "LC", count: 3, map: "m" }]]);
  assert.equal(rows.get("A").common, "striped bass");
  const csv = viewSpeciesCsv(list, (k) => rows.get(k), "t").split("\n");
  assert.match(csv[1], /,common_name$/);
  assert.match(csv[2], /,3,striped bass$/);
});
