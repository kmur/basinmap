// 2027-01-02 (Ken's third round): what must hold for the generated files, checked on the files themselves before each release.
// A failure here stops the release. What a person should look at, but may be right, is printed as a note (t.diagnostic).
// The other parts: lakes (invariants.test.mts), basins counted (basinnumbers), published maps (publicmaps), fossils, names,
// rounded places (ties). Which file answers for which rule: AGENTS.md, "Round 3".
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { NEAREST_ABOUT, SENSITIVE_ABOUT, isBlurred } from "../src/frontend/sensitive.ts";

const at = (f: string) => new URL(`../src/frontend/data/${f}`, import.meta.url), read = (f: string): any => JSON.parse(readFileSync(at(f), "utf8"));
const release = new Map<string, string>(read("basin-maps.json").maps.map((m: string[]) => [m[0], m[1]] as [string, string]));
const genera: Record<string, any> = read("genera.json").genera, lite: Record<string, any[]> = read("species-lite.json").species;

test("files made from the maps were made from the same releases", () => {
  const listed = (maps: any): [string, string][] => (Array.isArray(maps) ? maps.map((m: any[]) => [m[0], m[1]] as [string, string]) : Object.entries(maps).map(([id, v]: [string, any]) => [id, Array.isArray(v) ? v[0] : v] as [string, string]));
  for (const f of ["basin-richness.json", "coverage.json", "far-basins.json", "genus-countries.json", "guessed-places.json", "map-views.json", "place-counts.json"])
    assert.deepEqual(listed(read(f).maps).filter(([id, v]) => release.has(id) && release.get(id) !== v).map(([id, v]) => `${f}: ${id} ${v}, now ${release.get(id)}`), []);
});

test("one row for each animal, on a map that exists", (t) => {
  const keys = new Map<string, string>(), twice: string[] = [];
  for (const [genus, g] of Object.entries(genera)) {
    const names = new Set<string>();
    for (const [key, name, , records, , map] of g.s || []) {
      if (keys.has(key)) twice.push(`${key}: ${keys.get(key)} and ${name}`);
      keys.set(key, name);
      assert.ok(!names.has(name), `${genus}: ${name} twice`); names.add(name);
      assert.ok(name.replace(/^×\s*/, "").startsWith(`${genus} `) || / [x×] /.test(name), `${name} under ${genus}`);
      assert.ok(release.has(map), `${name}: no map ${map}`); assert.ok(Number.isInteger(records) && records >= 0, name);
    }
  }
  assert.deepEqual(twice, []);
  t.diagnostic(`${keys.size} species in ${Object.keys(genera).length} genera`);
});

test("lists of introduced animals say no more than their source", () => {
  // a list of islands, or of Alaska, is marked and is never read as the whole country (riverlife.ts, far_records.py)
  for (const [key, v] of Object.entries(lite)) for (const code of String(v[1] || "").split(" ").filter(Boolean)) assert.match(code, /^[A-Z]{2}(@(199|8))?[!~?]?$|^[A-Z]{2}[!~?]?(@(199|8))?$/, `${key}: ${code}`);
});

test("what is said of protected animals is what is done", () => {
  for (const text of [NEAREST_ABOUT, SENSITIVE_ABOUT]) assert.doesNotMatch(text, /nothing is hidden|all (records|places) are shown|exact places of every/i);
  assert.match(NEAREST_ABOUT, /leave out the places of threatened and traded species/); assert.match(SENSITIVE_ABOUT, /whose places we round or leave out/);
  assert.ok(isBlurred("Trichechus inunguis"));
});

test("names shared by two families, for a person to look at", (t) => {
  const by = new Map<string, Set<string>>();
  for (const g of Object.values(genera)) for (const s of g.s || []) if (s[2] && g.f?.length) by.set(s[2].toLowerCase(), (by.get(s[2].toLowerCase()) || new Set()).add(g.f[0]));
  const shared = [...by].filter(([, f]) => f.size > 1).map(([n]) => n);
  t.diagnostic(`${shared.length} everyday names stand for animals of two or more families: ${shared.slice(0, 12).join(", ")}…`);
  assert.ok(shared.length < 60, "many more than the 32 read on January 2, 2027: a join by name may have gone wrong");
});
