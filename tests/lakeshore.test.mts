// 2027-01-01: the shore in place of river basins for a fish of one lake
import { test } from "node:test";
import assert from "node:assert/strict";
import { lakeOf, lakeShape, lakeUnits, nearestStretch, shoreFeatures, shoreRecords, toShore, type LakeShore } from "../src/frontend/lakeshore.ts";
import { groupAreas, type Area } from "../src/frontend/unmapped.ts";
import { existsSync, readFileSync, readdirSync } from "node:fs";

const lake: LakeShore = { id: "bl-0001", name: "Lake Test", countries: ["TZ", "CD"], label: "tangan[iy]+ka", outline: [[[1.4, 1.4], [1.6, 1.4], [1.6, 1.6], [1.4, 1.6]], [[1, 1], [2, 1], [2, 2], [1, 2]]],
  lines: [[[1, 1], [2, 1]], [[2, 1], [2, 2]], [[2, 2], [1, 2], [1, 1]]], species: { A: { shore: [[0, 4]], off: 1 }, B: { shore: [[0, 4], [1, 2]], off: 3, vague: 1, open: "a source" } } };
const area = (o: Partial<Area>): Area => ({ tier: "basin", ids: ["9"], code: "TZ", label: "x", how: "Said.", ...o });

test("a place on a label goes to the stretch of shore beside it, anything wider to the lake", () => {
  assert.equal(nearestStretch(lake.lines, [1.5, 0.95]), 0);
  assert.equal(nearestStretch(lake.lines, [1.5, 0.5]), -1);
  assert.deepEqual(toShore(area({ at: [2.05, 1.5] }), lake, lake.species.A)?.ids, ["bl-0001 1"]);
  assert.equal(toShore(area({ at: [5, 5] }), lake, lake.species.A)?.tier, "lake");
  assert.equal(toShore(area({}), lake, lake.species.A)?.tier, "lake");
  assert.equal(toShore(area({ tier: "country" }), lake, lake.species.A)?.tier, "lake");
  assert.equal(toShore(area({ tier: "country", code: "BR" }), lake, lake.species.A)?.tier, "country");
  assert.equal(toShore(area({ tier: "country", code: "CG" }), lake, lake.species.A, "Kalungwe, lac Tanganika")?.tier, "lake");
  assert.equal(toShore(area({ at: [2.05, 1.5] }), lake, lake.species.B)?.tier, "lake", "no shore for a fish of open water");
});

test("records by stretch, from coordinates and labels together", () => {
  const p = (n: number) => Array(n).fill({ key: "1" }) as any[];
  const groups = groupAreas([{ area: toShore(area({ at: [1.5, 1] }), lake, lake.species.A), list: p(3) }, { area: toShore(area({ tier: "state" }), lake, lake.species.A), list: p(5) }, { area: toShore(area({ tier: "country", code: "CD" }), lake, lake.species.A), list: p(2) }]);
  assert.deepEqual(groups.map((g) => [g.area.tier, g.records]), [["shore", 3], ["lake", 7]]);
  const a = shoreRecords(lake, lake.species.A, groups), b = shoreRecords(lake, lake.species.B, []);
  assert.deepEqual([[...a.stretches], a.whole, a.rest], [[[0, 7]], 0, 7]);
  assert.deepEqual([[...b.stretches], b.whole], [[], 10]);
  assert.deepEqual(shoreFeatures(lake, a).features.map((f: any) => [f.geometry.type, f.properties.shade]), [["LineString", 2]]);
  assert.deepEqual(shoreFeatures(lake, shoreRecords(lake, { shore: [], off: 6 }, [])).features.map((f: any) => f.properties.whole), [0], "only an outline");
  const whole = shoreFeatures(lake, b).features;
  assert.equal(whole.length, 1);
  assert.equal(whole[0].geometry.coordinates[0][0].length, 5, "the lake first, then its island");
  assert.deepEqual(whole[0].geometry.coordinates[0][0][0], [1, 1]);
});

test("the files of the shores fit together", () => {
  const dir = new URL("../src/frontend/data/", import.meta.url), read = (f: string) => JSON.parse(readFileSync(new URL(f, dir), "utf8"));
  const home = read("lake-fishes.json").species as Record<string, string>, files = readdirSync(dir).filter((f) => f.startsWith("lake-shore-"));
  let n = 0;
  for (const f of files) {
    const d = read(f);
    assert.ok(existsSync(new URL(`lake-${d.id}.json`, dir)));
    for (const [k, s] of Object.entries(d.species) as [string, any][]) { n++; assert.equal(home[k], d.id); for (const [i, c] of s.shore) assert.ok(d.lines[i] && c > 0); }
  }
  assert.equal(n, Object.keys(home).length);
  assert.ok(n > 700);
});

test("on the map of a genus: the shore in place of the basins at the lake, other basins only where it was introduced", () => {
  const at = { ...lake, basins: [7], species: { ...lake.species, C: { shore: [], off: 2 } } };
  const ids = (key: string, rows: any[][]) => lakeUnits(key, rows, at);
  assert.deepEqual(ids("A", [["7", 1950, 5], ["8", 1960, 1]]), { units: [["bl-0001 0", 4]], left: 1 }); // a single record elsewhere
  assert.deepEqual(ids("A", [["7", 1950, 5], ["8", 1960, 1, 1]]).units, [["bl-0001 0", 4], ["8", 1]]); // introduced there
  assert.deepEqual(ids("A", [["7", 1950, 5], ["8", 1960, 30]]).units, [["bl-0001 0", 4], ["8", 30]]);
  assert.deepEqual(ids("B", [["7", 1950, 9]]).units, [["bl-0001 open", 10]]);
  assert.deepEqual(ids("C", [["7", 1950, 2]]).units, [["bl-0001 edge", 2]]);
  assert.deepEqual(ids("A", [["7", 1950, 50]]).units, [["bl-0001 0", 4]]); // never the land around the lake
  assert.deepEqual(ids("Z", [["7", 1950, 5]]), { units: [["7", 5]], left: 0 });
  assert.deepEqual([lakeOf("bl-0001 12"), lakeOf("1060000010")], ["bl-0001", ""]);
  assert.deepEqual([lakeShape(at, "bl-0001 1").rings.length, lakeShape(at, "bl-0001 open").kind], [1, "open"]);
});

test("every shore file says which basins are at its lake", () => {
  const dir = new URL("../src/frontend/data/", import.meta.url);
  for (const f of readdirSync(dir).filter((n) => n.startsWith("lake-shore-bl-"))) assert.ok(JSON.parse(readFileSync(new URL(f, dir), "utf8")).basins.length, f);
});

test("which fishes count as living only in a lake: Ken's examples, and river fishes that lists give to a lake", () => {
  const dir = new URL("../src/frontend/data/", import.meta.url), read = (f: string) => JSON.parse(readFileSync(new URL(f, dir), "utf8"));
  const home = read("lake-fishes.json").species, genera = read("genera.json").genera;
  const land = (genus: string) => genera[genus].s.filter((s: any) => s[3] && !home[s[0]]).map((s: any) => s[1]);
  assert.deepEqual(land("Neolamprologus"), ["Neolamprologus devosi"]); // the lower Malagarasi River
  for (const g of ["Maylandia", "Labidochromis", "Mylochromis", "Placidochromis"]) assert.deepEqual(land(g), [], g);
  const key = (name: string) => genera[name.split(" ")[0]].s.find((s: any) => s[1] === name)[0];
  for (const n of ["Serranochromis robustus", "Mastacembelus shiranus", "Chiloglanis kalambo"]) assert.equal(home[key(n)], undefined, n);
});
