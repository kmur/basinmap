// 2026-12-25: "What's behind the name on the bag?" (/bag): reads the label of a killifish as hobbyists write it, "Fp. gardneri
// Makurdi" or "Aph. striatum Cap Esterias LEC 93/29", into a species, a place and a collecting code, and looks the place up
// in the locality texts of the GBIF records. It finds records with the same name and place; it cannot say where the fish in
// the bag come from. Pure helpers, unit-tested in tests/bagname.test.mts; bag.ts draws the page.
import { fuzzyLimit, normalizeAlias, spellingDistance } from "./explore.ts";
import { foldText, locWords, matchPlaces, type Place } from "./locsearch.ts";

export interface BagSpecies { key: string; name: string; genus: string; records: number; bbox: number[] | null; first: number; last: number }
export interface BagIndex { species: Map<string, BagSpecies>; aliases: Map<string, string>; byEpithet: Map<string, { genus: string; key: string }[]>; genera: Map<string, string> }

export interface BagName {
  species: BagSpecies | null;
  genus: string; // for a fish without a species name ("Aphyosemion sp. Lope")
  others: BagSpecies[]; // the name fits these as well
  maybe: BagSpecies[]; // spelt nearly like this; offered, never taken
  words: string[]; // of the place
  place: string; // the same as written
  codes: string[]; // "LEC 93/29"
}

/** The species of the killifish map and every name they go by. */
export function bagIndex(indexDoc: any, aliasDoc: any): BagIndex {
  const species = new Map<string, BagSpecies>(), aliases = new Map<string, string>(), genera = new Map<string, string>();
  const byEpithet = new Map<string, { genus: string; key: string }[]>();
  const add = (name: string, key: string) => {
    const [genus, epithet, more] = name.split(" ");
    if (!epithet || more) return;
    const had = byEpithet.get(epithet) || [];
    if (!had.some((x) => x.genus === genus && x.key === key)) had.push({ genus, key });
    byEpithet.set(epithet, had);
  };
  for (const r of (indexDoc && Array.isArray(indexDoc.species) ? indexDoc.species : [])) {
    const key = String(r.key), name = String(r.name || ""), n = normalizeAlias(name);
    if (!n.includes(" ")) continue;
    species.set(key, { key, name, genus: String(r.genus || name.split(" ")[0]), records: Number(r.occurrence_count) || 0,
      bbox: Array.isArray(r.bbox) && r.bbox.length === 4 ? r.bbox.map(Number) : null, first: Number(r.first_year) || 0, last: Number(r.last_year) || 0 });
    aliases.set(n, key);
    genera.set(n.split(" ")[0], String(r.genus || name.split(" ")[0]));
    add(n, key);
  }
  // everyday names: found whole, never as "genus epithet"; one that several fishes share means the one with most records
  const everyday = new Map<string, string>();
  for (const r of (indexDoc && Array.isArray(indexDoc.species) ? indexDoc.species : [])) for (const v of Array.isArray(r.vernacular) ? r.vernacular : []) {
    const n = normalizeAlias(v), key = String(r.key), had = everyday.get(n);
    if (species.has(key) && (!had || species.get(key)!.records > species.get(had)!.records)) everyday.set(n, key);
  }
  for (const [name, key] of Object.entries((aliasDoc && aliasDoc.aliases) || {})) {
    if (typeof key !== "string" || !species.has(key)) continue;
    if (!aliases.has(name)) aliases.set(name, key);
    if (!everyday.has(name)) add(name, key);
  }
  for (const [name, key] of everyday) if (!aliases.has(name)) aliases.set(name, key);
  return { species, aliases, byEpithet, genera };
}

/** "fp" for Fundulopanchax, "nb" for Nothobranchius: the first letter, then letters of the name in their order. */
export function shortFor(short: string, genus: string): boolean {
  if (!short || short[0] !== genus[0]) return false;
  let at = 0;
  for (const c of short) { at = genus.indexOf(c, at) + 1; if (!at) return false; }
  return true;
}

// a collector's or a trip's letters, then the year or number and the stop: "LEC 93/29", "TZ 2013-12", "MZCS 222"
const CODE = /(^|[\s"'“”‘’(,])((?:[A-Z]{2,10}[ -]?\d{1,4}(?:[/-]\d{1,4}){0,2}|[A-Z] ?\d{2}[/-]\d{1,3})[a-z]?)(?=$|[\s"'“”‘’),.;])/g;
const NOT_A_PLACE = new Set("sp spec species cf aff var ssp subsp pair pairs trio eggs egg fry wild caught strain aquarium commercial import male males female females new unknown location loc population pop panchax killi killifish lyretail".split(" "));
/** Words that a label adds and a record often leaves out, or the other way round. */
const LOOSE = new Set("island islands isle river riv rio village vill town city lake lac creek stream swamp pool road province state district region area north south east west".split(" "));
const SAME: Record<string, string> = { cape: "cap", cap: "cape" };

/** Reads a label. Nothing is guessed: a name that is only nearly right is offered in `maybe`. */
export function readBag(text: string, idx: BagIndex): BagName {
  const codes: string[] = [];
  const rest = String(text || "").slice(0, 200).replace(CODE, (all, before, code) => { codes.push(code); return `${before} `; });
  const tokens = rest.split(/[\s"'“”‘’(),;:]+/).filter(Boolean);
  const plain = tokens.map((t) => normalizeAlias(t.replace(/\.$/, "")));
  const used = new Set<number>();
  let found: BagSpecies[] = [], maybe: BagSpecies[] = [], genus = "";
  const take = (from: number, n: number) => { for (let i = from; i < from + n; i++) used.add(i); };

  // the whole name, or an everyday one, as the map knows it: the longest first
  for (let n = 4; n >= 1 && !found.length; n--) for (let i = 0; i + n <= plain.length && !found.length; i++) {
    const key = plain[i] ? idx.aliases.get(plain.slice(i, i + n).join(" ")) : undefined;
    if (key) { found = [idx.species.get(key)!]; take(i, n); }
  }
  // "Fp. gardneri", or an epithet under a genus it is no longer in
  for (let i = 0; i < plain.length && !found.length; i++) {
    const hits = idx.byEpithet.get(plain[i]);
    if (!hits || plain[i].length < 4) continue;
    const before = i ? plain[i - 1] : "";
    const fit = before ? hits.filter((h) => shortFor(before, h.genus)) : [];
    const keys = [...new Set((fit.length ? fit : hits).map((h) => h.key))];
    found = keys.map((k) => idx.species.get(k)!).sort((a, b) => b.records - a.records);
    take(i, 1);
    if (before) take(i - 1, 1);
  }
  if (!found.length) {
    const at = plain.findIndex((p) => idx.genera.has(p));
    if (at >= 0) { genus = idx.genera.get(plain[at])!; used.add(at); }
    const next = at >= 0 ? at + 1 : 1; // the word after the genus or its abbreviation
    const first = at >= 0 ? plain[at] : plain[0] || "";
    const w = plain[next] || "";
    if (w.length >= 5 && !NOT_A_PLACE.has(w) && /^[a-z]/.test(tokens[next] || "")) {
      const near = new Map<string, number>();
      for (const [ep, hits] of idx.byEpithet) {
        const d = Math.abs(ep.length - w.length) > 2 ? 9 : spellingDistance(w, ep, 2);
        if (d <= fuzzyLimit(w)) for (const h of hits) if (shortFor(first, h.genus)) near.set(h.key, Math.min(near.get(h.key) ?? 9, d));
      }
      maybe = [...near].sort((a, b) => a[1] - b[1]).slice(0, 4).map(([k]) => idx.species.get(k)!);
      if (maybe.length) { used.add(next); if (next === 1) used.add(0); }
    }
  }
  const left = tokens.filter((t, i) => !used.has(i) && plain[i] && !NOT_A_PLACE.has(plain[i]) && !/^f\d$|^\d+$/.test(plain[i]));
  return { species: found[0] || null, genus: found[0] ? found[0].genus : genus, others: found.slice(1, 5), maybe, words: locWords(left.join(" ")), place: left.join(" "), codes };
}

/** The searches to try in turn: all words, then without the loose ones, then each word alone, which counts only where the
 *  fish itself was recorded (findBag): "Villa Soriano" is not "Villa Elisa". "Cape" is also "Cap". */
export function placeQueries(words: string[]): string[][] {
  const firm = words.filter((w) => !LOOSE.has(w) && !/^\d+$/.test(w));
  const steps = [words, firm, ...(firm.length > 1 ? firm.filter((w) => w.length >= 5 && !SAME[w]).map((w) => [w]) : [])];
  const seen = new Set<string>();
  return steps.filter((s) => s.length && !seen.has(s.join(" ")) && Boolean(seen.add(s.join(" "))));
}

/** One search in its spellings. */
export const spellings = (words: string[]): string[] => [...new Set([words.join(" "), words.map((w) => SAME[w] || w).join(" ")])];

export interface BagRiver { basin: string; places: Place[]; records: number }
export interface BagFind {
  level: "fish" | "genus" | "place" | ""; // records of the fish there; of its genus; of other killifishes
  rivers: BagRiver[];
  far: number; // places of that name well outside the fish's range, left out
}

const PAD = 3; // degrees around the fish's records in which a place of the name may be meant
export const inRange = (p: { lon: number; lat: number }, b: number[] | null): boolean => !b || (p.lon >= b[0] - PAD && p.lon <= b[2] + PAD && p.lat >= b[1] - PAD && p.lat <= b[3] + PAD);

/** The places of a search, river by river: those with the fish, or else those with its genus, or else those near its range. */
export function sortPlaces(places: Place[], bag: BagName, idx: BagIndex): BagFind {
  const genusOf = (k: any) => idx.species.get(String(k))?.genus || "";
  const fish = bag.species ? places.filter((p) => p.species.map(String).includes(bag.species!.key)) : [];
  const near = places.filter((p) => inRange(p, bag.species ? bag.species.bbox : null));
  const genus = bag.genus ? near.filter((p) => p.species.some((k) => genusOf(k) === bag.genus)) : [];
  const pick: [BagFind["level"], Place[]] = fish.length ? ["fish", fish] : genus.length ? ["genus", genus] : bag.genus && !bag.species ? ["", []] : near.length ? ["place", near] : ["", []];
  const rivers = new Map<string, BagRiver>();
  for (const p of pick[1]) {
    const r = rivers.get(p.basin) || { basin: p.basin, places: [], records: 0 };
    const same = r.places.find((x) => x.lon === p.lon && x.lat === p.lat); // one spot, written in two ways
    if (same) same.species = [...new Set([...same.species, ...p.species])];
    else r.places.push({ ...p });
    r.records += p.records;
    rivers.set(p.basin, r);
  }
  return { level: pick[0], rivers: [...rivers.values()].sort((a, b) => b.places.length - a.places.length || b.records - a.records), far: places.length - near.length };
}

/** Runs the searches in turn. `shards` reads the locality files a query needs. The first with the fish itself wins; else the best. */
export async function findBag(bag: BagName, idx: BagIndex, shards: (query: string) => Promise<any[]>): Promise<BagFind & { used: string[] }> {
  const rank = { fish: 3, genus: 2, place: 1, "": 0 };
  if (!bag.species && !bag.genus) return { level: "", rivers: [], far: 0, used: [] };
  let best: BagFind & { used: string[] } = { level: "", rivers: [], far: 0, used: bag.words };
  for (const words of placeQueries(bag.words)) {
    const hits: Place[] = [];
    for (const q of spellings(words)) for (const p of matchPlaces(await shards(q), q, 1000)) if (!hits.some((h) => h.text === p.text && h.lon === p.lon && h.lat === p.lat)) hits.push(p);
    const f = { ...sortPlaces(hits, bag, idx), used: words };
    if (words.length === 1 && bag.words.filter((w) => !LOOSE.has(w) && !/^\d+$/.test(w)).length > 1 && f.level !== "fish") continue; // a part of the name only
    // of two parts of a name, the rarer one says more
    if (rank[f.level] > rank[best.level] || (f.level === "fish" && best.level === "fish" && f.rivers.length < best.rivers.length)) best = f;
    if (best.level === "fish" && words.length > 1) break;
  }
  return best;
}

/** Whether every word of the label's place was found, for the page to say so. */
export const leftOut = (bag: BagName, used: string[]): string[] => bag.place.split(" ").filter((t) => { const w = locWords(t); return w.length > 0 && !w.some((x) => used.includes(x)) && !LOOSE.has(foldText(t).replace(/\W/g, "")); });

/** The words of the label that were found, as written there. */
export const foundWords = (bag: BagName, used: string[]): string => bag.place.split(" ").filter((t) => locWords(t).some((w) => used.includes(w))).join(" ");

export interface Village { name: string; lat: number; lon: number; country: string; also: string[] }

/** One letter or two, "Misaje" or "Missaje": a doubled letter does not count. */
const single = (w: string) => w.replace(/(.)\1+/g, "$1");

/** The file of killi-villages.txt that holds a place (build_dist.py): the first two letters of its longest firm word. */
export function villageFile(words: string[]): string {
  const w = words.filter((x) => !LOOSE.has(x) && /^[a-z]{2}/.test(x) && x.length > 2).sort((a, b) => b.length - a.length)[0];
  return w ? w.slice(0, 2) : "";
}

/** The villages of a label's name within or near the range of its fish, the nearest to its middle first. */
export function villagesOf(text: string, words: string[], bbox: number[] | null): Village[] {
  const firm = words.filter((w) => !LOOSE.has(w) && !/^\d+$/.test(w)).map(single).join(" ");
  if (firm.length < 3 || !bbox) return [];
  const same = (n: string) => locWords(n).filter((w) => !LOOSE.has(w)).map(single).join(" ") === firm;
  const out: Village[] = [];
  for (const line of text.split("\n")) {
    const [name, lat, lon, country, also = ""] = line.split("\t");
    const others = also ? also.split("|") : [];
    const v = { name, lat: Number(lat), lon: Number(lon), country, also: others };
    if (country && [name, ...others].some(same) && inRange(v, bbox)) out.push({ ...v, also: others.filter(same) });
  }
  const far = (v: Village) => Math.hypot(v.lat - (bbox[1] + bbox[3]) / 2, v.lon - (bbox[0] + bbox[2]) / 2);
  return out.sort((a, b) => far(a) - far(b));
}

export interface Trip { code: string; year: number; country: string; people: string[] }

/** What a code means, from killi-codes.txt: the trips of its letters and year, else of its letters alone, and the stop. */
export function readCode(text: string, code: string): { trips: Trip[]; sure: boolean; stop: string } {
  const m = code.match(/^([A-Z]{1,10})[ -]?(\d{1,4})?(?:[/-](\d{1,4}[a-z]?))?/);
  if (!m) return { trips: [], sure: false, stop: "" };
  const [, letters, number = "", stop = ""] = m;
  const all: Trip[] = text.split("\n").filter((l) => l.split(/[ |]/)[0] === letters).map((l) => {
    const [c, year, country, people] = l.split("|");
    return { code: c, year: Number(year), country, people: people.split("; ") };
  });
  const same = all.filter((t) => t.code.replace(/\D/g, "").slice(-2) === (number.length === 2 || number.length === 4 ? number.slice(-2) : ""));
  const bare = all.filter((t) => !/\d/.test(t.code)); // "CXC 12": a code without a year
  if (!same.length && bare.length) return { trips: bare, sure: true, stop: stop || number };
  return { trips: same.length ? same : letters.length > 2 ? all : [], sure: same.length > 0, stop: same.length ? stop : "" };
}

/** A code whose trip is not known. "LEC 93/29": on many labels the year of the trip and the number of the stop. */
export function codeText(code: string): string {
  const m = code.match(/[ -]?(\d{2}|\d{4})[/-](\d{1,3})[a-z]?$/);
  const y = m ? Number(m[1]) : 0, year = m && m[1].length === 2 ? (y > 50 ? 1900 + y : 2000 + y) : y;
  return m && year >= 1950 && year <= 2030 ? `If it follows the usual pattern, it is stop ${Number(m[2])} of a trip in ${year}.` : "";
}
