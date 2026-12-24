// 2026-12-24: river names for basins (trial areas first). HydroBASINS has codes, not names; /basin-names.json holds a
// hand-checked name per basin, keyed by HYBAS_ID, so a name can be corrected without rebuilding a map. A basin that is
// not in the file keeps its heading as before; a finer basin inside a named one says so. Pure functions, unit-tested in
// tests/basinnames.test.mts; app.ts loads the file and applies the names where a basin is shown.
import { matchLevel, type GsItem } from "./globalsearch.ts";

export interface BasinName {
  id: string; // HYBAS_ID
  pfaf: string; // Pfafstetter code: a finer basin's code starts with it
  level: string; // "03", "06"
  name: string;
  context: string; // the larger river or the sea it drains to
  aliases: string[]; // local names and other spellings, for search
}

/** A US basin's name from the USGS HUC-8 watersheds it lies in. */
export interface HucBasinName { name: string; states: string; level: string; }

export interface BasinNames { byId: Map<string, BasinName>; byPfaf: Map<string, BasinName>; huc: Map<string, HucBasinName>; }

export interface ShownName { name: string; context: string; source: "river" | "huc"; }

const text = (v: unknown, max = 120) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);

/** The names file, checked row by row; rows without an ID, a code or a name are left out. */
export function parseBasinNames(doc: any): BasinNames {
  const out: BasinNames = { byId: new Map(), byPfaf: new Map(), huc: new Map() };
  if (!doc || doc.schema !== "basinmap-basin-names/1" || !Array.isArray(doc.basins)) return out;
  for (const r of doc.basins) {
    const id = text(r && r.hybas_id, 12);
    const pfaf = text(r && r.pfaf_id, 12);
    const name = text(r && r.name);
    if (!/^\d{10}$/.test(id) || !/^\d{1,12}$/.test(pfaf) || !name) continue;
    const row: BasinName = { id, pfaf, level: String(pfaf.length).padStart(2, "0"), name, context: text(r.context),
      aliases: Array.isArray(r.aliases) ? r.aliases.map((a: unknown) => text(a)).filter(Boolean) : [] };
    out.byId.set(id, row);
    out.byPfaf.set(pfaf, row);
  }
  return out;
}

/** The build's stand-in for a missing name ("HydroBASINS 742679", "Basin 7060…"), or nothing at all. */
export function isCodeName(name: unknown): boolean {
  const n = String(name ?? "").trim();
  return !n || /^(HydroBASINS|Basin)\s+\S+$/.test(n);
}

/** "Upper Coosa" -> "Coosa". */
const stemOf = (name: string) => name.replace(/^(Upper|Middle|Lower|Outlet|Headwaters)\s+/, "");

/** A name from the basin's HUC-8s (huc8.ts hucEntries, largest share first): the one that holds 60% of it; else the
 *  river two or more of them share ("Upper Coosa" and "Lower Coosa": Coosa); else the two largest. "" when less than
 *  half of the basin lies in named HUC-8s (shared with Canada or Mexico, or no files). */
export function hucBasinName(entries: { name: string; pct: number }[]): string {
  const rows = (entries || []).filter((e) => e.name && e.pct > 0);
  if (!rows.length || rows.reduce((sum, e) => sum + e.pct, 0) < 50) return "";
  if (rows[0].pct >= 60 || rows.length === 1) return rows[0].name;
  const stem = stemOf(rows[0].name);
  const same = rows.filter((e) => stemOf(e.name) === stem);
  if (same.length > 1 && same.reduce((sum, e) => sum + e.pct, 0) >= 60) return stem;
  return rows[1].name === rows[0].name ? rows[0].name : `${rows[0].name} and ${rows[1].name}`;
}

/** Adds one level's names from the HUC-8 cross-reference (`entriesOf` = hucEntries for one basin). */
export function addHucNames(names: BasinNames, level: string, ids: string[], entriesOf: (id: string) => { name: string; pct: number; states: string }[]): void {
  for (const id of ids) {
    const entries = entriesOf(id);
    const name = hucBasinName(entries);
    if (!name) continue;
    const states = [...new Set(entries.flatMap((e) => String(e.states || "").split(/[,\s]+/).filter(Boolean)))].join(", ");
    names.huc.set(id, { name, states, level });
  }
}

/** A basin's name and its second line. In order: its own river name; for a basin finer than level 6, "Part of" its
 *  HUC-8 (US), else of the named level 6 basin around it; a HUC-8 name. null when there is none. */
export function nameOfBasin(names: BasinNames | null, props: any): ShownName | null {
  if (!names || !props) return null;
  const id = String(props.hybas_id ?? "");
  const own = names.byId.get(id);
  if (own) return { name: own.name, context: own.context, source: "river" };
  const pfaf = String(props.pfaf_id ?? "");
  const huc = names.huc.get(id);
  let parent: BasinName | undefined;
  for (let n = pfaf.length - 1; n >= 6 && !parent; n--) parent = names.byPfaf.get(pfaf.slice(0, n));
  if (huc) {
    if (Number(huc.level) <= 6) return { name: huc.name, context: huc.states, source: "huc" };
    return { name: `Part of ${huc.name}`, context: parent && stemOf(parent.name) !== huc.name ? `Within ${parent.name}` : huc.states, source: "huc" };
  }
  return parent ? { name: `Part of ${parent.name}`, context: parent.context, source: "river" } : null;
}

/** The basin's properties with its name filled in. A name the data itself holds is kept. */
export function withBasinName<T>(names: BasinNames | null, props: T): T {
  const p: any = props;
  if (!p || !isCodeName(p.basin_name)) return props;
  const n = nameOfBasin(names, p);
  return n ? { ...p, basin_name: n.name, basin_context: n.context, basin_name_source: n.source } : props;
}

/** Fills names into a species-basin list ({HYBAS_ID: [name, country]}), in place. */
export function nameBasinInfo(names: BasinNames | null, info: any): void {
  if (!names || !info) return;
  for (const [id, row] of Object.entries(info) as [string, any][]) {
    const n = names.byId.get(id) || names.huc.get(id);
    if (n && Array.isArray(row) && isCodeName(row[0])) row[0] = n.name;
  }
}

/** Named basins of the map's main level matching the query, by name (best), other names, then the river they drain to. */
export function basinItems(names: BasinNames | null, query: string, level: string, limit: number): GsItem[] {
  if (!names || String(query || "").trim().length < 3) return [];
  const scored: [number, BasinName][] = [];
  for (const b of names.byId.values()) {
    if (b.level !== level || b.name.startsWith("Tributary of ")) continue; // dozens share that name
    const s = Math.max(matchLevel(b.name, query) * 3, ...b.aliases.map((a) => matchLevel(a, query) * 3 - 1),
      matchLevel(b.context, query) >= 2 ? 1 : 0);
    if (s > 0) scored.push([s, b]);
  }
  for (const [id, h] of names.huc) { // US basins named from their HUC-8s, after the river names
    if (h.level !== level || names.byId.has(id)) continue;
    const s = matchLevel(h.name, query) * 3 - 1;
    if (s > 0) scored.push([s, { id, pfaf: "", level, name: h.name, context: h.states, aliases: [] }]);
  }
  scored.sort((a, b) => b[0] - a[0] || a[1].name.localeCompare(b[1].name));
  return scored.slice(0, limit).map(([, b]) => ({ group: "basins" as const, label: b.name, detail: b.context,
    act: { type: "basin", id: b.id, level: b.level, name: b.name } }));
}

/** The countries of a basin's records in a few words, for its second line. */
export function basinPlaces(places: string[]): string {
  return places.length > 3 ? `${places.slice(0, 2).join(", ")} and ${places.length - 2} more` : places.join(", ");
}
