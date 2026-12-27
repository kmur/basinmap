// 2026-12-12: two aids for reading a basin's species list against sampling effort.
//  1. "Only recorded in this basin": a species whose records with a basin all fall in one basin of the
//     release's primary level (species_index basin_count === 1). Shown only at that level, with the level
//     named and the record count beside it: one record and a well-sampled narrow range look very different.
//     Deliberately not called "endemic": with GBIF data a one-basin species is often just under-sampled.
//  2. A sampling-effort line: years with records, median records per species (the mean is pulled up by
//     one or two common species), and the last year recorded.

export interface OnlyHere {
  here: number;      // records of the species in this basin
  total: number;     // all its records in the map (some may lie outside every basin)
  outside: number;   // total - here, never negative
  levelLabel: string;
}

function num(v: any): number {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
}

/** The badge's facts, or null when it does not apply (other levels, several basins, unknown species). */
export function onlyHere(row: any, countHere: any, levelKey: string, primaryKey: string, levelLabel: string): OnlyHere | null {
  if (!row || !levelKey || levelKey !== primaryKey) return null;
  if (Number(row.basin_count) !== 1) return null;
  const here = num(countHere);
  if (!here) return null;
  const total = Math.max(here, num(row.occurrence_count));
  return { here, total, outside: total - here, levelLabel };
}

export function onlyHereText(o: OnlyHere): string {
  const recs = `${o.here.toLocaleString("en-US")} record${o.here === 1 ? "" : "s"}`;
  const out = o.outside ? `; ${o.outside.toLocaleString("en-US")} more outside every basin` : "";
  return `Only recorded in this basin (${o.levelLabel}, GBIF): ${recs}${out}`;
}

export function onlyHereBadgeHtml(o: OnlyHere | null, esc: (s: any) => string): string {
  if (!o) return "";
  const short = o.here === 1 ? "only basin · 1 record" : `only basin · ${o.here.toLocaleString("en-US")} records`;
  return `<span class="only-here-badge" title="${esc(onlyHereText(o) + ". Often a sign of little sampling, not of a narrow range.")}">${esc(short)}</span>`;
}

export interface Effort {
  records: number;
  species: number;
  years: number;          // distinct years with dated records
  firstYear: number;
  lastYear: number;
  undated: number;        // records without a year
  medianPerSpecies: number;
  meanPerSpecies: number;
  singletons: number;     // species with one record here
}

export function median(values: number[]): number {
  const v = values.filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  if (!v.length) return 0;
  const mid = Math.floor(v.length / 2);
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
}

/** Effort figures from a basin shard (species counts and records per year) and the basin's record total. */
export function samplingEffort(shard: any, totalRecords?: any): Effort {
  const species: any[] = Array.isArray(shard && shard.species) ? shard.species : [];
  const counts = species.map((s) => num(s.count)).filter((n) => n > 0);
  const hist = (shard && shard.temporal_histogram) || {};
  const dated = Object.keys(hist).filter((y) => /^\d{3,4}$/.test(y) && num(hist[y]) > 0).map(Number).sort((a, b) => a - b);
  const datedRecords = dated.reduce((s, y) => s + num(hist[String(y)]), 0);
  const records = Math.max(num(totalRecords), datedRecords, counts.reduce((s, n) => s + n, 0));
  return {
    records,
    species: counts.length,
    years: dated.length,
    firstYear: dated.length ? dated[0] : 0,
    lastYear: dated.length ? dated[dated.length - 1] : 0,
    undated: Math.max(0, records - datedRecords),
    medianPerSpecies: median(counts),
    meanPerSpecies: counts.length ? counts.reduce((s, n) => s + n, 0) / counts.length : 0,
    singletons: counts.filter((n) => n === 1).length,
  };
}

/** 2026-12-24: the records by year of several maps in one: the years that have any, and never more records than were made
 *  (a record can stand on two maps, so each year takes the largest of them). */
export function yearsTogether(hists: any[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const h of hists) for (const [y, n] of Object.entries(h || {})) out[y] = Math.max(out[y] || 0, num(n));
  return out;
}

function fmtNum(n: number): string {
  return Number.isInteger(n) ? n.toLocaleString("en-US") : n.toFixed(1);
}

/** One line for the basin card and report, e.g. "12 years with records (1962–2024) · median 2 records per species · last recorded 2024". */
export function effortText(e: Effort): string {
  if (!e.records) return "";
  const parts: string[] = [];
  if (e.years) parts.push(`${e.years} year${e.years === 1 ? "" : "s"} with records${e.years > 1 ? ` (${e.firstYear}–${e.lastYear})` : ` (${e.firstYear})`}`);
  else parts.push("no dated records");
  if (e.species) parts.push(`median ${fmtNum(e.medianPerSpecies)} record${e.medianPerSpecies === 1 ? "" : "s"} per species`);
  if (e.species) parts.push(`${e.singletons} of ${e.species} species from a single record`);
  if (e.lastYear) parts.push(`last recorded ${e.lastYear}`);
  return parts.join(" · ");
}

/** 2026-12-22: what few or no records mean, for a basin's card and report; "" for a basin with more. */
export function fewRecordsNote(records: number): string {
  const n = num(records);
  if (n > FEW_RECORDS) return "";
  return n ? "So few records usually mean few surveys, or few published ones, not few species."
    : "No records on this map here. That often means nobody has surveyed or published here, not that these species are absent.";
}

/** A short reading of the figures, only when they point to thin sampling. `oneGroup`: the figures are those of one of the
 *  site's maps, beside a line on how well the basin is studied over all of them (2026-12-27: "Well studied" and "Sampled
 *  in very few years" stood on one card, and read as a contradiction). */
export function effortNote(e: Effort, thisYear: number = new Date().getUTCFullYear(), oneGroup = false): string {
  if (!e.records) return "";
  if (oneGroup && e.years <= 2 && e.records < 50) return "This group has few records here, from very few years, so its own list may be incomplete. That says nothing about the river's other fishes, which may be well studied.";
  if (e.years <= 2 && e.records < 50) return "Sampled in very few years: a short species list here may mean little sampling, not few species.";
  if (e.species >= 5 && e.singletons / e.species >= 0.5) return "Half or more of the species have a single record here: more sampling would likely add species.";
  if (e.lastYear && thisYear - e.lastYear >= 25) return `No records since ${e.lastYear}: the list may be out of date.`;
  return "";
}

// --- 2026-12-13: records nearby on the same river, when this basin has few ------------------------------

/** Records per basin from species_basins.json ({key: [[hybas_id, first year, records, introduced], ...]}). */
export function recordsByBasin(species: any): Map<string, number> {
  const out = new Map<string, number>();
  if (!species || typeof species !== "object") return out;
  for (const key of Object.keys(species)) {
    for (const r of Array.isArray(species[key]) ? species[key] : []) {
      if (!Array.isArray(r)) continue;
      const id = String(r[0]);
      out.set(id, (out.get(id) || 0) + num(r[2]));
    }
  }
  return out;
}

export interface RiverRecords { basins: number; records: number; up: number; down: number }

/** Basins within ``hops`` up- or downstream (depth maps from traceUp / downstreamDepth) that have records. */
export function recordedNearby(up: Map<string, number>, down: Map<string, number>, byBasin: Map<string, number>,
                               here: string, hops: number): RiverRecords {
  const seen = new Set<string>();
  let records = 0, nUp = 0, nDown = 0;
  const visit = (m: Map<string, number>, side: "up" | "down") => {
    for (const [id, d] of m) {
      if (id === String(here) || d <= 0 || d > hops || seen.has(id)) continue;
      const n = byBasin.get(id) || 0;
      if (!n) continue;
      seen.add(id);
      records += n;
      if (side === "up") nUp++; else nDown++;
    }
  };
  visit(up, "up");
  visit(down, "down");
  return { basins: seen.size, records, up: nUp, down: nDown };
}

export const FEW_RECORDS = 20;

/** "3 records here; 12 basins within 10 up- or downstream have records of this map (1,240)." Only when this basin
 * has few records (FEW_RECORDS or fewer) and some nearby basin on the river has any; "" otherwise. */
export function riverRecordsText(hereRecords: number, near: RiverRecords, hops: number): string {
  const here = num(hereRecords);
  if (here > FEW_RECORDS || !near.basins) return "";
  const where = near.up && near.down ? "up- or downstream" : near.up ? "upstream" : "downstream";
  const lead = here ? `${here.toLocaleString("en-US")} record${here === 1 ? "" : "s"} here` : "No records of this map here";
  return `${lead}, but ${near.basins.toLocaleString("en-US")} basin${near.basins === 1 ? "" : "s"} within ${hops} ${where} ${near.basins === 1 ? "has" : "have"} records `
    + `(${near.records.toLocaleString("en-US")}).`;
}

// --- 2026-12-13 part 2: basins with few records next to recorded ones on the same river ----------------

export interface RiverGap { here: number; basins: number; records: number }

/**
 * Every basin of the network with FEW_RECORDS or fewer records whose neighbours within ``hops`` along the river
 * (upstream: every branch draining into it; downstream: the river towards the outlet) include basins with records.
 * ``net`` is the river network (byId: id -> {down}; children: id -> ids draining into it). Each search stops after
 * ``cap`` basins, so huge catchments stay quick; the counts are then "at least".
 */
export function riverGaps(net: any, byBasin: Map<string, number>, hops: number, few: number = FEW_RECORDS,
                          cap = 4000): Map<string, RiverGap> {
  const out = new Map<string, RiverGap>();
  if (!net || !net.byId) return out;
  for (const id of net.byId.keys()) {
    const here = byBasin.get(id) || 0;
    if (here > few) continue;
    let basins = 0, records = 0, seen = 0;
    // downstream: the path to the outlet
    let cur = (net.byId.get(id) || {}).down;
    for (let d = 1; d <= hops && cur && net.byId.has(cur); d++) {
      const n = byBasin.get(cur) || 0;
      if (n) { basins++; records += n; }
      cur = net.byId.get(cur).down;
    }
    // upstream: breadth-first through the branches
    let frontier: string[] = [id];
    for (let d = 1; d <= hops && frontier.length && seen < cap; d++) {
      const next: string[] = [];
      for (const f of frontier) {
        for (const c of net.children.get(f) || []) {
          if (++seen > cap) break;
          next.push(c);
          const n = byBasin.get(c) || 0;
          if (n) { basins++; records += n; }
        }
      }
      frontier = next;
    }
    if (basins) out.set(id, { here, basins, records });
  }
  return out;
}
