// 2026-12-26: what the pages without a map read in common: where the data lies, the list of maps, river names, everyday
// names, which maps know a basin, and the published lists. Each is read once a page. Taken out of river.ts for /habitat.
import { fetchWithin } from "./fetchwithin.ts";
import { addSmallRivers, addHucNames, addWorldNames, parseBasinNames, type BasinNames } from "./basinnames.ts";
import { hucEntries } from "./huc8.ts";
import { publishedLists } from "./nativity.ts";
import { readJson, type MapRef } from "./riverdata.ts";
import { isPublicMap } from "./publicmaps.ts";

let base: Promise<(path: string) => string> | null = null;
export function dataAt(): Promise<(path: string) => string> {
  base ??= fetchWithin("/api/config", 6000).catch(() => fetchWithin("/api/config", 6000)).then((r) => {
    if (r.status === 429) throw new Error("HTTP 429"); // too many requests: say so, rather than look in the wrong place
    return r.ok ? r.json() : {};
  }).catch((e) => { base = null; throw e; }).then((c: any) => {
    const b = String((c && c.public_data_url) || "").replace(/\/+$/, "");
    return (path: string) => `${b}${path}`;
  });
  return base;
}

let mapsLoad: Promise<MapRef[]> | null = null;
export function maps(): Promise<MapRef[]> {
  mapsLoad ??= dataAt().then((at) => readJson(at("/releases/datasets.json"))).then((c: any) => (c && Array.isArray(c.datasets) ? c.datasets : [])
    .filter((d: any) => isPublicMap(d) && d.version).map((d: any) => ({ id: String(d.id), title: String(d.title || d.id), version: String(d.version) })));
  mapsLoad.catch(() => { mapsLoad = null; });
  return mapsLoad;
}

const namesLoads = new Map<string, Promise<BasinNames>>();
/** River names: all of them for the search, or those of one part of the world (the first digit of its basins' IDs) for a
 *  river's page, a ninth of the size on average. */
export function names(part = ""): Promise<BasinNames> {
  const had = namesLoads.get(part);
  if (had) return had;
  const load = (async () => {
    const at = await dataAt();
    const huc = (f: string) => (part && !"78".includes(part) ? null : readJson(at(`/releases/huc8/${f}`)).catch(() => null)); // US watersheds
    const every = () => readJson("/basin-names-world.json", 25000);
    const [own, world, cw, units, small] = await Promise.all([readJson("/basin-names.json").catch(() => null), part ? readJson(`/basin-names/${part}.json`).then((d) => d || every(), every) : every(), huc("l06.json"), huc("units.json"), part ? null : readJson("/small-rivers.json", 20000).catch(() => null)]);
    const n = parseBasinNames(own);
    addWorldNames(n, world);
    addSmallRivers(n, small);
    if (cw && units) addHucNames(n, "06", Object.keys(cw.basins || {}), (id) => hucEntries(cw, units, id));
    return n;
  })();
  namesLoads.set(part, load);
  load.catch(() => { namesLoads.delete(part); });
  return load;
}

let liteLoad: Promise<any> | null = null;
export const lite = () => (liteLoad ??= readJson("/species-lite.json").catch(() => null));

const whichLoad = new Map<string, Promise<any>>();
/** Which maps have records in a basin, for one part of the world. */
export const which = (part: string) => { if (!whichLoad.has(part)) whichLoad.set(part, readJson(`/basin-maps/${part}.json`).then((d) => d || readJson("/basin-maps.json")).catch(() => null)); return whichLoad.get(part)!; };

const nativeLoad = new Map<string, Promise<any>>();
/** What the published lists say of native and introduced fishes, for one region of the world (nativity.ts). */
export const nativity = (region: string) => { if (!nativeLoad.has(region)) nativeLoad.set(region, publishedLists(region, readJson)); return nativeLoad.get(region)!; };
