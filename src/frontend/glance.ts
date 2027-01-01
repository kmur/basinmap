// 2026-12-26: what a report says before its tables: a sentence with the finding, the habitat in four figures, and the
// species most often recorded in the same basins as bars. Pure functions, unit-tested in tests/glance.test.mts.
import { fmt, type ProfileRow } from "./profile.ts";
import type { CoRow } from "./cooccur.ts";

type Esc = (s: any) => string;
const many = (n: number, one: string, more = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : more}`;

/** "in the United States", "in Brazil": English names of countries that take the article. */
const inLand = (name: string) => (/^(United|Netherlands|Philippines|Democratic Republic|Central African|Dominican Republic|Czech Republic|Bahamas|Gambia|Maldives|Solomon Islands|Cayman Islands)/.test(name) ? `the ${name}` : name);

export interface SpeciesFacts { records: number; basins: number; first?: number; last?: number; countries: { name: string; count: number }[]; common?: string; extinct?: boolean;
  lake?: { name: string; mostly: boolean } } // a fish of one lake (lakeshore.ts): its basins say little

/** "Recorded in 142 river basins of 9 countries, most of all in Brazil (77% of its records), between 1953 and 2025." */
export function speciesSentence(f: SpeciesFacts): string {
  if (!f.records) return "No record of it on this map.";
  const where = `${f.basins ? many(f.basins, "river basin") : many(f.records, "record")}${f.countries.length ? ` ${f.basins ? "of" : "in"} ${f.countries.length === 1 ? inLand(f.countries[0].name) : many(f.countries.length, "country", "countries")}` : ""}`;
  const all = f.countries.reduce((a, c) => a + c.count, 0);
  const top = [...f.countries].sort((a, b) => b.count - a.count)[0];
  const share = top && all ? top.count / all : 0;
  const most = f.countries.length > 1 && share >= 0.3 ? `, most of all in ${inLand(top.name)} (${Math.min(99, Math.round(share * 100))}% of its records)` : "";
  const when = f.first ? (f.last && f.last !== f.first ? `, between ${f.first} and ${f.last}` : `, in ${f.first}`) : "";
  if (f.lake) return `${f.extinct ? "Known only from" : f.lake.mostly ? "Nearly all its records are from" : "Lives only in"} ${f.lake.name}. Recorded ${f.countries.length ? `in ${f.countries.length === 1 ? inLand(f.countries[0].name) : many(f.countries.length, "country", "countries")}` : many(f.records, "time")}${most}${when}.`;
  return `Recorded in ${where}${most}${when}.`;
}

/** Basins on both sides of a value named by words: "warm" is a mean of 18 °C or more of the air. */
function climateWords(rows: ProfileRow[]): string {
  const mid = (key: string) => rows.find((r) => r.key === key)?.q[3];
  const t = mid("air_temp_c");
  const p = mid("precip_mm");
  const warm = t === undefined ? "" : t < 5 ? "cold" : t < 12 ? "cool" : t < 18 ? "mild" : t < 24 ? "warm" : "hot";
  const wet = p === undefined ? "" : p < 400 ? "dry" : p < 800 ? "fairly dry" : p < 1500 ? "moist" : "wet";
  return [warm, wet].filter(Boolean).join(" and ");
}

export interface Tile { label: string; value: string; note?: string }

const span = (a: number, b: number, unit: string) => {
  const x = fmt(a), y = fmt(b);
  return `${x === y ? x : `${x} to ${y}`}${unit === "%" ? "%" : ` ${unit}`}`;
};

const TILES: [string, string, string][] = [["air_temp_c", "Air temperature", "°C"], ["precip_mm", "Rain in a year", "mm"], ["elevation_m", "Elevation", "m"], ["forest_pc", "Forest", "%"]];

/** The habitat of a species in four figures: what 8 in 10 of its basins have. One or two basins: their own values. */
export function habitatTiles(rows: ProfileRow[], basins: number): Tile[] {
  return TILES.flatMap(([key, label, unit]) => {
    const r = rows.find((x) => x.key === key);
    if (!r) return [];
    return [{ label, value: basins < 5 ? span(r.q[0], r.q[6], unit) : span(r.q[1], r.q[5], unit) }];
  });
}

/** One sentence above the tiles. `which`: the basins used (profilesets.ts), "" for all with a record. */
export function habitatSentence(rows: ProfileRow[], basins: number, which: "native" | "checked" | "" = ""): string {
  const words = climateWords(rows);
  if (!words) return "";
  const kind = which === "native" ? "native basin" : "basin";
  const passed = which === "checked" ? " with records that pass our checks" : "";
  if (basins === 1) return `Its one ${kind}${passed || (which ? " with records" : " on record")} is ${words}.`;
  return `Its typical ${kind} is ${words}. ${basins < 5 ? `All ${basins}` : `Eight in ten of its ${basins.toLocaleString("en-US")}`} ${kind}s${passed} lie within these figures:`;
}

export const HABITAT_NOTE = "Averages of whole river basins, from BasinATLAS: air, not water, and land, not the stream itself.";

export function tilesHtml(tiles: Tile[], esc: Esc): string { // a term may have several descriptions: the figure, then its note
  return tiles.length ? `<dl class="glance-tiles">${tiles.map((t) => `<div><dt>${esc(t.label)}</dt><dd>${esc(t.value)}</dd>${t.note ? `<dd class="gt-note">${esc(t.note)}</dd>` : ""}</div>`).join("")}</dl>` : "";
}

/** The species found in most of its basins, each with a bar: a share of the basins, not of the fish. */
export function togetherHtml(rows: CoRow[], own: number, esc: Esc, everyday: (key: string) => string = () => ""): string {
  if (!rows.length || !own) return "";
  return `<ol class="glance-bars">${rows.map((r) => `<li><button type="button" class="link-btn" data-sp-page="${esc(r.key)}">${everyday(r.key) ? `${esc(everyday(r.key))} ` : ""}<em>${esc(r.name)}</em></button>
      <span class="gb-bar" aria-hidden="true"><span style="width:${Math.max(1, Math.round(r.share * 100))}%"></span></span>
      <span class="gb-n">${esc(r.shared.toLocaleString("en-US"))} of ${esc(own.toLocaleString("en-US"))}</span></li>`).join("")}</ol>`;
}

/** Colours told apart also by those who see red and green alike (Okabe and Ito 2008), the largest group first. */
export const GROUP_COLORS = ["#0072b2", "#e69f00", "#009e73", "#cc79a7", "#56b4e9", "#d55e00"];

/** One bar of the species groups of a basin, the largest first; the small ones together at the end. */
export function compositionHtml(groups: { name: string; n: number }[], esc: Esc, limit = 7): string {
  const sorted = groups.filter((p) => p.n > 0).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
  const all = sorted.reduce((a, p) => a + p.n, 0);
  if (sorted.length < 2) return "";
  const shown = (sorted.length > limit ? sorted.slice(0, limit - 1) : sorted).map((p, i) => ({ ...p, color: GROUP_COLORS[i] || "#94a3b8" }));
  const rest = sorted.slice(shown.length);
  const list = [...shown, ...(rest.length ? [{ name: `${rest.length} more groups`, n: rest.reduce((a, p) => a + p.n, 0), color: "#94a3b8" }] : [])];
  return `<div class="glance-comp"><div class="gc-bar" aria-hidden="true">${list.map((p) => `<span style="width:${((p.n / all) * 100).toFixed(2)}%;background:${p.color}"></span>`).join("")}</div>
    <ul class="gc-key" aria-label="Species by group">${list.map((p) => `<li><span class="gc-dot" style="background:${p.color}" aria-hidden="true"></span>${esc(p.name)} <strong>${esc(p.n.toLocaleString("en-US"))}</strong></li>`).join("")}</ul></div>`;
}

/** One basin's land and climate in figures. `scalars` and `monthly`: as a basin's file has them, `value` turns a stored figure
 *  into its unit (report.ts envValue). */
export function basinTiles(scalars: any, monthly: any, value: (key: string, raw: any) => number | null = (_k, raw) => (raw === null || raw === undefined || raw === "" || !Number.isFinite(Number(raw)) || Number(raw) <= -999 ? null : Number(raw))): Tile[] {
  const s = scalars || {};
  const at = (key: string) => value(key, s[key]);
  const out: Tile[] = [];
  const t = at("air_temp_c");
  const months: number[] = Array.isArray(monthly?.air_temp_c) && monthly.air_temp_c.length === 12 ? monthly.air_temp_c.map(Number).filter(Number.isFinite) : [];
  if (t !== null) out.push({ label: "Air temperature", value: `${fmt(t)} °C`, ...(months.length === 12 ? { note: `months from ${fmt(Math.min(...months))} to ${fmt(Math.max(...months))} °C` } : {}) });
  const p = at("precip_mm");
  if (p !== null) out.push({ label: "Rain in a year", value: `${fmt(p)} mm` });
  const e = at("elevation_m");
  if (e !== null) out.push({ label: "Elevation", value: `${fmt(e)} m` });
  const f = at("forest_pc");
  if (f !== null) out.push({ label: "Forest", value: `${fmt(f)}%` });
  const q = at("discharge_m3s");
  if (q !== null && q > 0) out.push({ label: "Water leaving it", value: `${fmt(q)} m³/s`, note: "long-term average, modeled" });
  const g = at("protected_pc");
  if (g !== null) out.push({ label: "Protected land", value: `${fmt(g)}%` });
  return out;
}
