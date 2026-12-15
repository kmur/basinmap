import { test } from "node:test";
import assert from "node:assert/strict";
import { inatLinks, inatQueryUrl, inatTaxonUrl, pickInatTaxon } from "../src/frontend/inatlink.ts";

const gar = { id: 58609, rank: "species", rank_level: 10, is_active: true, name: "Lepisosteus osseus", observations_count: 6039,
  wikipedia_url: "http://en.wikipedia.org/wiki/Longnose_gar", preferred_common_name: "Longnose Gar" };

test("an exact, active species match only", () => {
  assert.equal(inatQueryUrl(" Lepisosteus osseus "), "https://api.inaturalist.org/v1/taxa?q=Lepisosteus%20osseus&is_active=true&per_page=10");
  assert.equal(inatTaxonUrl(58609), "https://api.inaturalist.org/v1/taxa/58609");
  assert.equal(inatTaxonUrl("x"), "");
  const t = pickInatTaxon({ results: [{ ...gar, id: 1, name: "Lepisosteus", rank: "genus", rank_level: 20 }, gar] }, "lepisosteus  osseus");
  assert.deepEqual(t, { id: 58609, name: "Lepisosteus osseus", observations: 6039, wikipedia: "https://en.wikipedia.org/wiki/Longnose_gar" });
  assert.equal(pickInatTaxon({ results: [{ ...gar, name: "Lepisosteus oculatus" }] }, "Lepisosteus osseus"), null);
  assert.equal(pickInatTaxon({ results: [{ ...gar, is_active: false }] }, "Lepisosteus osseus"), null);
  assert.equal(pickInatTaxon(null, "x"), null);
  // a known ID: that result, whatever its name
  assert.equal(pickInatTaxon({ results: [{ ...gar, name: "Other name" }] }, "Lepisosteus osseus", 58609)!.id, 58609);
  // Wikipedia only from wikipedia.org
  assert.equal(pickInatTaxon({ results: [{ ...gar, wikipedia_url: "https://evil.example/wiki" }] }, "Lepisosteus osseus")!.wikipedia, "");
});

test("links: taxon page, observations, Wikipedia; search when nothing matched", () => {
  const links = inatLinks({ id: 58609, name: "Lepisosteus osseus", observations: 6039, wikipedia: "https://en.wikipedia.org/wiki/Longnose_gar" }, "Lepisosteus osseus");
  assert.deepEqual(links.map((l) => l.url), ["https://www.inaturalist.org/taxa/58609-Lepisosteus-osseus",
    "https://www.inaturalist.org/observations?taxon_id=58609", "https://en.wikipedia.org/wiki/Longnose_gar"]);
  assert.equal(links[1].label, "iNaturalist observations (6,039)");
  assert.equal(inatLinks({ id: 5, name: "A b", observations: 0, wikipedia: "" }, "A b").length, 2);
  const none = inatLinks(null, "Lepisosteus osseus");
  assert.deepEqual(none.map((l) => l.url), ["https://www.inaturalist.org/taxa/search?q=Lepisosteus%20osseus"]);
  assert.deepEqual(inatLinks(null, ""), []);
});
