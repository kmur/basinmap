import { test } from "node:test";
import assert from "node:assert/strict";
import { basinHeading, basinSize, dotMargin, hoverHint, mapsButtonText, recordCountries, welcomeLead } from "../src/frontend/firstvisit.ts";

test("the welcome note names the map that is open", () => {
  assert.equal(welcomeLead("default", "Killifish (Cyprinodontiformes): worldwide"), "Killifishes around the world.");
  assert.equal(welcomeLead("cichlidae", "Cichlids (Cichlidae)"), "Cichlids (Cichlidae).");
  assert.equal(welcomeLead("x", ""), "Freshwater life around the world.");
  assert.equal(mapsButtonText(38), "Choose from 38 maps");
});

test("a basin named only by its code gets a readable heading", () => {
  assert.equal(basinHeading("HydroBASINS 782913", ["Gabon"]), "River basin · Gabon");
  assert.equal(basinHeading("HydroBASINS 782913", ["A", "B", "C", "D"]), "River basin · A, B and 2 more");
  assert.equal(basinHeading("McKenzie River", ["United States"]), "McKenzie River");
  assert.deepEqual(recordCountries({ CA: 9, US: 90, MX: 1, unknown: 50 }), ["US", "CA"], "most records first, no strays");
  assert.deepEqual(recordCountries(undefined), []);
  assert.equal(basinHeading("HydroBASINS 782913"), "River basin");
  assert.equal(basinHeading("McKenzie River"), "McKenzie River");
  assert.equal(basinHeading(undefined), "River basin");
});

test("basin sizes and the label under the mouse", () => {
  assert.deepEqual([3, 6, 8].map(basinSize), ["Major river basin", "Medium-sized river basin", "Small catchment"]);
  assert.equal(basinSize(undefined), "");
  assert.equal(hoverHint(12), "Click for species and habitat");
  assert.equal(hoverHint(0), "No records yet · click for habitat");
});

test("a click margin around dots: narrow when they crowd, wide for single dots and fingers", () => {
  assert.equal(dotMargin(5, false), 3);
  assert.equal(dotMargin(9, false), 8);
  assert.equal(dotMargin(5, true), 14);
});
