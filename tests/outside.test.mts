import { test } from "node:test";
import assert from "node:assert/strict";
import { OUTSIDE, outside } from "../src/frontend/outside.ts";
import { nothingFound } from "../src/frontend/searchhelp.ts";
import { normalizeAlias, searchTaxa } from "../src/frontend/explore.ts";
import { guessSpecies } from "../src/frontend/oldpairs.ts";
import { asSpelt } from "../src/frontend/basinnames.ts";
import { animalOf } from "../src/frontend/terms.ts";
import { openFullLabels } from "../src/frontend/embed.ts";
import { catalogOfFishesUrl, speciesLinks } from "../src/frontend/explore.ts";

const entry = (label: string, kind = "common") => ({ kind, label, detail: "", speciesKeys: ["R"], norm: normalizeAlias(label), records: 5 }) as any;

test("a name of its own is no misspelling; real slips still get a suggestion", () => {
  const entries = [entry("Reedfish"), entry("Murray cod")];
  assert.deepEqual(searchTaxa(entries, "Redfish", 5), []);
  assert.deepEqual(guessSpecies(entries, "Redfish"), []);
  assert.deepEqual(searchTaxa(entries, "Reedfish", 5).map((e) => e.label), ["Reedfish"]);
  assert.equal(searchTaxa(entries, "Reedfsh", 5)[0].hint, "spelling suggestion");
  assert.deepEqual(searchTaxa(entries, "cod", 5).map((e) => e.label), ["Murray cod"]); // a name on our maps comes first
});

test("what nobody maps here is named", () => {
  assert.match(nothingFound("Redfish"), /everyday name for Sciaenops ocellatus.*None of our maps/);
  assert.match(nothingFound("Sea otter"), /a mammal of the sea/);
  assert.match(nothingFound("AXOLOTL"), /salamander/);
  assert.match(nothingFound("qwerty"), /Nothing here is called/);
  assert.equal(outside("constructor"), null);
  for (const k of Object.keys(OUTSIDE)) assert.equal(outside(k)?.[0], OUTSIDE[k][0], k);
});

test("the river as it is spelled first, the other one kept", () => {
  const hits = [{ label: "Lower Paranã" }, { label: "Paraná near Rosario" }];
  assert.deepEqual(asSpelt(hits, "Paraná").map((h) => h.label), ["Paraná near Rosario", "Lower Paranã"]);
  assert.deepEqual(asSpelt(hits, "Paranã"), hits);
  assert.deepEqual(asSpelt(hits, "Parana"), hits);
});

test("what the animals of a map are called", () => {
  assert.equal(animalOf("dendrobatidae", "Dendrobatidae").one, "frog");
  assert.equal(animalOf("default", "Aromobatidae").many, "frogs");
  assert.equal(animalOf("crayfish", "Cambaridae").one, "crayfish");
  assert.equal(animalOf("unionida", "Unionidae").many, "mussels");
  assert.equal(animalOf("atyidae", "Atyidae").many, "shrimp");
  assert.equal(animalOf("crocodilians", "Gavialidae").one, "crocodilian");
  assert.equal(animalOf("default", "Alligatoridae").many, "crocodilians");
  assert.equal(animalOf("cichlidae", "Cichlidae").one, "fish");
  assert.equal(animalOf(undefined).one, "fish");
});

test("the way out of an embed says where it goes", () => {
  assert.deepEqual(openFullLabels(false), ["Open map on basinmap.org ↗", "basinmap.org ↗"]);
  assert.deepEqual(openFullLabels(false, "staging.basinmap.org"), ["Open map on staging.basinmap.org ↗", "staging ↗"]);
});

test("Catalog of Fishes: by genus, for fishes only", () => {
  assert.equal(catalogOfFishesUrl("Copeina"), "https://researcharchive.calacademy.org/research/ichthyology/catalog/fishcatget.asp?tbl=species&genus=Copeina");
  const labels = (group: string) => speciesLinks({ key: "X1", name: "Copeina guttata" }, "col", group).map((l: any) => l.label);
  assert.ok(labels("Actinopterygii").includes("Catalog of Fishes: Copeina"));
  assert.ok(!labels("Amphibia").some((l: string) => /Catalog of Fishes/.test(l)));
  assert.ok(!labels("").some((l: string) => /Catalog of Fishes/.test(l)));
  const croc = speciesLinks({ key: "X2", name: "Crocodylus acutus" }, "col", "Reptilia").map((l: any) => l.label);
  assert.ok(croc.includes("Reptile Database") && !croc.includes("FishBase"));
});
