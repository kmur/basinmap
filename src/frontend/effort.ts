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

/** A short reading of the figures, only when they point to thin sampling. */
export function effortNote(e: Effort, thisYear: number = new Date().getUTCFullYear()): string {
  if (!e.records) return "";
  if (e.years <= 2 && e.records < 50) return "Sampled in very few years: a short species list here may mean little sampling, not few species.";
  if (e.species >= 5 && e.singletons / e.species >= 0.5) return "Half or more of the species have a single record here: more sampling would likely add species.";
  if (e.lastYear && thisYear - e.lastYear >= 25) return `No records since ${e.lastYear}: the list may be out of date.`;
  return "";
}
