// The sentences on how well records cover a genus or family (src/frontend/coverage.ts), against the published numbers.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { countLine, crowded, factsOf, fewMapped, LIMITS, reasonOf, reasonShort, share, summaryHtml, summaryOf, type Measures, type Unmapped } from "../src/frontend/coverage.ts";

const read = (name: string) => JSON.parse(readFileSync(new URL(`../src/frontend/data/${name}`, import.meta.url), "utf-8"));
const doc = read("coverage.json"), genera = read("genera.json").genera;
const of = (name: string): Measures => doc.genera[name];
const all: [string, Measures, "genus" | "family"][] = [...Object.entries(doc.genera).map(([k, m]) => [k, m, "genus"] as any), ...Object.entries(doc.families).map(([k, m]) => [k, m, "family"] as any)];

test("the numbers agree with each other and with the genus pages", () => {
  for (const [name, m] of all) {
    assert.equal(m.on + m.why.reduce((a, b) => a + b, 0), m.n, name);
    assert.ok(m.usable <= m.gbif && m.top.reduce((a, t) => a + t[1], 0) <= m.rec, name);
  }
  for (const [name, m] of Object.entries(doc.genera) as [string, Measures][]) {
    const rows = (genera[name].s || []).filter((s: any) => !s[6]);
    assert.equal(rows.filter((s: any) => s[3]).length >= m.on, true, name);
    assert.equal(rows.filter((s: any) => !s[3] && doc.species[s[0]]?.[2] !== -1).length, m.n - m.on, `${name}: every species without a record has its reason`);
  }
  const maps = Object.fromEntries(read("guessed-places.json").maps ? Object.entries(read("guessed-places.json").maps).filter(([k]) => k !== "invasive-watch") : []);
  assert.deepEqual(doc.maps, maps, "made from the same maps");
});

test("the reference case: many records are not many places", () => {
  const m = of("Sinogastromyzon"), s = summaryOf(m, "genus")!;
  assert.ok(crowded(m) && fewMapped(m));
  assert.equal(countLine(m), "22 recognized species: 7 with mapped records and 15 without.");
  assert.equal(s.title, "Uneven coverage");
  assert.match(s.text, /^More than 99% of the mapped records belong to two species, most of them from one dataset\. 15 of the 22 recognized species have no mapped records\. The map may say more/);
  assert.match(s.facts.join(" "), /13 have no record on GBIF/);
});

test("well recorded, widespread, small and fossil groups are not commented on", () => {
  for (const name of ["Etheostoma", "Epiplatys", "Rineloricaria", "Triplophysa", "Unio", "Nothobranchius", "Betta"]) assert.equal(summaryOf(of(name), "genus"), null, name);
  assert.equal(summaryHtml(undefined, "genus"), "");
  assert.equal(summaryOf(doc.families.Caturidae, "family"), null);
  const n = all.filter(([, m, what]) => summaryOf(m, what)).length;
  assert.ok(n > 40 && n < 150, String(n)); // for a few, not a warning on every page
});

test("no text claims what counts cannot show", () => {
  const texts = all.flatMap(([, m, what]) => { const s = summaryOf(m, what); return s ? [s.title, s.text, ...factsOf(m)] : []; });
  const kinds: Unmapped[] = [[0, 0, 0, ""], [1, 0, 1, ""], [5, 0, 1, ""], [5, 2, 2, ""], [1, 1, 2, ""], [3, 1, 3, ""]];
  texts.push(...kinds.flatMap((u) => { const r = reasonOf(u, { withheld: true }); return [r.title, r.text, reasonShort(u)]; }));
  for (const t of texts) {
    assert.doesNotMatch(t, /\b(absent|abundant|rare|extinct|bias|biased|undiscovered|center of diversity|population)\b/i, t);
    assert.doesNotMatch(t, /undefined|NaN|\u2014/, t);
  }
  assert.match(LIMITS, /cannot say why/);
});

test("each reason has its own words, and an extinct species is called so only on the Catalogue's word", () => {
  assert.match(reasonOf([0, 0, 0, ""]).text, /GBIF has no record of it/);
  assert.match(reasonOf([9, 0, 1, ""]).text, /9 records, none of them with a position/);
  assert.match(reasonOf([9, 0, 1, ""], { withheld: true }).text, /hold back the places/);
  assert.doesNotMatch(reasonOf([9, 0, 1, ""]).text, /hold back/);
  assert.match(reasonOf([4, 2, 2, ""]).text, /only the country/);
  assert.match(reasonOf([4, 2, 3, ""]).text, /none is on our map/);
  assert.match(reasonOf([0, 0, -1, ""]).text, /lists this species as extinct/);
  assert.equal(reasonOf(undefined).title, "No mapped records");
  assert.equal(doc.species["4XL54"][2], 0); // Sinogastromyzon daduheensis
  assert.equal(share(1, 1000), "less than 1%");
  assert.equal(share(999, 1000), "more than 99%");
  assert.equal(share(5, 5), "all");
});
