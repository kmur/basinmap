// 2027-01-01: records without coordinates, shown as an area (owner: "for records that cannot be mapped, how about a lower resolution
// such as a country highlight. if a more specific location is possible ... go with best certain guess"). The area is the smallest one
// that the record's own words bear out:
//   1. the river basin of its place, where the place is in our table of label places, or where other records on GBIF with the same
//      place name in the same country (and state) have coordinates and agree;
//   2. the river that the record names (owner: "some records highlight a river, which could be highlighted as a basin"), by our own
//      names of basins: its stretches in the country, and only those in the record's state when it names one;
//   3. the state or province that the record names;
//   4. its country.
// It is read live from GBIF when a species' page asks, never counted in a basin, and never drawn as a point. For a threatened or traded
// species it stops at the country: a place that we work out is no public record (ROADMAP.md, "Policy for sensitive species").
// Pure helpers, unit-tested in tests/unmapped.test.mts; app.ts asks GBIF and draws.
import { stemOf, type BasinName, type BasinNames } from "./basinnames.ts";
import { countryOf, placeOn } from "./labelplaces.ts";

export interface NoPoint { key: string; code: string; state: string; locality: string; words: string; water: string; held: boolean; skip: "" | "captive" | "fossil" | "kept" }
/** {folded name of a state or province: "key key"} of one country: /state-names/<CC>.json. */
export type StateNames = Record<string, string>;
export type Tier = "shore" | "basin" | "river" | "state" | "country" | "lake"; // shore, lake: only for fishes of one lake (lakeshore.ts)
export interface Area { tier: Tier; ids: string[]; code: string; label: string; how: string; quote?: string;
  at?: [number, number]; basins?: string; placed?: boolean } // `basins`: their names, where the label above is the places'; `placed`: the record names a place closer than a state

const s = (v: any) => (v === undefined || v === null ? "" : String(v).trim());
const plain = (t: any) => s(t).replace(/ß/g, "ss").replace(/æ/gi, "ae").replace(/œ/gi, "oe").replace(/ø/gi, "o").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const KIND = /\b(state|province|provincia|prefecture|region|regiao|district|department|departamento|departement|dept|dep|depto|oblast|krai|kray|county|estado|territory|governorate|sheng|ken|prov|pref|edo|municipality|autonomous|of|de|del|do|da|du|la|d)\b/g;
/** A state's name without the word for what it is, as data-pipeline/state_names.py folds it. */
export const foldState = (t: any): string => { const p = plain(t); return p.replace(KIND, " ").split(/\s+/).filter(Boolean).join(" ") || p; };
/** The units a name stands for; a former province is the regions it was cut into. */
export const statesOf = (names: StateNames | null | undefined, text: any): string[] => { const hit = names && s(text) ? names[foldState(text)] : ""; return typeof hit === "string" && hit ? hit.split(" ") : []; };

const CAPTIVE = /\baquari(um|ums|a|o|en|enfische)\b|\b(akvari(um|et)|aquariumvis|acuario|akwarium|nachzucht)\b|^\s*imports?\s*$|\b(exporter|importer|dealer)s?\b|\bornamental fish\b|\bpetshop\b|\buniversity collection\b|\bcaptiv|\bhatcher(y|ies)\b|\bfish farm\b|\bpet (shop|store|trade)\b|\bimported\b|\bzoo\b|\bbred in\b|\bcultured\b/i;
const NOWHERE = /^(unknown|unspecified|not (recorded|stated|given|known|available|specified)|no (data|locality|precise|specific|exact|info)|none|n a|na|(sin|sem) |sans |inconnu|desconocid|ohne|unbekannt|see |locality|without)/;

/** The Brussels museum writes "region;country;;colony;place": the place is the last part. "env. de Léopoldville" is Léopoldville. */
const ownWords = (t: string): string => (t.includes(";;") ? t.split(";").map((x) => x.trim()).filter(Boolean).pop() || t : t).replace(/^(env\.?|environs|near|nr\.?|vicinity|pr[eè]s|neighbou?rhood|surroundings)( (de|d'|of|du|des))? ?(?=\p{L})/iu, "");

/** Coordinates written in the words of a label, "0°47'S, 10°32'E", in degrees and minutes at least; null without. */
export function writtenPoint(text: string): [number, number] | null {
  const one = "(\\d{1,3})\\s*°\\s*(\\d{1,2}(?:[.,]\\d+)?)\\s*['’′´]\\s*(?:(\\d{1,2}(?:[.,]\\d+)?)\\s*(?:[\"”″]|'')\\s*)?";
  const m = s(text).match(new RegExp(`${one}([NS])[\\s,;/–-]*${one}([EWO])(?![a-z])`));
  if (!m) return null;
  const v = (d: string, min: string, sec?: string) => Number(d) + Number(min.replace(",", ".")) / 60 + Number((sec || "0").replace(",", ".")) / 3600;
  if (m[8] === "O") return null; // Ouest, or Ost
  const lat = v(m[1], m[2], m[3]) * (m[4] === "S" ? -1 : 1), lon = v(m[5], m[6], m[7]) * (m[8] === "W" ? -1 : 1);
  return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? [lon, lat] : null;
}

/** A series of the university museum in Porto Alegre (UFRGS), July 2019: killifishes of Africa, Asia and all of South America under "Brazil",
 *  many under Distrito Federal (Nothobranchius guentheri of Zanzibar, Aplocheilus lineatus of India). They can only be kept fish. */
const keptSeries = (r: any) => s(r.institutionCode) === "UFRGS" && /fukakusa/i.test(s(r.recordedBy)) && s(r.eventDate).startsWith("2019-07") && s(r.countryCode) === "BR" && !s(r.locality);

/** What a GBIF record says of its place. */
export function noPoint(r: any): NoPoint {
  const locality = ownWords(s(r.locality) || s(r.verbatimLocality)), all = [locality, s(r.habitat), s(r.establishmentMeans)].join(" ");
  const place = locality || s(r.waterBody), words = plain(place);
  return {
    key: s(r.key || r.gbifID), code: s(r.countryCode).replace(/^ZZ$/, "") || soleCountry(locality), state: s(r.stateProvince), locality: place,
    words: words.length < 4 || words.length > 120 || NOWHERE.test(words) || /^\d+$/.test(words) ? "" : words,
    water: s(r.waterBody), held: Boolean(s(r.informationWithheld) || s(r.dataGeneralizations)),
    skip: keptSeries(r) ? "kept" : s(r.basisOfRecord) === "FOSSIL_SPECIMEN" ? "fossil" : s(r.basisOfRecord) === "LIVING_SPECIMEN" || CAPTIVE.test(all) ? "captive" : "",
  };
}

const NO_GOOD = ["ZERO_COORDINATE", "COUNTRY_COORDINATE_MISMATCH", "COORDINATE_OUT_OF_RANGE", "COORDINATE_INVALID"];
/** No coordinates, or ones that say nothing: 0, 0, another country, or the middle of a country (`middle`, the guessed points). */
export const withoutPoint = (r: any, middle = ""): boolean => r.decimalLatitude === undefined || r.decimalLatitude === null || r.decimalLongitude === undefined || r.decimalLongitude === null
  || (Array.isArray(r.issues) && r.issues.some((i: string) => NO_GOOD.includes(i))) || Boolean(middle && s(r.institutionCode) === middle);

/** The search for other records of that place, in GBIF's own words search. */
export const placeParams = (p: NoPoint): [string, string][] => [["q", `"${p.locality.replace(/["\\]+/g, " ").trim()}"`], ["country", p.code], ["hasCoordinate", "true"], ["hasGeospatialIssue", "false"], ["limit", "100"]];

const km = (a: [number, number], b: [number, number]): number => 111.2 * Math.hypot(a[1] - b[1], (((a[0] - b[0] + 540) % 360) - 180) * Math.cos(((a[1] + b[1]) * Math.PI) / 360));
const middle = (v: number[]) => [...v].sort((a, b) => a - b)[v.length >> 1];
const ROUGH = 30000; // meters: a point that vague says nothing of a village
const NEAR = 30; // km: places of one name farther apart than this are not one place
const MOST = 0.9; // the share of the records that must agree
const AWAY = /\d|\b(km|kms|miles|between|zwischen|entre|route|road|north of|south of|east of|west of|above|below|from)\b/;
const WATER = /\b(river|rivers|rio|ribeirao|riacho|riviere|creek|stream|streams|arroyo|quebrada|igarape|corrego|brook|branch|fork|canal|drainage|basin|bassin|cuenca|bacia|system|sistema|tributary|affluent|affl|sungai|sungei|fluss|bach|river s|lagoon)\b/;

/** Where the records of the same place name lie, when they agree; null when they do not, or there are none.
 *  `words` must stand in the other record's text whole. A river's name alone is a long line and needs more points to count. */
export function agreed(p: NoPoint, hits: any[], names?: StateNames | null): { points: [number, number][]; records: number } | null {
  if (!p.words || !p.code) return null;
  const own = statesOf(names, p.state), water = WATER.test(p.words) && p.words.split(" ").length <= 4;
  const all: [number, number][] = [], just: [number, number][] = []; // `just`: in the place itself, not "12 km north of" it or "between" it and another, nor a label with figures: some give coordinates that the point does not match
  for (const h of hits || []) {
    if (s(h.key) === p.key || s(h.countryCode) !== p.code || withoutPoint(h) || Number(h.coordinateUncertaintyInMeters) > ROUGH) continue;
    if (!` ${plain(h.locality)} ${plain(h.verbatimLocality)} ${plain(h.waterBody)} `.includes(` ${p.words} `)) continue;
    const there = [...statesOf(names, h.stateProvince), ...statesOf(names, h.gadm?.level1?.name)];
    if (own.length && there.length && !there.some((x) => own.includes(x))) continue; // a namesake in another state
    if (own.length && !there.length && water) continue;
    const point: [number, number] = [Number(h.decimalLongitude), Number(h.decimalLatitude)];
    all.push(point);
    const text = s(h.locality) || s(h.verbatimLocality);
    if (!AWAY.test(plain(text)) && text.split(/[,;]/).some((x) => plain(x) === p.words)) just.push(point);
  }
  return together(all, water, own.length > 0) || (just.length >= 3 ? together(just, water, own.length > 0) : null);
}
function together(all: [number, number][], water: boolean, state: boolean): { points: [number, number][]; records: number } | null {
  if (!all.length) return null;
  const at: [number, number] = [middle(all.map((x) => x[0])), middle(all.map((x) => x[1]))];
  const near = all.filter((x) => km(x, at) <= NEAR);
  if (near.length < MOST * all.length) return null;
  const points = [...new Map(near.map((x) => [`${x[0].toFixed(2)} ${x[1].toFixed(2)}`, x])).values()];
  if (water && (points.length < 3 || !state)) return null;
  return { points: points.sort((a, b) => km(a, at) - km(b, at)).slice(0, 12), records: near.length };
}

// --- rivers on labels -----------------------------------------------------------------------------------------------------------

/** The level 6 basins of one country by the river they are named after, and those that drain to it. `small`: the rivers inside a basin that bears another name
 *  (small-rivers.json), each with the one basin of its mouth. */
export interface Rivers { on: Map<string, string[]>; small: Map<string, { id: string; name: string; km: number }[]>; to: Map<string, string[]>; pfaf: Map<string, string>; name: Map<string, string> }
const TAIL = /(, part |, \d+ km | (at|near|between|below|above|and) |, with | \().*$/;
const WATERS = "rio|river|rivers|riv|r|riviere|fleuve|fluss|sungai|sungei|sg|reka|creek|arroyo|quebrada|ribeirao|igarape|stream";
const BROOK = "creek|stream|arroyo|quebrada|ribeirao|igarape"; // too many of one name to know a small one by it
const WHOLE = "basin|bassin|cuenca|bacia|drainage|watershed|system|tributary|tributaries|affluent|affluents|afluente|trib";
const bareRiver = (name: string) => plain(stemOf(name).replace(TAIL, "")).replace(new RegExp(`^(${WATERS}) (?=\\S)`), "").replace(/ (river|creek|he|ho|jiang|kiang|nehri|gawa|gang)$/, "");

export function riversOf(names: BasinNames, code: string): Rivers {
  const out: Rivers = { on: new Map(), small: new Map(), to: new Map(), pfaf: new Map(), name: new Map() };
  const add = (m: Map<string, string[]>, k: string, id: string) => { if (k.length > 1) { const had = m.get(k) || []; if (!had.includes(id)) m.set(k, [...had, id]); } };
  const rows: BasinName[] = [...names.byId.values(), ...[...names.world.values()].filter((b) => !names.byId.has(b.id))];
  for (const b of rows) {
    const made = names.world.get(b.id);
    if (b.level !== "06" || (made?.cc || b.cc) !== code) continue;
    out.pfaf.set(b.id, b.pfaf);
    const river = b.how !== "c" && b.how !== "d" && !/^(Tributary|River|Basin|Coast) /.test(b.name);
    if (river) { out.name.set(b.id, stemOf(b.name).replace(TAIL, "")); for (const n of [b.name, ...b.aliases]) add(out.on, bareRiver(n), b.id); }
    for (const part of (b.context || "").split(" · ")) { const into = part.match(/^Flows to the (.+)$/)?.[1] || part.match(/^(.+) basin$/)?.[1]; if (into && !/\b(Sea|Ocean|Gulf|Bay|Strait|Channel)\b/.test(into)) add(out.to, bareRiver(into), b.id); }
  }
  for (const r of names.small || []) {
    if (r.cc !== code) continue;
    for (const k of new Set([r.name, ...r.aliases].map(bareRiver))) if (k.length > 1) out.small.set(k, [...(out.small.get(k) || []), { id: r.id, name: r.name, km: r.km }]);
  }
  return out;
}

const SMALL = new Set("de du des la le les l d da do das dos del el los the of".split(" "));
/** The rivers a label names that we know, each with the basins to show. Only a name beside a word for water counts: "Rio Negro", "rivière Mbiné". */
export function riversNamed(text: string, rivers: Rivers, bodyOfWater = ""): { river: string; ids: string[] }[] {
  const out = new Map<string, string[]>(), is = (list: string) => new RegExp(`^(${list})$`);
  const water = is(WATERS), whole = is(WHOLE), after = is("creek|stream"), brook = is(BROOK); // "Mill Creek", never "creek Mill"
  const take = (name: string, all: boolean, by = "") => {
    const on = rivers.on.get(name) || (brook.test(by) ? [] : (rivers.small.get(name) || []).map((x) => x.id)), ids = all ? [...new Set([...on, ...(rivers.to.get(name) || [])])] : on;
    if (ids.length) out.set(name, [...new Set([...(out.get(name) || []), ...ids])]);
    return ids.length > 0;
  };
  for (const part of text.split(/[,;:()[\]|>]/)) { // a name does not run on over a comma: "Stream, Fish Point"
    const w = plain(part).split(" ");
    for (let i = 0; i < w.length; i++) {
      const all = whole.test(w[i]);
      if (!all && !water.test(w[i])) continue;
      let from = i + 1;
      while (from < w.length && (SMALL.has(w[from]) || water.test(w[from]))) from++;
      if (!after.test(w[i])) for (let n = 4; n > 0; n--) if (from + n <= w.length && take(w.slice(from, from + n).join(" "), all, w[i])) break;
      let to = i; // "Congo River basin"
      while (to > 0 && water.test(w[to - 1])) to--;
      for (let n = 4; n > 0; n--) if (to - n >= 0 && take(w.slice(to - n, to).join(" "), all, w[i])) break;
    }
  }
  if (bodyOfWater) take(bareRiver(bodyOfWater.replace(new RegExp(` (${WHOLE})$`, "i"), "")), true); // museums write the whole drainage here
  return [...out].map(([river, ids]) => ({ river, ids })).sort((a, b) => a.ids.length - b.ids.length); // the side river before the great one
}

type Ring = [number, number][];
const inside = (p: [number, number], r: Ring): boolean => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > p[1] !== r[j][1] > p[1] && p[0] < ((r[j][0] - r[i][0]) * (p[1] - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
const areaOfRing = (r: Ring): number => Math.abs(r.reduce((n, [x, y], i) => { const [u, v] = r[(i + 1) % r.length]; return n + x * v - u * y; }, 0)) / 2;
export const largestRing = (rings: Ring[]): Ring | null => rings.reduce<Ring | null>((a, r) => (a && areaOfRing(a) >= areaOfRing(r) ? a : r), null);
/** A point well inside a shape, for its name: of a grid over it, the one farthest from the border. */
export function heartOf(r: Ring, steps = 16): [number, number] {
  const xs = r.map((p) => p[0]), ys = r.map((p) => p[1]), [w, e, so, n] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)], narrow = Math.cos((((so + n) / 2) * Math.PI) / 180);
  let best: [number, number] = [(w + e) / 2, (so + n) / 2], far = -1;
  for (let i = 1; i < steps; i++) for (let j = 1; j < steps; j++) {
    const p: [number, number] = [w + ((e - w) * i) / steps, so + ((n - so) * j) / steps];
    if (!inside(p, r)) continue;
    const d = r.reduce((m, q) => Math.min(m, ((q[0] - p[0]) * narrow) ** 2 + (q[1] - p[1]) ** 2), Infinity);
    if (d > far) { far = d; best = p; }
  }
  return best;
}
/** Do two areas meet? Told by their corners, enough for shapes drawn this coarse. */
export const meet = (a: Ring[], b: Ring[]): boolean => a.some((x) => b.some((y) => x.some((p) => inside(p, y)) || y.some((p) => inside(p, x))));

// --- from record to area --------------------------------------------------------------------------------------------------------

export interface Lookups {
  names: (code: string) => Promise<StateNames | null>;
  ask: (params: [string, string][]) => Promise<any>; // a search on GBIF
  basins: (points: [number, number][]) => Promise<({ id: string; name: string } | null)[]>; // level 6
  town?: (name: string, code: string) => Promise<{ id: string; basin: string } | null>; // of the larger towns, when one alone has the name
  rivers: (code: string) => Promise<Rivers | null>;
  within: (basins: string[], states: string[]) => Promise<string[]>; // those of the basins that lie in the states
}
const MOST_STRETCHES = 80; // a river of more basins says less than its state
const REGION = /country|colony|state|province|region|presidency|kingdom|district|coast|island/;
const LONG = 150; // km: of a small river we know the basin of its mouth alone
const MOST_BASINS = 3; // a place on the edge of more is no basin
const placeKey = (p: NoPoint) => [p.code, foldState(p.state), p.words].join("|");

/** The places to look up at GBIF, the one with most records first: one question each. */
export function placesOf(list: NoPoint[]): NoPoint[][] {
  const by = new Map<string, NoPoint[]>();
  for (const p of list) { const k = placeKey(p); by.set(k, [...(by.get(k) || []), p]); }
  return [...by.values()].sort((a, b) => b.length - a.length);
}

/** A label that names only the country or a state is no place to look up. */
const SIDE = /\b(north|south|east|west|northern|southern|eastern|western|central|n|s|e|w|sw|se|nw|ne|africa|afrika|nord|sud|ost|est|ouest|of|the)\b/g;
/** "South West Nigeria" and "W.-Kamerun" are a country too. */
const onlyCountry = (words: string, country: string): boolean => { const left = words.replace(SIDE, " ").split(/\s+/).filter(Boolean).join(" "); return !left || left === plain(country) || (countriesIn(left).length === 1 && left.split(" ").length === 1); };
const isPlace = (p: NoPoint, names: StateNames | null, country: string): boolean => Boolean(p.words) && !onlyCountry(p.words, country) && !statesOf(names, p.locality).length;

async function basinArea(points: [number, number][], code: string, how: string, quote: string, look: Lookups, most = MOST_BASINS, named = ""): Promise<Area | null> {
  const hits = (await look.basins(points).catch(() => [])).filter(Boolean) as { id: string; name: string }[];
  const ids = [...new Set(hits.map((h) => h.id))];
  if (!ids.length || ids.length > most || hits.length < points.length / 2) return null;
  const label = named || [...new Set(hits.map((h) => h.name))].join(" or ");
  return { tier: "basin", ids, code, label, how, quote, at: points[0], basins: [...new Set(hits.map((h) => h.name))].join(" or ") };
}

let countryWords: Map<string, string> | null = null;
/** Countries named in a text, in the languages of most labels: {"KAMERUN / NIGERIA"} is CM and NG. */
export function countriesIn(text: string): string[] {
  if (!countryWords) {
    countryWords = new Map([["burma", "MM"], ["birma", "MM"], ["zaire", "CD"], ["ceylon", "LK"], ["siam", "TH"], ["rhodesia", "ZW"], ["dahomey", "BJ"], ["tanganyika", "TZ"], ["turkey", "TR"], ["gold coast", "GH"], ["kamerun", "CM"], ["cameroun", "CM"], ["cameroons", "CM"], ["congo belge", "CD"], ["belgian congo", "CD"], ["ivory coast", "CI"], ["persia", "IR"], ["formosa", "TW"]]);
    for (const lang of ["en", "de", "fr", "es", "pt"]) {
      const say = new Intl.DisplayNames([lang], { type: "region", fallback: "none" });
      for (let a = 65; a < 91; a++) for (let b = 65; b < 91; b++) { const c = String.fromCharCode(a, b), n = plain(say.of(c)); if (n.length > 3 && !/^(Z|X|EU|UN|QO|DD|SU|YU|CS)/.test(c)) countryWords.set(n, countryWords.get(n) || c); }
    }
  }
  const w = plain(text).split(" "), out: string[] = [];
  for (let i = 0; i < w.length; i++) for (let n = 4; n > 0; n--) { const c = i + n <= w.length && countryWords.get(w.slice(i, i + n).join(" ")); if (c) { if (!out.includes(c)) out.push(c); i += n - 1; break; } }
  return out;
}

const NAME = "\\p{Lu}[\\p{L}'’-]*(?:\\s+\\p{Lu}[\\p{L}'’-]*){0,2}";
const BETWEEN = new RegExp(`(?<!\\p{L})(?:[Bb]etween|[Zz]wischen|[Ee]ntre|[Tt]ussen)\\s+(${NAME})\\s+(?:and|und|et|y|e|en|&)\\s+(${NAME})`, "u");
/** "zwischen Calabar und Mamfé": the two places; null without. */
export const twoPlaces = (text: string): [string, string] | null => { const m = s(text).match(BETWEEN); return m ? [m[1], m[2]] : null; };
const UNSURE = /\b(vermutlich|wahrscheinlich|wohl|probably|presumably|perhaps|possibly|probablement|peut etre|probablemente|provavelmente)\b/;
const APART = 250; // km: farther apart, two places say no more than their country
const ON_THE_WAY = 6; // basins

/** The basins on the way between two places of a label; each may lie in the record's country or in another that the label names. */
async function betweenArea(p: NoPoint, code: string, look: Lookups): Promise<Area | null> {
  const two = twoPlaces(p.locality);
  if (!two) return null;
  const codes = [...new Set([code, ...countriesIn(p.locality)])].slice(0, 3), at: [number, number][] = [];
  if (two.some((name) => countriesIn(name).length)) return null; // "the border river between Cameroun and Gabon"
  for (const [i, name] of two.entries()) {
    for (const c of codes) {
      const known = placeOn({ p: name, c });
      if (known?.at && known.sure !== "open") { at.push(known.at); break; }
      const one: NoPoint = { ...p, locality: name, words: plain(name), water: "", code: c, state: c === code ? p.state : "" };
      const doc = await look.ask(placeParams(one)).catch(() => null), a = doc ? agreed(one, doc.results, await look.names(c).catch(() => null)) : null;
      if (a) { at.push(a.points[0]); break; }
    }
    if (at.length <= i) return null;
  }
  if ( km(at[0], at[1]) > APART) return null;
  const steps = Math.max(1, Math.ceil(km(at[0], at[1]) / 8)), way = Array.from({ length: steps + 1 }, (_x, i): [number, number] => [at[0][0] + ((at[1][0] - at[0][0]) * i) / steps, at[0][1] + ((at[1][1] - at[0][1]) * i) / steps]);
  const on = await basinArea(way, code, `The label says ${UNSURE.test(plain(p.locality)) ? "“presumably” " : ""}between these two places. Shaded are the river basins on the way.`, p.locality, look, ON_THE_WAY, `Between ${two[0]} and ${two[1]}`);
  return on && { ...on, at: undefined }; // no one place
}

const MUCH = /\b(river|rio|riv|creek|lake|lac|lago|laguna|province|prov|state|district|county|co|chiefdom|region|department|dept|division|mountains?|mount|mt|islands?|isle|isla|ile|national|park|forest|reserve|basin|drainage|delta|africa|afrika|america|amerika|asia|asien|europe|europa|coast|bay|gulf|sea|ocean|road|route|highway|hwy|bridge|swamp|stream|pond|ponds|market|museum|aquarium|north|south|east|west|northern|southern|eastern|western|upper|lower|central|locality|station|site|expedition|collected|type|valley|plateau|street|university|farm|between|type locality|colony|parish|township|municipio|mun|sheet|feuille|canal|crique|chaung|atoll|islet|kabupaten|kecamatan|camp|beach|falls|harbou?r|port|tributary|affluent|affl|zufluss)\b/;
const POINTS: Record<string, [number, number]> = { n: [0, 1], s: [0, -1], e: [1, 0], w: [-1, 0], ne: [0.7, 0.7], nw: [-0.7, 0.7], se: [0.7, -0.7], sw: [-0.7, -0.7] };
const WAY = "(?:(N|S|E|W|NE|NW|SE|SW|NNE|ENE|ESE|SSE|SSW|WSW|WNW|NNW|[Nn]orth|[Ss]outh|[Ee]ast|[Ww]est|[Nn]orth-?[Ee]ast|[Nn]orth-?[Ww]est|[Ss]outh-?[Ee]ast|[Ss]outh-?[Ww]est|[Nn]ord(?:öst|west)?(?:l(?:ich)?)?|[Ss]üd(?:öst|west)?(?:l(?:ich)?)?|(?:[Öö]st|[Ww]est)l(?:ich)?|SO|NO|O)\\.?)?";
const OFF = new RegExp(`(\\d+(?:[.,]\\d+)?)\\s*(kms?|[Kk]ilom\\p{L}+|mi|mls?|[Mm]iles?)\\.?\\s*${WAY}\\s*(?:of|from|de|von|to|do|da)?\\s+(${NAME})(?:$|\\s+(?:am|an|on|nach|auf|along|bei|at)\\s)`, "u");
const BY = new RegExp(`(?:^|\\s)(?:[Nn]ear|[Nn]r\\.?|[Aa]t|[Bb]ei|[Pp]rès de|[Uu]mgebung von|[Vv]icinity of|[Cc]lose to|[Ee]nv\\. de|[Cc]erca de|[Pp]erto de|[Oo]ut\\p{L}*rts of)\\s+(${NAME})$`, "u"), WHOLLY = new RegExp(`^${NAME}$`, "u");
/** The towns and villages inside a longer label: "Nigeria, 6 miles west of Ughelli, Delta Province" has Ughelli, and how far from it. */
export function townsIn(text: string, names: StateNames | null = null): { name: string; km: number; way: [number, number] | null }[] {
  const out: { name: string; km: number; way: [number, number] | null }[] = [];
  for (const raw of s(text).split(/[,;:()[\]|/]|\s[-–]\s|(?<=\p{L}{4})(?<!\b\p{L}*(?:dl|stl))\.\s(?=\p{Lu}\p{L}{3})/u)) {
    const part = raw.trim().replace(/[.\s]+$/, ""), off = part.match(OFF), name = off ? off[4] : part.match(BY)?.[1] || (WHOLLY.test(part) ? part : "");
    if (!name || name.length < 2 || MUCH.test(plain(name)) || NOWHERE.test(plain(name)) || countriesIn(name).length || statesOf(names, name).length || out.some((x) => x.name === name)) continue;
    const long = (off?.[3] || "").replace(/^([NS]?)O$/, "$1E").toLowerCase().replace(/l(ich)?$/, "").replace(/nord/, "n").replace(/süd/, "s").replace(/(?<!w)[öo]st$/, "e").replace(/north/, "n").replace(/south/, "s").replace(/east/, "e").replace(/west/, "w").replace(/-/g, "");
    const d = off ? Number(off[1].replace(",", ".")) * (/^k/i.test(off[2]) ? 1 : 1.609) : 0;
    if (d <= 100) out.push({ name, km: d, way: POINTS[long.length > 2 ? long.slice(1) : long] || null });
  }
  return out.slice(0, 3);
}

export const townKey = (name: string, code: string) => `${code} ${plain(name)}`;
/** river-towns.json by country and name, other spellings too: the level 6 basin; "" where two towns share the name. */
export function townsOf(doc: any): Map<string, string> {
  const out = new Map<string, string>();
  for (const [name, others, code, id] of doc?.towns || []) for (const k of new Set([name, ...String(others || "").split("|")].filter(Boolean).map((n) => townKey(n, code)))) out.set(k, out.has(k) && out.get(k) !== String(id) ? "" : String(id));
  return out;
}
const BY_TOWN = 15; // km: nearer to a town than this is its basin
/** The basin of the towns that a longer label names. Two that lie apart are no place. `far`: GBIF may be asked for those the table of larger towns lacks. */
async function townArea(p: NoPoint, code: string, names: StateNames | null, own: string[], look: Lookups, far: boolean): Promise<Area | null> {
  const found: { ids: string[]; labels: string[]; name: string; at: [number, number] | null }[] = [];
  for (const q of townsIn(p.locality, names)) {
    if (q.km > BY_TOWN && !q.way) continue;
    const sure = placeOn({ p: q.name, c: code });
    if (sure?.at && sure.sure !== "open") {
      const at: [number, number] = q.way ? [sure.at[0] + (q.way[0] * q.km) / (111.2 * Math.cos((sure.at[1] * Math.PI) / 180)), sure.at[1] + (q.way[1] * q.km) / 111.2] : sure.at, hit = (await look.basins([at]).catch(() => []))[0];
      if (hit) { found.push({ ids: [hit.id], labels: [hit.name], name: q.name, at }); continue; }
    }
    const town = q.km <= BY_TOWN && look.town ? await look.town(q.name, code).catch(() => null) : null;
    if (town && (!own.length || (await look.within([town.id], own).catch(() => [])).length)) { found.push({ ids: [town.id], labels: [town.basin], name: q.name, at: null }); continue; }
    const words = plain(q.name);
    if (!far || words.length < 5 || words === p.words) continue;
    const one: NoPoint = { ...p, locality: q.name, words, water: "" }, doc = await look.ask(placeParams(one)).catch(() => null), a = doc ? agreed(one, doc.results, names) : null;
    if (!a || a.records < 2) continue;
    const at = a.points[0], moved: [number, number] = q.way ? [at[0] + (q.way[0] * q.km) / (111.2 * Math.cos((at[1] * Math.PI) / 180)), at[1] + (q.way[1] * q.km) / 111.2] : at;
    const hits = (await look.basins(q.km && q.way ? [moved] : a.points).catch(() => [])).filter(Boolean) as { id: string; name: string }[], ids = [...new Set(hits.map((h) => h.id))];
    if (ids.length && ids.length <= MOST_BASINS) found.push({ ids, labels: [...new Set(hits.map((h) => h.name))], name: q.name, at: moved });
  }
  if (!found.length) return null;
  const points = found.map((f) => f.at).filter(Boolean) as [number, number][];
  if (points.some((a) => points.some((b) => km(a, b) > 2 * NEAR))) return null;
  const shared = found[0].ids.filter((id) => found.every((f) => f.ids.includes(id))), ids = shared.length ? shared : [...new Set(found.flatMap((f) => f.ids))];
  if (ids.length > MOST_BASINS) return null;
  const labels = shared.length ? shared.map((id) => found[0].labels[found[0].ids.indexOf(id)] || found[0].labels[0]) : found.flatMap((f) => f.labels);
  return { tier: "basin", ids, code, at: points[0], label: [...new Set(labels)].join(" or "), how: `The label names ${[...new Set(found.map((f) => f.name))].join(" and ")}.`, quote: p.locality };
}

const BORDER = /\b(border|grenz[a-z]*|frontier|frontiere|frontera|fronteira)\b/;
/** "border Cameroon to Nigeria": both countries. */
function borderArea(p: NoPoint, country: (code: string) => string): Area | null {
  const two = BORDER.test(plain(p.locality)) ? countriesIn(p.locality) : [];
  return two.length === 2 && (!p.code || two.includes(p.code)) ? { tier: "country", ids: two, code: p.code || two[0], label: two.map(country).join(" and "), how: "The record speaks of the border of these two countries.", quote: p.locality } : null;
}

async function riverArea(p: NoPoint, code: string, states: string[], look: Lookups, country: string): Promise<Area | null> {
  const rivers = await look.rivers(code).catch(() => null);
  if (!rivers) return null;
  for (const { river, ids: all } of riversNamed([p.locality, p.water].join(" ; "), rivers, p.water)) {
    const ids = states.length ? await look.within(all, states).catch(() => []) : all;
    if (!ids.length || ids.length > MOST_STRETCHES) continue;
    const small = rivers.small.get(river) || [], inner = !rivers.on.has(river) && small.length > 0;
    if (inner && (ids.length > 1 || small.some((x) => x.km > LONG || / (Creek|Brook|Run|Branch|Fork|Stream)$/.test(x.name)))) continue; // small rivers of one name: never a choice
    if (!inner && ids.length === 1 && small.some((x) => x.id !== ids[0]) && (!states.length || (await look.within(small.map((x) => x.id), states).catch(() => [])).some((id) => id !== ids[0]))) continue; // nor between a basin's river and a namesake
    if (new Set(ids.map((id) => (rivers.pfaf.get(id) || "").slice(0, 3))).size > 1) continue; // two rivers of one name
    const shown = ids.map((id) => rivers.name.get(id) || "").find((n) => bareRiver(n) === river) || river.replace(/(^| )\S/g, (c) => c.toUpperCase());
    const where = states.length ? p.state : country, quote = p.locality || p.water;
    if (inner) return { tier: "river", ids, code, label: `${small.find((x) => x.id === ids[0])?.name || shown}, ${where}`, how: "The record names this smaller river. Shaded is the basin at its mouth, which is larger than the river's own.", quote };
    return { tier: "river", ids, code, label: `${shown}, ${where}`, how: `The record names this river${states.length ? ` and ${p.state}` : ""}, not where along it.`, quote };
  }
  return null;
}

/** "78 km northwest of Kahama, Malagarasi system": a basin found by the town's name must lie in the river system that the label names too, or the
 *  town is another of the name (GBIF's Kahama drains to Lake Victoria). Told by the first three digits of the Pfafstetter codes. */
async function otherSystem(p: NoPoint, code: string, ids: string[], look: Lookups): Promise<boolean> {
  const rivers = await look.rivers(code).catch(() => null), head = (id: string) => (rivers?.pfaf.get(id) || "").slice(0, 3);
  const said = rivers ? riversNamed([p.locality, p.water].join(" ; "), rivers, p.water).flatMap((r) => r.ids.map(head)).filter(Boolean) : [], here = ids.map(head).filter(Boolean);
  return said.length > 0 && here.length > 0 && !here.some((h) => said.includes(h));
}

/** Fishes whose authors keep the site back: the country, and no question is asked (careful-species.json, "withheld"). */
export const WITHHELD = ["Betta mulyadii", "Betta iaspis"];
/** How much we tell: everything; for threatened and traded species the basin without the village that led to it (owner, 2027-01-01:
 *  "River basin, no village names"); for the withheld the country. */
export type Care = "" | "basin" | "country";

/** The smallest area the record's words bear out; null without even a country. `country`: its name in words. `far`: false leaves out the questions to GBIF. */
export async function areaOf(p: NoPoint, look: Lookups, o: { careful: Care; country: (code: string) => string; far?: boolean }): Promise<Area | null> {
  const a = await closestArea(p, look, o);
  if (!a || o.careful !== "basin") return a;
  return { ...a, at: undefined, label: a.basins || a.label, how: a.tier === "basin" ? "The basin of the place on the label." : a.tier === "river" ? a.how : "", quote: "" };
}
/** The country of a record without one in its country field, when a part of its label is the name of just one: "Cameroon, Bonge". */
function soleCountry(text: string): string {
  const all = [...new Set(text.split(/[,;:()/]/).flatMap((x) => { const c = countriesIn(x); return c.length === 1 && countriesIn(x.trim()).length && plain(x).split(" ").length <= 2 ? c : []; }))];
  return all.length === 1 && countriesIn(text).length === 1 && all[0] !== "GE" && !/\bcongo$/.test(plain(text)) ? all[0] : "";
}

async function closestArea(p: NoPoint, look: Lookups, o: { careful: Care; country: (code: string) => string; far?: boolean }): Promise<Area | null> {
  const on = { p: p.locality, c: p.code, g: Number(p.key) || undefined }, code = countryOf(on);
  const border = o.careful === "country" || p.held ? null : borderArea(p, o.country);
  if (!code) return border;
  // 2027-01-02: "Monterey, USA" under Mexico: the label ends with another country than the record. Which is right is not for us to say
  const last = p.locality.split(/[,;]/), ends = last.length > 1 && code === p.code ? [...new Set(countriesIn(last[last.length - 1].replace(/\bU\.?S\.?A?\.?(?=\W|$)/, "United States")))] : [];
  if (ends.length === 1 && ends[0] !== code && !p.held && o.careful !== "country") return { tier: "country", ids: [code], code, label: o.country(code), how: `The label ends with ${o.country(ends[0])}, the record says ${o.country(code)}. Which is right is not settled, so no closer place is shown.`, quote: o.careful === "basin" ? "" : p.locality };
  const country: Area = { tier: "country", ids: [code], code, label: o.country(code), how: code === p.code ? "The record names only the country." : "The country where the place on the label lies today." };
  if (o.careful === "country") return { ...country, how: "", placed: Boolean(p.words) };
  const known = placeOn(on);
  const sole = p.words.split(" ").length <= 3 && !REGION.test(known?.what || ""); // the table knows words; a long label may speak of more than that place
  if (known && known.sure !== "open" && !p.held && (known.g || sole)) {
    const basin = known.at ? await basinArea([known.at], code, `${known.sure === "likely" ? "Probably" : "Today"} ${known.now}.`, p.locality, look) : null;
    if (basin) return basin;
  }
  const names = await look.names(code).catch(() => null), was = known && known.sure !== "open" && !p.held && known.state ? statesOf(names, known.state) : []; // a former province
  const placed = isPlace(p, names, o.country(code));
  const written = p.held ? null : writtenPoint(p.locality);
  if (written) {
    const basin = await basinArea([written], code, "The label itself gives coordinates.", p.locality, look);
    if (basin && (await look.within(basin.ids, [code]).catch(() => [])).length) return basin;
  }
  let silent = false;
  if (o.far !== false && !p.held) { const way = await betweenArea(p, code, look); if (way) return way; }
  if (!p.held && townsIn(p.locality, names).some((q) => placeOn({ p: q.name, c: code })?.at)) { const town = await townArea(p, code, names, statesOf(names, p.state), look, false); if (town && !(await otherSystem(p, code, town.ids, look))) return town; } // our own table before GBIF: Mamfe
  if (o.far !== false && !p.held && code === p.code && placed) {
    const doc = await look.ask(placeParams(p)).catch(() => { silent = true; return null; }), a = doc ? agreed(p, doc.results, names) : null;
    const basin = a ? await basinArea(a.points, code, `${a.records === 1 ? "Another record" : `${Number(doc.count) > 100 ? "Many" : a.records} other records`} of a place with this name ${a.records === 1 ? "has" : "have"} coordinates there.`, p.locality, look) : null;
    if (basin && !(await otherSystem(p, code, basin.ids, look))) return basin;
  }
  if (was.length) return { tier: "state", ids: was, code, placed, label: `${known!.state}, ${o.country(code)}`, how: `${known!.sure === "likely" ? "Probably" : "Today"} ${known!.now}.`, quote: p.locality };
  const own = statesOf(names, p.state);
  const town = p.held ? null : await townArea(p, code, names, own, look, o.far !== false);
  if (town && !(await otherSystem(p, code, town.ids, look))) return town;
  const river = p.held ? null : await riverArea(p, code, own, look, o.country(code));
  if (river) return river;
  const part = own.length ? "" : [p.locality, ...p.locality.split(/[,;:()/]/)].map((x) => x.trim()).find((x) => plain(x) !== plain(o.country(code)) && !countriesIn(x).some((c) => c !== "GE") && statesOf(names, x).length) || "";
  const ids = own.length ? own : statesOf(names, part);
  if (ids.length && ids.length < Math.max(2, Object.keys(names || {}).length)) {
    const said = own.length ? p.state : part;
    return { tier: "state", ids, code, placed, label: `${said}, ${o.country(code)}`, how: `The record names ${said}.`, quote: p.words && said !== p.locality ? p.locality : "" };
  }
  if (border) return border;
  return { ...country, placed, how: silent ? "GBIF did not answer when we asked for the place on the label; try again later." : p.words && code === p.code && country.how ? "The place on the label could not be found with certainty." : country.how, quote: p.words ? p.locality : "" };
}

export interface AreaGroup { area: Area; records: number; keys: string[]; quotes: string[]; placed?: boolean }
const RANK: Record<Tier, number> = { shore: 0, basin: 0, river: 1, state: 2, country: 3, lake: 4 };

/** Areas with their records, the most exact first. */
export function groupAreas(found: { area: Area | null; list: NoPoint[] }[]): AreaGroup[] {
  const by = new Map<string, AreaGroup>();
  for (const { area, list } of found) {
    if (!area) continue;
    const k = `${area.tier} ${area.ids.join(" ")}`, g = by.get(k) || { area, records: 0, keys: [], quotes: [] };
    g.records += list.length;
    g.placed ||= Boolean(area.placed || area.tier === "basin" || area.tier === "river");
    g.keys.push(...list.map((p) => p.key));
    if (area.quote && !g.quotes.includes(area.quote)) g.quotes.push(area.quote);
    by.set(k, g);
  }
  return [...by.values()].sort((a, b) => RANK[a.area.tier] - RANK[b.area.tier] || b.records - a.records);
}

const FAR_AWAY = 1500; // km
/** Countries that are most likely a slip: one or two records that name no place, in a country far from where all the others are, and those
 *  at least four times as many. They are told, not shaded. `mapped`: records with coordinates by country; `apart`: km between countries. */
export async function strayCountries(groups: AreaGroup[], mapped: Record<string, number>, apart: (a: string[], b: string[]) => Promise<number>): Promise<AreaGroup[]> {
  const out: AreaGroup[] = [];
  const total = groups.reduce((a, g) => a + g.records, 0) + Object.values(mapped).reduce((a, b) => a + b, 0);
  for (const g of groups) {
    // 2027-01-02: a certain place can be far from the animal's home too: discus "from" Durban. A country with a tenth of the records at most, none mapped there
    const there = groups.filter((x) => x.area.code === g.area.code).reduce((a, x) => a + x.records, 0);
    if (g.placed && !mapped[g.area.code] && total >= 30 && there <= total * 0.1) {
      const main = [...new Set([...groups.map((x) => x.area.code), ...Object.keys(mapped)])].filter((c) => (mapped[c] || 0) + groups.filter((x) => x.area.code === c).reduce((a, x) => a + x.records, 0) > total * 0.1);
      if (main.length && (await apart([g.area.code], main).catch(() => 0)) > FAR_AWAY) { out.push(g); continue; }
    }
    if (g.placed || g.records > 2 || (g.area.tier === "country" && g.area.ids.length > 1) || mapped[g.area.code]) continue;
    const rest = groups.filter((x) => x !== g && x.area.code !== g.area.code), n = rest.reduce((a, x) => a + x.records, 0) + Object.values(mapped).reduce((a, b) => a + b, 0);
    if (groups.some((x) => x !== g && x.area.code === g.area.code) || n < 4 * g.records) continue;
    const others = [...new Set([...rest.map((x) => x.area.code), ...Object.keys(mapped)])];
    // a country that is itself as thin a case as this one is no witness
    const sound = others.filter((c) => (mapped[c] || 0) + rest.filter((x) => x.area.code === c).reduce((a, x) => a + x.records, 0) > g.records || rest.some((x) => x.area.code === c && x.placed));
    if (sound.length && (await apart([g.area.code], sound).catch(() => 0)) > FAR_AWAY) out.push(g);
  }
  return out;
}
/** The least distance between two sets of outlines, by their corners. */
export const gap = (a: Ring[], b: Ring[]): number => { let d = Infinity; for (const x of a) for (const p of x) for (const y of b) for (const q of y) d = Math.min(d, km(p, q)); return Number.isFinite(d) ? d : 0; };

// --- in words --------------------------------------------------------------------------------------------------------------------

const many = (n: number, one: string, more = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : more}`;
export const AREAS_NOTE = "Shaded areas are our reading of the words on these records. It was found somewhere inside them, if the label and its name are right; it was not found all over them. They count in no basin and in no number on this site.";
export const WITHHELD_NOTE = "The authors of this species keep its site back, so we show the country only.";
export const CAREFUL_NOTE = "This species is threatened or traded, so we stop at the river basin and do not say which place on a label led to it.";
const WHAT: Record<Tier, string> = { basin: "River basin", river: "River named on the label", state: "State or province", country: "Country only", shore: "Shore", lake: "No closer place than the lake" };

/** The list of areas. `id` of a button is its place in `groups`. */
export function areasHtml(groups: AreaGroup[], esc: (v: any) => string): string {
  return `<ul class="np-list">${groups.map((g, i) => `<li><span class="np-swatch np-${g.area.tier} ${["country", "state", "lake"].includes(g.area.tier) ? "np-open" : `np-n${shadeOf(g.records)}`}" aria-hidden="true"></span><div><button type="button" class="link-btn" data-np-area="${i}">${esc(g.area.label)}</button>
      <span class="muted">${esc(WHAT[g.area.tier])} · ${esc(many(g.records, "record"))}</span>
      ${g.quotes.length || g.area.how ? `<div class="muted-note">${g.quotes.length ? `“${g.quotes.slice(0, 3).map(esc).join("”, “")}”${g.quotes.length > 3 ? ` and ${g.quotes.length - 3} more` : ""}. ` : ""}${g.quotes.length > 1 ? "" : esc(g.area.how)}</div>` : ""}</div></li>`).join("")}</ul>`;
}

/** Records that bear a species' name but are, by what has been published, another fish. By hand, with the source. */
export const OTHER_FISH: Record<string, { c: string[]; find?: RegExp; why: string; source: [string, string] }[]> = {
  "6JS56": [ // Fundulopanchax sjostedti
    { c: ["SL", "LR", "GH", "GN"], why: "Most likely Callopanchax occidentalis or a relative. From 1910 on, this fish of Sierra Leone and Liberia was called sjostedti; H. S. Clausen told the two apart in 1966. The true sjostedti lives from western Nigeria to western Cameroon.",
      source: ["World of Killies reference library", "https://aka.org/!area_Affiliates/wak/Ref_Library/Callopanchax/C.occidentalis.htm"] },
    { c: ["CM"], find: /akonolinga/, why: "Most likely Aphyosemion batesii, which G. A. Boulenger took for sjostedti.", source: ["World of Killies reference library", "https://aka.org/!area_Affiliates/wak/Ref_Library/Fundulopanchax/Fp.sjoestedti.htm"] },
  ],
};
/** Which of those a record falls under; -1 for none. */
export const otherFish = (key: string, p: NoPoint): number => (OTHER_FISH[key] || []).findIndex((x) => x.c.includes(p.code) && (!x.find || x.find.test(plain(p.locality))));
export function otherFishHtml(key: string, list: NoPoint[], country: (code: string) => string, esc: (v: any) => string): string {
  return (OTHER_FISH[key] || []).map((x, i) => {
    const mine = list.filter((p) => otherFish(key, p) === i), where = [...new Set(mine.map((p) => country(p.code)))];
    return mine.length ? `<p class="muted-note">Not shaded: ${esc(many(mine.length, "record"))} from ${esc(where.join(", ").replace(/, ([^,]+)$/, " and $1"))}. ${esc(x.why)} Source: <a href="${esc(x.source[1])}" target="_blank" rel="noopener">${esc(x.source[0])}</a>.</p>` : "";
  }).join("");
}

/** What is told of the stray ones instead of a shade. */
export const strayHtml = (stray: AreaGroup[], esc: (v: any) => string): string => stray.map((g) => `<p class="muted-note">Not shaded: ${esc(many(g.records, "record"))} from ${esc(g.area.label)}${g.quotes.length ? ` (${g.quotes.slice(0, 3).map((q) => `“${esc(q)}”`).join(", ")})` : ""}, ${g.placed ? "far from where nearly all the others are. A kept, sold or released animal, a collection's address or a mistake is as likely as a wild one." : "with no closer place and far from all the others. Probably a mistake in the record."} ${g.keys.filter((k) => /^\d+$/.test(k)).map((k) => `<a href="https://www.gbif.org/occurrence/${k}" target="_blank" rel="noopener">GBIF record ↗</a>`).join(" ")}</p>`).join("");

/** Owner, 2027-01-01: "something like chloropleth shading to reflect more records". The shade is the number of records; how exact an area
 *  is shows in its outline. A country has an outline alone (owner: "a country level highlight doesn't make sense compared with regions"). */
export const SHADES: [number, string, number][] = [[1, "1", 0.1], [2, "2 to 4", 0.22], [5, "5 to 19", 0.38], [20, "20 to 99", 0.54], [100, "100 or more", 0.7]];
export const shadeOf = (n: number): number => SHADES.reduce((at, [from], i) => (n >= from ? i : at), 0);

/** Records per basin for one species on the map: those with dots (rows of species_basins.json: basin, first year, records) and, where a
 *  label names a basin that has dots too, both together, so that a basin has one shade. The second answer: the areas so counted. */
export function basinRecords(rows: [any, any, any, any?][], groups: AreaGroup[]): { records: Map<string, number>; within: Set<AreaGroup> } {
  const records = new Map(rows.filter((r) => Number(r[2]) > 0).map((r) => [String(r[0]), Number(r[2])] as [string, number])), within = new Set<AreaGroup>();
  for (const g of groups) {
    const id = String(g.area.ids[0]);
    if (g.area.tier !== "basin" || g.area.ids.length !== 1 || !records.has(id)) continue;
    records.set(id, records.get(id)! + g.records);
    within.add(g);
  }
  return { records, within };
}

/** "4 more records: 3 from aquariums, 1 without a country." */
export function leftOutLine(list: NoPoint[], homeless: number): string {
  const inCare = list.filter((p) => p.skip === "captive"), captive = inCare.length, words = [...new Set(inCare.map((p) => p.locality).filter(Boolean))].slice(0, 4), fossil = list.filter((p) => p.skip === "fossil").length, kept = list.filter((p) => p.skip === "kept").length;
  const parts = [captive ? `${captive} from an aquarium, a hatchery, a dealer or a collection${words.length ? ` (${words.map((w) => `“${w}”`).join(", ")})` : ""}` : "", fossil ? many(fossil, "fossil") : "", kept ? `${kept} from a Brazilian series of 2019 with killifishes of several continents, most likely kept fish` : "", homeless ? `${homeless} without a country` : ""].filter(Boolean);
  return parts.length ? `Not shown: ${parts.join(", ")}.` : "";
}
