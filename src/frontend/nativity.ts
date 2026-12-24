// 2026-12-24: what two published lists say about a species in a river: native, or brought by people. The files are made by
// data-pipeline/nativity.py, one for each HydroBASINS region (nativity-7.json), and hold only what our maps need.

export const LISTS = {
  world: { name: "Tedesco and others 2017", url: "https://doi.org/10.1038/sdata.2017.141", about: "native or introduced fishes of 3,119 river basins of the world" },
  usgs: { name: "U.S. Geological Survey 2022", url: "https://doi.org/10.5066/P9C4N10N", about: "native ranges of the freshwater fishes of North America, by watershed" },
};

export interface Said {
  /** The world list, which takes each river as one: "" when it does not name the species there. */
  world: "" | "native" | "introduced" | "both";
  elsewhere: boolean; // the world list has it as native, but in no river of this region of the world
  river: string; // its river
  part: boolean; // this page is only a part of that river, and it is a very large one: "native" may mean another part
  /** USGS, by watershed. "outside": its native range is mapped, none of it here. */
  usgs: "" | "native" | "introduced" | "outside";
  few?: boolean; // the world list knows it from other rivers, does not name it in this one, and there are only a few records in the whole river
  listed: string; // the name the lists use, where it is not ours
}

const has = (runs: string, n: number): boolean => n >= 0 && runs.split(" ").some((r) => { const [a, b] = r.split("-"); return Boolean(a) && n >= parseInt(a, 36) && n <= parseInt(b || a, 36); });

/** The list's river for a basin's Pfafstetter code: the longest beginning that is known; for a whole region of rivers
 *  (level 3) only where one river holds most of the land. -1: none. */
export function riverNo(doc: any, code: string): number {
  if (code.length <= 3) return doc.wide[code] ?? -1;
  for (let n = Math.min(code.length, 6); n > 0; n--) if (doc.at[code.slice(0, n)] !== undefined) return doc.at[code.slice(0, n)];
  return -1;
}

const seen = new WeakMap<object, Map<string, { river: number; us: number[]; all: boolean }>>();
/** Where a page stands in the lists; the same for all its species. */
function placeOf(doc: any, codes: string[]): { river: number; us: number[]; all: boolean } {
  const key = codes.join(" ");
  const kept = seen.get(doc) || new Map();
  seen.set(doc, kept);
  if (!kept.has(key)) {
    const rivers = new Set(codes.map((c) => riverNo(doc, c)));
    const us: number[] = [];
    (doc.us as number[]).forEach((u, i) => { const t = String(u); if (codes.some((c) => t.startsWith(c) || c.startsWith(t))) us.push(i); });
    kept.set(key, { river: rivers.size === 1 ? [...rivers][0] : -1, us, all: codes.length > 0 && codes.every((c) => (doc.us as number[]).some((u) => String(u).startsWith(c) || c.startsWith(String(u)))) });
  }
  return kept.get(key)!;
}

/** What the lists say of a species in the basins with these Pfafstetter codes. null: neither has a word on it. */
export function saidOf(doc: any, name: string, codes: string[]): Said | null {
  if (!doc || doc.schema !== "basinmap-nativity/1" || !codes.length) return null;
  const row: string[] | undefined = doc.species[name];
  if (!row) return null;
  const at = placeOf(doc, codes);
  const [native = "", introduced = "", both = "", usNative = "", usIntroduced = "", listed = "", far = "", few = ""] = row;
  const world = has(native, at.river) ? "native" : has(introduced, at.river) ? "introduced" : has(both, at.river) ? "both" : "";
  const usgs = !usNative || !at.us.length ? "" : at.us.some((n) => has(usNative, n)) ? "native" : at.us.some((n) => has(usIntroduced, n)) ? "introduced" : at.all ? "outside" : "";
  const odd = !world && has(few, at.river);
  if (!world && !usgs && !far && !odd) return null;
  const river = at.river >= 0 ? String(doc.rivers[at.river]) : "";
  return { world, elsewhere: Boolean(far), river, part: doc.big.includes(at.river) && !(codes.length === 1 && codes[0].length <= 3), usgs, listed, few: odd };
}
