// 2026-12-13: a basin's species checklist from every map, not only the open one. Each map has its own file for
// the basin (fetched anyway for "In other maps"); this merges their species lists. A species on two maps (a group
// map and the invasive watch list, say) is one row that names both maps; its records are the larger of the two
// counts, not their sum, as both can hold the same GBIF records. Pure helpers, tested in tests/basinmerge.test.mts.

export interface MapSpecies { id: string; title: string; species: any[] }
export interface RowMap { id: string; title: string; count: number }

/** A map's title without its scope note: "Killifish (Cyprinodontiformes): worldwide" -> "Killifish". */
export function shortTitle(title: string): string {
  const t = String(title || "").split(/[(:]/)[0].trim();
  return t || String(title || "");
}

function keyOf(sp: any): string {
  const k = sp && sp.taxonKey;
  return k !== undefined && k !== null && k !== "" && k !== 0 ? `k:${k}` : `n:${String((sp && sp.scientificName) || "").toLowerCase()}`;
}

/** One row per species: the open map's own entry where it has one (its badges and links), else the first other map's. */
export function mergeChecklists(own: MapSpecies, others: MapSpecies[]): any[] {
  const rows = new Map<string, any>();
  const add = (m: MapSpecies, isOwn: boolean) => {
    for (const sp of m.species || []) {
      if (!sp || !sp.scientificName) continue;
      const k = keyOf(sp);
      const n = Number(sp.count) || 0;
      const cur = rows.get(k);
      if (!cur) {
        rows.set(k, { ...sp, own: isOwn, maps: [{ id: m.id, title: m.title, count: n }] });
        continue;
      }
      if (!cur.maps.some((x: RowMap) => x.id === m.id)) cur.maps.push({ id: m.id, title: m.title, count: n });
      cur.count = Math.max(Number(cur.count) || 0, n);
      if (sp.firstYear && (!cur.firstYear || sp.firstYear < cur.firstYear)) cur.firstYear = sp.firstYear;
      if (sp.lastYear && (!cur.lastYear || sp.lastYear > cur.lastYear)) cur.lastYear = sp.lastYear;
      if (!cur.iucnRedListCategory && sp.iucnRedListCategory) cur.iucnRedListCategory = sp.iucnRedListCategory;
    }
  };
  add(own, true);
  for (const m of others) add(m, false);
  return [...rows.values()];
}

/** Counts for the checklist heading: all species, those on the open map, those only on other maps. */
export function mergedCounts(rows: any[]): { total: number; own: number; other: number } {
  const own = rows.filter((r) => r.own).length;
  return { total: rows.length, own, other: rows.length - own };
}

// 2026-12-13: species on basinmap's invasive freshwater fishes watch list (map "invasive-watch"), from species-maps.json
export const WATCH_MAP_ID = "invasive-watch";
const watchCache = new WeakMap<object, Set<string>>();

/** Species keys with records on the watch-list map (empty when the index or the map is missing). */
export function watchListKeys(spMaps: any): Set<string> {
  if (!spMaps || typeof spMaps !== "object" || !Array.isArray(spMaps.maps) || !spMaps.species) return new Set();
  const hit = watchCache.get(spMaps);
  if (hit) return hit;
  const pos = spMaps.maps.findIndex((m: any) => m && m.id === WATCH_MAP_ID);
  const out = new Set<string>();
  if (pos >= 0) {
    for (const [k, e] of Object.entries(spMaps.species)) {
      if (Array.isArray(e) && Array.isArray((e as any)[1]) && (e as any)[1].some((p: any) => Array.isArray(p) && p[0] === pos)) out.add(String(k));
    }
  }
  watchCache.set(spMaps, out);
  return out;
}

export function watchBadgeHtml(key: any, keys: Set<string>, esc: (s: any) => string): string {
  if (key === undefined || key === null || !keys.has(String(key))) return "";
  return `<span class="watch-badge" title="${esc("On basinmap's invasive freshwater fishes watch list: invasive where it has been introduced. Whether it was introduced here: see the GRIIS and “stated as introduced” tags, and the source records.")}">Invasive (watch list)</span>`;
}
