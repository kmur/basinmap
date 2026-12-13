import { test } from "node:test";
import assert from "node:assert/strict";
import { effortNote, effortText, median, onlyHere, onlyHereBadgeHtml, onlyHereText, samplingEffort } from "../src/frontend/effort.ts";

const esc = (s: any) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

test("only-here badge: primary level only, one basin, with the counts", () => {
  const row = { key: "AB1", basin_count: 1, occurrence_count: 14 };
  const o = onlyHere(row, 12, "06", "06", "level 6");
  assert.deepEqual(o, { here: 12, total: 14, outside: 2, levelLabel: "level 6" });
  assert.equal(onlyHereText(o!), "Only recorded in this basin (level 6, GBIF): 12 records; 2 more outside every basin");
  assert.equal(onlyHere(row, 12, "08", "06", "level 8"), null, "other levels: no badge");
  assert.equal(onlyHere(row, 12, "03", "06", "level 3"), null);
  assert.equal(onlyHere({ ...row, basin_count: 2 }, 12, "06", "06", "level 6"), null);
  assert.equal(onlyHere(null, 12, "06", "06", "level 6"), null);
  assert.equal(onlyHere(row, 0, "06", "06", "level 6"), null);
  const one = onlyHere({ basin_count: 1, occurrence_count: 1 }, 1, "06", "06", "level 6")!;
  assert.equal(onlyHereText(one), "Only recorded in this basin (level 6, GBIF): 1 record");
  const html = onlyHereBadgeHtml(one, esc);
  assert.match(html, /only basin · 1 record</);
  assert.match(html, /not of a narrow range/);
  assert.equal(onlyHereBadgeHtml(null, esc), "");
});

test("median, not mean, of records per species", () => {
  assert.equal(median([1, 1, 1, 2000]), 1);
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([]), 0);
  const shard = {
    species: [{ count: 2000 }, ...Array.from({ length: 10 }, () => ({ count: 1 }))],
    temporal_histogram: { "1962": 10, "1998": 500, "2024": 1400 },
  };
  const e = samplingEffort(shard, 2015);
  assert.equal(e.medianPerSpecies, 1);
  assert.ok(e.meanPerSpecies > 180);
  assert.equal(e.years, 3);
  assert.equal(e.undated, 105);
  assert.equal(e.singletons, 10);
  assert.equal(effortText(e), "3 years with records (1962–2024) · median 1 record per species · 10 of 11 species from a single record · last recorded 2024");
  assert.match(effortNote(e, 2026), /single record/);
});

test("thin and old sampling notes", () => {
  const once = samplingEffort({ species: [{ count: 3 }, { count: 2 }], temporal_histogram: { "1962": 5 } });
  assert.equal(effortText(once), "1 year with records (1962) · median 2.5 records per species · 0 of 2 species from a single record · last recorded 1962");
  assert.match(effortNote(once, 2026), /very few years/);
  const old = samplingEffort({ species: Array.from({ length: 6 }, () => ({ count: 20 })), temporal_histogram: { "1970": 40, "1975": 40, "1980": 40 } });
  assert.equal(effortNote(old, 2026), "No records since 1980: the list may be out of date.");
  const fine = samplingEffort({ species: Array.from({ length: 6 }, () => ({ count: 20 })), temporal_histogram: { "2010": 40, "2020": 40, "2024": 40 } });
  assert.equal(effortNote(fine, 2026), "");
  assert.equal(effortText(samplingEffort({})), "");
  assert.equal(samplingEffort({ species: [{ count: 4 }], temporal_histogram: {} }).years, 0);
  assert.match(effortText(samplingEffort({ species: [{ count: 4 }] })), /^no dated records/);
});
