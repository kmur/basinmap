// 2027-01-01: the shore in place of river basins for a fish of one lake
import { test } from "node:test";
import assert from "node:assert/strict";
import { nearestStretch, shoreFeatures, shoreRecords, toShore, type LakeShore } from "../src/frontend/lakeshore.ts";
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
