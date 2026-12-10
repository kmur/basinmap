import { test } from "node:test";
import assert from "node:assert/strict";
import { alertRowHtml, alertsSummary, filterAlerts, localLink } from "../src/frontend/alertsview.ts";

const esc = (s: any) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const A = [
  { scientific_name: "Xiphophorus helleri", family: "Poeciliidae", basin_name: "Lower", hybas_id: "200", records: 1, first_year: 2025, last_year: 2025,
    stated_introduced_records: 0, griis_countries: ["CO"], new_to_dataset: true, link: "https://staging.basinmap.org/?taxon=species:Xiphophorus+helleri&v=1,1,8" },
  { scientific_name: "Poecilia reticulata", family: "Poeciliidae", basin_name: "", hybas_id: "300", records: 5, first_year: 1880, last_year: 1880,
    stated_introduced_records: 0, griis_countries: [], new_to_dataset: false, link: "https://basinmap.org/?taxon=species:Poecilia+reticulata" },
];

test("summary text", () => {
  assert.equal(alertsSummary(null), "");
  assert.match(alertsSummary({ baseline: true }), /starting point/);
  assert.equal(alertsSummary({ alerts: 0, previous_version: "v1" }), "No species newly recorded in any basin since v1.");
  assert.equal(alertsSummary({ alerts: 3, basins: 2, possible_introductions: 1, previous_version: "v1" }),
    "3 species–basin records new since v1, in 2 basins; 1 possible introduction (stated introduced or GRIIS-listed).");
});

test("filters", () => {
  assert.equal(filterAlerts(A, "all", "").length, 2);
  assert.deepEqual(filterAlerts(A, "intro", "").map((a) => a.hybas_id), ["200"]);
  assert.deepEqual(filterAlerts(A, "dataset", "").map((a) => a.hybas_id), ["200"]);
  assert.deepEqual(filterAlerts(A, "all", "reticulata").map((a) => a.hybas_id), ["300"]);
});

test("rows link to this site", () => {
  assert.equal(localLink(A[0].link, "http://127.0.0.1:8799"), "http://127.0.0.1:8799/?taxon=species:Xiphophorus+helleri&v=1,1,8");
  const html = alertRowHtml(A[1], esc, "https://staging.basinmap.org");
  assert.match(html, /Basin 300 · 5 records · 1880/);
  assert.match(html, /href="https:\/\/staging.basinmap.org\/\?taxon=species:Poecilia\+reticulata"/);
  assert.match(alertRowHtml(A[0], esc, "x"), /GRIIS: CO.*New to dataset/s);
});
