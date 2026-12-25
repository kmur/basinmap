import { test } from "node:test";
import assert from "node:assert/strict";
import { otherHits, otherLink, shouldSearchOthers, sureHit } from "../src/frontend/crosssearch.ts";
import { buildTaxonEntries, searchTaxa } from "../src/frontend/explore.ts";

const frogs = buildTaxonEntries({ key_type: "col", species: [
  { key: "DT1", name: "Dendrobates tinctorius", family: "Dendrobatidae", genus: "Dendrobates", iucn: "LC", occurrence_count: 50, vernacular: ["Dyeing poison frog"] },
  { key: "OP1", name: "Oophaga pumilio", family: "Dendrobatidae", genus: "Oophaga", iucn: "LC", occurrence_count: 90, vernacular: ["Strawberry poison frog"] },
] }, null);
const cichlids = buildTaxonEntries({ key_type: "col", species: [
  { key: "OR1", name: "Oreochromis niloticus", family: "Cichlidae", genus: "Oreochromis", iucn: "LC", occurrence_count: 900, vernacular: ["Nile tilapia"] },
] }, { aliases: { "nile tilapia": "OR1" } });
const groups = [{ id: "dendrobatidae", title: "Poison dart frogs", entries: frogs }, { id: "cichlidae", title: "Cichlids", entries: cichlids }];

test("hits from other maps, by name and common name", () => {
  const a = otherHits(groups, searchTaxa, "pumilio", 3, 6);
  assert.deepEqual(a.map((h) => [h.datasetId, h.label]), [["dendrobatidae", "Oophaga pumilio"]]);
  const b = otherHits(groups, searchTaxa, "tilapia", 3, 6);
  assert.equal(b[0].datasetId, "cichlidae");
  assert.deepEqual(otherHits(groups, searchTaxa, "oo", 3, 6), [], "under three letters: nothing");
  assert.equal(otherHits(groups, searchTaxa, "a", 3, 6).length, 0);
  assert.ok(otherHits(groups, searchTaxa, "poison frog", 1, 6).length <= 1, "per-map limit");
});

test("links and when to ask", () => {
  const link = otherLink({ datasetId: "dendrobatidae", datasetTitle: "", kind: "species", label: "Oophaga pumilio", detail: "" }, "https://staging.basinmap.org/?v=1,2,3&taxon=x");
  assert.equal(link, "https://staging.basinmap.org/?dataset=dendrobatidae&taxon=species%3AOophaga+pumilio");
  assert.equal(new URL(otherLink({ datasetId: "default", datasetTitle: "", kind: "weird", label: "A b", detail: "" }, "https://x.org/")).search, "?taxon=species%3AA+b");
  assert.equal(shouldSearchOthers("pum", 0, 2), true);
  assert.equal(shouldSearchOthers("pum", 5, 2), false);
  assert.equal(shouldSearchOthers("pum", 0, 0), false);
});

test("while other maps load, only a name that begins with the words typed is shown (2026-12-25)", () => {
  assert.ok(!sureHit({ kind: "species", label: "Melanorivulus salmonicaudus" }, "Salmo"));
  assert.ok(sureHit({ kind: "genus", label: "Salmo" }, "salmo"));
  assert.ok(sureHit({ kind: "common", label: "Blue lyretail" }, "lyretail"));
});
