import { test } from "node:test";
import assert from "node:assert/strict";
import { detailsHeading, referenceLayerNames } from "../src/frontend/exportlabels.ts";

test("an export names the reference layers drawn", () => {
  assert.deepEqual(referenceLayerNames({}), []);
  assert.deepEqual(referenceLayerNames({ rivers: true }), ["HydroRIVERS rivers"]);
  assert.deepEqual(referenceLayerNames({ rivers: true, riverTemperature: true, lakes: true, springs: true, huc8: true }),
    ["HydroRIVERS rivers by modelled water temperature", "HydroLAKES lakes", "springs", "HUC-8 watersheds"]);
  assert.deepEqual(referenceLayerNames({ riverTemperature: true }), [], "temperature colours need the rivers drawn");
});

test("the details card says what it shows", () => {
  assert.equal(detailsHeading("basin"), "Basin details");
  assert.equal(detailsHeading("record"), "Record details");
  assert.equal(detailsHeading(""), "Details");
  assert.equal(detailsHeading(undefined), "Details");
});
