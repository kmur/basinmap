// 2026-12-12: the map picker that replaces the plain map drop-down once there are many maps. Maps grouped by
// theme with their record and species counts, a search over titles and descriptions, and (from the cross-map
// species search) the maps that have a species typed. Pure helpers, unit-tested in tests/mappicker.test.mts.

import { counted } from "./count.ts"; // 2027-01-02
import { THEME_ORDER } from "./explore.ts";

export interface MapStats { records: number; species: number; version: string; doi: string }

/** Record and species counts from a map's live manifest (null when it cannot be read). */
export function mapStats(manifest: any): MapStats | null {
  if (!manifest || typeof manifest !== "object") return null;
  const c = manifest.counts || {};
  return {
    records: Number(c.occurrences) || 0,
    species: Number(c.species) || 0,
    version: String(manifest.current_version || ""),
    doi: String((manifest.provenance && manifest.provenance.gbif_doi) || ""),
  };
}

function norm(v: any): string {
  return String(v || "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

/** Maps matching a query (every word in the title, description, theme or id), grouped by theme in the menu's order. */
export function pickerGroups(datasets: any[], query: string): [string, any[]][] {
  const words = norm(query).split(/\s+/).filter(Boolean);
  const hit = (d: any) => {
    const text = norm(`${d.title} ${d.description || ""} ${d.theme || ""} ${d.id}`);
    return words.every((w) => text.includes(w));
  };
  const by = new Map<string, any[]>();
  for (const d of datasets || []) {
    if (!d || (words.length && !hit(d))) continue;
    const t = String(d.theme || "");
    if (!by.has(t)) by.set(t, []);
    by.get(t)!.push(d);
  }
  const rank = (t: string) => {
    const i = THEME_ORDER.indexOf(t);
    return i >= 0 ? i : THEME_ORDER.length;
  };
  return [...by.entries()].sort((a, b) => rank(a[0]) - rank(b[0]) || a[0].localeCompare(b[0]));
}

/** "514,749 records · 1,337 species", or "" until the counts are known. */
export function statsLine(s: MapStats | null | undefined): string {
  if (!s || !s.records) return "";
  return `${counted(s.records, "record")} · ${s.species.toLocaleString("en-US")} species`;
}

/** Do two hits of one name mean the same fish? "Molly" is a Poecilia on one map and the warmouth on another (Gemini: "molly" was said to be on
 *  the sunfish map). A genus or family is the same by its name; hits without keys cannot be told apart. */
const sameMeaning = (kind: string, a?: string[], b?: string[]): boolean => kind === "genus" || kind === "family" || !a || !b || a.some((k) => b.includes(k));

/** Species hits from other maps, one line per taxon: [{label, kind, maps: [{id, title}]}], at most ``limit``. */
export interface MapsRow { label: string; kind: string; detail: string; hint?: string; maps: { id: string; title: string }[] }
export function speciesInMaps(hits: any[], limit: number): MapsRow[] {
  const rows: { row: MapsRow; key: string; keys?: string[] }[] = [];
  for (const h of hits || []) {
    const key = `${h.kind}|${norm(h.label)}`, keys: string[] | undefined = h.keys;
    let at = rows.find((r) => r.key === key && sameMeaning(String(h.kind), r.keys, keys));
    if (!at) {
      if (rows.length >= limit) continue;
      at = { key, ...(keys ? { keys: [...keys] } : {}), row: { label: String(h.label), kind: String(h.kind), detail: String(h.detail || ""), ...(h.hint ? { hint: String(h.hint) } : {}), maps: [] } };
      rows.push(at);
    } else if (keys && at.keys) at.keys.push(...keys);
    if (!at.row.maps.some((m) => m.id === h.datasetId)) at.row.maps.push({ id: String(h.datasetId), title: String(h.datasetTitle) });
  }
  return rows.map((r) => r.row);
}

// --- 2026-12-12: the same basin in the other maps ------------------------------------------------------

export interface BasinElsewhere { id: string; title: string; records: number; species: number; threatened: number; top: string[]; link: string; apart?: number }

/** What another map has in one basin, from its shard of that basin (null when it has no records there). `doubt`: its species
 *  that are only strays there or fishes of the sea (placedoubt.ts): not named, not counted. */
export function basinElsewhere(d: { id: string; title: string }, shard: any, level: string, hybasId: string, top: number, doubt?: Map<string, string>): BasinElsewhere | null {
  const b = shard && shard.basin;
  if (!b || String(b.hybas_id) !== String(hybasId)) return null;
  const records = Number(b.occurrence_count) || 0;
  if (!records) return null;
  const all = Array.isArray(shard.species) ? shard.species : [];
  const out = (s: any) => Boolean(doubt && doubt.has(String(s.taxonKey)));
  const species = all.filter((s: any) => !out(s)), apart = all.filter(out);
  const params = new URLSearchParams();
  if (d.id !== "default") params.set("dataset", d.id);
  params.set("report", "basin");
  params.set("level", level);
  params.set("basin", String(hybasId));
  if (b.shard_path) params.set("shard", String(b.shard_path));
  return {
    id: d.id, title: d.title, records, species: (Number(b.species_count) || all.length) - apart.length,
    // counted in the list: the file's own threatened_count is a number of records
    threatened: species.filter((s: any) => ["CR", "EN", "VU"].includes(s.iucnRedListCategory)).length,
    top: species.slice(0, top).map((s: any) => String(s.scientificName || "")).filter(Boolean),
    link: `?${params.toString()}`, ...(apart.length ? { apart: apart.length } : {}),
  };
}

/** Maps with records in the basin first, most species first. */
export function sortElsewhere(rows: (BasinElsewhere | null)[]): BasinElsewhere[] {
  return rows.filter((r): r is BasinElsewhere => Boolean(r)).sort((a, b) => b.species - a.species || b.records - a.records || a.title.localeCompare(b.title));
}

// --- 2026-12-12: the "All maps" overview -------------------------------------------------------------

export interface MapRow { id: string; title: string; theme: string; records: number; species: number; version: string; date: string; doi: string }

/** One row per map (catalog order within themes), from each map's live manifest; unreadable maps keep blanks. */
export function overviewRows(datasets: any[], manifests: Record<string, any>): MapRow[] {
  const rows: MapRow[] = [];
  for (const [, maps] of pickerGroups(datasets, "")) {
    for (const d of maps) {
      const m = manifests[d.id];
      const s = mapStats(m);
      rows.push({ id: String(d.id), title: String(d.title || d.id), theme: String(d.theme || ""), records: s ? s.records : 0,
        species: s ? s.species : 0, version: s ? s.version : String(d.version || ""), date: String((m && m.generated_at) || "").slice(0, 10),
        doi: s ? s.doi : "" });
    }
  }
  return rows;
}

/** Totals for the heading: maps, records, and species summed per map (a species in two maps counts twice). */
export function overviewTotals(rows: MapRow[]): { maps: number; records: number; species: number } {
  return { maps: rows.length, records: rows.reduce((t, r) => t + r.records, 0), species: rows.reduce((t, r) => t + r.species, 0) };
}

function cell(v: any): string {
  const s = String(v ?? "");
  const q = String.fromCharCode(34);
  return /[,\n\r]/.test(s) || s.indexOf(q) >= 0 ? q + s.split(q).join(q + q) + q : s;
}

/** CSV of the overview (one row per map, with the DOI as a link). */
export function overviewCsv(rows: MapRow[], site: string): string {
  const lines = [["map_id", "title", "theme", "records", "species", "release", "release_date", "gbif_doi", "link"].join(",")];
  for (const r of rows) {
    const link = `${site.replace(/\/+$/, "")}/${r.id === "default" ? "" : `?dataset=${encodeURIComponent(r.id)}`}`;
    lines.push([r.id, r.title, r.theme, r.records, r.species, r.version, r.date, r.doi ? `https://doi.org/${r.doi}` : "", link].map(cell).join(","));
  }
  return lines.join("\n") + "\n";
}
