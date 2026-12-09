// Stage 12e unit tests for src/frontend/compare.ts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { basinSnapshot, compareRows, compareText, sharedSpecies, summaryText } from "../src/frontend/compare.ts";

const manifest = {
  current_version: "v0.9.0",
  provenance: { gbif_doi: "10.15468/dl.zrbh9v" },
  environment: { scalars: { air_temp_c: { scale: 10 }, precip_mm: { scale: 1 }, forest_pc: { scale: 1 }, karst_pc: { scale: 1 },
    human_footprint: { scale: 10 }, groundwater_cm: { scale: 1 }, aridity_index: { scale: 100 }, slope_deg: { scale: 10 } } },
};

function shard(over: any): any {
  return {
    species: over.species,
    environment: {
      scalars: { air_temp_c: 20, precip_mm: 1200, forest_pc: 40, karst_pc: 0, human_footprint: 5, groundwater_cm: 350,
        aridity_index: 0.6, slope_deg: 2.5, elevation_m: 300, ...over.scalars },
      classes: { lithology_class: over.lit ?? 6 },
      monthly: {
        air_temp_c: over.temps ?? [10, 11, 12, 14, 17, 20, 23, 24, 21, 17, 13, 11],
        precip_mm: over.rain ?? [50, 40, 60, 80, 100, 120, 140, 130, 110, 90, 70, 60],
      },
    },
  };
}

const sp = (k: number, cat = "LC") => ({ taxonKey: k, scientificName: `S${k}`, iucnRedListCategory: cat });
const A = basinSnapshot(manifest, { hybas_id: 111, basin_name: "Río A", sub_area_km2: 1000, occurrence_count: 50, min_year: 1990, max_year: 2020 },
  shard({ species: [sp(1), sp(2, "EN"), sp(3)] }), "06");
const B = basinSnapshot(manifest, { hybas_id: 222, basin_name: "Río B", sub_area_km2: 2500, occurrence_count: 80, min_year: 2000, max_year: 2024 },
  shard({ species: [sp(2, "EN"), sp(3), sp(4, "VU"), sp(5)], scalars: { forest_pc: 65, karst_pc: null, human_footprint: 2.5 }, lit: 1,
    temps: [12, 13, 14, 16, 19, 22, 25, 26, 23, 19, 15, 13] }), "06");

test("snapshot keeps what the comparison needs", () => {
  assert.equal(A.id, "111");
  assert.equal(A.species, 3);
  assert.equal(A.threatened, 1);
  assert.deepEqual(A.speciesKeys, ["1", "2", "3"]);
  assert.equal(A.lithology, "Carbonate sedimentary rocks");
  assert.equal(A.scalars.forest_pc, 40);
  assert.equal(A.years, "1990–2020");
  assert.deepEqual(sharedSpecies(A, B), { both: 2, onlyA: 1, onlyB: 2 });
});

test("comparison rows follow the rules", () => {
  const rows = Object.fromEntries(compareRows(A, B, 6).map((r) => [r.key, r]));
  assert.equal(rows.area.diff, "+1500 km²");
  assert.equal(rows.species.diff, "+1");
  assert.equal(rows.threatened.diff, "+1");
  assert.equal(rows.shared.diff, "2 shared");
  assert.equal(rows.month_temp.label, "Air temperature, July");
  assert.equal(rows.month_temp.diff, "+2 °C");
  assert.equal(rows.month_precip.diff, "0 mm");
  assert.equal(rows.forest_pc.a, "40%");
  assert.equal(rows.forest_pc.diff, "+25 pp", "percent fields differ in percentage points");
  assert.equal(rows.karst_pc.b, "–");
  assert.equal(rows.karst_pc.diff, "", "no difference invented for a missing value");
  assert.equal(rows.human_footprint.diff, "−2.5 points");
  assert.equal(rows.groundwater.a, "3.5 m");
  assert.equal(rows.lithology.a, "Carbonate sedimentary rocks");
  assert.equal(rows.lithology.b, "Unconsolidated sediments");
  assert.equal(rows.lithology.diff, "different", "classes are never subtracted");
  assert.equal(rows.aridity_index.a, "0.6 (dry subhumid)");
  assert.equal(rows.precip_mm.diff, "0 mm");
  assert.ok(rows.air_temp_c.diff.startsWith("+2"), rows.air_temp_c.diff);
  assert.equal(compareRows(A, B, 13).find((r) => r.key === "month_temp")!.label, "Air temperature, February", "month wraps");
});

test("copyable summary and comparison carry their sources", () => {
  const text = summaryText(A, manifest, "https://basinmap.org/?report=basin");
  assert.match(text, /^Río A \(HydroBASINS level 6, HYBAS_ID 111, 1000 km²\)/);
  assert.match(text, /GBIF records: 50; species: 3; threatened species \(CR\/EN\/VU\): 1; years: 1990–2020\./);
  assert.match(text, /forest 40%/);
  assert.match(text, /surface material: Carbonate sedimentary rocks/);
  assert.match(text, /doi:10.15468\/dl.zrbh9v/);
  assert.match(text, /BasinATLAS v1.0/);
  assert.match(text, /Report: https:\/\/basinmap.org/);
  const cmp = compareText(A, B, compareRows(A, B, 0), manifest);
  assert.match(cmp, /^\tRío A \(reference\)\tRío B\tDifference\n/);
  assert.match(cmp, /Forest cover\t40%\t65%\t\+25 pp/);
  assert.match(cmp, /percentage points/);
});
