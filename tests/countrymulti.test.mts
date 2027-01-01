import { test } from "node:test";
import assert from "node:assert/strict";
import { browsePlaces, combineCountries, combinedCsv, countriesTitle, filterByMode, isStateCode, mergePlaces, otherMapSummary, parseCountryCodes, placeExpression, placeMinZoom, resolveOverlap, speciesStates, statesAsPlaces, statesOf, placeInSentence, onlySpecies } from "../src/frontend/countrymulti.ts";
import { encodeView, parseView } from "../src/frontend/viewstate.ts";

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
  assert.equal(otherMapSummary(doc, ["CR", "CO"], 2, () => true), null, "nothing but strays");
  const first = combineCountries(doc, ["CR", "CO"]).species[0];
  assert.equal(otherMapSummary(doc, ["CR", "CO"], 9, (key) => key === String(first.key))!.species, s!.species - 1);
});

import { fullReportHtml, parseReportLink } from "../src/frontend/fullreport.ts";

test("report links and the printed table", () => {
  assert.deepEqual(parseReportLink("?report=countries&countries=pa,CR,co"), { kind: "countries", id: "PA,CR,CO", level: "", shard: "" });
  assert.equal(parseReportLink("?report=countries&countries=zz9"), null);
  assert.deepEqual(parseReportLink("?report=countries&countries=us-tx,US-OK"), { kind: "countries", id: "US-TX,US-OK", level: "", shard: "" });
  assert.deepEqual(parseReportLink("?report=country&country=us-tx"), { kind: "country", id: "US-TX", level: "", shard: "" });
  assert.equal(parseReportLink("?report=country&country=US-<b>"), null);
  const base: any = { kind: "countries", title: "Panama and Costa Rica", subtitle: "", generated: "2026-12-12", release: "v1", doi: "", link: "",
    mapImage: "", mapCaption: "", metrics: [], scope: [], species: [{ name: "A", family: "", iucn: "LC", count: 3, years: "PA 2 · CR 1", linksHtml: "" }],
    climateHtml: "", climateSource: "", habitat: [], context: [], appendix: null, includeAppendix: false, sources: [], notes: [], yearsLabel: "By country" };
  const html = fullReportHtml(base);
  assert.match(html, /Countries report/);
  assert.match(html, /<th class="num">By country<\/th>/);
  assert.match(html, /PA 2 · CR 1/);
  assert.match(fullReportHtml({ ...base, kind: "basin", yearsLabel: undefined }), /<th class="num">Years<\/th>/);
});

// 2026-12-12 stage 2: states and provinces
const countriesUS = { countries: [
  { code: "US", continent: "NA", occurrence_count: 30, species_count: 2, bbox: [-106, 25, -94, 37],
    species: [{ key: 1, name: "Fundulus grandis", family: "Fundulidae", count: 20 }, { key: 2, name: "Cyprinodon rubrofluviatilis", family: "Cyprinodontidae", count: 10, iucn: "EN" }] },
  { code: "MX", continent: "NA", occurrence_count: 4, species_count: 1, species: [{ key: 1, name: "Fundulus grandis", family: "Fundulidae", count: 4 }] },
] };
const statesDoc = {
  schema: "basinmap-states/1",
  species: { "1": ["Fundulus grandis", "Fundulidae"], "2": ["Cyprinodon rubrofluviatilis", "Cyprinodontidae", "EN"] },
  no_state: { US: 2 },
  states: [
    { code: "US-TX", iso: "US-TX", name: "Texas", type: "State", country: "US", occurrence_count: 22, species_count: 2, threatened_species: 1,
      bbox: [-106, 25, -94, 36], min_year: 1950, max_year: 2020, species: [[1, 16], [2, 6]] },
    { code: "US-OK", iso: "US-OK", name: "Oklahoma", type: "State", country: "US", occurrence_count: 6, species_count: 1,
      bbox: [-100, 34, -95, 37], min_year: 1990, max_year: 2001, species: [[2, 6]] },
    { code: "bad code", name: "x", country: "US", species: [] },
  ],
};

test("state codes", () => {
  assert.ok(isStateCode("US-TX") && isStateCode("BEN-1") && isStateCode("MX-CMX"));
  assert.ok(!isStateCode("US") && !isStateCode("us-tx") && !isStateCode("-99-X16~"));
  assert.deepEqual(parseCountryCodes("us-tx, US-OK,PA,us-tx,<x>"), ["US-TX", "US-OK", "PA"]);
});

test("states become places shaped like countries", () => {
  const places = statesAsPlaces(statesDoc, countriesUS);
  assert.equal(places.length, 2, "a bad code is left out");
  const tx = places[0];
  assert.equal(tx.kind, "state");
  assert.equal(tx.continent, "NA", "from its country");
  assert.deepEqual(tx.species, [{ key: 1, name: "Fundulus grandis", family: "Fundulidae", count: 16 },
    { key: 2, name: "Cyprinodon rubrofluviatilis", family: "Cyprinodontidae", count: 6, iucn: "EN" }]);
  const merged = mergePlaces(countriesUS, statesDoc);
  assert.equal(merged.countries.length, 4);
  assert.deepEqual(merged.no_state, { US: 2 });
  assert.equal(mergePlaces(countriesUS, null), countriesUS);
  assert.deepEqual(statesOf(merged, "US").map((s: any) => s.code), ["US-TX", "US-OK"]);
});

test("Texas and Oklahoma combined; a state inside a chosen country counts once", () => {
  const merged = mergePlaces(countriesUS, statesDoc);
  const c = combineCountries(merged, ["US-TX", "US-OK"]);
  assert.ok(c);
  assert.equal(c.occurrence_count, 28);
  assert.deepEqual(c.species.map((s) => [s.key, s.count, s.countries]), [["1", 16, 1], ["2", 12, 2]]);
  assert.deepEqual(filterByMode(c.species, "all", 2).map((s) => s.key), ["2"]);
  assert.deepEqual(c.bbox, [-106, 25, -94, 37]);
  assert.deepEqual(resolveOverlap(["US", "US-TX", "MX", "US-OK"], merged), { codes: ["US", "MX"], covered: ["US-TX", "US-OK"] });
  assert.deepEqual(resolveOverlap(["MX", "US-TX"], merged), { codes: ["MX", "US-TX"], covered: [] });
  const other = otherMapSummary(merged, ["US-TX", "MX"], 1);
  assert.ok(other);
  assert.deepEqual([other.species, other.records, other.codes], [2, 26, ["US-TX", "MX"]]);
});

test("browsing: states appear once the search has two letters", () => {
  const merged = mergePlaces(countriesUS, statesDoc);
  const nameOf = (c: string) => ({ US: "United States", MX: "Mexico" } as any)[c] || c;
  assert.deepEqual(browsePlaces(merged, "", "", nameOf).map((r: any) => r.code), ["US", "MX"]);
  assert.deepEqual(browsePlaces(merged, "", "t", nameOf).map((r: any) => r.code), ["US"], "one letter: countries only");
  assert.deepEqual(browsePlaces(merged, "", "tex", nameOf).map((r: any) => r.code), ["US-TX"]);
  assert.equal(browsePlaces(merged, "", "tex", nameOf)[0].countryName, "United States");
  assert.deepEqual(browsePlaces(merged, "", "us-ok", nameOf).map((r: any) => r.code), ["US-OK"]);
  assert.deepEqual(browsePlaces(merged, "SA", "tex", nameOf), [], "continent filter applies to states too");
});

test("map filter for places", () => {
  assert.equal(placeExpression([]), null);
  assert.deepEqual(placeExpression(["US-TX"]), ["in", ["coalesce", ["get", "adm1"], ""], ["literal", ["US-TX"]]]);
  assert.deepEqual(placeExpression(["PA", "US-TX", "unknown"]), ["any",
    ["in", ["coalesce", ["get", "cc"], ""], ["literal", ["PA"]]],
    ["in", ["coalesce", ["get", "adm1"], ""], ["literal", ["US-TX"]]],
    ["==", ["coalesce", ["get", "cc"], ""], ""]]);
  const zooms = { country: 2, state: 3 };
  assert.equal(placeMinZoom(["PA"], zooms), 2);
  assert.equal(placeMinZoom(["PA", "US-TX"], zooms), 3);
  assert.equal(placeMinZoom(["PA"], undefined), 0);
});

test("place in the page address", () => {
  const q = encodeView({ place: ["US-TX", "US-OK"], placeMode: "fade" });
  assert.equal(q, "pl=US-TX,US-OK&pm=fade");
  assert.deepEqual(parseView("?" + q, "2026-12-12").place, ["US-TX", "US-OK"]);
  assert.equal(parseView("?" + q, "2026-12-12").placeMode, "fade");
  assert.equal(encodeView({ place: ["PA"], placeMode: "only" }), "pl=PA");
  assert.equal(parseView("?pl=<script>", "2026-12-12").place, undefined);
});

test("a species' states and provinces, by country", () => {
  const merged = mergePlaces(countriesUS, statesDoc);
  assert.deepEqual(speciesStates(merged, 2), [{ country: "US", records: 12, states: [
    { code: "US-OK", name: "Oklahoma", type: "State", count: 6 }, { code: "US-TX", name: "Texas", type: "State", count: 6 }] }]);
  assert.deepEqual(speciesStates(merged, "1").map((g) => [g.country, g.records, g.states.length]), [["US", 16, 1]]);
  assert.deepEqual(speciesStates(merged, 99), []);
  assert.deepEqual(speciesStates(countriesUS, 1), [], "no states in this release");
});

test("country names after \"in\"", () => {
  assert.deepEqual(["Panama", "United States", "Netherlands", "Cayman Islands", "Mexico"].map(placeInSentence),
    ["Panama", "the United States", "the Netherlands", "the Cayman Islands", "Mexico"]);
});

test("a place with the chosen species alone has their numbers", () => {
  const c = { code: "VN", occurrence_count: 1893, species_count: 3, threatened_species: 1, min_year: 1900, max_year: 2020, species: [{ key: 1, count: 12, iucn: "LC" }, { key: "2", count: 6, iucn: "VU" }, { key: 3, count: 2, iucn: "EN" }] };
  const few = onlySpecies(c, new Set(["1", "2", "9"]));
  assert.deepEqual([few.code, few.occurrence_count, few.species_count, few.threatened_species, few.min_year], ["VN", 18, 2, 1, null]);
  assert.equal(c.species.length, 3);
  assert.equal(onlySpecies(c, new Set(["9"])).species_count, 0);
});

test("a province filed under its region's name has its own: Vietnam is found once", () => {
  const places = statesAsPlaces({ states: [{ code: "VN-53", iso: "VN-53", name: "Northeast Vietnam", type: "Region", country: "VN", species: [] }, { code: "US-DC", name: "District of Columbia", type: "Federal District", country: "US", species: [] }] }, null);
  assert.deepEqual(places.map((p) => [p.name, p.type]), [["Bắc Kạn", "Province"], ["Washington, D.C.", "Federal District"]]);
  const doc = { countries: [{ code: "VN", species_count: 216 }, ...places] };
  assert.deepEqual(browsePlaces(doc, "", "vietnam", (c) => (c === "VN" ? "Vietnam" : c)).map((c) => c.code), ["VN"]);
});
