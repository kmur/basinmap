import { test } from "node:test";
import assert from "node:assert/strict";
import { basinTiles, compositionHtml, habitatSentence, habitatTiles, speciesSentence, togetherHtml } from "../src/frontend/glance.ts";

const row = (key: string, q: number[]) => ({ key, label: key, unit: "", q, weighted: q[3] });

test("the finding in one sentence", () => {
  const f = { records: 296, basins: 41, first: 1972, last: 2026, countries: [{ name: "Colombia", count: 98 }, { name: "Brazil", count: 198 }] };
  assert.equal(speciesSentence(f), "Recorded in 41 river basins of 2 countries, most of all in Brazil (67% of its records), between 1972 and 2026.");
  assert.equal(speciesSentence({ records: 1, basins: 1, first: 1990, last: 1990, countries: [{ name: "United States", count: 1 }] }), "Recorded in 1 river basin of the United States, in 1990.");
  assert.equal(speciesSentence({ ...f, lake: { name: "Lake Test", mostly: false } }), "Lives only in Lake Test. Recorded in 2 countries, most of all in Brazil (67% of its records), between 1972 and 2026.");
  assert.match(speciesSentence({ ...f, lake: { name: "Lake Test", mostly: true } }), /^Nearly all its records are from Lake Test\. /);
  assert.equal(speciesSentence({ records: 0, basins: 0, countries: [] }), "No record of it on this map.");
  assert.ok(!speciesSentence({ ...f, countries: ["A", "B", "C", "D"].map((name) => ({ name, count: 1 })) }).includes("most of all"), "no country stands out");
});

test("habitat: 8 in 10 basins, or all of a few", () => {
  const t = row("air_temp_c", [-4.9, 24.4, 25, 26, 27, 27.3, 28]);
  assert.equal(habitatTiles([t], 41)[0].value, "24.4 to 27.3 °C", "a single stray does not set the range");
  assert.equal(habitatTiles([t], 3)[0].value, "-4.9 to 28 °C");
  assert.equal(habitatTiles([row("forest_pc", [9, 9, 9, 9, 9, 9, 9])], 1)[0].value, "9%");
  assert.match(habitatSentence([t, row("precip_mm", [1, 2, 3, 2000, 5, 6, 7])], 41), /^Its typical basin is hot and wet\. Eight in ten of its 41 basins/);
  assert.match(habitatSentence([t], 30, "native"), /Its typical native basin is hot\. Eight in ten of its 30 native basins lie/);
  assert.equal(habitatSentence([t], 1), "Its one basin on record is hot.");
  assert.equal(habitatSentence([], 4), "");
});

test("species of the same basins, with their share", () => {
  const html = togetherHtml([{ key: "K", name: "Aus <b>", family: "", iucn: "", shared: 5, share: 0.5 }], 10, (s) => String(s).replace(/</g, "&lt;"), () => "Blue fish");
  assert.ok(html.includes("width:50%") && html.includes("5 of 10") && html.includes("Blue fish <em>Aus &lt;b>"));
  assert.equal(togetherHtml([], 10, String), "");
});

test("the groups of a basin: largest first, small ones together", () => {
  const groups = Array.from({ length: 9 }, (_, i) => ({ name: `G${i}`, n: i + 1 }));
  const html = compositionHtml(groups, String);
  assert.ok(html.indexOf("G8") < html.indexOf("G7"));
  assert.match(html, /3 more groups <strong>6</);
  assert.equal(compositionHtml([{ name: "Only", n: 4 }], String), "");
});

test("a basin's figures; missing ones are left out", () => {
  const tiles = basinTiles({ air_temp_c: 12.2, precip_mm: 1020, elevation_m: -999, discharge_m3s: 0 }, { air_temp_c: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 24] });
  assert.deepEqual(tiles.map((t) => t.label), ["Air temperature", "Rain in a year"]);
  assert.equal(tiles[0].note, "months from 0 to 24 °C");
  assert.deepEqual(basinTiles(null, null), []);
});
