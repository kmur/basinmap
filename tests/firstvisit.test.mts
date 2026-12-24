import { test } from "node:test";
import assert from "node:assert/strict";
import { basinHeading, basinSize, basinSummary, dotMargin, hoverHint, mapsButtonText, recordCountries, roughPlace, welcomeLead, freeLabelSide } from "../src/frontend/firstvisit.ts";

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

test("a basin in a sentence: counts, years, threatened and introduced; no claim of absence", () => {
  assert.equal(basinSummary({ records: 1223, species: 8, threatened: 13, introduced: 2, minYear: 1950, maxYear: 2026 }),
    "1,223 records of 8 species, 1950 to 2026. 13 records are of threatened species. 2 species are stated as introduced.");
  assert.equal(basinSummary({ records: 1, species: 1, threatened: 1, minYear: 2019, maxYear: 2019 }), "1 record of 1 species, from 2019. 1 record is of a threatened species.");
  assert.equal(basinSummary({ records: 3, species: 0 }), "3 records, not named to species.");
  assert.match(basinSummary({ records: 0 }), /often means nobody has surveyed or published here/);
});

test("the shared address holds only a rough place", () => {
  assert.deepEqual(roughPlace(-122.67648, 45.52306), [-122.7, 45.5]);
});

test("a hover label keeps off the legend, or stays away", () => {
  const map = { width: 760, height: 300 }, label = { width: 156, height: 61 };
  const legend = { left: 448, top: 123, right: 748, bottom: 244 };
  assert.equal(freeLabelSide({ x: 200, y: 150 }, label, map, [legend]), "bottom", "above the pointer when that is free");
  assert.equal(freeLabelSide({ x: 200, y: 40 }, label, map, [legend]), "top", "not out of the frame");
  assert.equal(freeLabelSide({ x: 400, y: 200 }, label, map, [legend]), "right", "left of the pointer beside the legend");
  assert.equal(freeLabelSide({ x: 80, y: 30 }, label, { width: 160, height: 60 }, []), null);
});
