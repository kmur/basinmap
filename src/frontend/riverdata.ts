// 2026-12-24: one basin's files from every map, for the river page and the basin card. Every map keeps a basin's species
// list at the same address inside its release, so no map's manifest is needed to find it.
import { withExtinctInWild } from "./sensitive.ts";
import { trueYears } from "./falseyears.ts";
import { shardEntry } from "./report.ts";
import { basinsWithout, entryWithout, guessedPlaces } from "./guessedplaces.ts";
import { withFar } from "./recordquality.ts";
import { type MapList } from "./riverlife.ts";

export interface MapRef { id: string; title: string; version: string }

/** A HydroBASINS ID says its own level: 7 06 0041400 is a level 6 basin of region 7. */
export function levelOfBasin(id: string): string {
  return /^[1-9](0[1-9]|1[0-2])\d{7}$/.test(id) ? id.slice(1, 3) : "";
}

/** Where a map keeps its species list for a basin: a file each at levels 3 and 6; at level 8 one per level 6 basin. */
export function basinFile(version: string, id: string, parent = ""): string {
  const level = levelOfBasin(id);
  if (!/^[A-Za-z0-9._-]+$/.test(version) || version.includes("..")) return "";
  if (level === "06") return `/releases/${version}/basins/${id}.json`;
  if (level === "03") return `/releases/${version}/basins_l03/${id}.json`;
  if (level === "08" && levelOfBasin(parent) === "06") return `/releases/${version}/basins_l08/${parent}.json`;
  return "";
}

/** The maps worth asking about a level 6 or level 3 basin, by basin-maps.json (data-pipeline/basin_maps.py): the first one, those
 *  with records there, and any whose release the table does not know. Everything when there is no table. */
export function mapsWith<T extends { id: string; version: string }>(table: any, maps: T[], id: string): T[] {
  const rows = !table || table.schema !== "basinmap-basin-maps/1" ? null : levelOfBasin(id) === "06" ? table.basins : levelOfBasin(id) === "03" ? table.whole : null;
  if (!rows) return maps;
  const parts = String(rows[id] || "0").split(".").map((x) => parseInt(x, 36) || 0);
  const has = new Map<string, boolean>((table.maps || []).map((m: any, i: number) => [`${m[0]} ${m[1]}`, Boolean(((parts[Math.floor(i / 26)] || 0) >> (i % 26)) & 1)]));
  return maps.filter((m, i) => i === 0 || has.get(`${m.id} ${m.version}`) !== false);
}

/** Each map's GBIF download, for lists that do not name it themselves (level 3). */
export function downloadsOf(table: any, maps: { id: string; version: string }[]): Map<string, string> {
  const doi = new Map<string, string>((table && Array.isArray(table.maps) ? table.maps : []).map((m: any) => [`${m[0]} ${m[1]}`, String(m[2] || "")]));
  return new Map(maps.map((m) => [m.id, doi.get(`${m.id} ${m.version}`) || ""]));
}

/** A JSON file; null when there is none (404). Anything else that goes wrong is thrown. */
export async function readJson(url: string, ms = 12000): Promise<any> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), ms);
  try {
    const r = await fetch(url, { signal: stop.signal });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return withExtinctInWild(url, trueYears(url, await r.json()));
  } finally {
    clearTimeout(timer);
  }
}

/** A map's species_basins.json without the records whose place is only a country (guessedplaces.ts). */
export const readSpeciesBasins = async (url: string, map: string, version: string, ms = 30000): Promise<any> => {
  const [doc, guessed] = await Promise.all([readJson(url, ms), guessedPlaces()]);
  return basinsWithout(doc, map, version, guessed);
};

/** far-basins.json, once: which species of a great river basin are there only by flagged records (recordquality.ts). */
let farLoad: Promise<any> | null = null;
export const farBasins = (): Promise<any> => (farLoad ??= readJson("/far-basins.json").catch(() => { farLoad = null; return null; }));

export interface BasinLists { lists: MapList[]; failed: string[] } // failed: titles of maps that could not be read

/** Every map's own list for one basin. A file that fails is asked for once more. `at` turns a path into an address. */
export async function loadBasinLists(maps: MapRef[], id: string, at: (path: string) => string, parent = ""): Promise<BasinLists> {
  const failed: string[] = [];
  const far = levelOfBasin(id) === "03" ? farBasins() : null, guessed = guessedPlaces();
  const lists = await Promise.all(maps.map(async (m): Promise<MapList | null> => {
    const path = basinFile(m.version, id, parent);
    if (!path) return null;
    try {
      const doc = await readJson(at(path)).catch(() => readJson(at(path)));
      const entry = doc ? shardEntry(doc, id) : null;
      return entry ? { id: m.id, title: m.title, entry: entryWithout(far ? withFar(entry, m.id, m.version, id, await far) : entry, m.id, m.version, id, await guessed) } : null;
    } catch (_err) {
      failed.push(m.title);
      return null;
    }
  }));
  return { lists: lists.filter((l): l is MapList => Boolean(l)), failed };
}
