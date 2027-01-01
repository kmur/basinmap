import { feowAbout, feowName } from "./feow.ts";
import { ESTABLISHMENT_ABOUT, ESTABLISHMENT_SOURCE } from "./establishment.ts";
import { overEveryMap } from "./richness.ts";
import { liftPale } from "./ramps.ts";
// Stage 10 pure helpers: zoom-adaptive HydroBASINS levels, choropleth metrics and legends,
// BasinATLAS display factors, the Basin Report (climate chart, habitat indicators, checklist),
// the country/continent fauna browser, and PNG/PDF map export. No DOM access here, so everything
// is unit-tested in tests/report.test.mts.

// ---------------------------------------------------------------------------------------------
// BasinATLAS display factors
// ---------------------------------------------------------------------------------------------

/**
 * Storage factors confirmed after the v0.4.0/v0.5.0 builds (observed maxima 1000 / 492 / 9734).
 * Releases built before Stage 10 wrote these with scale null and unscaled values; releases built
 * after it divide in the pipeline and record the factor, so the browser divides only when the
 * manifest says the factor was unknown.
 */
export const KNOWN_ENV_SCALES: Record<string, number> = { lake_pc: 10, human_footprint: 10, regulation_pc: 10 };

export function envDivisor(manifest: any, key: string): number {
  const spec = manifest && manifest.environment && manifest.environment.scalars ? manifest.environment.scalars[key] : null;
  if (spec && spec.scale == null && KNOWN_ENV_SCALES[key]) return KNOWN_ENV_SCALES[key];
  return 1;
}

/** BasinATLAS no-data value; releases before v0.8.1 carried it through (terrain slope). */
export const ENV_NODATA = -999;

export function envValue(manifest: any, key: string, raw: any): number | null {
  if (raw === null || raw === undefined || raw === "") return null;
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= ENV_NODATA) return null;
  return Math.round((n / envDivisor(manifest, key)) * 100) / 100;
}

// ---------------------------------------------------------------------------------------------
// Choropleth metrics
// ---------------------------------------------------------------------------------------------

export interface MetricDef {
  id: string; // vector-tile property
  envKey: string; // BasinATLAS scalar key ("" for record counts)
  label: string;
  term?: string; // 2026-12-22: the exact term behind a plain label; shown in the legend and written into exports
  unit: string;
  kind: string; // "count" (log ramp from 0), "value" (linear ramp over the values in view), "bands" (fixed classes) or "none" (outlines only)
  ramp: string[];
  group: string;
  /** Fixed display bands: lower-inclusive edges (first edge = start of the first band), one colour and label each. */
  bands?: { edges: number[]; colors: string[]; labels: string[] };
  /** Source, period and licence shown under the legend and in exports. */
  source?: string;
  /** What the layer does not tell you. */
  about?: string;
  /** Offered only when the release defines this basin field (manifest.field_definitions). */
  needs?: string;
  /** 2026-12-19: envKey names a class field (integer codes), not a scalar. */
  classField?: boolean;
  /** 2026-12-19: envKey names a value worked out for the tiles (e.g. the driest month), listed only in tile_scalars. */
  derived?: boolean;
  /** 2026-12-13: a fill expression of its own (bands drawn from several fields), instead of one field. */
  expression?: () => any;
}

const GREENS = ["#d8f3dc", "#95d5b2", "#52b788", "#1b4332"];
/** 2026-12-19: colours for freshwater ecoregions, picked by ecoregion number (neighbours mostly differ). */
export const ECOREGION_COLOURS = ["#8dd3c7", "#ffffb3", "#bebada", "#fb8072", "#80b1d3", "#fdb462", "#b3de69", "#fccde5", "#bc80bd", "#ccebc5", "#ffed6f"];
const REDS = ["#fde2e4", "#f4978e", "#e5383b", "#7f1d1d"];
const ORANGES = ["#feedde", "#fdbe85", "#fd8d3c", "#a63603"];

// 2026-12-13: the map opens with basins as outlines over the terrain (no colouring); embeds made before keep
// the record colouring they were set up with (they have no "m" in their address).
export const DEFAULT_METRIC = "none";
export const LEGACY_METRIC = "occurrence_count";

export const METRICS: MetricDef[] = [
  { id: "none", envKey: "", label: "Outlines only", unit: "", kind: "none", ramp: [], group: "Basins",
    about: "River basins as outlines, so the terrain and the records show through." },
  // 2026-12-24: over every map, not only the open one; drawn by richness.ts from /basin-richness.json
  { id: "all_fishes", envKey: "", label: "Fish species, all maps", unit: "species", kind: "bands", ramp: [], group: "Basins",
    bands: { edges: [0, 1, 10, 25, 50, 100, 200, 400], colors: ["#cfd4d9", "#d5efb0", "#a5dba0", "#6cc5a3", "#3aa6a6", "#20809a", "#1c5685", "#1b2f63"],
      labels: ["None recorded", "1–9", "10–24", "25–49", "50–99", "100–199", "200–399", "400 or more"] },
    source: "GBIF records of every fish map on basinmap.org", about: "Species recorded, not species living there: a pale basin may only be little studied. Larger basins hold more." },
  { id: "fish_studied", envKey: "", label: "How well studied, all fishes", unit: "", kind: "bands", ramp: [], group: "Basins",
    bands: { edges: [0, 1, 2, 3, 4], colors: ["#cfd4d9", "#f3e3c3", "#e0a458", "#8fb8a8", "#1f6f78"], labels: ["No records", "Too few records to tell", "Little studied", "Fairly well studied", "Well studied"] },
    source: "GBIF records of every fish map on basinmap.org; sample coverage, Chao and Jost 2012", about: "Where a short list means little searching, not few fishes. Well studied: the next 100 records would likely add no more than one new species. A great river, seen from afar, has the color of its middle basin: half of its smaller basins are studied less well or no better." },
  { id: "fish_narrow", envKey: "", label: "Fishes found almost nowhere else", term: "species with records in at most three river basins of the world", unit: "species", kind: "bands", ramp: [], group: "Basins",
    bands: { edges: [0, 1, 2, 5, 10, 25, 50], colors: ["#cfd4d9", "#fde0dd", "#fbb4b9", "#f768a1", "#c51b8a", "#7a0177", "#3f0045"], labels: ["None recorded", "1", "2–4", "5–9", "10–24", "25–49", "50 or more"] },
    source: "GBIF records of every fish map on basinmap.org; basins of HydroBASINS level 6", about: "Losing them here would mean losing them altogether, or nearly. Some are only little looked for, and a few may be old or mistaken names." },
  { id: "fish_urgent", envKey: "", label: "Threatened fishes found almost nowhere else", term: "IUCN CR, EN, VU, with records in at most three river basins", unit: "species", kind: "bands", ramp: [], group: "Basins",
    bands: { edges: [0, 1, 2, 5, 10, 25], colors: ["#cfd4d9", "#fee0b6", "#fdae6b", "#f16913", "#c2300a", "#6b0f1a"], labels: ["None known", "1", "2–4", "5–9", "10–24", "25 or more"] },
    source: "GBIF records of every fish map on basinmap.org; IUCN Red List category as given by GBIF; basins of HydroBASINS level 6", about: "Where protecting one river can save a whole species. Fishes the Red List has not assessed, or lacks data for, are not counted, so gray does not mean safe." },
  { id: "fish_priority", envKey: "", label: "Where to protect, where to look first", term: "narrow ranges, threat and sampling together", unit: "", kind: "bands", ramp: [], group: "Basins",
    bands: { edges: [0, 1, 2, 3, 4], colors: ["#cfd4d9", "#c7dcef", "#5b8fc4", "#fdae6b", "#b30000"],
      labels: ["No fish of narrow range known", "Narrow range, fairly well studied", "Narrow range, little studied: look", "Threatened, fairly well studied: protect", "Threatened, little studied: both"] },
    source: "GBIF records of every fish map on basinmap.org; IUCN Red List category as given by GBIF; sample coverage, Chao and Jost 2012; basins of HydroBASINS level 6",
    about: "Narrow range: records in at most three river basins of the world. Threatened: such a fish is CR, EN or VU. A first screening for conservation work and expeditions, not an assessment of Key Biodiversity Areas: gray can also mean that nobody has looked. A great river, seen from afar, has the color of everything found in it, though perhaps only one of its smaller basins is meant: zoom in to see which." },
  { id: "occurrence_count", envKey: "", label: "Number of records", unit: "records", kind: "count", ramp: GREENS, group: "GBIF records" },
  { id: "species_count", envKey: "", label: "Number of species", unit: "species", kind: "count", ramp: GREENS, group: "GBIF records" },
  { id: "threatened_count", envKey: "", label: "Records of threatened species", term: "IUCN CR, EN, VU", unit: "records", kind: "count", ramp: REDS, group: "GBIF records" },
  // Stage 14: publishers' native/introduced statements (offered once a release carries them)
  { id: "introduced_species", envKey: "", label: "Species stated as introduced", unit: "species", kind: "count", ramp: ORANGES, group: "Native or introduced (as stated)",
    needs: "introduced_species", source: ESTABLISHMENT_SOURCE, about: ESTABLISHMENT_ABOUT },
  { id: "introduced_count", envKey: "", label: "Records stated as introduced", unit: "records", kind: "count", ramp: ORANGES, group: "Native or introduced (as stated)",
    needs: "introduced_count", source: ESTABLISHMENT_SOURCE, about: ESTABLISHMENT_ABOUT },
  { id: "env_air_temp_c", envKey: "air_temp_c", label: "Air temperature, annual average", unit: "°C", kind: "value", ramp: ["#2c7bb6", "#abd9e9", "#fdae61", "#d7191c"], group: "BasinATLAS environment" },
  { id: "env_precip_mm", envKey: "precip_mm", label: "Rainfall, annual", unit: "mm", kind: "value", ramp: ["#c6dbef", "#6baed6", "#2171b5", "#08306b"], group: "BasinATLAS environment" },
  { id: "env_elevation_m", envKey: "elevation_m", label: "Elevation, average", unit: "m", kind: "value", ramp: ["#e5f5e0", "#c7b98a", "#8c6d31", "#4a3311"], group: "BasinATLAS environment" },
  { id: "env_forest_pc", envKey: "forest_pc", label: "Forest cover", unit: "%", kind: "value", ramp: GREENS, group: "BasinATLAS environment" },
  { id: "env_lake_pc", envKey: "lake_pc", label: "Lake area", term: "limnicity", unit: "%", kind: "value", ramp: ["#c6dbef", "#6baed6", "#3182bd", "#08519c"], group: "BasinATLAS environment" },
  { id: "env_protected_pc", envKey: "protected_pc", label: "Protected area", unit: "%", kind: "value", ramp: ["#f2f0f7", "#bcbddc", "#807dba", "#4a1486"], group: "BasinATLAS environment" },
  { id: "env_human_footprint", envKey: "human_footprint", label: "Human footprint (0–50)", unit: "index", kind: "value", ramp: ["#ffffcc", "#fd8d3c", "#e31a1c", "#800026"], group: "BasinATLAS environment",
    source: "Human Footprint v2 (Venter et al. 2016), 2009 · CC BY 4.0", about: "Historical 2009 pressure index, not a current habitat assessment." },
  // Stage 12a: terrain, karst and flooding (fixed display bands, not official classes unless stated)
  { id: "env_slope_deg", envKey: "slope_deg", label: "Land slope, average", unit: "°", kind: "bands", ramp: [], group: "Terrain, geology & flooding",
    bands: { edges: [0, 1, 3, 5, 10, 20], colors: ["#f7fcf5", "#c7e9c0", "#74c476", "#31a354", "#006d2c", "#00441b"], labels: ["<1°", "1–<3°", "3–<5°", "5–<10°", "10–<20°", "≥20°"] },
    source: "EarthEnv-DEM90 via BasinATLAS v1.0 · CC BY 4.0", about: "Average land slope of the sub-basin, not river gradient or current speed." },
  { id: "env_aridity_index", envKey: "aridity_index", label: "Climate, dry to humid", term: "aridity index, P/PET", unit: "index", kind: "bands", ramp: [], group: "Terrain, geology & flooding",
    bands: { edges: [0, 0.05, 0.2, 0.5, 0.65], colors: ["#8c510a", "#d8b365", "#f6e8c3", "#c7eae5", "#35978f"], labels: ["Hyper-arid <0.05", "Arid 0.05–<0.2", "Semi-arid 0.2–<0.5", "Dry subhumid 0.5–<0.65", "Humid ≥0.65"] },
    source: "Global Aridity Index v1 (Zomer et al. 2008), WorldClim normals, via BasinATLAS v1.0 · CC BY 4.0",
    about: "Annual precipitation divided by potential evapotranspiration; higher is more humid. Not a measure of pool permanence." },
  { id: "env_karst_pc", envKey: "karst_pc", label: "Limestone and dolomite at the surface", term: "exposed carbonate rock, karst", unit: "%", kind: "bands", ramp: [], group: "Terrain, geology & flooding",
    bands: { edges: [0, 0.001, 10, 25, 50], colors: ["#f5f5f5", "#e0ecf4", "#9ebcda", "#8c96c6", "#6e016b"], labels: ["0%", ">0–<10%", "10–<25%", "25–<50%", "≥50%"] },
    source: "World Map of Carbonate Rock Outcrops v3.0 (Williams & Ford 2006) via BasinATLAS v1.0 · CC BY 4.0",
    about: "Upper limit of exposed limestone/dolomite; buried carbonate and gypsum are not included. It does not measure water hardness or pH, and 0% does not prove soft water." },
  { id: "env_inundation_pc", envKey: "inundation_pc", label: "Flooded land, largest extent", term: "floodplain inundation, long-term maximum", unit: "%", kind: "bands", ramp: [], group: "Terrain, geology & flooding",
    bands: { edges: [0, 0.001, 5, 15, 30, 50], colors: ["#f7f7f7", "#d0e6f5", "#92c5de", "#4393c3", "#2166ac", "#053061"], labels: ["0%", ">0–<5%", "5–<15%", "15–<30%", "30–<50%", "≥50%"] },
    source: "GIEMS-D15 (1993–2004 satellite inputs) via BasinATLAS v1.0 · CC BY 4.0",
    about: "Largest flooded share of this sub-basin seen in the record (local, not the upstream watershed). Not a calendar of wet months, not current floods, and it does not identify individual pools." },
  // 2026-12-19: colourings a host's older map offered; on basin tiles from the base built after this date
  { id: "env_wetland_pc", envKey: "wetland_pc", label: "Wetlands", unit: "%", kind: "bands", ramp: [], group: "Terrain, geology & flooding",
    bands: { edges: [0, 0.001, 5, 15, 30, 50], colors: ["#f7f7f7", "#d9f0d3", "#a6dba0", "#5aae61", "#1b7837", "#00441b"], labels: ["0%", ">0–<5%", "5–<15%", "15–<30%", "30–<50%", "≥50%"] },
    source: "Global Lakes and Wetlands Database (GLWD, class group 1) via BasinATLAS v1.0 · CC BY 4.0",
    about: "Share of the sub-basin mapped as wetland around 2004 at 1 km. Small, seasonal or temporary pools are mostly missing." },
  { id: "env_groundwater_cm", envKey: "groundwater_cm", label: "Depth to groundwater", term: "modeled", unit: "cm", kind: "bands", ramp: [], group: "Terrain, geology & flooding",
    bands: { edges: [0, 100, 200, 500, 1000, 2000, 5000], colors: ["#08519c", "#3182bd", "#6baed6", "#c6dbef", "#f6e8c3", "#dfc27d", "#8c510a"], labels: ["<1 m", "1–<2 m", "2–<5 m", "5–<10 m", "10–<20 m", "20–<50 m", "≥50 m"] },
    source: "Global groundwater table depth (Fan et al. 2013, modeled) via BasinATLAS v1.0 · CC BY 4.0",
    about: "Modeled mean depth of the water table below the ground, sub-basin average: an estimate, not a measurement, and not the depth of pools." },
  { id: "env_lithology", envKey: "lithology", label: "Main rock type", term: "dominant surface rock, GLiM", unit: "class", kind: "bands", ramp: [], group: "Terrain, geology & flooding", classField: true,
    bands: { edges: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16],
      colors: ["#f3e6b3", "#c0392b", "#d4a76a", "#6a3d9a", "#a6761d", "#4393c3", "#f4a582", "#8c8c8c", "#e7298a", "#d6604d", "#c6dbef", "#fdae61", "#9e9ac8", "#fff7bc", "#e0e0e0", "#eef6fb"],
      labels: ["Unconsolidated sediments", "Basic volcanic rocks", "Siliciclastic sedimentary rocks", "Basic plutonic rocks", "Mixed sedimentary rocks",
        "Carbonate sedimentary rocks", "Acid volcanic rocks", "Metamorphic rocks", "Acid plutonic rocks", "Intermediate volcanic rocks", "Water bodies",
        "Pyroclastics", "Intermediate plutonic rocks", "Evaporites", "No data", "Ice and glaciers"] },
    source: "Global Lithological Map (GLiM, Hartmann & Moosdorf 2012) via BasinATLAS v1.0 · CC BY 4.0",
    about: "The rock type covering most of the sub-basin, on a coarse 30′ grid. Carbonate rock often means harder, more alkaline water, but this does not measure water chemistry." },
  // 2026-12-19: water through the year, land use, freshwater ecoregions
  { id: "env_soil_water_min_pc", envKey: "soil_water_min_pc", label: "Soil water, driest month", unit: "%", kind: "value", derived: true,
    ramp: ["#8c510a", "#dfc27d", "#80cdc1", "#01665e"], group: "Water through the year",
    source: "Global Soil-Water Balance (Trabucco & Zomer 2010) via BasinATLAS v1.0 · CC BY 4.0",
    about: "Modeled soil moisture in the sub-basin's driest month: low values mark land that dries out each year. Not pool depth or how long pools last." },
  { id: "env_soil_water_pc", envKey: "soil_water_pc", label: "Soil water, annual average", unit: "%", kind: "value",
    ramp: ["#8c510a", "#dfc27d", "#80cdc1", "#01665e"], group: "Water through the year",
    source: "Global Soil-Water Balance (Trabucco & Zomer 2010) via BasinATLAS v1.0 · CC BY 4.0",
    about: "Modeled yearly mean soil moisture of the sub-basin." },
  { id: "env_runoff_mm", envKey: "runoff_mm", label: "Water running off the land", term: "land surface runoff", unit: "mm/yr", kind: "value",
    ramp: ["#f7fbff", "#9ecae1", "#3182bd", "#08306b"], group: "Water through the year",
    source: "WaterGAP v2.2 (Döll et al. 2003) via BasinATLAS v1.0 · CC BY 4.0",
    about: "Modeled water the sub-basin itself sheds each year (not the river's flow from upstream)." },
  { id: "env_cropland_pc", envKey: "cropland_pc", label: "Cropland", unit: "%", kind: "bands", ramp: [], group: "Land use",
    bands: { edges: [0, 0.001, 5, 15, 30, 50], colors: ["#f7f7f7", "#fff7bc", "#fee391", "#fec44f", "#ec7014", "#8c2d04"], labels: ["0%", ">0–<5%", "5–<15%", "15–<30%", "30–<50%", "≥50%"] },
    source: "EarthStat (Ramankutty et al. 2008), around 2000, via BasinATLAS v1.0 · CC BY 4.0",
    about: "Share of the sub-basin in cropland around 2000; it may have changed since." },
  { id: "env_urban_pc", envKey: "urban_pc", label: "Towns and cities", term: "urban area", unit: "%", kind: "bands", ramp: [], group: "Land use",
    bands: { edges: [0, 0.001, 1, 5, 15, 30], colors: ["#f7f7f7", "#efedf5", "#bcbddc", "#807dba", "#54278f", "#3f007d"], labels: ["0%", ">0–<1%", "1–<5%", "5–<15%", "15–<30%", "≥30%"] },
    source: "Global Human Settlement layer via BasinATLAS v1.0 · CC BY 4.0",
    about: "Share of the sub-basin that is built-up urban area (around 2014)." },
  { id: "env_ecoregion", envKey: "ecoregion", label: "Freshwater ecoregions", term: "FEOW", unit: "", kind: "bands", ramp: [], group: "Land use", classField: true,
    bands: { edges: [0], colors: ECOREGION_COLOURS, labels: ["Each color is one freshwater ecoregion, named on the map; colors repeat"] },
    source: "Freshwater Ecoregions of the World (Abell et al. 2008) via BasinATLAS v1.0 · CC BY 4.0; names © 2008 The Nature Conservancy and World Wildlife Fund, feow.org",
    about: "Regions with distinct freshwater fish faunas. A sub-basin takes the ecoregion covering most of it.",
    expression: () => ["case", ["all", ["has", "env_ecoregion"], [">", ["to-number", ["get", "env_ecoregion"], 0], 0]],
      ["to-color", ["at", ["%", ["to-number", ["get", "env_ecoregion"], 0], ECOREGION_COLOURS.length], ["literal", ECOREGION_COLOURS]]], "#e5e7eb"] },
  // 2026-12-13: where this map's GBIF records are thin; from fields every basin tile has
  sparseMetric(),
];

/** 2026-12-13: "Few GBIF records": record-count bands, with well-recorded basins whose last record is 25 or more
 * years old set apart. A reading of GBIF data, not of field effort or absence. */
export function sparseMetric(thisYear: number = new Date().getUTCFullYear()): MetricDef {
  const old = thisYear - 25;
  const colors = ["#d9d9d9", "#f46d43", "#fdd49e", "#9e9ac8", "#4393c3"];
  const labels = ["No records", "1–5 records", "6–20 records", `Over 5, last record ${old} or earlier`, "Over 20, recent"];
  return {
    id: "sparse_records", envKey: "", label: "Few GBIF records", unit: "", kind: "bands", ramp: [], group: "GBIF records",
    bands: { edges: [0, 1, 2, 3, 4], colors, labels },
    source: "This map's GBIF records (record count and last year recorded per basin)",
    about: "Basins by how many of this map's GBIF records they hold. Few records may mean little sampling or few published records, not that the species are absent.",
    expression: () => {
      const n: any = ["to-number", ["coalesce", ["get", "occurrence_count"], 0], 0];
      const last: any = ["to-number", ["coalesce", ["get", "max_year"], 0], 0];
      // colours read from the (lifted) bands at draw time
      const c = sparseColours;
      return ["case", ["<=", n, 0], c()[0], ["<=", n, 5], c()[1], ["<=", n, 20], ["case", ["all", [">", last, 0], ["<=", last, old]], c()[3], c()[2]],
        ["all", [">", last, 0], ["<=", last, old]], c()[3], c()[4]];
    },
  };
}

function sparseColours(): string[] {
  const m = METRICS.find((x) => x.id === "sparse_records");
  return m && m.bands ? m.bands.colors : ["#d9d9d9", "#f46d43", "#fdd49e", "#9e9ac8", "#4393c3"];
}

// No basin with a value may look unshaded: pale first steps get a visible tint (ramps.ts).
for (const m of METRICS) {
  m.ramp = liftPale(m.ramp);
  if (m.bands) m.bands.colors = liftPale(m.bands.colors);
}

/** GLiM lithological classes as numbered in BasinATLAS `lit_cl_smj` (HydroATLAS v1.0 legends sheet). */
export const LITHOLOGY_LABELS: Record<number, string> = {
  1: "Unconsolidated sediments", 2: "Basic volcanic rocks", 3: "Siliciclastic sedimentary rocks", 4: "Basic plutonic rocks",
  5: "Mixed sedimentary rocks", 6: "Carbonate sedimentary rocks", 7: "Acid volcanic rocks", 8: "Metamorphic rocks",
  9: "Acid plutonic rocks", 10: "Intermediate volcanic rocks", 11: "Water bodies", 12: "Pyroclastics",
  13: "Intermediate plutonic rocks", 14: "Evaporites", 15: "No data", 16: "Ice and glaciers",
};

/** UNEP aridity class for a P/PET index value. */
export function aridityClass(v: number | null): string {
  if (v === null || !Number.isFinite(v)) return "";
  if (v < 0.05) return "hyper-arid";
  if (v < 0.2) return "arid";
  if (v < 0.5) return "semi-arid";
  if (v < 0.65) return "dry subhumid";
  return "humid";
}

export function metricById(id: string): MetricDef {
  return METRICS.find((m) => m.id === id) || METRICS.find((m) => m.id === LEGACY_METRIC)!;
}

/** Metrics this release can show (environment metrics need BasinATLAS values in the tiles). */
/** The values basin tiles carried before releases listed them (manifest.environment.tile_scalars, 2026-12-19). */
export const LEGACY_TILE_SCALARS = ["air_temp_c", "precip_mm", "elevation_m", "forest_pc", "lake_pc", "protected_pc", "human_footprint",
  "slope_deg", "aridity_index", "karst_pc", "inundation_pc"];

export function availableMetrics(manifest: any): MetricDef[] {
  const env = manifest && manifest.environment;
  const hasEnv = Boolean(env && env.scalars);
  const fields = (manifest && manifest.field_definitions) || {};
  // 2026-12-19: only colourings the basin tiles can draw: the release's list, else the values every older release had
  const onTiles: string[] = env && Array.isArray(env.tile_scalars) ? env.tile_scalars : LEGACY_TILE_SCALARS;
  return METRICS.filter((m) => {
    if (m.needs && !(m.needs in fields)) return false;
    if (!m.envKey) return true;
    if (!hasEnv || !onTiles.includes(m.envKey)) return false;
    return m.classField || m.derived ? true : Boolean(env.scalars[m.envKey]);
  });
}

/** Colour domain for the values in view: counts from 0 to the maximum, others from the 2nd to 98th percentile. */
export function metricDomain(values: number[], kind: string): number[] {
  if (kind === "none") return [0, 1];
  const vals = values.filter((v) => Number.isFinite(v));
  if (!vals.length) return kind === "count" ? [0, 10] : [0, 1];
  vals.sort((a, b) => a - b);
  if (kind === "count") return [0, Math.max(1, vals[vals.length - 1])];
  const pick = (q: number) => vals[Math.min(vals.length - 1, Math.max(0, Math.round(q * (vals.length - 1))))];
  let lo = pick(0.02);
  let hi = pick(0.98);
  if (hi <= lo) hi = lo + 1;
  return [lo, hi];
}

const NO_DATA = "#e5e7eb";

/** MapLibre fill-color expression; ``divisor`` corrects BasinATLAS values stored without their factor. */
export function choroplethExpression(metric: MetricDef, domain: number[], divisor: number): any {
  if (metric.kind === "none") return "rgba(0,0,0,0)";
  if (metric.expression) return metric.expression();
  const raw: any = ["to-number", ["get", metric.id], 0];
  const val: any = divisor && divisor !== 1 ? ["/", raw, divisor] : raw;
  if (metric.kind === "bands" && metric.bands) {
    const b = metric.bands;
    const step: any[] = ["step", val, b.colors[0]];
    for (let i = 1; i < b.edges.length; i++) step.push(b.edges[i], b.colors[i]);
    return ["case", ["all", ["has", metric.id], [">", raw, ENV_NODATA]], step, NO_DATA];
  }
  const r = metric.ramp;
  let ramp: any = null;
  if (metric.kind === "count") {
    const top = Math.log(1 + Math.max(1, domain[1]));
    ramp = ["interpolate", ["linear"], ["ln", ["+", 1, ["max", 0, val]]], 0, r[0], top * 0.4, r[1], top * 0.7, r[2], top, r[3]];
  } else {
    const lo = domain[0];
    const hi = domain[1] > lo ? domain[1] : lo + 1;
    const step = (hi - lo) / 3;
    ramp = ["interpolate", ["linear"], val, lo, r[0], lo + step, r[1], lo + 2 * step, r[2], hi, r[3]];
  }
  if (metric.kind === "count") return ramp;
  return ["case", ["all", ["has", metric.id], [">", raw, ENV_NODATA]], ramp, NO_DATA];
}

export function formatNumber(v: number): string {
  if (!Number.isFinite(v)) return "–";
  const a = Math.abs(v);
  if (a >= 10000) return Math.round(v).toLocaleString("en-US");
  if (a >= 100) return String(Math.round(v));
  if (a >= 10) return String(Math.round(v * 10) / 10);
  return String(Math.round(v * 100) / 100);
}

/** Four legend stops matching ``choroplethExpression``. */
export function legendStops(metric: MetricDef, domain: number[]): any[] {
  if (metric.kind === "none") return [];
  if (metric.kind === "bands" && metric.bands) {
    const b = metric.bands;
    return b.colors.map((c, i) => ({ color: c, label: b.labels[i] }));
  }
  const r = metric.ramp;
  if (metric.kind === "count") {
    const top = Math.log(1 + Math.max(1, domain[1]));
    return distinctLabels([0, 0.4, 0.7, 1].map((f, i) => ({ color: r[i], label: formatNumber(Math.round(Math.exp(top * f) - 1)) })));
  }
  const lo = domain[0];
  const hi = domain[1] > lo ? domain[1] : lo + 1;
  return distinctLabels([0, 1, 2, 3].map((i) => ({ color: r[i], label: formatNumber(lo + ((hi - lo) * i) / 3) })));
}

/** 2026-12-14: a narrow range rounds to repeated labels (0 0 1 1, 25.6 25.6 25.7 25.7): keep the two ends, and an
 * inner label only when it differs from both ends and from the inner label kept before it. */
export function distinctLabels(stops: { color: string; label: string }[]): { color: string; label: string }[] {
  if (stops.length < 3) return stops;
  const first = stops[0].label;
  const last = stops[stops.length - 1].label;
  if (first === last) return stops.map((s, i) => ({ ...s, label: i === 0 ? s.label : "" }));
  let prev = first;
  return stops.map((s, i) => {
    if (i === 0 || i === stops.length - 1) return s;
    const keep = s.label !== prev && s.label !== last;
    if (keep) prev = s.label;
    return { ...s, label: keep ? s.label : "" };
  });
}

// ---------------------------------------------------------------------------------------------
// Zoom-adaptive HydroBASINS levels (3 -> 6 -> 8)
// ---------------------------------------------------------------------------------------------

export interface BasinLevel {
  key: string; // "03", "06", "08"
  level: number;
  primary: boolean;
  minZoom: number;
  maxZoom: number;
  sourceLayer: string;
  pmtiles: any[]; // partitions with path/min_zoom/max_zoom/bounds (primary level: from layers.basins)
}

export function basinLevels(manifest: any): BasinLevel[] {
  const layers = (manifest && manifest.layers) || {};
  const out: BasinLevel[] = [];
  const levels = layers.basin_levels || {};
  for (const key of Object.keys(levels)) {
    const l = levels[key];
    if (!l || typeof l.level !== "number") continue;
    if (l.primary) continue;
    if (!Array.isArray(l.pmtiles) || !l.pmtiles.length) continue;
    out.push({ key, level: l.level, primary: false, minZoom: Number(l.min_zoom ?? 0), maxZoom: Number(l.max_zoom ?? 14),
      sourceLayer: l.source_layer || "basins", pmtiles: l.pmtiles });
  }
  const primaryEntry: any = Object.keys(levels).map((k) => levels[k]).find((l: any) => l && l.primary);
  const primaryLevel = primaryEntry ? primaryEntry.level : 6;
  const basins = layers.basins;
  if (basins) {
    const parts = Array.isArray(basins.partitions) && basins.partitions.length ? basins.partitions : [basins];
    out.push({ key: String(primaryLevel).padStart(2, "0"), level: primaryLevel, primary: true,
      minZoom: Number(basins.min_zoom ?? 0), maxZoom: Number(basins.max_zoom ?? 14), sourceLayer: basins.source_layer || "basins",
      pmtiles: parts });
  }
  out.sort((a, b) => a.level - b.level);
  return out;
}

/** Preferred switch zoom between a coarser and a finer level (major basins to z4, sub-catchments from z7). */
function preferredBreak(finer: BasinLevel): number {
  return finer.level <= 6 ? 4 : 7;
}

/**
 * Zoom range for each level in "auto" mode, or for the one chosen level (shown at every zoom; MapLibre
 * over-zooms coarse tiles, and a finer level only appears from its first tile zoom).
 */
export function levelZoomRanges(levels: BasinLevel[], mode: string): Record<string, number[]> {
  const out: Record<string, number[]> = {};
  if (!levels.length) return out;
  if (mode !== "auto") {
    for (const l of levels) out[l.key] = l.key === mode ? [Math.max(0, l.minZoom), 24] : [0, 0];
    return out;
  }
  let start = 0;
  for (let i = 0; i < levels.length; i++) {
    const next = levels[i + 1];
    const end = next ? Math.max(preferredBreak(next), next.minZoom) : 24;
    out[levels[i].key] = [start, Math.max(start, end)];
    start = Math.max(start, end);
  }
  return out;
}

/** 2026-12-15: the zooms each tile archive of one level should draw at. A large level is split into an overview
 * archive (the low zooms) and regional archives (the high zooms); MapLibre stretches the overview's coarse shapes
 * past its last zoom, so drawn on its own range only it no longer doubles the regional archives' detailed lines.
 * [from, to) per part, in the parts' order; 24 = no upper limit. */
export function partZoomRanges(parts: any[]): number[][] {
  const list = Array.isArray(parts) ? parts : [];
  return list.map((p) => {
    const lo = Number(p && p.min_zoom) || 0;
    const hi = Number(p && p.max_zoom);
    const finer = Number.isFinite(hi) && list.some((q) => Number(q && q.min_zoom) > hi);
    return [lo, finer ? hi + 1 : 24];
  });
}

/** 2026-12-15: nested outlines. Where a finer level is shown, the coarser levels' borders are drawn over it, darker:
 * for each coarser level shown at some zoom, [from, to) = from where a finer level takes over until two zooms past
 * the coarser level's last tile zoom (beyond that its stretched shapes would no longer lie on the finer borders).
 * Only levels the colouring uses (a range with to > from) take part. */
export function parentOutlineRanges(levels: BasinLevel[], ranges: Record<string, number[]>): Record<string, number[]> {
  const out: Record<string, number[]> = {};
  const used = [...(levels || [])].sort((a, b) => a.level - b.level).filter((l) => ranges[l.key] && ranges[l.key][1] > ranges[l.key][0]);
  used.forEach((parent, i) => {
    const finer = used.slice(i + 1).map((l) => ranges[l.key]);
    if (!finer.length) return;
    const from = Math.min(...finer.map((r) => r[0]));
    const last = Number.isFinite(Number(parent.maxZoom)) ? Number(parent.maxZoom) : 14;
    const to = Math.min(24, Math.max(...finer.map((r) => r[1])), last + 2);
    if (to > from) out[parent.key] = [from, to];
  });
  return out;
}

/** 2026-12-23: the zooms at which a level's tiles are needed at all: its own range, and the one its nested outlines are
 * drawn in. The map is made with these, so it does not ask for basin levels that are dropped a moment later. */
export function neededZoomRanges(levels: BasinLevel[], mode: string): Record<string, number[]> {
  const own = levelZoomRanges(levels, mode);
  const nested = mode === "auto" ? parentOutlineRanges(levels, own) : {};
  const out: Record<string, number[]> = {};
  for (const key of Object.keys(own)) {
    const ranges = [own[key], nested[key]].filter((r) => r && r[1] > r[0]);
    out[key] = ranges.length ? [Math.min(...ranges.map((r) => r[0])), Math.max(...ranges.map((r) => r[1]))] : [0, 0];
  }
  return out;
}

/** The overlap of two [from, to) zoom ranges; to <= from when they do not overlap. */
export function intersectZoom(a: number[], b: number[]): number[] {
  return [Math.max(a[0], b[0]), Math.min(a[1], b[1], 24)];
}

export function levelAtZoom(ranges: Record<string, number[]>, zoom: number): string {
  for (const key of Object.keys(ranges)) {
    const r = ranges[key];
    if (r[1] > r[0] && zoom >= r[0] && zoom < r[1]) return key;
  }
  return "";
}

export function levelLabel(level: number): string {
  if (level <= 3) return `Level ${level}: major river basins`;
  if (level <= 6) return `Level ${level}: sub-basins`;
  return `Level ${level}: small catchments`;
}

/** Shard lookup: Level 8 shards group every catchment of one Level 6 parent under ``basins``. */
export function shardEntry(doc: any, hybasId: string): any {
  if (doc && doc.basins && typeof doc.basins === "object" && !doc.species) return doc.basins[String(hybasId)] || null;
  return doc || null;
}

// ---------------------------------------------------------------------------------------------
// Basin Report: climate chart, habitat indicators, checklist
// ---------------------------------------------------------------------------------------------

export const MONTH_LETTERS = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];

function esc(s: any): string {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" } as any)[c]);
}

function niceStep(range: number, ticks: number): number {
  const raw = range / Math.max(1, ticks);
  const mag = Math.pow(10, Math.floor(Math.log10(Math.max(raw, 1e-9))));
  const f = raw / mag;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * mag;
}

/**
 * Climograph: monthly precipitation bars (left axis, mm) and mean air temperature line (right axis, °C)
 * for the whole sub-basin. Returns an SVG string, or "" when the release has no monthly values.
 */
export function climateChartSvg(monthly: any, width: number, height: number): string {
  const temp: any[] = monthly && Array.isArray(monthly.air_temp_c) ? monthly.air_temp_c : [];
  const prec: any[] = monthly && Array.isArray(monthly.precip_mm) ? monthly.precip_mm : [];
  if (temp.length !== 12 && prec.length !== 12) return "";
  const w = width || 340;
  const h = height || 190;
  const m = { l: 40, r: 38, t: 14, b: 26 };
  const pw = w - m.l - m.r;
  const ph = h - m.t - m.b;
  const pVals = prec.length === 12 ? prec.map((v: any) => Math.max(0, Number(v) || 0)) : [];
  const tVals = temp.length === 12 ? temp.map((v: any) => Number(v)) : [];
  const pStep = niceStep(Math.max(10, ...pVals), 4);
  const pMax = pStep * Math.max(1, Math.ceil(Math.max(10, ...pVals) / pStep));
  const tLoRaw = tVals.length ? Math.min(0, ...tVals) : 0;
  const tHiRaw = tVals.length ? Math.max(...tVals) : 30;
  const tStep = niceStep(Math.max(5, tHiRaw - tLoRaw), 4);
  const tLo = Math.floor(tLoRaw / tStep) * tStep;
  const tHi = Math.max(tLo + tStep, Math.ceil(tHiRaw / tStep) * tStep);
  const bw = pw / 12;
  const x = (i: number) => m.l + bw * i + bw / 2;
  const yP = (v: number) => m.t + ph - (v / pMax) * ph;
  const yT = (v: number) => m.t + ph - ((v - tLo) / (tHi - tLo)) * ph;
  const parts: string[] = [];
  parts.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" class="climate-chart">`);
  const total = pVals.reduce((a: number, b: number) => a + b, 0);
  const meanT = tVals.length ? tVals.reduce((a: number, b: number) => a + b, 0) / 12 : NaN;
  parts.push(`<title>Monthly climate: precipitation ${Math.round(total)} mm per year${tVals.length ? `, mean air temperature ${formatNumber(meanT)} °C` : ""}</title>`);
  for (let v = 0; v <= pMax + 1e-9; v += pStep) {
    const y = yP(v).toFixed(1);
    parts.push(`<line x1="${m.l}" x2="${m.l + pw}" y1="${y}" y2="${y}" stroke="#e2e8f0" stroke-width="1"/>`);
    if (pVals.length) parts.push(`<text x="${m.l - 4}" y="${y}" dy="3" text-anchor="end" font-size="9" fill="#2563eb">${formatNumber(v)}</text>`);
  }
  pVals.forEach((v: number, i: number) => {
    const y = yP(v);
    parts.push(`<rect x="${(m.l + bw * i + bw * 0.15).toFixed(1)}" y="${y.toFixed(1)}" width="${(bw * 0.7).toFixed(1)}" height="${(m.t + ph - y).toFixed(1)}" fill="#93c5fd"><title>${MONTH_LETTERS[i]}: ${formatNumber(v)} mm</title></rect>`);
  });
  if (tVals.length) {
    for (let v = tLo; v <= tHi + 1e-9; v += tStep) {
      parts.push(`<text x="${m.l + pw + 4}" y="${yT(v).toFixed(1)}" dy="3" font-size="9" fill="#dc2626">${formatNumber(v)}</text>`);
    }
    if (tLo < 0) parts.push(`<line x1="${m.l}" x2="${m.l + pw}" y1="${yT(0).toFixed(1)}" y2="${yT(0).toFixed(1)}" stroke="#fca5a5" stroke-dasharray="3 3"/>`);
    const pts = tVals.map((v: number, i: number) => `${x(i).toFixed(1)},${yT(v).toFixed(1)}`).join(" ");
    parts.push(`<polyline points="${pts}" fill="none" stroke="#dc2626" stroke-width="2"/>`);
    tVals.forEach((v: number, i: number) => parts.push(`<circle cx="${x(i).toFixed(1)}" cy="${yT(v).toFixed(1)}" r="2.6" fill="#dc2626"><title>${MONTH_LETTERS[i]}: ${formatNumber(v)} °C</title></circle>`));
  }
  MONTH_LETTERS.forEach((l, i) => parts.push(`<text x="${x(i).toFixed(1)}" y="${h - m.b + 14}" text-anchor="middle" font-size="9" fill="#475569">${l}</text>`));
  parts.push(`<text x="4" y="${m.t - 4}" font-size="9" fill="#2563eb">mm</text>`);
  if (tVals.length) parts.push(`<text x="${w - 4}" y="${m.t - 4}" text-anchor="end" font-size="9" fill="#dc2626">°C</text>`);
  parts.push("</svg>");
  return parts.join("");
}

export interface Indicator {
  key: string;
  label: string;
  value: number | null;
  display: string;
  fraction: number; // 0..1 for the bar
  note: string;
}

/** The five habitat indicators of the Basin Report (whole sub-basin values from BasinATLAS). */
export const HABITAT_INDICATORS = [
  { key: "forest_pc", label: "Forest cover", unit: "%", max: 100, note: "GLC2000 tree cover classes" },
  { key: "wetland_pc", label: "Wetland extent", unit: "%", max: 100, note: "GLWD wetland class group 1" },
  { key: "lake_pc", label: "Lake area (limnicity)", unit: "%", max: 100, note: "HydroLAKES" },
  { key: "protected_pc", label: "Protected area", unit: "%", max: 100, note: "WDPA, 2014" },
  { key: "human_footprint", label: "Human footprint", unit: "of 50", max: 50, note: "Human Footprint v2, 2009" },
  { key: "karst_pc", label: "Exposed carbonate rock (karst)", unit: "%", max: 100, note: "Carbonate rock outcrops v3.0 (Williams & Ford 2006); not water hardness" },
  { key: "inundation_pc", label: "Floodplain inundation, long-term maximum", unit: "%", max: 100, note: "GIEMS-D15, 1993–2004; local sub-basin, not current floods" },
  // 2026-12-19: land use
  { key: "cropland_pc", label: "Cropland", unit: "%", max: 100, note: "EarthStat, around 2000" },
  { key: "pasture_pc", label: "Pasture", unit: "%", max: 100, note: "EarthStat, around 2000" },
  { key: "irrigated_pc", label: "Area equipped for irrigation", unit: "%", max: 100, note: "HID v1.0 (Siebert et al. 2015)" },
  { key: "urban_pc", label: "Urban area", unit: "%", max: 100, note: "Global Human Settlement layer" },
];

export function habitatIndicators(manifest: any, scalars: any): Indicator[] {
  const s = scalars || {};
  const known = manifest && manifest.environment && manifest.environment.scalars ? manifest.environment.scalars : null;
  // Releases built before a field existed do not list it; leave it out rather than show "no data".
  return HABITAT_INDICATORS.filter((d) => !known || d.key in known).map((d) => {
    const v = envValue(manifest, d.key, s[d.key]);
    const shown = v === null ? "no data" : `${formatNumber(v)}${d.unit === "%" ? "%" : ` ${d.unit}`}`;
    return { key: d.key, label: d.label, value: v, display: shown,
      fraction: v === null ? 0 : Math.max(0, Math.min(1, v / d.max)), note: d.note };
  });
}

/** A coastal basin of HydroBASINS joins many small rivers, and BasinATLAS gives the flow at one of their mouths: 0.07 m³/s
 *  for a whole stretch of coast. True where that flow is under a tenth of the water that runs off the basin's own land. */
export function outletMisleads(discharge: number | null, runoffMm: number | null, areaKm2: number): boolean {
  if (discharge === null || runoffMm === null || !(areaKm2 > 0)) return false;
  const own = (runoffMm / 1000) * areaKm2 * 1e6 / 31557600; // m³/s
  return own >= 1 && discharge < own * 0.1;
}

/** Secondary context values (not habitat): elevation, discharge, regulation, population, climate. */
export function contextValues(manifest: any, scalars: any, classes?: any, areaKm2 = 0): any[] {
  const s = scalars || {};
  const oneOfMany = outletMisleads(envValue(manifest, "discharge_m3s", s.discharge_m3s), envValue(manifest, "runoff_mm", s.runoff_mm), areaKm2);
  const rows = [
    ["air_temp_c", "Air temperature, annual average", "°C"],
    ["precip_mm", "Precipitation, annual", "mm"],
    ["elevation_m", "Elevation, mean", "m"],
    ["slope_deg", "Terrain slope, mean (land, not river gradient)", "°"],
    ["discharge_m3s", "Discharge at the outlet", "m³/s"],
    ["regulation_pc", "Degree of regulation at the outlet", "%"],
    ["population_km2", "Population density", "per km²"],
  ];
  const out: any[] = [];
  for (const r of rows) {
    const v = envValue(manifest, r[0], s[r[0]]);
    if (oneOfMany && r[0] === "regulation_pc") continue;
    if (oneOfMany && r[0] === "discharge_m3s") {
      out.push({ key: r[0], label: r[1], display: "not shown: this stretch reaches the sea by many river mouths, and the source measures only one small one" });
      continue;
    }
    if (v !== null) out.push({ key: r[0], label: r[1], display: r[2] === "°" ? `${formatNumber(v)}°` : `${formatNumber(v)} ${r[2]}` });
  }
  const ari = envValue(manifest, "aridity_index", s.aridity_index);
  if (ari !== null) out.push({ key: "aridity_index", label: "Aridity index (P/PET; higher = more humid)", display: `${formatNumber(ari)} (${aridityClass(ari)})` });
  const lo = envValue(manifest, "inundation_min_pc", s.inundation_min_pc);
  const hi = envValue(manifest, "inundation_max_pc", s.inundation_max_pc);
  if (lo !== null && hi !== null) out.push({ key: "inundation_annual", label: "Inundation, mean annual minimum–maximum", display: `${formatNumber(lo)}–${formatNumber(hi)}%` });
  const gw = envValue(manifest, "groundwater_cm", s.groundwater_cm);
  if (gw !== null) out.push({ key: "groundwater_cm", label: "Groundwater depth, modeled mean (Fan et al. 2013)", display: `${formatNumber(gw / 100)} m below ground` });
  const run = envValue(manifest, "runoff_mm", s.runoff_mm); // 2026-12-19
  if (run !== null) out.push({ key: "runoff_mm", label: "Land surface runoff, modeled (WaterGAP)", display: `${formatNumber(run)} mm per year` });
  const swc = envValue(manifest, "soil_water_pc", s.soil_water_pc);
  if (swc !== null) out.push({ key: "soil_water_pc", label: "Soil water, modeled annual mean", display: `${formatNumber(swc)}%` });
  const fec = classes && classes.freshwater_ecoregion_class !== undefined && classes.freshwater_ecoregion_class !== null ? Number(classes.freshwater_ecoregion_class) : NaN;
  if (Number.isFinite(fec) && fec > 0) out.push({ key: "freshwater_ecoregion", label: "Freshwater ecoregion (FEOW)",
    display: feowName(fec) ? `${feowName(fec)} (${feowAbout(fec)}, no. ${fec})` : `no. ${fec}`,
    url: `https://www.feow.org/ecoregions/details/${encodeURIComponent(String(fec))}` });
  const lit = classes && classes.lithology_class !== undefined && classes.lithology_class !== null ? Number(classes.lithology_class) : NaN;
  if (Number.isFinite(lit) && LITHOLOGY_LABELS[lit]) out.push({ key: "lithology_class", label: "Dominant surface material (GLiM, 30′ grid)", display: LITHOLOGY_LABELS[lit] });
  return out;
}

export const THREATENED = ["CR", "EN", "VU"];

/** `isGenus`: whether the map has a genus of that name (lower case). Typed in full it means the genus alone (2027-01-01):
 *  "periophthalmus" also gave Amblyeleotris periophthalmus, a shrimp goby. Any other text is looked for in the whole name. */
export function filterChecklist(species: any[], query: string, iucnFilter: string, isGenus?: (word: string) => boolean): any[] {
  const q = (query || "").trim().toLowerCase();
  const genus = Boolean(q && isGenus?.(q));
  return (species || []).filter((s: any) => {
    const cat = s.iucnRedListCategory || s.iucn || "";
    if (iucnFilter === "threatened" && !THREATENED.includes(cat)) return false;
    if (iucnFilter && iucnFilter !== "threatened" && iucnFilter !== cat) return false;
    if (!q) return true;
    const name = String(s.scientificName || s.name || "").toLowerCase();
    return genus ? name.split(" ")[0] === q : `${name} ${s.family || ""}`.toLowerCase().includes(q);
  });
}

const IUCN_ORDER: Record<string, number> = { EX: 0, EW: 1, CR: 2, EN: 3, VU: 4, NT: 5, LC: 6, DD: 7, NE: 8, "": 9 };

export function sortChecklist(species: any[], by: string): any[] {
  const rows = [...(species || [])];
  const name = (s: any) => String(s.scientificName || s.name || "");
  if (by === "name") rows.sort((a, b) => name(a).localeCompare(name(b)));
  else if (by === "family") rows.sort((a, b) => String(a.family || "").localeCompare(String(b.family || "")) || name(a).localeCompare(name(b)));
  else if (by === "iucn") rows.sort((a, b) => (IUCN_ORDER[a.iucnRedListCategory || a.iucn || ""] ?? 9) - (IUCN_ORDER[b.iucnRedListCategory || b.iucn || ""] ?? 9) || name(a).localeCompare(name(b)));
  else rows.sort((a, b) => (b.count || 0) - (a.count || 0) || name(a).localeCompare(name(b)));
  return rows;
}

function csvCell(v: any): string {
  const s = String(v ?? "");
  const quote = String.fromCharCode(34);
  const needs = s.indexOf(quote) >= 0 || s.indexOf(",") >= 0 || s.indexOf("\n") >= 0;
  return needs ? quote + s.split(quote).join(quote + quote) + quote : s;
}

/** Checklist CSV with a provenance header line (GBIF DOI must be cited when the data are reused). */
export function checklistCsv(species: any[], meta: any): string {
  // 2026-12-13: a checklist from several maps names each species' maps (basinmerge.ts)
  const withMaps = (species || []).some((s) => Array.isArray(s.maps));
  const lines = [
    `# ${meta.title || "basinmap.org checklist"}; release ${meta.version || ""}; GBIF occurrence download https://doi.org/${meta.doi || ""}`,
    "scientificName,scientificNameAuthorship,taxonKey,family,iucnRedListCategory,records,firstYear,lastYear" + (withMaps ? ",maps" : "") + (meta.doubt ? ",doubtful" : "") + (meta.standingOf ? ",standing" : ""),
  ];
  // 2026-12-25: a list over every map: the downloads of the others, whose species have no authority in the open map's index
  const more = (meta.otherDois || []).filter((d: string) => d && d !== meta.doi);
  if (meta.standingOf) lines.splice(1, 0, "# standing: native (documented or presumed) or introduced in this basin, basinmap.org's best estimate from published lists and the records; no official statement");
  if (more.length) lines.splice(1, 0, `# Species of the other maps from these GBIF occurrence downloads: ${more.map((d: string) => `https://doi.org/${d}`).join(" ")}; their authorship is not given here`);
  if (meta.left) lines.splice(1, 0, `# ${meta.left} species left out as uncertain records or as fishes of the sea; the report on basinmap.org names them`);
  // 2026-12-14: the authority (Darwin Core scientificNameAuthorship), from the species index when the caller has it
  const authorityOf = typeof meta.authorityOf === "function" ? meta.authorityOf : () => "";
  for (const s of species || []) {
    lines.push([s.scientificName || s.name, s.authorship || authorityOf(s.taxonKey || s.key) || "", s.taxonKey || s.key, s.family, s.iucnRedListCategory || s.iucn || "", s.count,
      s.firstYear || "", s.lastYear || "",
      ...(withMaps ? [(s.maps || []).map((m: any) => String(m.title || m.id).split(/[(:]/)[0].trim()).join(" | ")] : []),
      ...(meta.doubt ? [meta.doubt.has(String(s.taxonKey || s.key)) ? "yes" : ""] : []),
      ...(meta.standingOf ? [meta.standingOf(String(s.taxonKey || s.key))] : [])].map(csvCell).join(","));
  }
  return lines.join("\n") + "\n";
}

// ---------------------------------------------------------------------------------------------
// Country / continent fauna browser
// ---------------------------------------------------------------------------------------------

export const CONTINENT_NAMES: Record<string, string> = {
  AF: "Africa", AN: "Antarctica", AS: "Asia", EU: "Europe", NA: "North America", OC: "Oceania", SA: "South America",
  unknown: "Unknown",
};

const regionNames = new Map<string, any>(); // 2026-12-25: making one takes longer than all its answers, and a search asks for every country

export function countryName(code: string, locale: string): string {
  if (!code || code === "unknown") return "Country not recorded";
  const lang = locale || "en";
  try {
    let dn = regionNames.get(lang);
    if (!dn) regionNames.set(lang, (dn = new (Intl as any).DisplayNames([lang], { type: "region" })));
    const name = dn.of(code);
    if (name && name !== code) return name;
  } catch (_err) {
    // Older browsers: fall back to the code.
  }
  return code;
}

/** Countries of one continent ("" = all), most species first, optionally filtered by a name query. */
export function browseCountries(doc: any, continent: string, query: string, locale: string): any[] {
  const q = normalizeQuery(query);
  const rows = (doc && Array.isArray(doc.countries) ? doc.countries : [])
    .filter((c: any) => !continent || (c.continent || "unknown") === continent)
    .map((c: any) => ({ ...c, name: countryName(c.code, locale) }))
    .filter((c: any) => !q || normalizeQuery(c.name).includes(q) || String(c.code).toLowerCase() === q);
  rows.sort((a: any, b: any) => (b.species_count || 0) - (a.species_count || 0) || a.name.localeCompare(b.name));
  return rows;
}

function normalizeQuery(s: string): string {
  return String(s || "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

// ---------------------------------------------------------------------------------------------
// Map export
// ---------------------------------------------------------------------------------------------

/** A round scale-bar length (metres) and its width in pixels for ``metresPerPixel``, at most ``maxPx`` wide. */
export function scaleBar(metresPerPixel: number, maxPx: number): any {
  const maxM = metresPerPixel * maxPx;
  const mag = Math.pow(10, Math.floor(Math.log10(Math.max(maxM, 1))));
  const f = maxM / mag;
  const nice = (f >= 5 ? 5 : f >= 2 ? 2 : 1) * mag;
  const label = nice >= 1000 ? `${formatNumber(nice / 1000)} km` : `${formatNumber(nice)} m`;
  return { metres: nice, px: nice / metresPerPixel, label };
}

/** Web Mercator ground resolution at a latitude and zoom (512-px MapLibre tiles), metres per CSS pixel. */
export function metresPerPixel(lat: number, zoom: number): number {
  return (40075016.686 * Math.cos((lat * Math.PI) / 180)) / (512 * Math.pow(2, zoom));
}

function bytesOf(s: string): number[] {
  const out: number[] = [];
  for (let i = 0; i < s.length; i++) out.push(s.charCodeAt(i) & 0xff);
  return out;
}

/**
 * A one-page PDF (A4, orientation from the image) holding one JPEG, scaled to fit inside 10 mm margins.
 * Written by hand (no PDF library): five objects, the JPEG embedded with DCTDecode.
 */
export function pdfFromJpeg(jpeg: Uint8Array, widthPx: number, heightPx: number, title: string): Uint8Array {
  const landscape = widthPx >= heightPx;
  const pageW = landscape ? 841.89 : 595.28;
  const pageH = landscape ? 595.28 : 841.89;
  const margin = 28.35; // 10 mm
  const scale = Math.min((pageW - 2 * margin) / widthPx, (pageH - 2 * margin) / heightPx);
  const drawW = widthPx * scale;
  const drawH = heightPx * scale;
  const x = (pageW - drawW) / 2;
  const y = (pageH - drawH) / 2;
  const content = `q ${drawW.toFixed(2)} 0 0 ${drawH.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)} cm /Im0 Do Q`;
  const safeTitle = String(title || "basinmap.org map").replace(/[()\\]/g, "").replace(/[^\x20-\x7e]/g, "?");
  const chunks: number[][] = [];
  const offsets: number[] = [];
  let length = 0;
  const push = (arr: number[]) => {
    chunks.push(arr);
    length += arr.length;
  };
  push(bytesOf("%PDF-1.4\n%\xe2\xe3\xcf\xd3\n"));
  const obj = (n: number, body: string) => {
    offsets[n] = length;
    push(bytesOf(`${n} 0 obj\n${body}\nendobj\n`));
  };
  obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
  obj(2, "<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`);
  offsets[4] = length;
  push(bytesOf(`4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${widthPx} /Height ${heightPx} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`));
  push(Array.from(jpeg));
  push(bytesOf("\nendstream\nendobj\n"));
  obj(5, `<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
  obj(6, `<< /Title (${safeTitle}) /Producer (basinmap.org) >>`);
  const xrefAt = length;
  let xref = `xref\n0 7\n0000000000 65535 f \n`;
  for (let n = 1; n <= 6; n++) xref += `${String(offsets[n]).padStart(10, "0")} 00000 n \n`;
  push(bytesOf(`${xref}trailer\n<< /Size 7 /Root 1 0 R /Info 6 0 R >>\nstartxref\n${xrefAt}\n%%EOF\n`));
  const out = new Uint8Array(length);
  let p = 0;
  for (const c of chunks) {
    out.set(c, p);
    p += c.length;
  }
  return out;
}

export function exportFileName(title: string, ext: string, date: Date): string {
  const slug = String(title || "basinmap").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "basinmap";
  const d = date.toISOString().slice(0, 10);
  return `${slug}-${d}.${ext}`;
}

export function escapeText(s: any): string {
  return esc(s);
}

// --- 2026-12-20: a legend entry in focus: its basins keep their colour, the others fade -------------------------------

export const FOCUS_DIM = "rgba(226, 232, 240, 0.55)";

/** Whether a colouring's legend entries can be clicked to pick out their basins (fixed bands and classes). */
export function focusable(metric: MetricDef): boolean {
  return Boolean(metric && metric.bands && metric.kind === "bands" && metric.id !== "sparse_records" && !overEveryMap(metric.id));
}

/**
 * The fill with one legend entry in focus: band `focus` (by its index in metric.bands) or, for freshwater ecoregions,
 * the ecoregion with ID `focus`. Basins outside it fade to FOCUS_DIM; null leaves the fill as it is.
 */
export function focusExpression(metric: MetricDef, focus: number | null, expr: any, divisor = 1): any {
  if (focus === null || focus === undefined || !focusable(metric)) return expr;
  if (metric.id === "env_ecoregion") return ["case", ["==", ["to-number", ["get", "env_ecoregion"], 0], focus], expr, FOCUS_DIM];
  const e = (metric.bands as any).edges as number[];
  if (!Number.isInteger(focus) || focus < 0 || focus >= e.length) return expr;
  const raw: any = ["to-number", ["get", metric.id], ENV_NODATA];
  const val: any = divisor && divisor !== 1 ? ["/", raw, divisor] : raw;
  const has: any = [">", raw, ENV_NODATA];
  const cond: any = focus === e.length - 1 ? ["all", has, [">=", val, e[focus]]]
    : focus === 0 ? ["all", has, ["<", val, e[1]]]
    : ["all", has, [">=", val, e[focus]], ["<", val, e[focus + 1]]];
  return ["case", cond, expr, FOCUS_DIM];
}

/** 2026-12-22: a colouring's plain label with its exact term, for exported pictures and their descriptions. */
export function metricFullName(m: { label: string; term?: string }): string {
  return m.term ? `${m.label} (${m.term})` : m.label;
}
