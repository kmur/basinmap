// 2026-12-24: "Fish species, all maps": basins coloured by how many kinds of fish are recorded in them over every map, and
// the view the bare address opens on (behind the question "What lives in your river?"). The numbers are not in the map's
// tiles, which know only their own map: they come from /basin-richness.json (data-pipeline/basin_richness.py), by
// Pfafstetter code. Pure; tested in tests/richness.test.mts.

export const ALL_FISHES = "all_fishes";
/** The colourings over every map. The others read /basin-study.json. */
export const FISH_STUDIED = "fish_studied";
export const FISH_NARROW = "fish_narrow";
export const FISH_URGENT = "fish_urgent";
export const FISH_PRIORITY = "fish_priority";
export const overEveryMap = (metric: string): boolean => [ALL_FISHES, FISH_STUDIED, FISH_NARROW, FISH_URGENT, FISH_PRIORITY].includes(metric);

/** 2026-12-27: colourings that count the open map's own records. The rest (climate, land, outlines) speak of no group of fishes. */
export const countsOneMap = (metric: string): boolean => ["occurrence_count", "species_count", "threatened_count", "sparse_records", "introduced_species", "introduced_count"].includes(metric);

export interface Richness { fine: Record<string, number>; wide: Record<string, number> }

export function parseRichness(doc: any): Richness | null {
  const ok = doc && doc.schema === "basinmap-basin-richness/1" && doc.fine && doc.wide && Object.keys(doc.wide).length;
  return ok ? { fine: doc.fine, wide: doc.wide } : null;
}

/** 2026-12-25: where to act and where to look first, from the three study numbers. 0 no narrow-ranged fish known; 1 some, none
 *  known as threatened, fairly well studied; 2 the same, little studied; 3 some threatened, fairly well studied; 4 some
 *  threatened, little studied. Classes a reader can check, not a score. */
export function priorityOf(studied: Record<string, number>, narrow: Record<string, number>, threatened: Record<string, number>): Record<string, number> {
  return Object.fromEntries(Object.keys(narrow).filter((c) => narrow[c] > 0).map((c) => [c, (threatened[c] ? 3 : 1) + ((studied[c] || 1) <= 2 ? 1 : 0)]));
}

export function parseStudy(doc: any): Record<string, Richness> | null {
  const ok = doc && doc.schema === "basinmap-basin-study/1" && [doc.studied, doc.narrow, doc.threatened].every((x) => x && x.fine && x.wide);
  return ok ? { [FISH_STUDIED]: doc.studied, [FISH_NARROW]: doc.narrow, [FISH_URGENT]: doc.threatened,
    [FISH_PRIORITY]: { fine: priorityOf(doc.studied.fine, doc.narrow.fine, doc.threatened.fine), wide: priorityOf(doc.studied.wide, doc.narrow.wide, doc.threatened.wide) } } : null;
}

/** The band of a count: the last edge it reaches. */
export function bandOf(edges: number[], n: number): number {
  let i = 0;
  while (i + 1 < edges.length && n >= edges[i + 1]) i++;
  return i;
}

/** The fill of a level's basins. Level 8 catchments show the medium-sized basin they lie in: nothing finer is counted. */
export function richnessExpression(r: Richness | null, levelKey: string, bands: { edges: number[]; colors: string[] }): any {
  if (!r) return "rgba(0,0,0,0)"; // until the numbers are in
  const counts = levelKey === "03" ? r.wide : r.fine;
  const groups: number[][] = bands.edges.map(() => []);
  for (const [code, n] of Object.entries(counts)) groups[bandOf(bands.edges, n)].push(Number(code));
  const code: any = ["to-number", ["get", "pfaf_id"], 0];
  const match: any[] = ["match", levelKey === "08" ? ["floor", ["/", code, 100]] : code];
  groups.forEach((codes, i) => { if (i && codes.length) match.push(codes, bands.colors[i]); });
  if (match.length < 4) return bands.colors[0];
  match.push(bands.colors[0]);
  return ["case", ["has", "pfaf_id"], match, "rgba(0,0,0,0)"]; // stand-in islands have no code and no count
}

/** The bare address, or the river page's plain way to the map (?map=1): not a link with a view of its own, not in a frame. */
export function opensOnAllFishes(search: string, hash: string, framed: boolean): boolean {
  if (framed || hash.replace(/^#/, "")) return false;
  const p = new URLSearchParams(search);
  p.delete("map");
  p.delete("tool"); // 2026-12-26: a tool opened from another page opens over the same map, not over the killifish
  p.delete("huc"); p.delete("huc8"); // 2027-01-02: a US watershed is chosen over every fish map
  return [...p.keys()].length === 0;
}
