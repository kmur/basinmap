import { test } from "node:test";
import assert from "node:assert/strict";
import { effortNote, effortText, median, onlyHere, onlyHereBadgeHtml, onlyHereText, samplingEffort, yearsTogether } from "../src/frontend/effort.ts";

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

test("records nearby on the same river, for basins with few records (2026-12-13)", async () => {
  const E = await import("../src/frontend/effort.ts");
  const by = E.recordsByBasin({ a: [["U1", 2000, 5, 0], ["D2", 2001, 7, 0]], b: [["U1", 1990, 3, 0], ["H", 1990, 2, 0], ["FAR", 1, 9, 0]] });
  assert.equal(by.get("U1"), 8);
  const up = new Map([["H", 0], ["U1", 1], ["U9", 2], ["FAR", 30]]);
  const down = new Map([["H", 0], ["D1", 1], ["D2", 2]]);
  const near = E.recordedNearby(up, down, by, "H", 10);
  assert.deepEqual(near, { basins: 2, records: 15, up: 1, down: 1 });
  assert.match(E.riverRecordsText(2, near, 10), /^2 records here, but 2 basins within 10 up- or downstream have records \(15\)\.$/);
  assert.match(E.riverRecordsText(0, near, 10), /^No records of this map here, but/);
  assert.equal(E.riverRecordsText(25, near, 10), "", "only for basins with few records");
  assert.equal(E.riverRecordsText(1, { basins: 0, records: 0, up: 0, down: 0 }, 10), "");
  assert.match(E.riverRecordsText(1, { basins: 1, records: 4, up: 1, down: 0 }, 10), /1 basin within 10 upstream has records/);
});

test("river gaps: few-record basins with recorded neighbours up- or downstream (2026-12-13)", async () => {
  const E = await import("../src/frontend/effort.ts");
  // A -> B -> C (outlet); D -> B; E -> D
  const net = { byId: new Map([["A", { down: "B" }], ["B", { down: "C" }], ["C", { down: "0" }], ["D", { down: "B" }], ["E", { down: "D" }]]),
    children: new Map([["B", ["A", "D"]], ["C", ["B"]], ["D", ["E"]]]) };
  const by = new Map([["A", 50], ["E", 3], ["C", 100]]);
  const g = E.riverGaps(net, by, 2, 20);
  assert.deepEqual(g.get("B"), { here: 0, basins: 3, records: 153 }, "C downstream, A and E (2 up) upstream");
  assert.deepEqual(g.get("D"), { here: 0, basins: 2, records: 103 }, "E up; B (empty) and C down");
  assert.ok(!g.has("A"), "well recorded basins are not gaps");
  assert.equal(g.get("E"), undefined, "within two hops downstream E reaches only D and B, which have none");
  assert.deepEqual(E.riverGaps(net, by, 3, 20).get("E"), { here: 3, basins: 1, records: 100 }, "three hops reach C");
});

test("few or no records are explained, more are not", async () => {
  const { fewRecordsNote, FEW_RECORDS } = await import("../src/frontend/effort.ts");
  assert.match(fewRecordsNote(0), /not that these species are absent/);
  assert.match(fewRecordsNote(FEW_RECORDS), /few surveys/);
  assert.equal(fewRecordsNote(FEW_RECORDS + 1), "");
});

test("several maps' years as one", () => {
  assert.deepEqual(yearsTogether([{ 1990: 3, 2000: 1 }, undefined, { 1990: 5, 2010: "2" }]), { 1990: 5, 2000: 1, 2010: 2 });
});
