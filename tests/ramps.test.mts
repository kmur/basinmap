import { test } from "node:test";
import assert from "node:assert/strict";
import { VISIBLE_LUMINANCE, liftPale, luminance, mix } from "../src/frontend/ramps.ts";
import { METRICS } from "../src/frontend/report.ts";
import { MONTHLY_METRICS } from "../src/frontend/climate.ts";

test("pale first steps are tinted; other scales are untouched", () => {
  assert.ok(luminance("#ffffff") > 0.99 && luminance("#000000") === 0 && luminance("red") === -1);
  assert.equal(mix("#000000", "#ffffff", 0.5), "#808080");
  assert.deepEqual(liftPale(["#f7fbff", "#9ecae1", "#08306b"]), ["#c2deed", "#9ecae1", "#08306b"]);
  assert.ok(luminance(liftPale(["#f7fcf5", "#c7e9c0", "#74c476"])[0]) <= 0.72, "blended further when 60% is not enough");
  const diverging = ["#2c7bb6", "#abd9e9", "#fdae61", "#d7191c"];
  assert.deepEqual(liftPale(diverging), diverging);
  assert.deepEqual(liftPale(["#ffffff"]), ["#ffffff"]);
});

test("no basin with a value is drawn near-white (2026-12-11)", () => {
  const firsts: [string, string][] = [];
  for (const m of METRICS) {
    if (m.ramp.length) firsts.push([m.id, m.ramp[0]]);
    if (m.bands) firsts.push([m.id + " bands", m.bands.colors[0]]);
  }
  for (const m of MONTHLY_METRICS) firsts.push([m.id, m.ramp[0]]);
  assert.ok(firsts.length > 10);
  for (const [id, c] of firsts) assert.ok(luminance(c) <= VISIBLE_LUMINANCE, `${id} starts at ${c}`);
  assert.equal(METRICS.find((m) => m.id === "env_precip_mm")?.ramp[0], "#c6dbef");
});
