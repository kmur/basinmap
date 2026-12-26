import { test } from "node:test";
import assert from "node:assert/strict";
import { defaultRegions, regionStats, basinMonths, climateFeatures, climateMatch, matchCsv, matchLayer, matchRows, matchSummary, parseClimate,
  regionCounts, regionOf, scoreOf, sourceBasins, SOURCE_COLOR, RECORDED_COLOR, SCORE_STEP } from "../src/frontend/climatematch.ts";

// Monthly climates in the table's units: tenths of a degree C, mm.
const temperate = [-50, -30, 20, 80, 140, 190, 220, 210, 160, 90, 30, -20];
const warmer = temperate.map((v) => v + 10);
const tropical = [270, 272, 275, 278, 280, 279, 276, 275, 276, 277, 275, 272];
const southern = [...temperate.slice(6), ...temperate.slice(0, 6)]; // same climate, seasons swapped
const wet = [60, 50, 70, 80, 100, 110, 120, 110, 90, 80, 70, 60];
const rain = [300, 280, 260, 200, 150, 120, 100, 120, 150, 200, 260, 300];
const row = (id: string, t: number[], p: number[]) => [Number(id), ...t, ...p];
const doc = { rows: [
  row("7060000001", temperate, wet), // recorded (source)
  row("7060000002", warmer, wet), // nearly the same
  row("1060000003", tropical, rain), // very different
  row("6060000004", southern, wet.slice(6).concat(wet.slice(0, 6))), // southern hemisphere twin
  row("2060000005", temperate.map((v) => v + 60), wet.map((v) => v * 2)), // somewhat different
  [123, 1, 2], // malformed: left out
] };

test("features summarise the year, so seasons swapped give the same values", () => {
  const a = climateFeatures(temperate.map((v) => v / 10), wet);
  const b = climateFeatures(southern.map((v) => v / 10), wet.slice(6).concat(wet.slice(0, 6)));
  a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-9, `feature ${i}`));
  assert.equal(a.length, 8);
  assert.ok(Math.abs(a[1] - 22) < 1e-9 && Math.abs(a[2] + 5) < 1e-9);
});

test("parse, distance and scores", () => {
  const table = parseClimate(doc);
  assert.equal(table.ids.length, 5);
  assert.deepEqual(basinMonths(table, "7060000001")!.t.slice(0, 2), [-5, -3]);
  assert.equal(basinMonths(table, "999"), null);
  const src = sourceBasins([["7060000001", 1950, 12, 0]], "native");
  const res = climateMatch(table, src.ids, src.recorded, src.left);
  const d = (id: string) => res.dist[table.index.get(id)!];
  assert.equal(d("7060000001"), 0);
  assert.ok(Math.abs(d("6060000004")) < 1e-6, "seasons swapped: same climate");
  assert.ok(d("7060000002") < d("2060000005") && d("2060000005") < d("1060000003"));
  assert.equal(scoreOf(0), 10);
  assert.equal(scoreOf(SCORE_STEP * 0.99), 10);
  assert.equal(scoreOf(SCORE_STEP * 1.01), 9);
  assert.equal(scoreOf(5), 0);
  assert.equal(scoreOf(Infinity), 0);
  const rows = matchRows(table, res, 0);
  assert.equal(rows.length, 4, "recorded basin left out");
  assert.equal(rows[0].id, "6060000004");
  assert.equal(rows[0].nearest, "7060000001");
  assert.equal(rows[rows.length - 1].id, "1060000003");
  assert.equal(matchRows(table, res, 0, true).length, 5);
  assert.ok(matchRows(table, res, 10).every((r) => r.score === 10));
  assert.match(matchSummary(res, rows, 0, "native"), /From 1 basin \(its basins with no record stated as introduced\): 4 basins/);
  const layer = matchLayer(res, rows);
  assert.equal(layer.ids[0], "7060000001");
  assert.equal(layer.color[3], SOURCE_COLOR);
  assert.equal(layer.ids.length, 5);
  const csv = matchCsv(rows, "Esox lucius", (id) => (id === "6060000004" ? [-70.1234, -40.5] : null));
  assert.match(csv, /^species,hybas_id,region,climate_score/);
  assert.match(csv, /Esox lucius,6060000004,South America,10,0.000,7060000001,-70.123,-40.500/);
});

test("source basins: native leaves out stated introductions and, with enough basins, single records", () => {
  const rows = [["1000001", 1900, 5, 0], ["1000002", 1990, 3, 2], ["1000003", 2000, 1, 0], ["bad", 2000, 1, 0]];
  const nat = sourceBasins(rows, "native");
  assert.deepEqual(nat.ids, ["1000001", "1000003"]);
  assert.equal(nat.left.introduced, 1);
  assert.equal(nat.recorded.size, 3);
  assert.deepEqual(sourceBasins(rows, "all").ids, ["1000001", "1000002", "1000003"]);
  const many = Array.from({ length: 12 }, (_, i) => [String(1000100 + i), 2000, 4, 0]).concat([["1000999", 2001, 1, 0]]);
  const m = sourceBasins(many, "native");
  assert.equal(m.ids.length, 12);
  assert.equal(m.left.single, 1);
});

test("no climate for the sources, regions, layer colours", () => {
  const table = parseClimate(doc);
  const res = climateMatch(table, ["555"], new Set(["555"]));
  assert.equal(res.sources.length, 0);
  assert.equal(res.left.noClimate, 1);
  assert.match(matchSummary(res, [], 7, "all"), /None of the chosen basins has climate values/);
  assert.equal(regionOf("4060000001"), "Asia");
  assert.equal(regionOf("x"), "");
  assert.deepEqual(regionCounts([{ id: "4", score: 9, dist: 0, nearest: "", recorded: false }, { id: "41", score: 9, dist: 0, nearest: "", recorded: false },
    { id: "1", score: 9, dist: 0, nearest: "", recorded: false }]), [{ region: "Asia", n: 2 }, { region: "Africa", n: 1 }]);
  const two = climateMatch(table, ["7060000001"], new Set(["7060000001", "1060000003"]));
  const layer = matchLayer(two, []);
  assert.equal(layer.color[5], RECORDED_COLOR);
  assert.deepEqual(matchLayer({ ...two, sources: [], recorded: new Set() }, []), { ids: [], color: "rgba(0,0,0,0)" });
});

test("regions: records began earliest, robust to one misdated record; a chosen set limits the sources", () => {
  // Asia from 1904 (three basins by 1910); North America: one record dated 1880, then 2001 on.
  const rows = [["4060000001", 1904, 9, 0], ["4060000002", 1908, 3, 0], ["4060000003", 1910, 2, 0], ["4060000004", 1990, 2, 0],
    ["7060000001", 1880, 1, 0], ["7060000002", 2001, 4, 0], ["7060000003", 2003, 6, 1], ["7060000004", 2005, 2, 0],
    ["5060000001", 0, 1, 0]];
  const stats = regionStats(rows);
  assert.deepEqual(stats.map((s) => [s.code, s.basins, s.onset]), [["4", 4, 1910], ["7", 4, 2003], ["5", 1, 0]]);
  assert.deepEqual([...defaultRegions(stats)], ["4"]);
  assert.deepEqual([...defaultRegions([{ code: "1", name: "Africa", basins: 2, onset: 0 }])], ["1"]);
  const src = sourceBasins(rows, "native", defaultRegions(stats));
  assert.deepEqual(src.ids, ["4060000001", "4060000002", "4060000003", "4060000004"]);
  assert.equal(src.left.region, 5);
  assert.equal(src.recorded.size, 9);
  assert.equal(sourceBasins(rows, "all", new Set(["4", "7"])).ids.length, 8);
  const table = parseClimate(doc);
  const res = climateMatch(table, ["7060000001"], new Set(["7060000001"]));
  assert.match(matchSummary(res, [], 8, "native", ["Asia"]), /its basins in Asia with no record stated/);
});

test("basins chosen beforehand are the sources; the warning is in the table (2026-12-26)", () => {
  const rows = [["7060000001", 1900, 5, 0], ["7060000002", 1990, 3, 0], ["1060000003", 2000, 4, 0]];
  const chosen = sourceBasins(rows, "native", null, new Set(["7060000001", "7060000002"]));
  assert.deepEqual([chosen.ids, chosen.left.introduced, chosen.recorded.size], [["7060000001", "7060000002"], 1, 3]);
  assert.match(matchCsv([], "X", () => null), /# Exploratory screening, not a prediction/);
});
