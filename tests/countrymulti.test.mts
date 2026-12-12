import { test } from "node:test";
import assert from "node:assert/strict";
import { combineCountries, combinedCsv, countriesTitle, filterByMode, otherMapSummary, parseCountryCodes } from "../src/frontend/countrymulti.ts";

const doc = { countries: [
  { code: "PA", continent: "NA", occurrence_count: 100, min_year: 1950, max_year: 2020, bbox: [-83, 7, -77, 10],
    species: [{ key: "a", name: "Oophaga pumilio", family: "Dendrobatidae", count: 60, iucn: "LC" }, { key: "b", name: "Dendrobates auratus", family: "Dendrobatidae", count: 40, iucn: "LC" }] },
  { code: "CR", continent: "NA", occurrence_count: 50, min_year: 1900, max_year: 2024, bbox: [-86, 8, -82, 11],
    species: [{ key: "a", name: "Oophaga pumilio", family: "Dendrobatidae", count: 30 }, { key: "c", name: "Oophaga granulifera", family: "Dendrobatidae", count: 20, iucn: "VU" }] },
  { code: "CO", continent: "SA", occurrence_count: 5, bbox: [-79, -4, -67, 12], species: [{ key: "d", name: "Phyllobates terribilis", count: 5, iucn: "EN" }] },
] };

test("country codes from links", () => {
  assert.deepEqual(parseCountryCodes("pa, CR,co,PA,xxx,1,unknown"), ["PA", "CR", "CO", "unknown"]);
  assert.deepEqual(parseCountryCodes(""), []);
  assert.equal(parseCountryCodes(Array.from({ length: 40 }, (_, i) => "A" + String.fromCharCode(65 + (i % 26))).join(",")).length, 26);
});

test("combine: one list, counts per country, totals", () => {
  const c = combineCountries(doc, ["PA", "CR", "ZZ"]);
  assert.ok(c);
  assert.deepEqual(c.codes, ["PA", "CR"]);
  assert.deepEqual(c.missing, ["ZZ"]);
  assert.equal(c.occurrence_count, 150);
  assert.deepEqual(c.species.map((s) => [s.key, s.count, s.countries]), [["a", 90, 2], ["b", 40, 1], ["c", 20, 1]]);
  assert.deepEqual(c.species[0].by, { PA: 60, CR: 30 });
  assert.equal(c.species[0].iucn, "LC", "a category from either country");
  assert.equal(c.threatened_species, 1);
  assert.deepEqual([c.min_year, c.max_year], [1900, 2024]);
  assert.deepEqual(c.bbox, [-86, 7, -77, 11]);
  assert.deepEqual(c.continents, ["NA"]);
  assert.equal(combineCountries(doc, ["ZZ"]), null);
  assert.equal(combineCountries(null, ["PA"]), null);
});

test("modes: any, all, only one", () => {
  const c = combineCountries(doc, ["PA", "CR"]);
  assert.ok(c);
  assert.equal(filterByMode(c.species, "any", 2).length, 3);
  assert.deepEqual(filterByMode(c.species, "all", 2).map((s) => s.key), ["a"]);
  assert.deepEqual(filterByMode(c.species, "only", 2).map((s) => s.key), ["b", "c"]);
});

test("CSV and titles", () => {
  const c = combineCountries(doc, ["PA", "CR"]);
  assert.ok(c);
  const csv = combinedCsv(c.species, c.codes, { title: "Species in Panama and Costa Rica", version: "v1", doi: "10.1/x" }).split("\n");
  assert.equal(csv[1], "scientificName,taxonKey,family,iucnRedListCategory,records,countries,records_PA,records_CR");
  assert.equal(csv[2], "Oophaga pumilio,a,Dendrobatidae,LC,90,2,60,30");
  assert.equal(csv[4], "Oophaga granulifera,c,Dendrobatidae,VU,20,1,0,20");
  const odd = combinedCsv([{ key: "k", name: 'A, "b"', family: "", iucn: "", count: 1, by: { PA: 1 }, countries: 1 }], ["PA"], {}).split("\n")[2];
  assert.equal(odd, '"A, ""b""",k,,,1,1,1');
  assert.equal(countriesTitle(["Panama"], 3), "Panama");
  assert.equal(countriesTitle(["Panama", "Costa Rica"], 3), "Panama and Costa Rica");
  assert.equal(countriesTitle(["Panama", "Costa Rica", "Colombia"], 3), "Panama, Costa Rica and Colombia");
  assert.equal(countriesTitle(["A", "B", "C", "D", "E"], 3), "A, B and 3 more");
});

test("another map's summary for the same countries", () => {
  const s = otherMapSummary(doc, ["CR", "CO"], 2);
  assert.deepEqual(s, { species: 3, records: 55, top: ["Oophaga pumilio", "Oophaga granulifera"], codes: ["CR", "CO"] });
  assert.equal(otherMapSummary(doc, ["ZZ"], 2), null);
});

import { fullReportHtml, parseReportLink } from "../src/frontend/fullreport.ts";

test("report links and the printed table", () => {
  assert.deepEqual(parseReportLink("?report=countries&countries=pa,CR,co"), { kind: "countries", id: "PA,CR,CO", level: "", shard: "" });
  assert.equal(parseReportLink("?report=countries&countries=zz9"), null);
  const base: any = { kind: "countries", title: "Panama and Costa Rica", subtitle: "", generated: "2026-12-12", release: "v1", doi: "", link: "",
    mapImage: "", mapCaption: "", metrics: [], scope: [], species: [{ name: "A", family: "", iucn: "LC", count: 3, years: "PA 2 · CR 1", linksHtml: "" }],
    climateHtml: "", climateSource: "", habitat: [], context: [], appendix: null, includeAppendix: false, sources: [], notes: [], yearsLabel: "By country" };
  const html = fullReportHtml(base);
  assert.match(html, /Countries report/);
  assert.match(html, /<th class="num">By country<\/th>/);
  assert.match(html, /PA 2 · CR 1/);
  assert.match(fullReportHtml({ ...base, kind: "basin", yearsLabel: undefined }), /<th class="num">Years<\/th>/);
});
