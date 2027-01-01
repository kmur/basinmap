// 2026-12-24: what two published lists say about a species in a river: native, or brought by people. The files are made by
// data-pipeline/nativity.py, one for each HydroBASINS region (nativity-7.json), and hold only what our maps need.

export const LISTS = {
  world: { name: "Tedesco and others 2017", url: "https://doi.org/10.1038/sdata.2017.141", about: "native or introduced fishes of 3,119 river basins of the world" },
  usgs: { name: "U.S. Geological Survey 2022", url: "https://doi.org/10.5066/P9C4N10N", about: "native ranges of the freshwater fishes of North America, by watershed" },
  mussels: { name: "Hopper and others 2023", url: "https://doi.org/10.1038/s41597-023-02635-9", about: "the native mussels of the United States, by region and state" },
  europe: { name: "West Palearctic freshwater bivalves 2025", url: "https://doi.org/10.1038/s41597-025-05318-9", about: "the mussels of Europe and its neighbors, records checked by specialists" },
  nas: { name: "USGS Nonindigenous Aquatic Species", url: "https://nas.er.usgs.gov/", about: "where crayfishes and mussels were introduced in the United States, by watershed, and where the best-known crayfishes are native" },
  santos: { name: "Santos and others 2009", url: "https://doi.org/10.1371/journal.pbio.1000056", about: "poison frogs: the countries where wild ones were collected or are known" },
  fishbase: { name: "FishBase 2025", url: "https://www.fishbase.org/", about: "native or introduced by country" },
  sealife: { name: "SeaLifeBase 2024", url: "https://www.sealifebase.org/", about: "native or introduced by country, for crayfishes, mussels, shrimp and crocodilians" },
  mdd: { name: "Mammal Diversity Database 2.5", url: "https://doi.org/10.5281/zenodo.21654811", about: "the countries where a mammal is native; for those brought by people, the national lists of introduced species (GRIIS)" },
};
/** Ends the source of a label that holds for a whole country, not for this river. */
export const BY_COUNTRY = ", by country";

export interface Said {
  /** The world list, which takes each river as one: "" when it does not name the species there. */
  world: "" | "native" | "introduced" | "both";
  elsewhere: boolean; // the world list has it as native, but in no river of this region of the world
  river: string; // its river
  part: boolean; // this page is only a part of that river, and it is a very large one: "native" may mean another part
  /** USGS, by watershed. "outside": its native range is mapped, none of it here. */
  usgs: "" | "native" | "introduced" | "outside";
  few?: boolean; // the world list knows it from other rivers, does not name it in this one, and there are only a few records in the whole river
  /** Mussels and crayfishes (nativity-other): which list calls it native or introduced here; "stray" as `few`. */
  other?: "" | "mussels" | "europe" | "nas" | "nas-part" | "nas-native" | "brought" | "stray";
  also?: boolean; // nas-native: introduced to other watersheds here
  /** FishBase, for the countries of the records here: only where they all agree. "elsewhere": in no country of this region. */
  lands?: "" | "native" | "introduced" | "elsewhere";
  landNames?: string[]; // their ISO codes
  farFromHome?: "" | "few" | "many"; // every basin where a source has it native is more than 1,500 km away, with few or many records here (far_from_home.mts)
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
export function saidOf(doc: any, name: string, codes: string[], countries: string[] = []): Said | null {
  const main = riverSaid(doc, name, codes), other = otherSaid(doc?.other, name, codes), land = landSaid(doc?.countries, name, countries);
  const far = codes.length === 1 && doc?.far?.schema === "basinmap-nativity-far/1" ? String(doc.far.species[name] || "").split(" ") : [];
  const farFromHome = far.includes(codes[0]) ? "few" : far.includes(`+${codes[0]}`) ? "many" : "";
  if (!main && !other && !land && !farFromHome) return null;
  return { ...(main || { world: "", elsewhere: false, river: "", part: false, usgs: "", listed: other?.listed || "" }), other: other?.by || "", also: Boolean(other?.also), farFromHome, lands: land?.lands || "", landNames: land?.names || [] };
}

/** One region's lists, joined: the rivers (nativity-7), mussels and crayfishes (nativity-other-7), countries
 *  (nativity-countries-7, CC BY-NC, so not for embeds: withLands false) and what is far from home by them (nativity-far-7). A list that does not load is left out. */
export async function publishedLists(region: string, read: (url: string) => Promise<any>, withLands = true): Promise<any> {
  const get = (url: string) => read(url).catch(() => null);
  const [doc, other, countries, far] = await Promise.all([get(`/nativity-${region}.json`), ["1", "2", "7", "8"].includes(region) ? get(`/nativity-other-${region}.json`) : null, withLands ? get(`/nativity-countries-${region}.json`) : null, withLands ? get(`/nativity-far-${region}.json`) : null]);
  return doc || other || countries || far ? { ...(doc || {}), other, countries, far } : null;
}

const around = (at: number[], codes: string[]): number[] => at.flatMap((u, i) => { const t = String(u); return codes.some((c) => t.startsWith(c) || c.startsWith(t)) ? [i] : []; });

function otherSaid(doc: any, name: string, codes: string[]): { by: Said["other"]; listed: string; also: boolean } | null {
  const row: string[] | undefined = doc?.schema === "basinmap-nativity-other/1" ? doc.species[name] : undefined;
  if (!row || !codes.length) return null;
  const key = codes.join(" "), kept = near.get(doc) || new Map<string, number[]>();
  near.set(doc, kept);
  if (!kept.has(key)) kept.set(key, around(doc.at, codes));
  const here = kept.get(key)!;
  const [us = "", europe = "", nas = "", brought = "", stray = "", listed = "", described = ""] = row;
  const n = (runs: string) => (runs ? here.filter((i) => has(runs, i)).length : 0);
  // over many basins: native somewhere in them is native to the river, and a stray only where no basin has it otherwise
  const by = n(us) ? "mussels" : n(europe) ? "europe" : n(described) && n(described) >= n(nas) ? "nas-native" : n(nas) ? (n(nas) * 2 >= here.length ? "nas" : "nas-part") : n(brought) ? "brought" : n(stray) ? "stray" : "";
  return by ? { by, listed, also: by === "nas-native" && n(nas) > 0 } : null;
}
const near = new WeakMap<object, Map<string, number[]>>();

function landSaid(doc: any, name: string, countries: string[]): { lands: "native" | "introduced" | "elsewhere"; names: string[] } | null {
  const row: string[] | undefined = doc?.schema === "basinmap-nativity-countries/1" ? doc.species[name] : undefined;
  if (!row) return null;
  if (row[0] === "-") return { lands: "elsewhere", names: [] };
  const native = (row[0] || "").split(" "), introduced = (row[1] || "").split(" ");
  const n = countries.filter((c) => native.includes(c)), i = countries.filter((c) => introduced.includes(c));
  return n.length && !i.length ? { lands: "native", names: n } : i.length && !n.length ? { lands: "introduced", names: i } : null;
}

function riverSaid(doc: any, name: string, codes: string[]): Said | null {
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
