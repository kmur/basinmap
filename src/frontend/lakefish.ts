// 2027-01-01, owner: "genera and species that only live in a lake should not highlight surrounding basins implying they live on land". Reads
// for any page which of its fishes live in one lake (lake-fishes.json, lake-shore-bl-NNNN.json; data-pipeline/lake_shores.py decides) and
// gives the small maps the shore or the lake in place of basins. lakeshore.ts holds the rules.
import { lakeOf, lakeShape, lakeUnits, type LakeShore } from "./lakeshore.ts";
import { decodeShape, type Shore } from "./minimap.ts";
import { readJson } from "./riverdata.ts";

const kept = new Map<string, Promise<any>>();
const once = (path: string, read: (d: any) => any): Promise<any> => {
  if (!kept.has(path)) kept.set(path, readJson(path).then(read).catch(() => { kept.delete(path); return null; }));
  return kept.get(path)!;
};
/** Species -> its lake, for those of one lake. `embed`: only those that the records alone bind to it, since FishBase's lists are for
 *  non-commercial use and stay out of embeds. */
export async function lakesOf(keys: string[], embed = false): Promise<Map<string, LakeShore>> {
  const home = (await once("/lake-fishes.json", (d) => d.species)) || {}, out = new Map<string, LakeShore>();
  await Promise.all([...new Set(keys)].filter((k) => home[k]).map(async (k) => {
    const lake = await once(`/lake-shore-${home[k]}.json`, (d) => ({ ...d, outline: decodeShape(d.outline), lines: d.lines.map((l: string) => decodeShape(l)[0] || []) }));
    if (lake?.species[k] && (!embed || lake.species[k].seen)) out.set(k, lake);
  }));
  return out;
}

/** species_basins.json without the land around the lakes of these species, and the shores in its place, each once. */
export async function offLand(doc: any, keys: string[], embed = false): Promise<{ doc: any; shores: (Shore & { lake: string; name: string })[] }> {
  const lakes = await lakesOf(keys, embed), species = { ...(doc?.species || {}) }, seen = new Map<string, Shore & { lake: string; name: string }>();
  for (const [key, lake] of lakes) {
    const keep = new Set<string>();
    for (const [id] of lakeUnits(key, species[key] || [], lake).units) if (lakeOf(id)) seen.set(id, { ...lakeShape(lake, id), color: "", lake: lake.id, name: lake.name }); else keep.add(id);
    species[key] = (species[key] || []).filter((r: any[]) => keep.has(String(r[0])));
  }
  return { doc: lakes.size ? { ...doc, species } : doc, shores: [...seen.values()] };
}

/** For a small map: a species' basins that stay, and its shore. `rows`: [basin, first year, records, stated introduced]. */
export function onShore(key: string, rows: any[][], lake: LakeShore | undefined, color = ""): { basins: string[]; shores: Shore[] } {
  if (!lake) return { basins: rows.map((r) => String(r[0])), shores: [] };
  const ids = lakeUnits(key, rows, lake).units.map((u) => u[0]);
  return { basins: ids.filter((id) => !lakeOf(id)), shores: ids.filter(lakeOf).map((id) => ({ ...lakeShape(lake, id), color })) };
}
