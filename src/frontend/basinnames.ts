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

export interface BasinNames { byId: Map<string, BasinName>; byPfaf: Map<string, BasinName>; }

const text = (v: unknown, max = 120) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);

/** The names file, checked row by row; rows without an ID, a code or a name are left out. */
export function parseBasinNames(doc: any): BasinNames {
  const out: BasinNames = { byId: new Map(), byPfaf: new Map() };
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

/** A basin's name and its second line; null when neither it nor a larger basin around it (level 6 up) has one. */
export function nameOfBasin(names: BasinNames | null, props: any): { name: string; context: string } | null {
  if (!names || !props) return null;
  const own = names.byId.get(String(props.hybas_id ?? ""));
  if (own) return { name: own.name, context: own.context };
  const pfaf = String(props.pfaf_id ?? "");
  for (let n = pfaf.length - 1; n >= 6; n--) {
    const parent = names.byPfaf.get(pfaf.slice(0, n));
    if (parent) return { name: `Part of ${parent.name}`, context: parent.context };
  }
  return null;
}

/** The basin's properties with its name filled in. A name the data itself holds is kept. */
export function withBasinName<T>(names: BasinNames | null, props: T): T {
  const p: any = props;
  if (!p || !isCodeName(p.basin_name)) return props;
  const n = nameOfBasin(names, p);
  return n ? { ...p, basin_name: n.name, basin_context: n.context } : props;
}

/** Fills names into a species-basin list ({HYBAS_ID: [name, country]}), in place. */
export function nameBasinInfo(names: BasinNames | null, info: any): void {
  if (!names || !info) return;
  for (const [id, row] of Object.entries(info) as [string, any][]) {
    const n = names.byId.get(id);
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
  scored.sort((a, b) => b[0] - a[0] || a[1].name.localeCompare(b[1].name));
  return scored.slice(0, limit).map(([, b]) => ({ group: "basins" as const, label: b.name, detail: b.context,
    act: { type: "basin", id: b.id, level: b.level, name: b.name } }));
}

/** The countries of a basin's records in a few words, for its second line. */
export function basinPlaces(places: string[]): string {
  return places.length > 3 ? `${places.slice(0, 2).join(", ")} and ${places.length - 2} more` : places.join(", ");
}
