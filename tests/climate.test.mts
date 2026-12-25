// Stage 12b unit tests for src/frontend/climate.ts (run with Node >= 22.18 type stripping).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  annualMeanTemp,
  annualPrecip,
  bandsFromValues,
  countMonths,
  longestCircularRun,
  monthlyExpression,
  monthlyLevels,
  monthlyMetricById,
  monthlyTableHtml,
  monthlyValues,
  monthMask,
  monthProp,
  niceEdges,
  sampleRamp,
  seasonExpression,
  seasonFromMonths, peakMonths, seasonsText } from "../src/frontend/climate.ts";

test("month properties and releases with monthly tiles", () => {
  assert.equal(monthProp("env_t", 0), "env_t01");
  assert.equal(monthProp("env_p", 11), "env_p12");
  assert.equal(monthProp("env_p", 12), "env_p01");
  assert.equal(monthProp("env_p", -1), "env_p12");
  assert.deepEqual(monthlyLevels({ environment: { tile_monthly: { levels: ["03", "06"] } } }), ["03", "06"]);
  assert.deepEqual(monthlyLevels({ environment: {} }), []);
  assert.deepEqual(monthlyLevels(null), []);
});

test("auto bands: 6 to 12 rounded bands over every month in view", () => {
  for (const [lo, hi] of [[-23.4, 31.2], [0, 846], [12.1, 14.9], [0, 8446], [3, 3]]) {
    const e = niceEdges([lo, (lo + hi) / 2, hi]);
    assert.ok(e.length >= 1 && e.length <= 12, `${lo}..${hi}: ${e.length}`);
    assert.ok(e[0] <= lo, `${lo}..${hi} starts at ${e[0]}`);
    const step = e.length > 1 ? e[1] - e[0] : 1;
    assert.ok(e[e.length - 1] + step >= hi, `${lo}..${hi} ends at ${e[e.length - 1]}`);
    if (hi - lo > 1) assert.ok(e.length >= 5, `${lo}..${hi} gives ${e.length} bands`);
  }
  assert.deepEqual(niceEdges([0, 846]), [0, 100, 200, 300, 400, 500, 600, 700, 800]);
  const feats = [{ properties: { env_p01: 10, env_p06: 400, env_p12: -999 } }, { properties: { env_p03: 5 } }];
  assert.deepEqual(monthlyValues(feats, "env_p").sort((a, b) => a - b), [5, 10, 400]);
  const b = bandsFromValues([0, 846], ["#ffffff", "#000000"], "mm");
  assert.equal(b.colors.length, b.edges.length);
  assert.equal(b.labels[0], "<100 mm");
  assert.equal(b.labels[1], "100–<200 mm");
  assert.equal(b.labels[b.labels.length - 1], "≥800 mm");
  assert.deepEqual(sampleRamp(["#000000", "#ffffff"], 3), ["#000000", "#808080", "#ffffff"]);
  const expr = monthlyExpression("env_t", 2, b);
  assert.equal(expr[0], "case");
  assert.deepEqual(expr[1][1], ["has", "env_t03"]);
  assert.equal(expr[2][0], "step");
  assert.equal(expr[3], "#e5e7eb");
});

test("seasons: longest run wraps December to January; totals; thresholds", () => {
  assert.equal(longestCircularRun(0), 0);
  assert.equal(longestCircularRun(0xfff), 12);
  // Nov, Dec, Jan, Feb (bits 10, 11, 0, 1) plus June alone
  const mask = (1 << 10) | (1 << 11) | 1 | 2 | (1 << 5);
  assert.equal(longestCircularRun(mask), 4);
  assert.equal(countMonths(mask), 5);
  const p = [120, 110, 40, 20, 10, 105, 30, 20, 30, 60, 130, 150];
  assert.equal(monthMask(p, 100, "wet"), mask);
  assert.deepEqual(seasonFromMonths(p, 100, "wet"), { longest: 4, total: 5 });
  assert.deepEqual(seasonFromMonths(p, 50, "dry"), { longest: 3, total: 6 }); // Mar-May and Jul-Sep
  assert.equal(seasonFromMonths(p.slice(0, 11), 100, "wet"), null);
  assert.equal(seasonFromMonths([...p.slice(0, 11), null], 100, "wet"), null, "a missing month gives no answer");
  const wet = monthlyMetricById("season_wet")!;
  const ex = seasonExpression(wet, 100, "longest");
  assert.equal(ex[0], "case");
  assert.equal(ex[1].length, 13); // "all" + twelve "has"
  const step = ex[2];
  const match = step[1];
  assert.equal(match[0], "match");
  const labels = match.slice(2, -1).filter((_: any, i: number) => i % 2 === 0).flat();
  assert.equal(labels.length, 4096, "every month mask is mapped exactly once");
  assert.equal(new Set(labels).size, 4096);
  const total = seasonExpression(monthlyMetricById("season_dry")!, 50, "total");
  assert.equal(total[2][1].slice(2, -1).filter((_: any, i: number) => i % 2 === 0).flat().length, 4096);
});

test("report: annual values only with twelve months; table", () => {
  const t = [12.4, 14.3, 18.1, 22, 25.1, 27.7, 28.9, 29, 27, 22.8, 18.1, 13.9];
  const pr = [50, 53, 33, 55, 96, 95, 74, 78, 141, 89, 52, 43];
  assert.equal(annualPrecip(pr), 859);
  const mean = annualMeanTemp(t)!;
  assert.ok(Math.abs(mean - 21.6) < 0.15, String(mean));
  assert.equal(annualPrecip(pr.slice(0, 11)), null);
  assert.equal(annualMeanTemp([...t.slice(0, 11), null]), null);
  const html = monthlyTableHtml({ air_temp_c: t, precip_mm: pr }, (s: unknown) => String(s));
  assert.match(html, /<table class="month-table">/);
  assert.match(html, /<td>859<\/td>/);
  assert.equal((html.match(/<th>(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)<\/th>/g) || []).length, 12);
  assert.equal(monthlyTableHtml({}, String), "");
});

test("2026-12-24: twelve months of ten thousand basins do not overflow the stack", () => {
  const many = Array.from({ length: 200000 }, (_, i) => -40 + (i % 75));
  assert.ok(niceEdges(many)[0] <= -40);
});

test("the year in one line: wettest, driest and coolest months", () => {
  const precip_mm = [80, 190, 210, 200, 120, 90, 60, 30, 35, 70, 80, 85], air_temp_c = [27, 27, 26, 26, 25, 22, 22, 24, 25, 26, 27, 27];
  assert.equal(seasonsText({ precip_mm, air_temp_c }), "Wettest: Feb–Apr · Driest: Aug–Sep · Coolest: Jun–Jul");
  assert.match(seasonsText({ precip_mm: [300, 200, 100, 50, 10, 5, 5, 10, 60, 100, 200, 290], air_temp_c: Array(12).fill(26) }), /^Wettest: Dec–Jan · Driest: \w+–\w+ · About the same warmth all year$/);
  assert.equal(seasonsText({ precip_mm: Array(12).fill(100) }), "About the same rain all year");
  assert.equal(seasonsText({}), "");
  assert.equal(peakMonths([1, 2, null, 4, 5, 6, 7, 8, 9, 10, 11, 12], true, 1), null);
});

test("over a species' basins the month table has no year", () => {
  const m = { air_temp_c: Array(12).fill(20), precip_mm: Array(12).fill(10) };
  assert.match(monthlyTableHtml(m, String), /Year/);
  assert.doesNotMatch(monthlyTableHtml(m, String, false), /Year|120/);
});
