import { test } from "node:test";
import assert from "node:assert/strict";
import { MIN_MAP_WIDTH, PANEL_LIMITS, clampWidth, readSettings } from "../src/frontend/panels.ts";

test("widths stay within limits and leave room for the map", () => {
  assert.equal(clampWidth("left", 100, 1600, 360), PANEL_LIMITS.left.min);
  assert.equal(clampWidth("left", 900, 1600, 360), PANEL_LIMITS.left.max);
  assert.equal(clampWidth("left", 400, 1600, 360), 400);
  // A small window: the map keeps MIN_MAP_WIDTH.
  assert.equal(clampWidth("right", 700, 1100, 300), 1100 - 300 - MIN_MAP_WIDTH);
  // Never below the minimum, even when the window is tiny.
  assert.equal(clampWidth("right", 700, 700, 300), PANEL_LIMITS.right.min);
  assert.equal(clampWidth("left", NaN, 1600, 0), PANEL_LIMITS.left.def);
  assert.equal(clampWidth("drawer", 2000, 1600, 0), PANEL_LIMITS.drawer.max);
});

test("saved settings are checked", () => {
  assert.deepEqual(readSettings('{"left":350,"right":5000,"hideLeft":true,"hideRight":"yes","drawers":{"report-drawer":700,"<x>":500,"loc-drawer":10}}'),
    { left: 350, right: 0, hideLeft: true, hideRight: false, drawers: { "report-drawer": 700 } });
  assert.deepEqual(readSettings("not json"), { left: 0, right: 0, hideLeft: false, hideRight: false, drawers: {} });
  assert.deepEqual(readSettings(null), { left: 0, right: 0, hideLeft: false, hideRight: false, drawers: {} });
});
