// 2026-12-15: "Basins with a similar climate" (climate matching, after the CLIMATCH method of the Australian Bureau
// of Rural Sciences). Every level 6 basin in the world is compared with the basins where a species has been
// recorded, on eight yearly summaries of its monthly air temperature and rainfall (so hemispheres compare by
// season, not by calendar month), each divided by its spread across all basins. A basin's distance is to the
// closest of the species' basins; the score is 10 for a near-identical climate, falling by 1 for every 0.1 of
// that spread, 0 from 1.0 on. It says where the air climate is like where the species lives: not water
// temperature, habitat, a way in or the species already there, so it is a first screen, not a prediction.
// Pure functions (unit-tested in tests/climatematch.test.mts); data from the base's addons/climate_l06.json
// (data-pipeline/climate_table.py) and the map's species_basins.json.

export interface ClimateTable {
  ids: string[];
  index: Map<string, number>;
  t: Float32Array; // 12 per basin, degrees C
  p: Float32Array; // 12 per basin, mm
  feat: Float32Array; // FEATURES per basin
  scale: Float32Array; // spread (standard deviation) of each feature across all basins
}

export interface MatchResult {
  sources: string[]; // the species' basins used for its climate
  recorded: Set<string>; // every basin with records
  dist: Float32Array; // per table row, in units of the spread (root mean square over the features)
  nearest: Int32Array; // per table row, index (in the table) of the closest source basin
  left: { introduced: number; single: number; region: number; noClimate: number };
}

export interface MatchRow {
  id: string;
  score: number;
  dist: number;
  nearest: string;
  recorded: boolean;
}

export const FEATURE_LABELS = [
  "mean yearly temperature", "warmest month", "coldest month", "temperature seasonality",
  "yearly rainfall", "wettest month", "driest month", "rainfall seasonality",
];
const FEATURES = FEATURE_LABELS.length;
export const SCORE_STEP = 0.1; // calibrated 2026-12-15 on the invasive watch list (see AGENTS.md)
export const DEFAULT_BASE = "hb-v1c-ha-v10-1"; // the shared base with the climate table; level 6 IDs are the same in every HydroBASINS v1c map
export const CLIMATE_PATH = "addons/climate_l06.json";

export const MATCH_ABOUT =
  "Compares the air climate of every river basin with the basins where this species has been recorded: mean, warmest and coldest month temperatures, yearly and seasonal rainfall (WorldClim 1950–2000 averages via BasinATLAS). 10 = almost the same climate as one of its basins. The score is not a chance of establishment and has not been tested as one: water temperature, winter ice, flow, habitat, water chemistry, a way in (stocking, the aquarium trade, ballast water) and the species already there are not part of it, and a species recorded in few basins looks narrower than it is.";

/** 2026-12-26: stands beside the button, above the results and in the CSV: before the map is read, not under it. */
export const MATCH_WARNING = "Exploratory screening, not a prediction. A high score says that the air climate is alike, not that the species could arrive, live or establish there.";

export const SCORE_COLORS: Record<number, string> = { 10: "#bd0026", 9: "#f03b20", 8: "#fd8d3c", 7: "#feb24c", 6: "#fed976", 5: "#ffeda0" };
export const SOURCE_COLOR = "#1f4e5f";
export const RECORDED_COLOR = "#8c6bb1";

/** Eight yearly summaries of 12 monthly temperatures (degrees C) and rainfall totals (mm). */
export function climateFeatures(t: ArrayLike<number>, p: ArrayLike<number>): number[] {
  let ts = 0, tmax = -Infinity, tmin = Infinity, ps = 0, pmax = -Infinity, pmin = Infinity;
  for (let m = 0; m < 12; m++) {
    ts += t[m]; ps += p[m];
    if (t[m] > tmax) tmax = t[m];
    if (t[m] < tmin) tmin = t[m];
    if (p[m] > pmax) pmax = p[m];
    if (p[m] < pmin) pmin = p[m];
  }
  const tmean = ts / 12, pmean = ps / 12;
  let tv = 0, pv = 0;
  for (let m = 0; m < 12; m++) { tv += (t[m] - tmean) ** 2; pv += (p[m] - pmean) ** 2; }
  const pcv = pmean > 0 ? Math.sqrt(pv / 12) / pmean : 0;
  // Rainfall on a log scale: 50 mm more matters in a desert, hardly in a rainforest.
  return [tmean, tmax, tmin, Math.sqrt(tv / 12), Math.log1p(ps), Math.log1p(pmax), Math.log1p(pmin), pcv];
}

/** The base's climate table (rows [HYBAS_ID, t01..t12 in tenths of a degree, p01..p12 in mm]). */
export function parseClimate(doc: any): ClimateTable {
  const rows: any[] = doc && Array.isArray(doc.rows) ? doc.rows : [];
  const ids: string[] = [];
  const index = new Map<string, number>();
  const seen = new Set<string>();
  const ok: any[] = [];
  for (const r of rows) {
    if (!Array.isArray(r) || r.length < 25 || !/^\d{6,12}$/.test(String(r[0])) || seen.has(String(r[0]))) continue;
    seen.add(String(r[0]));
    ok.push(r);
  }
  const n = ok.length;
  const t = new Float32Array(n * 12), p = new Float32Array(n * 12), feat = new Float32Array(n * FEATURES);
  ok.forEach((r, i) => {
    const id = String(r[0]);
    ids.push(id);
    index.set(id, i);
    for (let m = 0; m < 12; m++) { t[i * 12 + m] = Number(r[1 + m]) / 10; p[i * 12 + m] = Math.max(0, Number(r[13 + m]) || 0); }
    const f = climateFeatures(t.subarray(i * 12, i * 12 + 12), p.subarray(i * 12, i * 12 + 12));
    for (let k = 0; k < FEATURES; k++) feat[i * FEATURES + k] = f[k];
  });
  const scale = new Float32Array(FEATURES);
  for (let k = 0; k < FEATURES; k++) {
    let s = 0, s2 = 0;
    for (let i = 0; i < n; i++) { const v = feat[i * FEATURES + k]; s += v; s2 += v * v; }
    const mean = n ? s / n : 0;
    const sd = n ? Math.sqrt(Math.max(0, s2 / n - mean * mean)) : 0;
    scale[k] = sd > 1e-9 ? sd : 1;
  }
  return { ids, index, t, p, feat, scale };
}

/** The species' basins whose climate counts. `keep`: the basins chosen by profilesets.ts (native ones, or those that pass
 * the checks); without it, "native" leaves out only basins with a record stated as introduced. With 10 or more such basins, basins holding a single record are
 * left out too, so one stray or mislabelled record does not widen the climate. "all": every basin with records. */
export function sourceBasins(rows: any[], basis: string, regions: Set<string> | null = null, keep: Set<string> | null = null): { ids: string[]; recorded: Set<string>; left: { introduced: number; single: number; region: number } } {
  const recorded = new Set<string>();
  const all: { id: string; records: number; introduced: number }[] = [];
  let outside = 0;
  for (const r of rows || []) {
    if (!Array.isArray(r) || !/^\d{6,12}$/.test(String(r[0]))) continue;
    const id = String(r[0]);
    if (recorded.has(id)) continue;
    recorded.add(id);
    if (regions && !regions.has(id.charAt(0))) { outside++; continue; }
    all.push({ id, records: Number(r[2]) || 0, introduced: Number(r[3]) || 0 });
  }
  if (basis === "all") return { ids: all.map((b) => b.id), recorded, left: { introduced: 0, single: 0, region: outside } };
  const native = all.filter((b) => (keep ? keep.has(b.id) : b.introduced === 0));
  const introduced = all.length - native.length;
  const multi = native.filter((b) => b.records > 1);
  const useMulti = multi.length >= 10;
  return { ids: (useMulti ? multi : native).map((b) => b.id), recorded,
    left: { introduced, single: useMulti ? native.length - multi.length : 0, region: outside } };
}

export interface RegionStat {
  code: string; // first digit of HYBAS_ID
  name: string;
  basins: number;
  onset: number; // year by which it had records in 3 basins (fewer dated basins: the last of them); 0 = undated
}

export const ONSET_BASINS = 3;
export const ONSET_WINDOW = 30;
export const REGION_DEFAULT_NOTE =
  `Ticked at first where its basins are not told apart: the regions where it was recorded earliest (in ${ONSET_BASINS} basins within ${ONSET_WINDOW} years of the first region), a guess at its native range from the records' dates, not a published range.`;

/** Per HydroBASINS region: basins with records and when records began there. Using the third basin's first year,
 * not the earliest record, keeps one misdated or fossil record from moving a region forward. */
export function regionStats(rows: any[]): RegionStat[] {
  const by = new Map<string, number[]>();
  const seen = new Set<string>();
  for (const r of rows || []) {
    if (!Array.isArray(r) || !/^\d{6,12}$/.test(String(r[0]))) continue;
    const id = String(r[0]);
    if (seen.has(id)) continue;
    seen.add(id);
    const g = id.charAt(0);
    if (!by.has(g)) by.set(g, []);
    by.get(g)!.push(Number(r[1]) > 0 ? Math.floor(Number(r[1])) : 0);
  }
  const out: RegionStat[] = [];
  for (const [code, years] of by) {
    const dated = years.filter((y) => y > 0).sort((a, b) => a - b);
    out.push({ code, name: regionOf(code) || "Other", basins: years.length,
      onset: dated.length ? dated[Math.min(ONSET_BASINS, dated.length) - 1] : 0 });
  }
  return out.sort((a, b) => (a.onset || 9999) - (b.onset || 9999) || b.basins - a.basins || a.code.localeCompare(b.code));
}

/** The regions ticked at first: records began within ONSET_WINDOW years of the earliest region (all, if undated). */
export function defaultRegions(stats: RegionStat[]): Set<string> {
  const dated = stats.filter((s) => s.onset > 0);
  if (!dated.length) return new Set(stats.map((s) => s.code));
  const first = Math.min(...dated.map((s) => s.onset));
  return new Set(dated.filter((s) => s.onset <= first + ONSET_WINDOW).map((s) => s.code));
}

/** Distance of every basin in the table to the closest source basin. */
export function climateMatch(table: ClimateTable, sources: string[], recorded: Set<string>, left = { introduced: 0, single: 0, region: 0 }): MatchResult {
  const n = table.ids.length;
  const src: number[] = [];
  let noClimate = 0;
  for (const id of sources) {
    const i = table.index.get(String(id));
    if (i === undefined) noClimate++;
    else src.push(i);
  }
  const dist = new Float32Array(n).fill(Infinity);
  const nearest = new Int32Array(n).fill(-1);
  const inv = Array.from(table.scale, (s) => 1 / (s * s));
  const f = table.feat;
  for (let i = 0; i < n; i++) {
    const a = i * FEATURES;
    let best = Infinity, arg = -1;
    for (const j of src) {
      const b = j * FEATURES;
      let s = 0;
      for (let k = 0; k < FEATURES && s < best; k++) { const d = f[a + k] - f[b + k]; s += d * d * inv[k]; }
      if (s < best) { best = s; arg = j; }
    }
    dist[i] = Math.sqrt(best / FEATURES);
    nearest[i] = arg;
  }
  return { sources: src.map((i) => table.ids[i]), recorded, dist, nearest, left: { ...left, noClimate } };
}

export function scoreOf(dist: number): number {
  if (!Number.isFinite(dist)) return 0;
  return Math.max(0, 10 - Math.floor(dist / SCORE_STEP + 1e-9));
}

/** Basins not yet recorded with a score of at least minScore, closest first. */
export function matchRows(table: ClimateTable, res: MatchResult, minScore: number, includeRecorded = false): MatchRow[] {
  const out: MatchRow[] = [];
  for (let i = 0; i < table.ids.length; i++) {
    const id = table.ids[i];
    const rec = res.recorded.has(id);
    if (rec && !includeRecorded) continue;
    const score = scoreOf(res.dist[i]);
    if (score < minScore) continue;
    out.push({ id, score, dist: res.dist[i], nearest: res.nearest[i] >= 0 ? table.ids[res.nearest[i]] : "", recorded: rec });
  }
  return out.sort((a, b) => a.dist - b.dist || a.id.localeCompare(b.id));
}

export function scoreColor(score: number): string {
  return SCORE_COLORS[Math.max(5, Math.min(10, score))] || SCORE_COLORS[5];
}

/** Map colouring: source basins dark, other recorded basins purple, matches by score (at most `cap` of them). */
export function matchLayer(res: MatchResult, rows: MatchRow[], cap = 6000): { ids: string[]; color: any } {
  const pairs: any[] = [];
  const ids: string[] = [];
  const seen = new Set<string>();
  const add = (id: string, c: string): void => { if (seen.has(id)) return; seen.add(id); pairs.push(id, c); ids.push(id); };
  for (const id of res.sources) add(id, SOURCE_COLOR);
  for (const id of res.recorded) add(id, RECORDED_COLOR);
  for (const r of rows.slice(0, cap)) add(r.id, scoreColor(r.score));
  if (!pairs.length) return { ids: [], color: "rgba(0,0,0,0)" };
  return { ids, color: ["match", ["to-string", ["get", "hybas_id"]], ...pairs, "rgba(0,0,0,0)"] };
}

const REGIONS: Record<string, string> = {
  "1": "Africa", "2": "Europe and the Middle East", "3": "Siberia", "4": "Asia", "5": "Australasia and island Southeast Asia",
  "6": "South America", "7": "North and Central America", "8": "Arctic North America", "9": "Greenland",
};

/** HydroBASINS region from the first digit of a HYBAS_ID. */
export function regionOf(id: string): string {
  return REGIONS[String(id).charAt(0)] || "";
}

/** Matches per region, most first. */
export function regionCounts(rows: MatchRow[]): { region: string; n: number }[] {
  const m = new Map<string, number>();
  for (const r of rows) { const g = regionOf(r.id) || "Other"; m.set(g, (m.get(g) || 0) + 1); }
  return [...m.entries()].map(([region, n]) => ({ region, n })).sort((a, b) => b.n - a.n || a.region.localeCompare(b.region));
}

export function matchSummary(res: MatchResult, rows: MatchRow[], minScore: number, basis: string, regionNames: string[] = []): string {
  if (!res.sources.length) return "None of the chosen basins has climate values (islands HydroBASINS leaves out have none).";
  const where = regionNames.length ? ` in ${regionNames.join(", ")}` : "";
  const from = basis === "all" ? `every basin with records${where}` : basis === "checked" ? `its basins${where} whose records pass the checks` : basis === "judged" ? `its documented or presumed native basins${where}` : `its basins${where} with no record stated as introduced`;
  const n = rows.length;
  return `From ${res.sources.length.toLocaleString("en-US")} basin${res.sources.length === 1 ? "" : "s"} (${from}): ` +
    `${n.toLocaleString("en-US")} basin${n === 1 ? "" : "s"} with no record yet score ${minScore} or more.`;
}

/** Twelve months of a basin, for the comparison table. */
export function basinMonths(table: ClimateTable, id: string): { t: number[]; p: number[] } | null {
  const i = table.index.get(String(id));
  if (i === undefined) return null;
  return { t: Array.from(table.t.subarray(i * 12, i * 12 + 12)), p: Array.from(table.p.subarray(i * 12, i * 12 + 12)) };
}

function cell(v: any): string {
  const s = String(v === undefined || v === null ? "" : v);
  const q = String.fromCharCode(34);
  return s.includes(q) || s.includes(",") || s.includes("\n") ? q + s.split(q).join(q + q) + q : s;
}

/** CSV of the matches; `centre(id)` gives [lon, lat] when the river network is loaded. */
export function matchCsv(rows: MatchRow[], label: string, centre: (id: string) => [number, number] | null, nameOf: (id: string) => string = () => "", settings = ""): string {
  const lines = [["species", "hybas_id", "region", "climate_score", "distance_sd", "most_similar_recorded_basin", "centre_lon", "centre_lat", "basin_name"].join(",")];
  for (const r of rows) {
    const c = centre(r.id);
    lines.push([label, r.id, regionOf(r.id), r.score, r.dist.toFixed(3), r.nearest, c ? c[0].toFixed(3) : "", c ? c[1].toFixed(3) : "", nameOf(r.id)].map(cell).join(","));
  }
  return lines.join("\n") + `\n# ${MATCH_WARNING}\n${settings ? `# ${settings}\n` : ""}`;
}
