// 2026-12-18: lake outlines (HydroLAKES roadmap step 2).
import { test } from "node:test";
import assert from "node:assert/strict";
import { lakePopupHtml, lakesTilesPath } from "../src/frontend/lakes.ts";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

test("lakes path only from releases/lakes/*.pmtiles", () => {
  assert.equal(lakesTilesPath({ tiles: "/releases/lakes/lakes-lakeatlas-v10-r1.pmtiles" }), "/releases/lakes/lakes-lakeatlas-v10-r1.pmtiles");
  assert.equal(lakesTilesPath({ tiles: "/releases/rivers/x.pmtiles" }), "");
  assert.equal(lakesTilesPath({ tiles: "//evil.example/x.pmtiles" }), "");
  assert.equal(lakesTilesPath(undefined), "");
});

test("lake popup: name, type, plain units; no-data left out", () => {
  const v = lakePopupHtml({ Lake_name: "Victoria", Lake_type: 3, Lake_area: 67000, Depth_avg: 40, Vol_total: 2700000,
    Res_time: 8500, Dis_avg: 1100, Elevation: 1135 }, esc);
  assert.match(v, /<strong>Victoria<\/strong>/);
  assert.match(v, /lake with a dam or weir regulating it/);
  assert.match(v, /Area 67,000 km²/);
  assert.match(v, /Volume about 2,700 km³/);
  assert.match(v, /about 23 years on average/);
  assert.match(v, /1,135 m above sea level/);
  const pond = lakePopupHtml({ Lake_name: "", Lake_type: 2, Lake_area: 0.12, Depth_avg: -1, Res_time: 12, Dis_avg: 0.02, Elevation: -9999 }, esc);
  assert.match(pond, /<strong>Reservoir<\/strong>/);
  assert.match(pond, /Area 0\.12 km²/);
  assert.match(pond, /12 days/);
  assert.match(pond, /20 L\/s/);
  assert.doesNotMatch(pond, /Mean depth|sea level/);
  assert.doesNotMatch(lakePopupHtml({ Lake_name: "<b>x" }, esc), /<b>x/);
});
