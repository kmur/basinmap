// 2026-12-12: the map picker that replaces the plain map drop-down once there are many maps. Maps grouped by
// theme with their record and species counts, a search over titles and descriptions, and (from the cross-map
// species search) the maps that have a species typed. Pure helpers, unit-tested in tests/mappicker.test.mts.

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
  return `${s.records.toLocaleString("en-US")} records · ${s.species.toLocaleString("en-US")} species`;
}

/** Species hits from other maps, one line per taxon: [{label, kind, maps: [{id, title}]}], at most ``limit``. */
export function speciesInMaps(hits: any[], limit: number): { label: string; kind: string; maps: { id: string; title: string }[] }[] {
  const by = new Map<string, { label: string; kind: string; maps: { id: string; title: string }[] }>();
  for (const h of hits || []) {
    const key = `${h.kind}|${norm(h.label)}`;
    let row = by.get(key);
    if (!row) {
      if (by.size >= limit) continue;
      row = { label: String(h.label), kind: String(h.kind), maps: [] };
      by.set(key, row);
    }
    if (!row.maps.some((m) => m.id === h.datasetId)) row.maps.push({ id: String(h.datasetId), title: String(h.datasetTitle) });
  }
  return [...by.values()];
}
