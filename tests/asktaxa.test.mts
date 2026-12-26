import { test } from "node:test";
import assert from "node:assert/strict";
import { askTaxa } from "../src/frontend/asktaxa.ts";
import { buildTaxonEntries, searchTaxa } from "../src/frontend/explore.ts";
import { countryName } from "../src/frontend/report.ts";

const index = (rows: any[]) => buildTaxonEntries({ vernacular_order: "ranked", species: rows }, null);
const til = (n: number) => ({ key: "O1", name: "Oreochromis niloticus", genus: "Oreochromis", family: "Cichlidae", vernacular: ["Nile tilapia"], occurrence_count: n });
const tetra = { key: "A1", name: "Astyanax mexicanus", genus: "Astyanax", family: "Acestrorhamphidae", vernacular: ["Mexican tetra"], occurrence_count: 7 };
const src = { search: searchTaxa, country: (c: string) => countryName(c, "en"), indexes: [
  { id: "cichlidae-base", title: "Test", entries: index([til(99)]) }, { id: "invasive-watch", title: "Watch list", entries: index([til(3)]) },
  { id: "cichlidae", title: "Cichlids", entries: index([til(8)]) }, { id: "default", title: "Killifish", entries: index([tetra]) }] };

test("a species by its everyday or scientific name opens its report on the map with most records", () => {
  for (const q of ["Nile tilapia", "Oreochromis niloticus"]) {
    const hits = askTaxa(q, src);
    assert.equal(hits.length, 1, "one fish, once");
    assert.equal(hits[0].act.url, "/?dataset=cichlidae&report=species&species=O1");
    assert.ok(hits[0].sure);
  }
  assert.equal(askTaxa("Mexican tetra", src)[0].act.url, "/?report=species&species=A1", "the first map needs no name");
});

test("a genus opens its map", () => {
  const hit = askTaxa("Oreochromis", src).find((h) => h.detail.startsWith("Genus"))!;
  assert.equal(hit.act.url, "/?dataset=cichlidae&taxon=genus%3AOreochromis");
});

test("a country, and nothing for two letters or no name", () => {
  assert.equal(askTaxa("Brazil", src)[0].act.url, "/place?in=BR");
  assert.deepEqual(askTaxa("ni", src), []);
  assert.deepEqual(askTaxa("qwertyuiop", src), []);
});
