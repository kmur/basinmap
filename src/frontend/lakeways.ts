// 2027-01-01: the way back to the lakes: from a species, a genus, a country or a river basin to the pages of the lakes it belongs to.
// Nobody writes these links: build_dist.py (lake_ways) reads them from the files of the lakes at every build, so a new lake has them at once.
// "Recorded in a lake" is what the lake's own page counts; rivers around it and records that need checking are not meant.
// Unit-tested in tests/lakeways.test.mts.
import { fetchWithin } from "./fetchwithin.ts";
export interface LakeWays { lakes: Record<string, string>; species: Record<string, string[]>; genera: Record<string, [string, number][]>; countries: Record<string, string[]>; basins: Record<string, string[]> }
type Esc = (s: any) => string;
const own = <T>(o: Record<string, T> | undefined, k: string): T | undefined => (o && Object.hasOwn(o, k) ? o[k] : undefined);

/** A line with links, or "" where no lake with a page is concerned. */
export function lakesHtml(doc: LakeWays | null, kind: "species" | "genera" | "countries" | "basins", id: string, esc: Esc): string {
  const rows = (own(doc?.[kind] as Record<string, (string | [string, number])[]> | undefined, id) || []).map((r) => (typeof r === "string" ? [r, 0] : r) as [string, number]).filter(([l]) => own(doc!.lakes, l));
  if (!rows.length) return "";
  const link = ([l, n]: [string, number]) => `<a href="/lake?id=${esc(l)}${kind === "species" ? `&amp;species=${esc(id)}` : ""}">${esc(doc!.lakes[l])}</a>${n ? ` (${n} species)` : ""}`;
  const list = rows.map(link), all = list.length > 1 ? `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}` : list[0];
  return `${kind === "species" || kind === "genera" ? "Recorded in " : rows.length > 1 ? "Lakes with a page here: " : "A lake with a page here: "}${all}.`;
}

let load: Promise<LakeWays | null> | null = null;
export const readLakeWays = (): Promise<LakeWays | null> => (load ??= fetchWithin("/lake-ways.json").then((r) => (r.ok ? r.json() : null)).then((d: any) => (d?.lakes && d.species ? d : null)).catch(() => { load = null; return null; }));

/** Fills `el`, or takes it away when there is nothing to say. */
export async function fillLakes(el: any, kind: "species" | "genera" | "countries" | "basins", id: string, esc: Esc): Promise<void> {
  if (!el) return;
  const said = lakesHtml(await readLakeWays(), kind, id, esc);
  if (said) el.innerHTML = said; else el.remove();
}
