import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { matching, placesOf, speciesOf, sumOf, viewOf, whoFound, yearsOf, type Doc, type Person, type Rec } from "../src/frontend/collectors.ts";

const rec = (s: string, more: Partial<Rec> = {}): Rec => ({ s, c: "CM", m: "RMCA", ...more });
const person = (records: Rec[]): Person => ({ id: "x", name: "X", short: "X", years: "", bio: "", sources: [], after: [], named: [], records });
const P = person([rec("Aphyosemion celiae", { k: "A", y: 1969, t: "Holotype", p: "Mambanda, near Kumba", xy: [9.4, 4.6] }), rec("Aphyosemion celiae", { k: "A", y: 1971 }),
  rec("Epiplatys", { p: "Lambaréné", c: "GA" }), rec("Epiplatys grahami", { a: 1, c: "NG", w: ["Clausen"] })]);

test("the numbers: a genus is no species, an aquarium is no country", () => {
  const s = sumOf(P);
  assert.deepEqual([s.records, s.species, s.types, s.from, s.to, s.undated, s.aquarium, s.dots], [4, 2, 1, 1969, 1971, 2, 1, 1]);
  assert.deepEqual(s.countries, [["CM", 2], ["GA", 1]]);
  assert.deepEqual(s.beside, [["Clausen", 1]]);
  assert.deepEqual(speciesOf(P)[0], { s: "Aphyosemion celiae", k: "A", n: 2, types: 1 });
  assert.deepEqual(yearsOf(P).map((y) => y.n), [1, 0, 1], "a year without records is shown as empty");
});

test("finding: every word, without accents, also by country", () => {
  const name = (c: string) => ({ CM: "Cameroon", GA: "Gabon", NG: "Nigeria" } as any)[c] || "";
  assert.equal(matching(P.records, "lambarene gabon", name).length, 1);
  assert.equal(matching(P.records, "celiae 1969", name).length, 1);
  assert.equal(matching(P.records, "", name).length, 4);
  assert.equal(matching(P.records, "celiae gabon", name).length, 0);
});

test("the map opens on the dots, and not for a handful", () => {
  assert.equal(viewOf(P.records, 560, 384), null);
  assert.deepEqual(placesOf(P).map((d) => [d.lon, d.lat, d.records.length]), [[9.4, 4.6, 1]]);
  const many = person(Array.from({ length: 40 }, (_v, i) => rec("A b", { xy: [9 + (i % 8) * 0.2, 4 + (i % 5) * 0.2] })).concat(rec("A b", { xy: [-70, 18] })));
  const v = viewOf(many.records, 560, 384)!;
  assert.ok(v.lon > 9 && v.lon < 11 && v.zoom > 5, "one far record does not stretch the map");
});

test("who found a fish: also by its old name, and by place", () => {
  const read = (n: string) => JSON.parse(readFileSync(new URL(`../src/frontend/data/${n}.json`, import.meta.url), "utf-8"));
  const doc: Doc = read("collectors"), names = read("killi-names").species, land = (c: string) => (c === "SL" ? "Sierra Leone" : c);
  assert.ok(whoFound(doc.people, "bertholdi", land).some((h) => h.p.id === "roloff"));
  const old = whoFound(doc.people, "Roloffia bertholdi", land, names);
  assert.ok(old.length && old.every((h) => h.q === "Scriptaphyosemion bertholdi" && h.n > 0));
  assert.equal(whoFound(doc.people, "Sierra Leone", land)[0].n >= 20, true);
  assert.deepEqual([whoFound(doc.people, "ab", land), whoFound(doc.people, "zzzz", land, names)], [[], []]);
  assert.ok(!doc.people.find((p) => p.id === "radda")!.named.some((n) => n.s === "Aphyosemion omega")); // Sonnenberg's
});
