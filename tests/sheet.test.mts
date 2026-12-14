// 2026-12-14: the bottom sheet's resting heights and how it settles.
import { test } from "node:test";
import assert from "node:assert/strict";
import { sheetHeights, sheetOnNewDetails, snapSheet, tapSheet } from "../src/frontend/sheet.ts";

test("resting heights for a phone screen", () => {
  const h = sheetHeights(844);
  assert.equal(h.peek, 190);
  assert.equal(h.half, 439);
  assert.equal(h.full, 788);
  assert.ok(sheetHeights(500).peek <= 150); // short screens: a smaller peek
});

test("letting go settles at the nearest height, or closes well below the peek", () => {
  assert.equal(snapSheet(60, 844), "closed");
  assert.equal(snapSheet(200, 844), "peek");
  assert.equal(snapSheet(400, 844), "half");
  assert.equal(snapSheet(700, 844), "full");
});

test("taps and new details", () => {
  assert.equal(tapSheet("peek"), "half");
  assert.equal(tapSheet("half"), "peek");
  assert.equal(tapSheet("full"), "peek");
  assert.equal(sheetOnNewDetails("closed"), "peek");
  assert.equal(sheetOnNewDetails("full"), "full");
});
