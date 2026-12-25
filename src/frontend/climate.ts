// Stage 12b: monthly climate and seasons. Pure helpers,
// no DOM access, unit-tested in tests/climate.test.mts.
//
// Releases from v0.9.0 carry env_t01..env_t12 (air temperature, degrees C) and env_p01..env_p12
// (precipitation, mm) on Level 3 and Level 6 basin tiles. Values are WorldClim v1.4 1950-2000
// averages via BasinATLAS v1.0: long-term normals, not the weather of a given year.

import { liftPale } from "./ramps.ts";
export const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September",
  "October", "November", "December"];
export const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = [31, 28.25, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const NO_DATA = "#e5e7eb";

export const CLIMATE_SOURCE = "WorldClim v1.4 (Hijmans et al. 2005), 1950–2000 averages, via BasinATLAS v1.0 · CC BY 4.0";
export const CLIMATE_ABOUT = "Long-term monthly averages for the sub-basin, not this year's weather or water temperature.";

export interface MonthlyMetric {
  id: string;
  kind: string; // "monthly" or "season"
  prefix: string; // tile property prefix: env_t or env_p
  label: string;
  unit: string;
  ramp: string[];
  season?: string; // "wet" or "dry"
}

export const MONTHLY_METRICS: MonthlyMetric[] = [
  { id: "month_air_temp", kind: "monthly", prefix: "env_t", label: "Air temperature by month", unit: "°C",
    ramp: ["#313695", "#4575b4", "#abd9e9", "#ffffbf", "#fdae61", "#d73027", "#a50026"] },
  { id: "month_precip", kind: "monthly", prefix: "env_p", label: "Rainfall by month", unit: "mm",
    ramp: ["#fdae6b", "#fdd49e", "#c6dbef", "#6baed6", "#2171b5", "#08306b"] },  // dry orange to wet blue
  { id: "season_wet", kind: "season", prefix: "env_p", label: "Rainy season", unit: "months", season: "wet",
    ramp: ["#f7f7f7", "#c6dbef", "#6baed6", "#3182bd", "#08519c", "#08306b"] },
  { id: "season_dry", kind: "season", prefix: "env_p", label: "Dry season", unit: "months", season: "dry",
    ramp: ["#f7f7f7", "#fee6ce", "#fdae6b", "#e6550d", "#a63603", "#7f2704"] },
];

// No basin with a value may look unshaded: pale first steps get a visible tint (ramps.ts).
for (const m of MONTHLY_METRICS) m.ramp = liftPale(m.ramp);

export function monthlyMetricById(id: string): MonthlyMetric | null {
  return MONTHLY_METRICS.find((m) => m.id === id) || null;
}

/** Levels whose tiles carry monthly values (from the release manifest). */
export function monthlyLevels(manifest: any): string[] {
  const tm = manifest && manifest.environment && manifest.environment.tile_monthly;
  return tm && Array.isArray(tm.levels) ? tm.levels.map(String) : [];
}

export function monthProp(prefix: string, monthIndex: number): string {
  return `${prefix}${String((((monthIndex % 12) + 12) % 12) + 1).padStart(2, "0")}`;
}

export function currentMonthIndex(now?: Date): number {
  return (now || new Date()).getMonth();
}

// ---------------------------------------------------------------------------------------------
// Display bands: "Auto to view" (6-12 rounded bands over all twelve months of the visible basins,
// so playback never rescales) or a locked copy of those bands.
// ---------------------------------------------------------------------------------------------

export interface Bands {
  edges: number[]; // lower-inclusive; edges[0] is the start of the first band
  colors: string[];
  labels: string[];
}

function fmt(v: number): string {
  const r = Math.round(v * 100) / 100;
  return Object.is(r, -0) ? "0" : String(r);
}

/** Rounded band edges covering [lo, hi] with 6 to 12 bands (fewer only when the range is tiny). */
export function niceEdges(values: number[]): number[] {
  const vals = values.filter((v) => Number.isFinite(v));
  if (!vals.length) return [0, 1];
  // 2026-12-24: a loop: twelve months of every basin on screen are too many for Math.min(...vals) (stack overflow)
  let lo = Infinity;
  let hi = -Infinity;
  for (const v of vals) { if (v < lo) lo = v; if (v > hi) hi = v; }
  if (hi === lo) hi = lo + 1;
  const span = hi - lo;
  const steps: number[] = [];
  for (let e = -2; e <= 5; e++) for (const b of [1, 2, 2.5, 5]) steps.push(b * Math.pow(10, e));
  let pick = steps[steps.length - 1];
  for (const st of steps) {
    const start = Math.floor(lo / st) * st;
    const n = Math.ceil((hi - start) / st + 1e-9);
    if (n <= 12) {
      pick = st; // the smallest rounded step that fits in 12 bands gives 6-12 bands for any real range
      break;
    }
  }
  const start = Math.floor(lo / pick) * pick;
  const n = Math.max(1, Math.ceil((hi - start) / pick + 1e-9));
  const edges: number[] = [];
  for (let i = 0; i < n; i++) edges.push(Math.round((start + i * pick) * 1e6) / 1e6);
  return edges;
}

function hexToRgb(h: string): number[] {
  const x = h.replace("#", "");
  return [0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16));
}

/** ``n`` colours sampled evenly from a ramp. */
export function sampleRamp(ramp: string[], n: number): string[] {
  if (n <= 1) return [ramp[Math.floor(ramp.length / 2)]];
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    const t = (i / (n - 1)) * (ramp.length - 1);
    const a = Math.floor(t);
    const b = Math.min(ramp.length - 1, a + 1);
    const f = t - a;
    const ca = hexToRgb(ramp[a]);
    const cb = hexToRgb(ramp[b]);
    out.push("#" + ca.map((v, k) => Math.round(v + (cb[k] - v) * f).toString(16).padStart(2, "0")).join(""));
  }
  return out;
}

/** 2026-12-14: a fixed temperature scale split at 16 °C (ms=tropical): cool blues below, warm colours above, the same
 * in every month and every view, for where tropical aquarium fish could get through the winter. */
export const TROPICAL_SPLIT_C = 16;
export const TROPICAL_BANDS: Bands = {
  edges: [-60, 10, 13, 16, 18, 20, 22],
  colors: ["#253494", "#2c7fb8", "#9ecae1", "#fed976", "#fd8d3c", "#e31a1c", "#800026"],
  labels: ["<10 °C", "10–<13 °C", "13–<16 °C", "16–<18 °C", "18–<20 °C", "20–<22 °C", "≥22 °C"],
};

export function bandsFromValues(values: number[], ramp: string[], unit: string): Bands {
  const edges = niceEdges(values);
  const colors = sampleRamp(ramp, edges.length);
  const step = edges.length > 1 ? edges[1] - edges[0] : 1;
  const labels = edges.map((e, i) =>
    i === edges.length - 1 ? `≥${fmt(e)} ${unit}` : i === 0 ? `<${fmt(edges[1] ?? e + step)} ${unit}` : `${fmt(e)}–<${fmt(edges[i + 1])} ${unit}`);
  return { edges, colors, labels };
}

/** One month's values of every feature (2026-12-13: the "this month only" scale). */
export function oneMonthValues(features: any[], prefix: string, monthIndex: number): number[] {
  const out: number[] = [];
  for (const f of features) {
    const p = (f && f.properties) || f || {};
    const raw = p[monthProp(prefix, monthIndex)];
    if (raw === undefined || raw === null || raw === "") continue;
    const n = Number(raw);
    if (Number.isFinite(n) && n > -999) out.push(n);
  }
  return out;
}

/** All twelve monthly values of every feature (for auto bands). */
export function monthlyValues(features: any[], prefix: string): number[] {
  const out: number[] = [];
  for (const f of features) {
    const p = (f && f.properties) || f || {};
    for (let m = 0; m < 12; m++) {
      const raw = p[monthProp(prefix, m)];
      if (raw === undefined || raw === null || raw === "") continue;
      const n = Number(raw);
      if (Number.isFinite(n) && n > -999) out.push(n);
    }
  }
  return out;
}

export function monthlyExpression(prefix: string, monthIndex: number, bands: Bands): any {
  const prop = monthProp(prefix, monthIndex);
  const val: any = ["to-number", ["get", prop], 0];
  const step: any[] = ["step", val, bands.colors[0]];
  for (let i = 1; i < bands.edges.length; i++) step.push(bands.edges[i], bands.colors[i]);
  return ["case", ["all", ["has", prop], [">", val, -999]], step, NO_DATA];
}

// ---------------------------------------------------------------------------------------------
// Rainy and dry seasons: months at or above (wet) / at or below (dry) a rainfall threshold,
// measured as the longest run (wrapping December -> January) or the total count.
// ---------------------------------------------------------------------------------------------

export const SEASON_DEFAULTS: Record<string, number> = { wet: 100, dry: 50 };

export const SEASON_BANDS: Bands = {
  edges: [0, 1, 3, 5, 7, 10],
  colors: [],
  labels: ["0 months", "1–2", "3–4", "5–6", "7–9", "10–12"],
};

export function seasonBands(metric: MonthlyMetric): Bands {
  return { ...SEASON_BANDS, colors: sampleRamp(metric.ramp, SEASON_BANDS.edges.length) };
}

/** Longest run of set bits in a 12-bit month mask, wrapping December into January. */
export function longestCircularRun(mask: number): number {
  const m = mask & 0xfff;
  if (m === 0xfff) return 12;
  let best = 0;
  let run = 0;
  for (let i = 0; i < 24; i++) {
    if (m & (1 << (i % 12))) {
      run++;
      if (run > best) best = run;
    } else {
      run = 0;
    }
  }
  return Math.min(12, best);
}

export function countMonths(mask: number): number {
  let n = 0;
  for (let i = 0; i < 12; i++) if (mask & (1 << i)) n++;
  return n;
}

export function monthMask(precip: any[], threshold: number, season: string): number {
  let mask = 0;
  for (let i = 0; i < 12; i++) {
    const v = Number(precip[i]);
    if (!Number.isFinite(v)) continue;
    if (season === "dry" ? v <= threshold : v >= threshold) mask |= 1 << i;
  }
  return mask;
}

/** Season result for one basin's twelve precipitation values (null unless all twelve are valid). */
export function seasonFromMonths(precip: any[], threshold: number, season: string): { longest: number; total: number } | null {
  if (!Array.isArray(precip) || precip.length !== 12) return null;
  if (precip.some((v) => v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) || Number(v) <= -999)) return null;
  const mask = monthMask(precip, threshold, season);
  return { longest: longestCircularRun(mask), total: countMonths(mask) };
}

let RUN_GROUPS: Record<string, number[][]> | null = null;

function runGroups(): Record<string, number[][]> {
  if (RUN_GROUPS) return RUN_GROUPS;
  const longest: number[][] = Array.from({ length: 13 }, () => []);
  const total: number[][] = Array.from({ length: 13 }, () => []);
  for (let mask = 0; mask < 4096; mask++) {
    longest[longestCircularRun(mask)].push(mask);
    total[countMonths(mask)].push(mask);
  }
  RUN_GROUPS = { longest, total };
  return RUN_GROUPS;
}

/** MapLibre expression: the month mask is built from the twelve tile properties, then mapped to its
 *  run length (or count) through a 4096-entry match grouped by result, then coloured by fixed bands. */
export function seasonExpression(metric: MonthlyMetric, threshold: number, measure: string): any {
  const terms: any[] = [];
  for (let m = 0; m < 12; m++) {
    const val: any = ["to-number", ["get", monthProp(metric.prefix, m)], -1];
    const test: any = metric.season === "dry" ? ["all", [">=", val, 0], ["<=", val, threshold]] : [">=", val, threshold];
    terms.push(["case", test, 1 << m, 0]);
  }
  const mask: any = ["+", ...terms];
  const groups = runGroups()[measure === "total" ? "total" : "longest"];
  const match: any[] = ["match", mask];
  for (let n = 0; n <= 12; n++) {
    if (groups[n].length) match.push(groups[n], n);
  }
  match.push(0);
  const bands = seasonBands(metric);
  const step: any[] = ["step", match, bands.colors[0]];
  for (let i = 1; i < bands.edges.length; i++) step.push(bands.edges[i], bands.colors[i]);
  const all12: any[] = ["all"];
  for (let m = 0; m < 12; m++) all12.push(["has", monthProp(metric.prefix, m)]);
  return ["case", all12, step, NO_DATA];
}

// ---------------------------------------------------------------------------------------------
// Report: twelve-month table and annual values (only when all twelve months are present)
// ---------------------------------------------------------------------------------------------

function twelve(vals: any): number[] | null {
  if (!Array.isArray(vals) || vals.length !== 12) return null;
  const nums = vals.map((v: any) => (v === null || v === undefined || v === "" ? NaN : Number(v)));
  return nums.every((n: number) => Number.isFinite(n) && n > -999) ? nums : null;
}

export function annualMeanTemp(vals: any): number | null {
  const t = twelve(vals);
  if (!t) return null;
  const days = DAYS.reduce((a, b) => a + b, 0);
  return Math.round((t.reduce((a, v, i) => a + v * DAYS[i], 0) / days) * 10) / 10;
}

export function annualPrecip(vals: any): number | null {
  const p = twelve(vals);
  return p ? Math.round(p.reduce((a, v) => a + v, 0)) : null;
}

/** `year`: false over a species' basins, where the sum of twelve medians is not the median year. */
export function monthlyTableHtml(monthly: any, escape: any, year = true): string {
  const t = monthly && Array.isArray(monthly.air_temp_c) ? monthly.air_temp_c : [];
  const p = monthly && Array.isArray(monthly.precip_mm) ? monthly.precip_mm : [];
  if (t.length !== 12 && p.length !== 12) return "";
  const cell = (v: any, digits: number) => {
    const n = v === null || v === undefined || v === "" ? NaN : Number(v);
    return Number.isFinite(n) && n > -999 ? escape(digits ? n.toFixed(digits) : String(Math.round(n))) : "–";
  };
  const at = annualMeanTemp(t);
  const ap = annualPrecip(p);
  return `<table class="month-table"><thead><tr><th></th>${MONTH_SHORT.map((m) => `<th>${m}</th>`).join("")}${year ? "<th>Year</th>" : ""}</tr></thead><tbody>
    ${t.length === 12 ? `<tr><th>°C</th>${t.map((v: any) => `<td>${cell(v, 1)}</td>`).join("")}${year ? `<td>${at === null ? "–" : escape(at.toFixed(1))}</td>` : ""}</tr>` : ""}
    ${p.length === 12 ? `<tr><th>mm</th>${p.map((v: any) => `<td>${cell(v, 0)}</td>`).join("")}${year ? `<td>${ap === null ? "–" : escape(String(ap))}</td>` : ""}</tr>` : ""}
  </tbody></table>`;
}

/** 2026-12-24: the months around the highest (or lowest) one that are nearly as high (or low), at most four in a row;
 *  null when the year hardly changes. `flat`: the least difference between two months that counts as a season. */
export function peakMonths(values: any, high: boolean, flat: number): number[] | null {
  const v = Array.isArray(values) ? values.map((x) => (x === null || x === "" ? NaN : Number(x))) : [];
  if (v.length !== 12 || v.some((x) => !Number.isFinite(x))) return null;
  const top = high ? Math.max(...v) : Math.min(...v);
  const span = Math.max(...v) - Math.min(...v);
  if (span < flat) return null;
  const near = (i: number) => Math.abs(v[(i + 12) % 12] - top) <= span * 0.15;
  let from = v.indexOf(top), to = from;
  for (let grew = true; grew && to - from < 3;) {
    grew = false;
    if (near(to + 1)) { to++; grew = true; }
    if (to - from < 3 && near(from - 1)) { from--; grew = true; }
  }
  return Array.from({ length: to - from + 1 }, (_, i) => (from + i + 12) % 12);
}

/** "Wettest: Feb–Apr · Driest: Aug–Sep · Coolest: Jun–Jul", from the monthly averages; "" without them. */
export function seasonsText(monthly: any): string {
  const span = (m: number[]) => (m.length === 1 ? MONTH_SHORT[m[0]] : `${MONTH_SHORT[m[0]]}–${MONTH_SHORT[m[m.length - 1]]}`);
  const rain = monthly?.precip_mm, warm = monthly?.air_temp_c;
  const wet = peakMonths(rain, true, 15), dry = peakMonths(rain, false, 15), cool = peakMonths(warm, false, 3);
  const whole = (v: any) => Array.isArray(v) && v.length === 12;
  if (!whole(rain) && !whole(warm)) return "";
  return [wet && dry ? `Wettest: ${span(wet)} · Driest: ${span(dry)}` : whole(rain) ? "About the same rain all year" : "",
    cool ? `Coolest: ${span(cool)}` : whole(warm) ? "About the same warmth all year" : ""].filter(Boolean).join(" · ");
}
