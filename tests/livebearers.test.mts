import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { isLivebearer, keepGroupBins, keepRecords, keptRelatives, livebearersOf, withoutLivebearersText } from "../src/frontend/livebearers.ts";
import { encodeView, parseView } from "../src/frontend/viewstate.ts";
import { buildFilterChips } from "../src/frontend/filterchips.ts";

const ROWS = [
  { key: "P1", name: "Poecilia reticulata", family: "Poeciliidae", genus: "Poecilia" },
  { key: "P2", name: "Lamprichthys tanganicanus", family: "Poeciliidae", genus: "Lamprichthys" },
  { key: "P3", name: "Gambusia affinis", family: "Poeciliidae" }, // genus from the name
  { key: "G1", name: "Goodea atripinnis", family: "Goodeidae", genus: "Goodea" },
  { key: "G2", name: "Crenichthys baileyi", family: "Goodeidae", genus: "Crenichthys" },
  { key: "A1", name: "Anableps anableps", family: "Anablepidae", genus: "Anableps" },
  { key: "A2", name: "Oxyzygonectes dovii", family: "Anablepidae", genus: "Oxyzygonectes" },
  { key: "F1", name: "Fundulus catenatus", family: "Fundulidae", genus: "Fundulus" },
];

test("livebearers: the three families without their egg-laying genera", () => {
  assert.deepEqual(ROWS.filter(isLivebearer).map((r) => r.key), ["P1", "P3", "G1", "A1"]);
  const lb = livebearersOf(ROWS);
  assert.ok(lb.names.includes("Gambusia") && lb.names.includes("Poeciliidae"));
  assert.ok(!lb.names.includes("Crenichthys"));
  assert.equal(isLivebearer(null), false);
});

test("the filters, run by the map's own style engine", () => {
  const spec: any = createRequire(import.meta.url)("@maplibre/maplibre-gl-style-spec");
  const run = (expr: any, properties: any) => {
    const f = spec.featureFilter(expr);
    return f.filter({ zoom: 5 }, { type: 1, properties });
  };
  const rec = keepRecords(livebearersOf(ROWS));
  assert.equal(run(rec, { speciesKey: "P1", scientificName: "Poecilia reticulata Peters, 1859" }), false);
  assert.equal(run(rec, { speciesKey: "P2", scientificName: "Lamprichthys tanganicanus" }), true);
  assert.equal(run(rec, { speciesKey: "F1", scientificName: "Poecilia catenata Storer" }), true); // an old name: the key decides
  assert.equal(run(rec, { scientificName: "Poecilia Bloch & Schneider, 1801" }), false);
  assert.equal(run(rec, { scientificName: "Goodeidae" }), false);
  assert.equal(run(rec, { scientificName: "Fundulus Lacepède, 1803" }), true);
  assert.equal(run(keepGroupBins(), { family: "Poeciliidae", genus: "Gambusia" }), false);
  assert.equal(run(keepGroupBins(), { family: "Goodeidae", genus: "Empetrichthys" }), true);
  assert.equal(run(keepGroupBins(), { family: "Fundulidae", genus: "Fundulus" }), true);
});

test("the address and the chip", () => {
  assert.match(encodeView({ hideLivebearers: true } as any), /hl=1/);
  assert.equal(parseView("?hl=1", "2026-12-22").hideLivebearers, true);
  assert.equal(parseView("", "2026-12-22").hideLivebearers, undefined);
  assert.deepEqual(buildFilterChips({ livebearers: true }).map((c) => [c.id, c.label, c.removable]), [["livebearers", "Livebearers hidden", true]]);
});

test("the basin card and the key while livebearers are hidden", () => {
  const sp = [{ taxonKey: "P1", count: 1200 }, { taxonKey: "F1", count: 1041 }, { taxonKey: "P2", count: "1" }];
  assert.equal(withoutLivebearersText(sp, new Set(["P1"])), "Without livebearers: 1,042 records of 2 species.");
  assert.equal(withoutLivebearersText(sp.slice(0, 1), new Set(["P1"])), "Without livebearers: no other species recorded.");
  assert.equal(withoutLivebearersText(sp.slice(1), new Set(["P1"])), "");
  assert.equal(withoutLivebearersText([], new Set(["P1"])), "");
  assert.equal(keptRelatives("Poeciliidae"), "lampeyes");
  assert.equal(keptRelatives("Fundulidae"), undefined);
});
