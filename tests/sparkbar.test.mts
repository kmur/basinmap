// 2026-12-20: the basin card's twelve monthly bars (src/frontend/sparkbar.ts)
import { test } from "node:test";
import assert from "node:assert/strict";
import { sparkbarHtml, sparkbarModel, sparkbarSvg, sparkSeriesFor } from "../src/frontend/sparkbar.ts";

const monthly = {
  air_temp_c: [24, 25, 26, 27, 28, 27, 26, 25.5, 25, 24.5, 24, 23.5],
  precip_mm: [200, 180, 150, 90, 40, 10, 5, 8, 30, 120, 190, 210],
  soil_water_pc: [60, 58, 55, 40, 30, 20, 12, 9, 15, 35, 50, 59],
};

test("the series follows the colouring", () => {
  assert.equal(sparkSeriesFor("env_soil_water_min_pc"), "soil_water_pc");
  assert.equal(sparkSeriesFor("env_soil_water_pc"), "soil_water_pc");
  assert.equal(sparkSeriesFor("month_air_temp"), "air_temp_c");
  assert.equal(sparkSeriesFor("season_dry"), "precip_mm");
  assert.equal(sparkSeriesFor("occurrence_count"), "precip_mm");
});

test("driest month for soil water and rainfall, warmest for temperature", () => {
  assert.equal(sparkbarModel(monthly, "soil_water_pc")!.markText, "driest: Aug, 9%");
  assert.equal(sparkbarModel(monthly, "precip_mm")!.markText, "driest: Jul, 5 mm");
  assert.equal(sparkbarModel(monthly, "air_temp_c")!.markText, "warmest: May, 28.0 °C");
  assert.equal(sparkbarModel(monthly, "precip_mm", 2)!.markText, "shown: Mar, 150 mm");
});

test("a basin without the series falls back; gaps and no data give nothing", () => {
  const old = { air_temp_c: monthly.air_temp_c, precip_mm: monthly.precip_mm }; // built before soil water
  assert.equal(sparkbarModel(old, "soil_water_pc")!.series, "precip_mm");
  assert.equal(sparkbarModel({ precip_mm: [...monthly.precip_mm.slice(0, 11), -9999] }, "precip_mm"), null);
  assert.equal(sparkbarModel(null, "precip_mm"), null);
  assert.equal(sparkbarHtml({}, "precip_mm"), "");
});

test("twelve bars, the marked one outlined, negative temperatures drawn", () => {
  const svg = sparkbarSvg(sparkbarModel({ air_temp_c: [-20, -18, -10, 0, 8, 14, 17, 15, 9, 1, -9, -17] }, "air_temp_c")!);
  assert.equal((svg.match(/<rect /g) || []).length, 12);
  assert.equal((svg.match(/stroke="#0f172a"/g) || []).length, 1);
  assert.match(svg, /<title>Jan: -20\.0 °C<\/title>/);
  assert.ok(!/NaN/.test(svg));
});
