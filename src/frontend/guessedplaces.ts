// 2026-12-31: records whose place is only a country. One dataset on GBIF gives a record known only as "China" the middle of
// China, a point in a desert, and the maps counted 251 fishes in the river basin there. guessed-places.json
// (data-pipeline/guessed_places.py) says how many records of which species lie on such points, and what each map's basins count
// too much. Here they are taken out of a basin's list and numbers, a species' basins and the map's colors, and the basin says
// so. Nothing is deleted: the records stay on GBIF, and on the map with "Show records far from ..." on.
// Only for the releases the file names: later builds leave these records out themselves. Unit-tested in tests/guessedplaces.test.mts.

import { fetchWithin } from "./fetchwithin.ts";
import { FOSSIL_KEYS, withoutFossilRecords } from "./fossils.ts";

export const GUESSED_FROM = "Mined from GenBank, NCBI"; // the dataset's institution code, as the record tiles have it

type Point = [string, number, number, string, string, string, Record<string, number>];
export interface GuessedPlaces { asked: string; dataset: string; maps: Record<string, string>; points: Point[]; unnamed: Record<string, Record<string, number>>; lost: Record<string, number>; less: Record<string, Record<string, [number, number, number]>> }

let load: Promise<GuessedPlaces | null> | null = null;
let ready: GuessedPlaces | null = null;
export function parseGuessed(doc: any): GuessedPlaces | null {
  return doc && doc.schema === "basinmap-guessed-places/1" && Array.isArray(doc.points) ? doc : null;
}
/** The file, once; null when it cannot be read (the page then shows the numbers as published). */
export const guessedPlaces = (): Promise<GuessedPlaces | null> => (load ??= fetchWithin("/guessed-places.json", 8000).then((r) => (r.ok ? r.json() : null)).then((d) => (ready = parseGuessed(d))).catch(() => { load = null; return null; }));
/** The same, if it is here already. */
export const guessedNow = (): GuessedPlaces | null => ready;

const isFor = (doc: GuessedPlaces | null, map: string, version: string): doc is GuessedPlaces => Boolean(doc && doc.maps[map] === version);
const pointsIn = (doc: GuessedPlaces, basin: string): Point[] => doc.points.filter((p) => p[3] === basin || p[4] === basin || p[5] === basin);

/** {species key: records on such points} in a basin of level 3, 6 or 8. */
export function guessedIn(doc: GuessedPlaces, basin: string): Map<string, number> {
  const out = new Map<string, number>();
  for (const p of pointsIn(doc, basin)) for (const [k, n] of Object.entries(p[6])) out.set(k, (out.get(k) || 0) + n);
  return out;
}

export interface LeftOut { name: string; key: string; map: string; records: number }

/** One map's list for a basin without these records. What was left out is in `guessed`: {countries, rows}. */
export function entryWithout(entry: any, map: string, version: string, basin: string, doc: GuessedPlaces | null): any {
  if (!entry || !Array.isArray(entry.species) || entry.guessed || !isFor(doc, map, version)) return entry;
  const at = guessedIn(doc, basin);
  if (!at.size) return entry;
  const rows: LeftOut[] = [];
  const species: any[] = [];
  let gone = 0;
  for (const s of entry.species) {
    const count = Number(s.count) || 0, n = Math.min(count, at.get(String(s.taxonKey)) || 0);
    if (!n) { species.push(s); continue; }
    rows.push({ name: String(s.scientificName), key: String(s.taxonKey), map, records: n });
    if (n < count) species.push({ ...s, count: count - n, ...(s.far ? { far: Math.max(0, Number(s.far) - n) } : {}) });
    else gone++;
  }
  if (!rows.length) return entry;
  const b = entry.basin;
  // records not named to a species there: never more than the basin has besides its species
  const spare = Math.max(0, Number(b?.occurrence_count || 0) - entry.species.reduce((a: number, s: any) => a + (Number(s.count) || 0), 0));
  const nameless = Math.min(spare, [...new Set(pointsIn(doc, basin).map((p) => p[4]))].reduce((a, id) => a + (doc.unnamed?.[map]?.[id] || 0), 0));
  const off = nameless + rows.reduce((a, r) => a + r.records, 0);
  const countries: Record<string, number> = { ...(entry.countries || {}) };
  const codes = [...new Set(pointsIn(doc, basin).map((p) => p[0]))];
  if (codes.length === 1 && countries[codes[0]]) { countries[codes[0]] -= off; if (countries[codes[0]] <= 0) delete countries[codes[0]]; }
  return { ...entry, species, countries, guessed: { countries: codes, rows, nameless },
    ...(b ? { basin: { ...b, ...(b.occurrence_count !== undefined ? { occurrence_count: Math.max(0, Number(b.occurrence_count) - off) } : {}), ...(b.species_count !== undefined ? { species_count: Math.max(0, Number(b.species_count) - gone) } : {}) } } : {}) };
}

/** The numbers a basin carries in the map's tiles, without these records. */
export function propsWithout<T>(props: T, map: string, version: string, doc: GuessedPlaces | null): T {
  const p: any = props;
  const less = p && isFor(doc, map, version) && !p.guessed_out ? doc.less[map]?.[String(p.hybas_id)] : null;
  if (!less) return props;
  const minus = (k: string, n: number) => (p[k] === undefined ? {} : { [k]: Math.max(0, Number(p[k]) - n) });
  return { ...p, ...minus("occurrence_count", less[0]), ...minus("species_count", less[1]), ...minus("threatened_count", less[2]), guessed_out: less[0] };
}

const PART: Record<string, number> = { occurrence_count: 0, species_count: 1, threatened_count: 2 };
/** A color expression that reads one of those numbers, made to read it without these records. */
export function colorsWithout(expr: any, metric: string, map: string, version: string, doc: GuessedPlaces | null): any {
  const i = PART[metric], less = i !== undefined && isFor(doc, map, version) ? doc.less[map] : null;
  const pairs = less ? Object.entries(less).filter(([, v]) => v[i] > 0) : [];
  if (!pairs.length) return expr;
  const right = ["-", ["to-number", ["get", metric], 0], ["match", ["to-string", ["get", "hybas_id"]], ...pairs.flatMap(([b, v]) => [b, v[i]]), 0]];
  const walk = (e: any): any => (!Array.isArray(e) ? e : e[0] === "to-number" && Array.isArray(e[1]) && e[1][0] === "get" && e[1][1] === metric ? right : e.map(walk));
  return walk(expr);
}

/** species_basins.json's {key: [[basin, first year, records, introduced]]} without these records. Changes nothing in place. */
export function basinsWithout(all: any, map: string, version: string, guessed: GuessedPlaces | null): any {
  const doc = all?.species && Object.keys(FOSSIL_KEYS).some((k) => all.species[k]) ? { ...all, species: Object.fromEntries(Object.entries(all.species).filter(([k]) => !FOSSIL_KEYS[k])) } : all; // 2027-01-02
  if (!doc || !doc.species || !isFor(guessed, map, version)) return doc;
  const by = new Map<string, Record<string, number>>(); // the points lie on level 6 basins of their own
  for (const p of guessed.points) if (p[4]) by.set(p[4], Object.entries(p[6]).reduce((a, [k, n]) => { a[k] = (a[k] || 0) + n; return a; }, { ...(by.get(p[4]) || {}) } as Record<string, number>));
  const keys = new Set([...by.values()].flatMap((v) => Object.keys(v)));
  const species: Record<string, any[]> = { ...doc.species };
  for (const k of keys) {
    if (!species[k]) continue;
    species[k] = species[k].map((r: any[]) => { const n = by.get(String(r[0]))?.[k]; return n ? [r[0], r[1], Number(r[2]) - n, ...r.slice(3)] : r; }).filter((r: any[]) => !(Number(r[2]) <= 0));
  }
  return { ...doc, species };
}

/** 2027-01-02: species-maps.json (the species of all maps, for /papers and lists) without these records: it said 1,634 records in 117
 *  basins where the species' own report said 1,632 in 116. Once per document. */
export function mapsWithout(doc: any, guessed: GuessedPlaces | null): any {
  for (const k of Object.keys(FOSSIL_KEYS)) if (Array.isArray(doc?.species?.[k]?.[1])) doc.species[k][1] = []; // 2027-01-02: fossils are on no map
  if (!doc?.species || !Array.isArray(doc.maps) || !guessed || doc.guessed_out) return doc;
  const all = new Map<string, number>();
  for (const p of guessed.points) for (const [k, n] of Object.entries(p[6])) all.set(k, (all.get(k) || 0) + n);
  for (const [key, n] of all) {
    const e = doc.species[key];
    if (!Array.isArray(e?.[1])) continue;
    e[1] = e[1].map((h: any[]) => (isFor(guessed, String(doc.maps[h[0]]?.id), String(doc.maps[h[0]]?.version)) ? [h[0], Math.max(0, h[1] - n), h[1] > n ? Math.max(0, h[2] - (guessed.lost[key] || 0)) : 0, ...h.slice(3)] : h)).filter((h: any[]) => h[1] > 0);
  }
  doc.guessed_out = true;
  return doc;
}

/** The rows of a map's species index without these records: their numbers, and no box for a species with no other record. */
export function rowsWithout(every: any[], map: string, version: string, doc: GuessedPlaces | null): any[] {
  const rows = withoutFossilRecords(every);
  if (!isFor(doc, map, version)) return rows;
  const all = new Map<string, number>();
  for (const p of doc.points) for (const [k, n] of Object.entries(p[6])) all.set(k, (all.get(k) || 0) + n);
  return rows.map((r) => {
    const n = all.get(String(r.key));
    if (!n || !(Number(r.occurrence_count) > 0)) return r;
    const left = Math.max(0, Number(r.occurrence_count) - n);
    return { ...r, occurrence_count: left, basin_count: left ? Math.max(0, Number(r.basin_count || 0) - (doc.lost[String(r.key)] || 0)) : 0, country_only: Math.min(n, Number(r.occurrence_count)), ...(left ? {} : { bbox: null }) };
  });
}

/** Is a record of the map one of these? By its source and place: a dot's own numbers are rounded by the tiles. */
export function isGuessedPlace(props: any, lon: number, lat: number, doc: GuessedPlaces | null = ready): string {
  if (!doc || String(props?.institutionCode || "") !== GUESSED_FROM) return "";
  const p = doc.points.find((q) => Math.abs(q[1] - lat) < 0.003 && Math.abs(q[2] - lon) < 0.003);
  return p ? p[0] : "";
}

/** Map filter that hides these records; null without the file. The place is asked only of that source's records. */
export function guessedClause(doc: GuessedPlaces | null = ready): any {
  if (!doc) return null;
  const d = 0.003;
  const box = (p: Point) => [[[p[2] - d, p[1] - d], [p[2] + d, p[1] - d], [p[2] + d, p[1] + d], [p[2] - d, p[1] + d], [p[2] - d, p[1] - d]]];
  return ["case", ["==", ["get", "institutionCode"], GUESSED_FROM], ["!", ["within", { type: "MultiPolygon", coordinates: doc.points.map(box) }]], true];
}

/** The same for the overview dots, one a species and grid cell: they have no source, so a wider box, and only for species that
 *  such a point alone puts in some basin. */
export function guessedBinsClause(doc: GuessedPlaces | null, map: string, version: string): any {
  const keys = isFor(doc, map, version) ? Object.keys(doc.lost) : [];
  if (!doc || !keys.length) return null;
  const d = 0.4;
  const box = (p: Point) => [[[p[2] - d, p[1] - d], [p[2] + d, p[1] - d], [p[2] + d, p[1] + d], [p[2] - d, p[1] + d], [p[2] - d, p[1] - d]]];
  return ["case", ["match", ["to-string", ["get", "speciesKey"]], keys, true, false], ["!", ["within", { type: "MultiPolygon", coordinates: doc.points.map(box) }]], true];
}

/** Under a basin's list: what was left out, and why. `lists`: every map's entry. "" when nothing was. */
export function guessedNoteHtml(lists: any[], countryOf: (code: string) => string, link: (r: LeftOut) => string, esc: (s: any) => string): string {
  const by = new Map<string, LeftOut>(), codes = new Set<string>();
  const nameless = lists.reduce((a, e) => a + (e?.guessed?.nameless || 0), 0);
  for (const e of lists) for (const r of e?.guessed?.rows || []) { by.set(r.key, r); e.guessed.countries.forEach((c: string) => codes.add(c)); }
  if (!by.size) return "";
  const rows = [...by.values()].sort((a, b) => a.name.localeCompare(b.name)), n = nameless + rows.reduce((a, r) => a + r.records, 0);
  const where = [...codes].map(countryOf).join(" or ");
  return `<details class="guessed-note"><summary>${n.toLocaleString("en-US")} record${n === 1 ? "" : "s"} of ${rows.length.toLocaleString("en-US")} species not counted here: only the country is known</summary>
    <p class="muted-note">GBIF has them at the middle of ${esc(where)}, which lies in this basin. Their source, genetic sequences from GenBank, names the country and no river. They may come from anywhere in it.</p>
    <p class="guessed-names">${rows.slice(0, 300).map(link).join(", ")}</p></details>`;
}
