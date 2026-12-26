import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { basinsCsv, basinsOfSet, defaultSet, judgeBasins, leftText, profileFrom } from "../src/frontend/profilesets.ts";

const data = (n: string) => JSON.parse(readFileSync(new URL(`../src/frontend/data/${n}.json`, import.meta.url), "utf8"));
const [six, seven, lite] = [data("basin-env-6"), data("basin-env-7"), data("species-lite")];
const env = new Map<string, any[]>([...Object.entries(six.basins), ...Object.entries(seven.basins)] as any);
const lists = { 6: { ...data("nativity-6"), countries: data("nativity-countries-6") }, 7: { ...data("nativity-7"), countries: data("nativity-countries-7") } } as any;
const tetra = { key: "4CPDX", name: "Paracheirodon axelrodi", family: "Acestrorhamphidae", map: "characiformes", bbox: [-73.8775, -17.6158, -54.7442, 7.3136] };
const rows = [["6060120030", 1972, 6, 0], ["6060215520", 1972, 9, 0], ["6060218070", 1972, 44, 0], ["7060712470", 1978, 1, 0], ["7060114060", 2011, 2, 0]];
const info = { "6060120030": ["", "CO"], "6060215520": ["", "BR"], "6060218070": ["", "BR"], "7060712470": ["", "US"], "7060114060": ["", "CA"] };

test("the cardinal tetra's jars from Canada and the United States are left out, and say why", () => {
  const uses = judgeBasins(tetra, rows, info, env, lite, lists);
  assert.equal(defaultSet(uses), "native");
  assert.deepEqual(basinsOfSet(uses, "native").map((b) => b.id), ["6060120030", "6060215520", "6060218070"]);
  assert.deepEqual(basinsOfSet(uses, "checked").length, 3);
  for (const b of uses.slice(3)) { assert.equal(b.label, "Uncertain record"); assert.ok(b.why.length > 20); }
  assert.equal(leftText(uses, "native"), "2 with uncertain records only");
  const all = profileFrom(basinsOfSet(uses, "all"), env, six.columns), own = profileFrom(basinsOfSet(uses, "native"), env, six.columns);
  assert.ok(all.v.air_temp_c[0] < 0, "every published record: Canadian cold");
  assert.ok(own.v.air_temp_c[0] > 20);
  assert.deepEqual([all.n, own.n, own.m!.t.length], [5, 3, 12]);
  const csv = basinsCsv(tetra.name, uses, "native", env, six.columns, (id) => `River ${id}`).split("\n");
  assert.equal(csv.length, 1 + 5 + 2);
  assert.match(csv[4], /^Paracheirodon axelrodi,7060712470,River 7060712470,US,1,1978,no,Uncertain record,/);
});

test("without the files that judge, a record outside the area of the others still does not count; a stated introduction does", () => {
  const uses = judgeBasins(tetra, [...rows.slice(0, 4), ["7060114060", 2011, 9, 9]], info, env, null, {});
  assert.deepEqual(uses.map((b) => [b.passes, b.native]), [[true, true], [true, true], [true, true], [false, false], [true, false]]);
  assert.equal(leftText(uses, "native"), "1 with uncertain records only, 1 where it was introduced");
});

test("few native basins on record: those that pass the checks; nothing passes: all", () => {
  const use = (native: boolean, passes = true) => ({ native, passes }) as any;
  assert.equal(defaultSet([use(true), use(false), use(false)]), "checked");
  assert.equal(defaultSet([use(true), use(false, false)]), "native");
  assert.equal(defaultSet([use(false, false)]), "all");
});

test("ranges as the pipeline works them out", () => {
  const e = new Map<string, any[]>([1, 2, 3, 4, 5].map((n) => [`100000${n}`, ["1", 0, 0, n * 10]]));
  const uses = [1, 2, 3, 4, 5].map((n) => ({ id: `100000${n}`, records: n === 5 ? 20 : 1 }) as any);
  assert.deepEqual(profileFrom(uses, e, ["pfaf_id", "lon", "lat", "x"]), { n: 5, v: { x: [10, 14, 20, 30, 40, 46, 50, 50] } });
});
