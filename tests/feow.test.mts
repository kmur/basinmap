// 2026-12-19: FEOW ecoregion names and label points (src/frontend/feow.ts)
import { test } from "node:test";
import assert from "node:assert/strict";
import { FEOW, ecoregionLabelPoints, feowAbout, feowName } from "../src/frontend/feow.ts";

test("FEOW names by ID", () => {
  assert.equal(Object.keys(FEOW).length, 426);
  assert.equal(feowName(147), "Ozark Highlands");
  assert.equal(feowAbout(147), "Temperate upland rivers · Nearctic");
  assert.equal(feowName(9999), "");
});

test("one label per ecoregion, at the area-weighted centre of its basins in view", () => {
  const pts = ecoregionLabelPoints([
    { id: 147, box: [-94, 36, -92, 38] }, { id: 147, box: [-92, 36, -90, 38] }, { id: 9999, box: [0, 0, 1, 1] },
  ]);
  assert.equal(pts.length, 1);
  assert.deepEqual([pts[0].name, pts[0].lon, pts[0].lat], ["Ozark Highlands", -92, 37]);
  assert.equal(pts[0].area, 8);
});
