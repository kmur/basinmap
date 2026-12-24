// Stage 12e: pin a basin as a reference, compare another with it, and copy a cited basin summary
// (AKA Species Atlas "basin comparison" pattern, re-implemented). Pure helpers, unit-tested in
// tests/compare.test.mts; app.ts does the DOM and map wiring.
//
// Rules (from the AKA design, kept here so they are applied the same way everywhere):
// - temperatures and rainfall are compared for the same month, or as annual values;
// - percentage fields differ in percentage points (pp), never as a percent of a percent;
// - the human footprint differs in index points;
// - classes (rock type) are shown side by side and never subtracted;
// - a missing value on either side gives no difference rather than an invented one.

import { LITHOLOGY_LABELS, aridityClass, envValue, formatNumber } from "./report.ts";
import { MONTH_NAMES, annualMeanTemp, annualPrecip } from "./climate.ts";

export interface BasinSnapshot {
  id: string;
  name: string;
  level: string;
  areaKm2: number | null;
  records: number;
  species: number;
  threatened: number;
  years: string;
  speciesKeys: string[];
  scalars: Record<string, number | null>; // already scaled to their units
  monthly: { air_temp_c: any[]; precip_mm: any[] };
  lithology: string;
  release: string;
}

export interface CompareRow {
  key: string;
  label: string;
  a: string;
  b: string;
  diff: string; // "" when no fair difference exists
}

const SCALAR_KEYS = ["air_temp_c", "precip_mm", "elevation_m", "slope_deg", "aridity_index", "forest_pc", "wetland_pc",
  "lake_pc", "protected_pc", "karst_pc", "inundation_pc", "human_footprint", "groundwater_cm", "population_km2", "discharge_m3s"];

function num(v: any): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/** A self-contained copy of what the comparison needs from a basin (survives selecting another basin). */
export function basinSnapshot(manifest: any, props: any, shard: any, level: string): BasinSnapshot {
  const env = (shard && shard.environment) || {};
  const raw = env.scalars || {};
  const scalars: Record<string, number | null> = {};
  for (const k of SCALAR_KEYS) scalars[k] = envValue(manifest, k, raw[k]);
  const species = (shard && shard.species) || [];
  const lit = num(env.classes && env.classes.lithology_class);
  const monthly = env.monthly || {};
  return {
    id: String(props.hybas_id),
    name: String(props.basin_name || `Basin ${props.hybas_id}`),
    level,
    areaKm2: num(props.sub_area_km2),
    records: Number(props.occurrence_count || 0),
    species: species.length,
    threatened: species.filter((sp: any) => ["CR", "EN", "VU"].includes(sp.iucnRedListCategory)).length,
    years: props.min_year ? `${props.min_year}–${props.max_year}` : "undated",
    speciesKeys: species.map((sp: any) => String(sp.taxonKey)).filter((k: string) => k && k !== "0" && k !== "undefined"),
    scalars,
    monthly: {
      air_temp_c: (Array.isArray(monthly.air_temp_c) ? monthly.air_temp_c : []).map((v: any) => envValue(manifest, "air_temp_c", v)),
      precip_mm: (Array.isArray(monthly.precip_mm) ? monthly.precip_mm : []).map((v: any) => envValue(manifest, "precip_mm", v)),
    },
    lithology: lit !== null && LITHOLOGY_LABELS[lit] ? LITHOLOGY_LABELS[lit] : "",
    release: String((manifest && manifest.current_version) || ""),
  };
}

function signed(v: number, unit: string): string {
  const s = formatNumber(Math.abs(v));
  if (v === 0 || s === "0") return `0${unit}`;
  return `${v > 0 ? "+" : "−"}${s}${unit}`;
}

function show(v: number | null, unit: string): string {
  return v === null ? "–" : `${formatNumber(v)}${unit}`;
}

function row(key: string, label: string, a: number | null, b: number | null, unit: string, diffUnit?: string): CompareRow {
  return { key, label, a: show(a, unit), b: show(b, unit), diff: a === null || b === null ? "" : signed(b - a, diffUnit ?? unit) };
}

/** Species keys in both, only in the reference (a), only in the compared basin (b). */
export function sharedSpecies(a: BasinSnapshot, b: BasinSnapshot): { both: number; onlyA: number; onlyB: number } {
  const sa = new Set(a.speciesKeys);
  const sb = new Set(b.speciesKeys);
  let both = 0;
  sa.forEach((k) => {
    if (sb.has(k)) both++;
  });
  return { both, onlyA: sa.size - both, onlyB: sb.size - both };
}

/** Rows comparing basin b with the pinned reference a (difference = b − a). */
export function compareRows(a: BasinSnapshot, b: BasinSnapshot, monthIndex: number, fauna: CompareRow[] | null = null): CompareRow[] {
  const rows: CompareRow[] = [];
  rows.push(row("area", "Area", a.areaKm2, b.areaKm2, " km²"));
  if (fauna) rows.push(...fauna); // 2026-12-24: over every map (similarity.ts), in place of the open map's own counts
  else {
    rows.push(row("records", "GBIF records, this map", a.records, b.records, ""));
    rows.push(row("species", "Species, this map", a.species, b.species, ""));
    rows.push(row("threatened", "Threatened species, this map", a.threatened, b.threatened, ""));
    const sh = sharedSpecies(a, b);
    rows.push({ key: "shared", label: "Species in both basins, this map", a: `${sh.onlyA} only here`, b: `${sh.onlyB} only here`, diff: `${sh.both} shared` });
  }
  const m = ((monthIndex % 12) + 12) % 12;
  const ta = num(a.monthly.air_temp_c[m]);
  const tb = num(b.monthly.air_temp_c[m]);
  rows.push(row("month_temp", `Air temperature, ${MONTH_NAMES[m]}`, ta, tb, " °C"));
  rows.push(row("month_precip", `Rainfall, ${MONTH_NAMES[m]}`, num(a.monthly.precip_mm[m]), num(b.monthly.precip_mm[m]), " mm"));
  const aa = annualMeanTemp(a.monthly.air_temp_c) ?? a.scalars.air_temp_c;
  const ab = annualMeanTemp(b.monthly.air_temp_c) ?? b.scalars.air_temp_c;
  rows.push(row("air_temp_c", "Air temperature, annual mean", aa, ab, " °C"));
  rows.push(row("precip_mm", "Rainfall, annual", annualPrecip(a.monthly.precip_mm) ?? a.scalars.precip_mm, annualPrecip(b.monthly.precip_mm) ?? b.scalars.precip_mm, " mm"));
  rows.push(row("elevation_m", "Elevation, mean", a.scalars.elevation_m, b.scalars.elevation_m, " m"));
  rows.push(row("slope_deg", "Terrain slope, mean", a.scalars.slope_deg, b.scalars.slope_deg, "°"));
  const ari = row("aridity_index", "Aridity index (P/PET)", a.scalars.aridity_index, b.scalars.aridity_index, "");
  if (a.scalars.aridity_index !== null) ari.a += ` (${aridityClass(a.scalars.aridity_index)})`;
  if (b.scalars.aridity_index !== null) ari.b += ` (${aridityClass(b.scalars.aridity_index)})`;
  rows.push(ari);
  const pct: [string, string][] = [["forest_pc", "Forest cover"], ["wetland_pc", "Wetland extent"], ["lake_pc", "Lake area"],
    ["protected_pc", "Protected area"], ["karst_pc", "Exposed carbonate rock"], ["inundation_pc", "Floodplain inundation, long-term max"]];
  for (const [k, label] of pct) rows.push(row(k, label, a.scalars[k], b.scalars[k], "%", " pp"));
  rows.push(row("human_footprint", "Human footprint (0–50)", a.scalars.human_footprint, b.scalars.human_footprint, "", " points"));
  const ga = a.scalars.groundwater_cm === null ? null : a.scalars.groundwater_cm / 100;
  const gb = b.scalars.groundwater_cm === null ? null : b.scalars.groundwater_cm / 100;
  rows.push(row("groundwater", "Groundwater depth, modeled", ga, gb, " m"));
  rows.push({ key: "lithology", label: "Dominant surface material", a: a.lithology || "–", b: b.lithology || "–",
    diff: a.lithology && b.lithology ? (a.lithology === b.lithology ? "same" : "different") : "" });
  return rows;
}

export function citationLines(manifest: any): string[] {
  const doi = (manifest && manifest.provenance && manifest.provenance.gbif_doi) || "";
  const out = [`Records: GBIF.org occurrence download doi:${doi}`, "Basins: HydroBASINS v1c (Lehner & Grill 2013)"];
  if (manifest && manifest.environment) out.push("Climate and habitat: BasinATLAS v1.0 (Linke et al. 2019), CC BY 4.0; climate WorldClim v1.4, 1950–2000 averages");
  out.push(`basinmap.org release ${(manifest && manifest.current_version) || ""}`);
  return out;
}

/** Plain-text basin summary with its sources, ready to paste into notes or an email. */
export function summaryText(s: BasinSnapshot, manifest: any, link: string): string {
  const v = s.scalars;
  const lines = [
    `${s.name} (HydroBASINS level ${Number(s.level)}, HYBAS_ID ${s.id}${s.areaKm2 !== null ? `, ${formatNumber(s.areaKm2)} km²` : ""})`,
    `GBIF records: ${s.records.toLocaleString("en-US")}; species: ${s.species}; threatened species (CR/EN/VU): ${s.threatened}; years: ${s.years}.`,
  ];
  const t = annualMeanTemp(s.monthly.air_temp_c) ?? v.air_temp_c;
  const p = annualPrecip(s.monthly.precip_mm) ?? v.precip_mm;
  const clim: string[] = [];
  if (t !== null) clim.push(`mean air temperature ${formatNumber(t)} °C`);
  if (p !== null) clim.push(`rainfall ${formatNumber(p)} mm a year`);
  if (v.elevation_m !== null) clim.push(`mean elevation ${formatNumber(v.elevation_m)} m`);
  if (v.aridity_index !== null) clim.push(`aridity index ${formatNumber(v.aridity_index)} (${aridityClass(v.aridity_index)})`);
  if (clim.length) lines.push(`Climate and terrain (whole sub-basin, long-term): ${clim.join("; ")}.`);
  const hab: string[] = [];
  const pct: [string, string][] = [["forest_pc", "forest"], ["wetland_pc", "wetland"], ["lake_pc", "lake"], ["protected_pc", "protected"],
    ["karst_pc", "exposed carbonate rock"], ["inundation_pc", "floodplain inundation (long-term max)"]];
  for (const [k, label] of pct) if (v[k] !== null) hab.push(`${label} ${formatNumber(v[k] as number)}%`);
  if (v.human_footprint !== null) hab.push(`human footprint ${formatNumber(v.human_footprint)} of 50 (2009)`);
  if (s.lithology) hab.push(`surface material: ${s.lithology}`);
  if (hab.length) lines.push(`Habitat: ${hab.join("; ")}.`);
  lines.push("Values describe the whole sub-basin, not the exact places where species were recorded.");
  lines.push(`Sources: ${citationLines(manifest).join(". ")}.`);
  if (link) lines.push(`Report: ${link}`);
  return lines.join("\n");
}

/** Plain-text comparison table (tab-separated, so it pastes into a spreadsheet). */
export function compareText(a: BasinSnapshot, b: BasinSnapshot, rows: CompareRow[], manifest: any, note = ""): string {
  const head = ["", `${a.name} (reference)`, b.name, "Difference"].join("\t");
  const body = rows.map((r) => [r.label, r.a, r.b, r.diff].join("\t"));
  return [head, ...body, "", "Differences are the compared basin minus the reference; % fields differ in percentage points (pp).",
    ...(note ? [note] : []),
    `Sources: ${citationLines(manifest).join(". ")}.`].join("\n");
}
