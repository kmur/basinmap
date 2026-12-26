import test from "node:test";
import assert from "node:assert/strict";
import { repairsCsv, repairsOf } from "../src/frontend/repairs.ts";
import type { Person, Rec } from "../src/frontend/collectors.ts";

const rec = (more: Partial<Rec>): Rec => ({ s: "A b", c: "CM", m: "RMCA", ...more });
const person = (records: Rec[]): Person => ({ id: "x", name: "X", short: "X", years: "", bio: "", sources: [], after: [], named: [], records });

test("a point is suggested only from the same words in the same country, and never from a stand-in", () => {
  const at = rec({ g: 1, p: "Porto Novo", xy: [2.617, 6.483], y: 1960 });
  const rows = [at, rec({ g: 2, p: "porto-novo", y: 1960 }), rec({ g: 3, p: "Porto Novo", c: "CV", y: 1960 }), rec({ p: "Azaguie", xy: [-5, 0], y: 1960 }), rec({ p: "Azaguie", y: 1960 })];
  const r = repairsOf(person(rows));
  assert.deepEqual(r.gaps.point, [rows[1], rows[2], rows[4]]);
  assert.deepEqual(rows.map((x) => r.hints.get(x)?.xy), [undefined, [2.617, 6.483], undefined, undefined, undefined]);
  assert.deepEqual(r.gaps.round, [rows[3]]);
  const two = [at, rec({ p: "Porto Novo", xy: [3.5, 6.483] }), rec({ p: "Porto Novo" })];
  assert.equal(repairsOf(person(two)).hints.get(two[2])?.xy, undefined, "two places of one name");
});

test("withheld places are left out altogether, aquarium fish of all but the doubles", () => {
  const r = repairsOf(person([rec({ x: 1, p: "Secret" }), rec({ a: 1 })]));
  assert.deepEqual([r.withheld, r.aquarium, ...Object.values(r.gaps).map((g) => g.length)], [1, 1, 0, 0, 0, 0, 0]);
  assert.doesNotMatch(repairsCsv(person([rec({ x: 1, p: "Secret" })]), r), /Secret/);
});

test("a year is a clue where three dated records of the place agree", () => {
  const rows = [1865, 1865, 1865, undefined].map((y) => rec({ p: "Manaus, Rio Negro", ...(y ? { y } : {}) }));
  assert.equal(repairsOf(person(rows)).hints.get(rows[3])?.y, 1865);
  const more = [...rows.slice(1), rec({ p: "Manaus, Rio Negro", y: 1870 })];
  assert.equal(repairsOf(person(more)).hints.get(more[2])?.y, undefined);
});

test("the same number written in two ways is one fish, parts of a lot are not", () => {
  const twice = (a: Partial<Rec>, b: Partial<Rec>) => repairsOf(person([rec(a), rec(b)])).gaps.twice.length;
  assert.equal(twice({ n: "MHNG 2674.052", y: 2000 }, { n: "MHNG-ICHT-2674.052" }), 2);
  assert.equal(twice({ n: "ZMA.PISC.100339.a" }, { n: "ZMA.PISC.100339.b" }), 0);
  assert.equal(twice({ n: "5280", y: 1983 }, { n: "5280", y: 1990 }), 0);
  assert.equal(twice({ n: "12" }, { n: "12" }), 0);
});

test("the table has the reason beside the suggestion, and no cell a spreadsheet would run", () => {
  const p = person([rec({ g: 1, p: "Porto Novo", xy: [2.617, 6.483] }), rec({ g: 2, p: "Porto Novo" }), rec({ p: "=1+1", g: 3 })]);
  const csv = repairsCsv(p, repairsOf(p));
  assert.match(csv, /occurrence\/2".*"no coordinates; no year of collecting","6.483","2.617","","same words for the place as https:\/\/www.gbif.org\/occurrence\/1"/);
  assert.match(csv, /"'=1\+1"/);
});
