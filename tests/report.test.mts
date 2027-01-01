// Stage 10 unit tests for src/frontend/report.ts (pure helpers; run with Node >= 22.18 type stripping).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  availableMetrics,
  basinLevels,
  browseCountries,
  checklistCsv,
  choroplethExpression,
  climateChartSvg,
  contextValues,
  countryName,
  envDivisor,
  envValue,
  exportFileName,
  filterChecklist,
  habitatIndicators,
  aridityClass,
  legendStops,
  distinctLabels,
  LITHOLOGY_LABELS,
  levelAtZoom,
  levelZoomRanges,
  neededZoomRanges,
  metricById,
  metricDomain,
  metresPerPixel,
  pdfFromJpeg,
  scaleBar,
  shardEntry,
  sortChecklist,
  DEFAULT_METRIC,
} from "../src/frontend/report.ts";

const oldManifest = {
  environment: { scalars: { lake_pc: { scale: null }, human_footprint: { scale: null }, regulation_pc: { scale: null },
    forest_pc: { scale: null }, air_temp_c: { scale: 10 }, wetland_pc: { scale: null }, protected_pc: { scale: null } } },
  layers: {
    basins: { path: "/releases/v0.5.0/basins.pmtiles", min_zoom: 0, max_zoom: 7, source_layer: "basins" },
    basin_levels: {
      "06": { level: 6, primary: true, min_zoom: 0, max_zoom: 7 },
      "03": { level: 3, primary: false, min_zoom: 0, max_zoom: 5, source_layer: "basins", pmtiles: [{ path: "/l3.pmtiles", min_zoom: 0, max_zoom: 5 }] },
      "08": { level: 8, primary: false, min_zoom: 5, max_zoom: 10, source_layer: "basins", pmtiles: [{ path: "/l8.pmtiles", min_zoom: 5, max_zoom: 10 }] },
    },
  },
};
const newManifest = { environment: { scalars: { lake_pc: { scale: 10 }, human_footprint: { scale: 10 } } } };

test("BasinATLAS factors: divide only releases built before the factors were confirmed", () => {
  assert.equal(envDivisor(oldManifest, "lake_pc"), 10);
  assert.equal(envDivisor(oldManifest, "forest_pc"), 1);
  assert.equal(envDivisor(newManifest, "lake_pc"), 1); // already divided by the pipeline
  assert.equal(envValue(oldManifest, "human_footprint", 492), 49.2);
  assert.equal(envValue(newManifest, "human_footprint", 49.2), 49.2);
  assert.equal(envValue(oldManifest, "lake_pc", null), null);
});

test("metrics: environment options only with BasinATLAS; domains and expressions", () => {
  assert.deepEqual(availableMetrics({}).map((m) => m.id), ["none", "all_fishes", "fish_studied", "fish_narrow", "fish_urgent", "fish_priority", "occurrence_count", "species_count", "threatened_count", "sparse_records"]);
  // 2026-12-13: outlines only is the default; an unknown id still falls back to the record counts
  assert.equal(DEFAULT_METRIC, "none");
  assert.equal(choroplethExpression(metricById("none"), [0, 1], 1), "rgba(0,0,0,0)");
  assert.deepEqual(legendStops(metricById("none"), [0, 1]), []);
  assert.equal(metricById("no-such-metric").id, "occurrence_count");
  assert.ok(availableMetrics(oldManifest).some((m) => m.id === "env_lake_pc"));
  assert.ok(!availableMetrics(oldManifest).some((m) => m.id === "env_precip_mm")); // not in this manifest's scalars
  assert.deepEqual(metricDomain([3, 0, 120], "count"), [0, 120]);
  const vals = Array.from({ length: 101 }, (_, i) => i); // 0..100
  assert.deepEqual(metricDomain([...vals, 5000], "value"), [2, 99]); // the 5000 outlier is trimmed
  assert.deepEqual(metricDomain([], "value"), [0, 1]);
  const lake: any = choroplethExpression(metricById("env_lake_pc"), [0, 50], 10);
  assert.equal(lake[0], "case");
  assert.deepEqual(lake[1][1], ["has", "env_lake_pc"]); // and not the -999 no-data value
  assert.deepEqual(lake[2][2], ["/", ["to-number", ["get", "env_lake_pc"], 0], 10]);
  const counts: any = choroplethExpression(metricById("species_count"), [0, 100], 1);
  assert.equal(counts[0], "interpolate");
  const stops = legendStops(metricById("species_count"), [0, 100]);
  assert.equal(stops.length, 4);
  assert.equal(stops[0].label, "0");
  assert.equal(stops[3].label, "100");
  assert.equal(legendStops(metricById("env_air_temp_c"), [-6, 24])[1].label, "4");
  // 2026-12-14: a narrow range does not repeat labels (0 0 1 1, 25.6 25.6 25.7 25.7)
  assert.deepEqual(legendStops(metricById("species_count"), [0, 1]).map((s: any) => s.label), ["0", "", "", "1"]);
  const narrow = legendStops(metricById("env_air_temp_c"), [25.6, 25.7]).map((s: any) => s.label);
  assert.equal(narrow[0], "25.6");
  assert.equal(narrow[3], "25.7");
  assert.equal(new Set(narrow.filter(Boolean)).size, narrow.filter(Boolean).length);
  const lab = (xs: string[]) => distinctLabels(xs.map((label) => ({ color: "#000", label }))).map((s) => s.label);
  assert.deepEqual(lab(["0", "1", "1", "2"]), ["0", "1", "", "2"]);
  assert.deepEqual(lab(["5", "5", "5", "5"]), ["5", "", "", ""]);
  assert.deepEqual(lab(["0", "4", "14", "24"]), ["0", "4", "14", "24"]);
});

test("the map is made with only the levels a zoom needs: its own and the nested outlines'", () => {
  const levels = basinLevels(oldManifest);
  const auto = neededZoomRanges(levels, "auto");
  const at = (z: number) => Object.keys(auto).filter((k) => z >= auto[k][0] && z < auto[k][1]);
  assert.deepEqual(at(2), ["03"]);
  assert.deepEqual(at(6.5), ["03", "06"]); // no Level 8: it starts at zoom 7
  assert.ok(at(8).includes("08") && at(8).includes("06"));
  assert.deepEqual(neededZoomRanges(levels, "08"), { "03": [0, 0], "06": [0, 0], "08": [5, 24] });
});

test("HydroBASINS levels: auto switches L3 -> L6 -> L8 by zoom; a chosen level shows at every zoom", () => {
  const levels = basinLevels(oldManifest);
  assert.deepEqual(levels.map((l) => [l.key, l.primary]), [["03", false], ["06", true], ["08", false]]);
  const auto = levelZoomRanges(levels, "auto");
  assert.deepEqual(auto, { "03": [0, 4], "06": [4, 7], "08": [7, 24] });
  assert.equal(levelAtZoom(auto, 2), "03");
  assert.equal(levelAtZoom(auto, 5.5), "06");
  assert.equal(levelAtZoom(auto, 9), "08");
  const fixed = levelZoomRanges(levels, "08");
  assert.deepEqual(fixed["08"], [5, 24]); // no Level 8 tiles below zoom 5
  assert.deepEqual(fixed["03"], [0, 0]);
  const single = basinLevels({ layers: { basins: { path: "/b.pmtiles", min_zoom: 0, max_zoom: 9 } } });
  assert.deepEqual(levelZoomRanges(single, "auto"), { "06": [0, 24] });
});

test("shard lookup handles grouped Level 8 documents", () => {
  const grouped = { release_version: "v", level: 8, basins: { "7080000001": { species: [1] } } };
  assert.deepEqual(shardEntry(grouped, "7080000001"), { species: [1] });
  assert.equal(shardEntry(grouped, "missing"), null);
  const single = { basin: {}, species: [] };
  assert.equal(shardEntry(single, "x"), single);
});

test("climate chart and habitat indicators", () => {
  const monthly = { air_temp_c: [12.4, 14.3, 18.1, 22, 25.1, 27.7, 28.9, 29, 27, 22.8, 18.1, 13.9],
    precip_mm: [50, 53, 33, 55, 96, 95, 74, 78, 141, 89, 52, 43] };
  const svg = climateChartSvg(monthly, 340, 190);
  assert.match(svg, /^<svg /);
  assert.equal((svg.match(/<rect /g) || []).length, 12);
  assert.match(svg, /precipitation 859 mm per year/);
  assert.match(svg, /<polyline /);
  assert.equal(climateChartSvg({}, 340, 190), "");
  const cold = climateChartSvg({ air_temp_c: [-20, -18, -10, 0, 6, 12, 15, 13, 7, -2, -12, -18], precip_mm: Array(12).fill(20) }, 340, 190);
  assert.match(cold, /stroke-dasharray/); // zero line when temperatures go below 0
  const ind = habitatIndicators(oldManifest, { forest_pc: 21, wetland_pc: 16, lake_pc: 50, protected_pc: 5, human_footprint: 88 });
  assert.deepEqual(ind.map((i) => i.key), ["forest_pc", "wetland_pc", "lake_pc", "protected_pc", "human_footprint"]);
  assert.equal(ind[2].display, "5%");
  assert.equal(ind[4].display, "8.8 of 50");
  assert.ok(Math.abs(ind[4].fraction - 0.176) < 1e-9);
  assert.equal(habitatIndicators(oldManifest, {})[0].display, "no data");
  const ctx = contextValues(oldManifest, { air_temp_c: 21.6, regulation_pc: 120 });
  assert.deepEqual(ctx.map((c) => c.display), ["21.6 °C", "12 %"]);
});

test("checklist filter, sort and CSV", () => {
  const sp = [
    { scientificName: "Fundulus similis", family: "Fundulidae", iucnRedListCategory: "LC", count: 10, taxonKey: 1 },
    { scientificName: "Aphanius iberus", family: "Cyprinodontidae", iucnRedListCategory: "EN", count: 3, taxonKey: 2, firstYear: 1990, lastYear: 2020 },
    { scientificName: "Cyprinodon, sp.", family: "Cyprinodontidae", iucnRedListCategory: "", count: 5, taxonKey: 3 },
  ];
  assert.deepEqual(filterChecklist(sp, "", "threatened").map((s) => s.taxonKey), [2]);
  assert.deepEqual(filterChecklist(sp, "cyprino", "").map((s) => s.taxonKey), [2, 3]);
  // 2027-01-01: a genus typed in full is that genus, not another fish's second word; anything else is looked for everywhere
  const gobies = [{ name: "Periophthalmus gracilis", family: "Oxudercidae", key: 1 }, { name: "Amblyeleotris periophthalmus", family: "Gobiidae", key: 2 }, { name: "Periophthalmodon schlosseri", family: "Oxudercidae", key: 3 }];
  const keys = (q: string, isGenus = (w: string) => w === "periophthalmus") => filterChecklist(gobies, q, "", isGenus).map((s) => s.key);
  assert.deepEqual(keys(" Periophthalmus "), [1]);
  assert.deepEqual(keys("periophthalm"), [1, 2, 3]);
  assert.deepEqual(keys("amblyeleotris perio"), [2]);
  assert.deepEqual(keys("periophthalmus", () => false), [1, 2]);
  assert.deepEqual(keys("oxudercidae"), [1, 3]);
  assert.deepEqual(sortChecklist(sp, "name").map((s) => s.taxonKey), [2, 3, 1]);
  assert.deepEqual(sortChecklist(sp, "iucn").map((s) => s.taxonKey), [2, 1, 3]);
  assert.deepEqual(sortChecklist(sp, "count").map((s) => s.taxonKey), [1, 3, 2]);
  const csv = checklistCsv(sp, { title: "Basin 771", version: "v0.5.0", doi: "10.15468/dl.x" });
  const lines = csv.trim().split("\n");
  assert.match(lines[0], /https:\/\/doi.org\/10.15468\/dl.x/);
  assert.equal(lines.length, 5);
  assert.equal(lines[3], "Aphanius iberus,,2,Cyprinodontidae,EN,3,1990,2020");
  assert.match(lines[4], /^"Cyprinodon, sp\.",,3,/);
  // 2026-12-14: the authority column, from the caller's species index
  const withAuth = checklistCsv(sp, { title: "B", authorityOf: (k: any) => (String(k) === "2" ? "(Valenciennes, 1846)" : "") }).trim().split("\n");
  assert.match(withAuth[1], /^scientificName,scientificNameAuthorship,taxonKey,/);
  assert.equal(withAuth[3], 'Aphanius iberus,"(Valenciennes, 1846)",2,Cyprinodontidae,EN,3,1990,2020');
});

test("country browser", () => {
  const doc = { countries: [
    { code: "US", continent: "NA", species_count: 120 },
    { code: "MX", continent: "NA", species_count: 300 },
    { code: "ES", continent: "EU", species_count: 6 },
    { code: "unknown", continent: "", species_count: 2 },
  ] };
  assert.deepEqual(browseCountries(doc, "NA", "", "en").map((c: any) => c.code), ["MX", "US"]);
  assert.deepEqual(browseCountries(doc, "", "spa", "en").map((c: any) => c.code), ["ES"]);
  assert.deepEqual(browseCountries(doc, "unknown", "", "en").map((c: any) => c.code), ["unknown"]);
  assert.equal(countryName("ES", "en"), "Spain");
  assert.equal(countryName("unknown", "en"), "Country not recorded");
});

test("export: scale bar, PDF structure, file names", () => {
  const mpp = metresPerPixel(0, 0);
  assert.ok(Math.abs(mpp - 78271.517) < 1);
  const bar = scaleBar(12.3, 120); // up to 1476 m
  assert.deepEqual([bar.metres, bar.label], [1000, "1 km"]);
  assert.ok(Math.abs(bar.px - 1000 / 12.3) < 1e-9);
  assert.equal(scaleBar(0.5, 100).label, "50 m");
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 0xff, 0xd9]);
  const pdf = pdfFromJpeg(jpeg, 1600, 900, "Killifish (worldwide)");
  const text = Buffer.from(pdf).toString("latin1");
  assert.ok(text.startsWith("%PDF-1.4"));
  assert.ok(text.trimEnd().endsWith("%%EOF"));
  assert.match(text, /\/MediaBox \[0 0 841.89 595.28\]/); // landscape A4 for a wide map
  assert.match(text, /\/Width 1600 \/Height 900/);
  const xrefAt = Number(/startxref\n(\d+)/.exec(text)![1]);
  assert.ok(text.slice(xrefAt).startsWith("xref"));
  const offsets = [...text.slice(xrefAt).matchAll(/^(\d{10}) 00000 n $/gm)].map((m) => Number(m[1]));
  assert.equal(offsets.length, 6);
  offsets.forEach((off, i) => assert.ok(text.slice(off).startsWith(`${i + 1} 0 obj`), `object ${i + 1} offset`));
  assert.match(text, /\/Title \(Killifish worldwide\)/);
  assert.equal(exportFileName("Killifish: worldwide!", "png", new Date("2026-11-21T12:00:00Z")), "killifish-worldwide-2026-11-21.png");
});

test("Stage 12a: fixed-band layers, legends and the new basin readings", () => {
  const m12 = { environment: { scalars: { slope_deg: { scale: 10 }, aridity_index: { scale: 100 }, karst_pc: { scale: 1 },
    inundation_pc: { scale: 1 }, inundation_min_pc: { scale: 1 }, inundation_max_pc: { scale: 1 }, groundwater_cm: { scale: 1 },
    forest_pc: { scale: 1 } } } };
  const ids = availableMetrics(m12).map((m) => m.id);
  for (const id of ["env_slope_deg", "env_aridity_index", "env_karst_pc", "env_inundation_pc"]) assert.ok(ids.includes(id), id);
  assert.ok(!availableMetrics(newManifest).map((m) => m.id).includes("env_karst_pc"), "older releases do not offer the new layers");
  const karst = metricById("env_karst_pc");
  const expr = choroplethExpression(karst, [0, 1], 1);
  assert.equal(expr[0], "case");
  assert.deepEqual(expr[1], ["all", ["has", "env_karst_pc"], [">", ["to-number", ["get", "env_karst_pc"], 0], -999]]);
  const step = expr[2];
  assert.equal(step[0], "step");
  assert.equal(step[2], karst.bands!.colors[0]); // exactly zero gets its own band
  assert.equal(step[3], 0.001);
  assert.equal(expr[3], "#e5e7eb"); // missing stays grey
  const stops = legendStops(karst, [0, 1]);
  assert.equal(stops.length, 5);
  assert.equal(stops[1].label, ">0–<10%");
  for (const m of availableMetrics(m12).filter((x) => x.kind === "bands")) {
    assert.equal(m.bands!.colors.length, m.bands!.labels.length, m.id);
    assert.equal(m.bands!.colors.length, m.bands!.edges.length, m.id);
    assert.ok(m.source && m.about, m.id);
  }
  assert.equal(envValue(m12, "slope_deg", -999), null); // BasinATLAS no-data
  assert.equal(contextValues(m12, { slope_deg: -999 }).length, 0);
  assert.equal(aridityClass(0.03), "hyper-arid");
  assert.equal(aridityClass(0.65), "humid");
  assert.equal(aridityClass(null), "");
  assert.equal(LITHOLOGY_LABELS[6], "Carbonate sedimentary rocks");
  assert.equal(Object.keys(LITHOLOGY_LABELS).length, 16);
  const ctx = contextValues(m12, { slope_deg: 4.2, aridity_index: 0.42, inundation_min_pc: 2, inundation_max_pc: 18, groundwater_cm: 350 }, { lithology_class: 6 });
  const byKey = Object.fromEntries(ctx.map((c) => [c.key, c.display]));
  assert.equal(byKey.slope_deg, "4.2°");
  assert.equal(byKey.aridity_index, "0.42 (semi-arid)");
  assert.equal(byKey.inundation_annual, "2–18%");
  assert.equal(byKey.groundwater_cm, "3.5 m below ground");
  assert.equal(byKey.lithology_class, "Carbonate sedimentary rocks");
  const ind = habitatIndicators({ environment: { scalars: { forest_pc: {}, karst_pc: {}, inundation_pc: {} } } }, { forest_pc: 40, karst_pc: 0, inundation_pc: 12 });
  assert.deepEqual(ind.map((i) => i.key), ["forest_pc", "karst_pc", "inundation_pc"]);
  assert.equal(ind[1].display, "0%"); // zero is a value, not missing
});

test("Few GBIF records: bands from record count and last year, evaluated like MapLibre (2026-12-13)", async () => {
  const R = await import("../src/frontend/report.ts");
  const m = R.metricById("sparse_records");
  assert.equal(m.kind, "bands");
  assert.equal(m.group, "GBIF records");
  const expr = R.choroplethExpression(m, [0, 1], 1);
  const ev = (e: any, p: any): any => {
    if (!Array.isArray(e)) return e;
    const [op, ...a] = e;
    if (op === "get") return p[a[0]];
    if (op === "coalesce") { for (const x of a) { const v = ev(x, p); if (v !== undefined && v !== null) return v; } return null; }
    if (op === "to-number") { const v = Number(ev(a[0], p)); return Number.isFinite(v) ? v : ev(a[1], p); }
    if (op === "<=") return ev(a[0], p) <= ev(a[1], p);
    if (op === ">") return ev(a[0], p) > ev(a[1], p);
    if (op === "all") return a.every((x: any) => ev(x, p));
    if (op === "case") { for (let i = 0; i + 1 < a.length; i += 2) if (ev(a[i], p)) return ev(a[i + 1], p); return ev(a[a.length - 1], p); }
    throw new Error(op);
  };
  const c = m.bands!.colors;
  const y = new Date().getUTCFullYear();
  assert.equal(ev(expr, { occurrence_count: 0 }), c[0]);
  assert.equal(ev(expr, {}), c[0], "missing count = no records");
  assert.equal(ev(expr, { occurrence_count: 3, max_year: 1960 }), c[1], "few records stay few, however old");
  assert.equal(ev(expr, { occurrence_count: 12, max_year: y }), c[2]);
  assert.equal(ev(expr, { occurrence_count: 12, max_year: y - 30 }), c[3]);
  assert.equal(ev(expr, { occurrence_count: 500, max_year: y - 26 }), c[3]);
  assert.equal(ev(expr, { occurrence_count: 500, max_year: y }), c[4]);
  assert.equal(R.legendStops(m, [0, 1]).length, 5);
});

test("2026-12-15: tile archives draw only within their own zooms", async () => {
  const { partZoomRanges, intersectZoom } = await import("../src/frontend/report.ts");
  // one archive: every zoom
  assert.deepEqual(partZoomRanges([{ min_zoom: 0, max_zoom: 10 }]), [[0, 24]]);
  // an overview archive (z0-6) and regional archives (z7-10): the overview stops where they start
  assert.deepEqual(partZoomRanges([{ min_zoom: 0, max_zoom: 6 }, { min_zoom: 7, max_zoom: 10 }, { min_zoom: 7, max_zoom: 10 }]),
    [[0, 7], [7, 24], [7, 24]]);
  assert.deepEqual(partZoomRanges([]), []);
  assert.deepEqual(intersectZoom([7, 24], [0, 7]), [7, 7]);
  assert.deepEqual(intersectZoom([4, 7], [0, 24]), [4, 7]);
  assert.deepEqual(intersectZoom([0, 30], [2, 26]), [2, 24]);
});

test("2026-12-15: nested outlines: coarser borders where a finer level shows, until past their detail", async () => {
  const { parentOutlineRanges, levelZoomRanges } = await import("../src/frontend/report.ts");
  const lv = (key: string, level: number, minZoom: number, maxZoom: number) => ({ key, level, primary: level === 6, minZoom, maxZoom, sourceLayer: "basins", pmtiles: [] });
  const levels = [lv("03", 3, 0, 5), lv("06", 6, 0, 7), lv("08", 8, 5, 9)];
  const auto = levelZoomRanges(levels as any, "auto"); // 03 [0,4], 06 [4,7], 08 [7,24]
  assert.deepEqual(parentOutlineRanges(levels as any, auto), { "03": [4, 7], "06": [7, 9] });
  // a colouring without Level 8 (monthly climate): only Level 3 borders over Level 6
  assert.deepEqual(parentOutlineRanges(levels as any, { "03": [0, 4], "06": [4, 24], "08": [0, 0] }), { "03": [4, 7] });
  // one level only: nothing nested
  assert.deepEqual(parentOutlineRanges([lv("06", 6, 0, 10)] as any, { "06": [0, 24] }), {});
});

test("colorings follow what the basin tiles carry (2026-12-19)", async () => {
  const { availableMetrics } = await import("../src/frontend/report.ts");
  const scalars = { air_temp_c: {}, wetland_pc: {}, groundwater_cm: {}, forest_pc: {} };
  const ids = (m: any) => availableMetrics(m).map((x: any) => x.id);
  // an older release: no tile list -> wetland, groundwater and lithology stay hidden
  const old = ids({ environment: { scalars } });
  assert.ok(old.includes("env_air_temp_c") && old.includes("env_forest_pc"));
  assert.ok(!old.includes("env_wetland_pc") && !old.includes("env_groundwater_cm") && !old.includes("env_lithology"));
  // a release on the new base lists them
  const now = ids({ environment: { scalars, tile_scalars: ["air_temp_c", "forest_pc", "wetland_pc", "groundwater_cm", "lithology"] } });
  assert.ok(now.includes("env_wetland_pc") && now.includes("env_groundwater_cm") && now.includes("env_lithology"));
});

test("water, land use and ecoregion colorings and details (2026-12-19)", async () => {
  const { availableMetrics, contextValues, habitatIndicators, choroplethExpression, METRICS } = await import("../src/frontend/report.ts");
  const env = { scalars: { soil_water_pc: { scale: 1 }, runoff_mm: { scale: 1 }, cropland_pc: { scale: 1 }, urban_pc: { scale: 1 }, pasture_pc: { scale: 1 } },
    tile_scalars: ["soil_water_pc", "soil_water_min_pc", "runoff_mm", "cropland_pc", "urban_pc", "ecoregion"] };
  const ids = availableMetrics({ environment: env }).map((m: any) => m.id);
  for (const id of ["env_soil_water_min_pc", "env_soil_water_pc", "env_runoff_mm", "env_cropland_pc", "env_urban_pc", "env_ecoregion"]) assert.ok(ids.includes(id), id);
  const ctx = contextValues({ environment: env }, { runoff_mm: 412, soil_water_pc: 38 }, { freshwater_ecoregion_class: 101 });
  const eco = ctx.find((c: any) => c.key === "freshwater_ecoregion");
  assert.equal(eco.url, "https://www.feow.org/ecoregions/details/101");
  assert.ok(ctx.some((c: any) => c.key === "runoff_mm" && /412 mm/.test(c.display)));
  assert.ok(habitatIndicators({ environment: env }, { cropland_pc: 20 }).some((i: any) => i.key === "cropland_pc"));
  const m = METRICS.find((x: any) => x.id === "env_ecoregion");
  assert.equal(JSON.stringify(choroplethExpression(m, [0, 1], 1)).includes('"at"'), true);
});

test("a checklist over every map names the other downloads and each species' standing", () => {
  const csv = checklistCsv([{ scientificName: "Morone saxatilis", taxonKey: "M", count: 3 }], { title: "t", version: "v", doi: "10.1/a", otherDois: ["10.1/a", "10.1/b"], standingOf: () => "Introduced" }).split("\n");
  assert.match(csv[1], /https:\/\/doi\.org\/10\.1\/b;/);
  assert.match(csv[2], /^# standing/);
  assert.match(csv[3], /,standing$/);
  assert.match(csv[4], /,Introduced$/);
});
