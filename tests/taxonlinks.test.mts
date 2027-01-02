import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { colUrl, fishbaseUrl, gbifBackboneUrl, gbifTaxonUrl, isColKey, referencesHtml } from "../src/frontend/taxonlinks.ts";
import { speciesLinks } from "../src/frontend/explore.ts";

const genera = JSON.parse(readFileSync(new URL("../src/frontend/data/genera.json", import.meta.url), "utf8")).genera;

test("each list gets its own identifiers: Catalogue of Life keys at /taxon/, old backbone numbers at /species/", () => {
  const links = (key: string, name: string) => Object.fromEntries(speciesLinks({ key, name, iucn: "CR" }, "col", "Actinopterygii").map((l: any) => [l.label, l.url]));
  const d = links("33HLW", "Cyprinodon diabolis"), a = links("687DP", "Astyanax mexicanus");
  assert.equal(d.GBIF, "https://www.gbif.org/taxon/33HLW");
  assert.equal(d["Catalogue of Life"], "https://www.catalogueoflife.org/data/taxon/33HLW");
  assert.equal(d.FishBase, "https://www.fishbase.se/summary/Cyprinodon-diabolis.html");
  assert.equal(a.GBIF, "https://www.gbif.org/taxon/687DP");
  assert.match(d["IUCN Red List"], /search\?query=Cyprinodon%20diabolis/, "no assessment number is made up");
  assert.equal(speciesLinks({ key: "2347934", name: "Cyprinodon diabolis" }, "backbone", "")[0].url, "https://www.gbif.org/species/2347934");
});
test("the keys of these two species are the Catalogue's own", () => {
  const key = (g: string, n: string) => genera[g].s.find((s: any) => s[1] === n)[0];
  assert.equal(key("Cyprinodon", "Cyprinodon diabolis"), "33HLW");
  assert.equal(key("Astyanax", "Astyanax mexicanus"), "687DP");
});
test("what is no identifier makes no page", () => {
  for (const x of ["", undefined, "sp. 4", "a/b", "<script>", "0123", "2347934", "TOOLONGKEY"]) { assert.equal(colUrl(x), "", String(x)); assert.equal(gbifTaxonUrl(x), ""); }
  assert.equal(gbifBackboneUrl("33HLW"), "");
  assert.equal(fishbaseUrl("Oryzias sp"), "");
});
test("every species and genus key of the site has the form of a Catalogue of Life key", () => {
  for (const g of Object.values(genera) as any[]) for (const k of [g.id, ...[...(g.s || []), ...(g.x || [])].map((s: any) => s[0])]) if (k) assert.ok(isColKey(k), k);
  assert.equal(genera.Cyprinodon.id, "KV7CW");
});
test("fish references are for fishes only", () => {
  const esc = (x: any) => String(x);
  assert.match(referencesHtml({ key: "6RN49", name: "Mogurnda maccuneae", iucn: "CR" }, true, esc), /FishBase[\s\S]*Catalog of Fishes/);
  const s = referencesHtml({ key: "8VK59", name: "Caridina caerulea", iucn: "VU" }, false, esc);
  assert.doesNotMatch(s, /FishBase|Catalog of Fishes/); assert.match(s, /gbif\.org\/taxon\/8VK59/);
});

import { molluscaLinks } from "../src/frontend/taxonlinks.ts";
test("mussels link to MolluscaBase and WoRMS by AphiaID only, never by name (2027-01-02)", () => {
  assert.deepEqual(molluscaLinks(857305).map((l) => l.url), ["https://www.molluscabase.org/aphia.php?p=taxdetails&id=857305", "https://www.marinespecies.org/aphia.php?p=taxdetails&id=857305"]);
  for (const bad of [undefined, null, "", 0, "Epioblasma", "6CMPX", "12 34"]) assert.deepEqual(molluscaLinks(bad), [], String(bad));
  const ids = JSON.parse(readFileSync(new URL("../src/frontend/data/mollusca-ids.json", import.meta.url), "utf8")), map = ids.ids || ids.species || ids;
  const nums = Object.values(map).filter((v) => typeof v === "number" || /^\d+$/.test(String(v)));
  assert.ok(nums.length > 2000 && nums.every((n) => molluscaLinks(n).length === 2));
});
