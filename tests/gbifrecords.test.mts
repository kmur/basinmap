// 2026-12-13: "Records on GBIF" helpers (src/frontend/gbifrecords.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
import { COL_XR_CHECKLIST, decades, facetCounts, facetParams, gbifSearchPage, recordRow, recordsParams, searchUrl, taxonParams, typeLabel } from "../src/frontend/gbifrecords.ts";

test("queries for Backbone and Catalogue of Life keys, filters and paging", () => {
  assert.deepEqual(taxonParams(2350050, "gbif_backbone"), [["taxonKey", "2350050"]]);
  assert.deepEqual(taxonParams("FL4M", "col"), [["checklistKey", COL_XR_CHECKLIST], ["taxonKey", "FL4M"]]);
  const base = taxonParams("FL4M", "col");
  const u = searchUrl(recordsParams(base, { kind: "types", collector: "Watters, Cooper & Schmitt", types: ["HOLOTYPE", "PARATYPE"] }, 1));
  assert.match(u, /^https:\/\/api\.gbif\.org\/v1\/occurrence\/search\?checklistKey=7ddf754f/);
  assert.match(u, /typeStatus=HOLOTYPE&typeStatus=PARATYPE/);
  assert.match(u, /recordedBy=Watters%2C%20Cooper%20%26%20Schmitt/);
  assert.match(u, /limit=20&offset=20$/);
  assert.match(searchUrl(recordsParams(base, { kind: "specimens", collector: "", types: [] }, 0)), /basisOfRecord=PRESERVED_SPECIMEN/);
  assert.match(searchUrl(facetParams(base, "recordedBy", 30)), /limit=0&facet=recordedBy&facetLimit=30$/);
  assert.match(gbifSearchPage("FL4M", "col"), /checklist_key=7ddf754f.*&taxon_key=FL4M$/);
  assert.equal(gbifSearchPage(5, "gbif_backbone"), "https://www.gbif.org/occurrence/search?taxon_key=5");
});

test("records, facets and decades", () => {
  const r = recordRow({ key: 99, eventDate: "2000-06-16T00:00:00", recordedBy: "Seegers", locality: "small pool near Mbezi", country: "Tanzania",
    institutionCode: "ZFMK", collectionCode: "ICH", catalogNumber: "ZFMK-ICH-013551", basisOfRecord: "PRESERVED_SPECIMEN", typeStatus: ["HOLOTYPE"],
    license: "http://creativecommons.org/licenses/by/4.0/legalcode", issues: ["A", "B"], scientificName: "Nothobranchius luekei Seegers, 1984" });
  assert.equal(r.date, "2000-06-16");
  assert.equal(r.specimen, "ZFMK / ICH / ZFMK-ICH-013551");
  assert.deepEqual(r.types, ["Holotype"]);
  assert.equal(r.basis, "Preserved specimen");
  assert.equal(r.licence, "CC BY 4.0");
  assert.equal(r.lat, null, "no coordinates: not mappable");
  assert.equal(recordRow({ key: 1, year: 1984, decimalLatitude: -7, decimalLongitude: 39 }).date, "1984");
  assert.equal(recordRow({ key: 1, decimalLatitude: 0, decimalLongitude: 0 }).lat, 0);
  assert.equal(typeLabel("PARALECTOTYPE"), "Paralectotype");
  const json = { facets: [{ field: "YEAR", counts: [{ name: "2000", count: 1 }, { name: "1984", count: 3 }, { name: "1989", count: 2 }] }] };
  const years = facetCounts(json, "year");
  assert.equal(years.length, 3);
  assert.deepEqual(decades(years, 16), [{ label: "1980s", count: 5 }, { label: "2000s", count: 1 }, { label: "Undated", count: 10 }]);
  assert.deepEqual(facetCounts({ facets: [{ field: "RECORDED_BY", counts: [{ name: "A", count: 2 }] }] }, "recordedBy"), [{ name: "A", count: 2 }]);
});
