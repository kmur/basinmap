// Fossils are on no map, in no basin and in no number; species that died out in our time stay. The page's lists and the build's are one.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FOSSIL_GENERA, FOSSIL_KEYS, FOSSIL_SPECIES, fossilReport, isFossil } from "../src/frontend/fossils.ts";
import { basinsWithout, mapsWithout, rowsWithout } from "../src/frontend/guessedplaces.ts";

test("the page's lists are the build's", () => {
  const py = readFileSync(new URL("../data-pipeline/exclusions.py", import.meta.url), "utf8"), of = (name: string) => [...py.match(new RegExp(`^${name} = \\{(.*)\\}`, "m"))![1].matchAll(/"([^"]+)"/g)].map((m) => m[1]).sort();
  assert.deepEqual(of("FOSSIL_GENERA"), [...FOSSIL_GENERA].sort()); assert.deepEqual(of("FOSSIL_SPECIES"), [...FOSSIL_SPECIES].sort());
  for (const name of Object.values(FOSSIL_KEYS)) assert.ok(isFossil(name), name);
  assert.deepEqual(JSON.parse(py.match(/^FOSSIL_KEYS = (\{.*\})$/m)![1]), FOSSIL_KEYS);
});

test("their records leave every list and number, living relatives and species lost in our time keep theirs", () => {
  const row = (key: string, name: string) => ({ key, name, occurrence_count: 4, basin_count: 2, bbox: [0, 0, 1, 1], first_year: 1990, last_year: 1990 });
  const rows = rowsWithout([row("QX67P", "Melanosuchus latrubessei"), row("A1", "Melanosuchus niger"), row("B2", "Lipotes vexillifer")], "crocodilians", "v1", null);
  assert.deepEqual(rows.map((r) => [r.occurrence_count, r.basin_count, r.fossil_records]), [[0, 0, 4], [4, 2, undefined], [4, 2, undefined]]);
  assert.deepEqual(Object.keys(basinsWithout({ species: { QX67P: [["6", 0, 1]], A1: [["6", 0, 1]] } }, "crocodilians", "v1", null).species), ["A1"]);
  const maps = mapsWithout({ maps: [{ id: "crocodilians", version: "v1" }], species: { QX67P: ["Melanosuchus latrubessei", [[0, 1, 1]]], A1: ["Melanosuchus niger", [[0, 1, 1]]] } }, null);
  assert.deepEqual([maps.species.QX67P[1], maps.species.A1[1]], [[], [[0, 1, 1]]]);
  assert.match(fossilReport(1), /one record/);
});

test("no generated file of living animals holds one", () => {
  const read = (f: string) => JSON.parse(readFileSync(new URL(`../src/frontend/data/${f}.json`, import.meta.url), "utf8"));
  for (const g of Object.values(read("genera").genera) as any[]) for (const s of g.s || []) assert.ok(!FOSSIL_KEYS[s[0]] && !isFossil(s[1]), s[1]);
  for (const f of ["first-specimens", "species-lite"]) { const d = read(f).species; for (const k of Object.keys(FOSSIL_KEYS)) assert.ok(!d[k]?.[0], `${f}: ${FOSSIL_KEYS[k]}`); }
});
