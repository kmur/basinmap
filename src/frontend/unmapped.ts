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

export interface NoPoint { key: string; code: string; state: string; locality: string; words: string; water: string; held: boolean; skip: "" | "captive" | "fossil" }
/** {folded name of a state or province: "key key"} of one country: /state-names/<CC>.json. */
export type StateNames = Record<string, string>;
export type Tier = "basin" | "river" | "state" | "country";
export interface Area { tier: Tier; ids: string[]; code: string; label: string; how: string; quote?: string }

const s = (v: any) => (v === undefined || v === null ? "" : String(v).trim());
const plain = (t: any) => s(t).replace(/ß/g, "ss").replace(/æ/gi, "ae").replace(/œ/gi, "oe").replace(/ø/gi, "o").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const KIND = /\b(state|province|provincia|prefecture|region|regiao|district|department|departamento|departement|dept|dep|depto|oblast|krai|kray|county|estado|territory|governorate|sheng|ken|prov|pref|edo|municipality|autonomous|of|de|del|do|da|du|la|d)\b/g;
/** A state's name without the word for what it is, as data-pipeline/state_names.py folds it. */
export const foldState = (t: any): string => { const p = plain(t); return p.replace(KIND, " ").split(/\s+/).filter(Boolean).join(" ") || p; };
/** The units a name stands for; a former province is the regions it was cut into. */
export const statesOf = (names: StateNames | null | undefined, text: any): string[] => { const hit = names && s(text) ? names[foldState(text)] : ""; return typeof hit === "string" && hit ? hit.split(" ") : []; };

const CAPTIVE = /\baquari(um|a|o|en)\b|\bcaptiv|\bhatcher(y|ies)\b|\bfish farm\b|\bpet (shop|store|trade)\b|\bimported\b|\bzoo\b|\bbred in\b|\bcultured\b/i;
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

/** What a GBIF record says of its place. */
export function noPoint(r: any): NoPoint {
  const locality = ownWords(s(r.locality) || s(r.verbatimLocality)), all = [locality, s(r.habitat), s(r.establishmentMeans)].join(" ");
  const place = locality || s(r.waterBody), words = plain(place);
  return {
    key: s(r.key || r.gbifID), code: s(r.countryCode).replace(/^ZZ$/, ""), state: s(r.stateProvince), locality: place,
    words: words.length < 4 || words.length > 120 || NOWHERE.test(words) || /^\d+$/.test(words) ? "" : words,
    water: s(r.waterBody), held: Boolean(s(r.informationWithheld) || s(r.dataGeneralizations)),
    skip: s(r.basisOfRecord) === "FOSSIL_SPECIMEN" ? "fossil" : s(r.basisOfRecord) === "LIVING_SPECIMEN" || CAPTIVE.test(all) ? "captive" : "",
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
const WATER = /\b(river|rivers|rio|ribeirao|riacho|riviere|creek|stream|streams|arroyo|quebrada|igarape|corrego|brook|branch|fork|canal|drainage|basin|bassin|cuenca|bacia|system|sistema|tributary|affluent|affl|sungai|sungei|fluss|bach|river s|lagoon)\b/;

/** Where the records of the same place name lie, when they agree; null when they do not, or there are none.
 *  `words` must stand in the other record's text whole. A river's name alone is a long line and needs more points to count. */
export function agreed(p: NoPoint, hits: any[], names?: StateNames | null): { points: [number, number][]; records: number } | null {
  if (!p.words || !p.code) return null;
  const own = statesOf(names, p.state), water = WATER.test(p.words) && p.words.split(" ").length <= 4;
  const all: [number, number][] = [];
  for (const h of hits || []) {
    if (s(h.key) === p.key || s(h.countryCode) !== p.code || withoutPoint(h) || Number(h.coordinateUncertaintyInMeters) > ROUGH) continue;
    if (!` ${plain(h.locality)} ${plain(h.verbatimLocality)} ${plain(h.waterBody)} `.includes(` ${p.words} `)) continue;
    const there = [...statesOf(names, h.stateProvince), ...statesOf(names, h.gadm?.level1?.name)];
    if (own.length && there.length && !there.some((x) => own.includes(x))) continue; // a namesake in another state
    if (own.length && !there.length && water) continue;
    all.push([Number(h.decimalLongitude), Number(h.decimalLatitude)]);
  }
  if (!all.length) return null;
  const at: [number, number] = [middle(all.map((x) => x[0])), middle(all.map((x) => x[1]))];
  const near = all.filter((x) => km(x, at) <= NEAR);
  if (near.length < MOST * all.length) return null;
  const points = [...new Map(near.map((x) => [`${x[0].toFixed(2)} ${x[1].toFixed(2)}`, x])).values()];
  if (water && (points.length < 3 || !own.length)) return null;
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
/** Do two areas meet? Told by their corners, enough for shapes drawn this coarse. */
export const meet = (a: Ring[], b: Ring[]): boolean => a.some((x) => b.some((y) => x.some((p) => inside(p, y)) || y.some((p) => inside(p, x))));

// --- from record to area --------------------------------------------------------------------------------------------------------

export interface Lookups {
  names: (code: string) => Promise<StateNames | null>;
  ask: (params: [string, string][]) => Promise<any>; // a search on GBIF
  basins: (points: [number, number][]) => Promise<({ id: string; name: string } | null)[]>; // level 6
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
const isPlace = (p: NoPoint, names: StateNames | null, country: string): boolean => Boolean(p.words) && p.words !== plain(country) && !statesOf(names, p.locality).length;

async function basinArea(points: [number, number][], code: string, how: string, quote: string, look: Lookups): Promise<Area | null> {
  const hits = (await look.basins(points).catch(() => [])).filter(Boolean) as { id: string; name: string }[];
  const ids = [...new Set(hits.map((h) => h.id))];
  if (!ids.length || ids.length > MOST_BASINS || hits.length < points.length / 2) return null;
  const label = [...new Set(hits.map((h) => h.name))].join(" or ");
  return { tier: "basin", ids, code, label, how, quote };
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

/** The smallest area the record's words bear out; null without even a country. `careful`: stop at the country.
 *  `country`: its name in words. `far`: false leaves out the question to GBIF. */
export async function areaOf(p: NoPoint, look: Lookups, o: { careful: boolean; country: (code: string) => string; far?: boolean }): Promise<Area | null> {
  const on = { p: p.locality, c: p.code, g: Number(p.key) || undefined }, code = countryOf(on);
  if (!code) return null;
  const country: Area = { tier: "country", ids: [code], code, label: o.country(code), how: code === p.code ? "The record names only the country." : "The country where the place on the label lies today." };
  if (o.careful) return { ...country, how: "" };
  const known = placeOn(on);
  const sole = p.words.split(" ").length <= 3 && !REGION.test(known?.what || ""); // the table knows words; a long label may speak of more than that place
  if (known && known.sure !== "open" && !p.held && (known.g || sole)) {
    const basin = known.at ? await basinArea([known.at], code, `${known.sure === "likely" ? "Probably" : "Today"} ${known.now}.`, p.locality, look) : null;
    if (basin) return basin;
  }
  const names = await look.names(code).catch(() => null);
  const written = p.held ? null : writtenPoint(p.locality);
  if (written) {
    const basin = await basinArea([written], code, "The label itself gives coordinates.", p.locality, look);
    if (basin && (await look.within(basin.ids, [code]).catch(() => [])).length) return basin;
  }
  let silent = false;
  if (o.far !== false && !p.held && code === p.code && isPlace(p, names, o.country(code))) {
    const doc = await look.ask(placeParams(p)).catch(() => { silent = true; return null; }), a = doc ? agreed(p, doc.results, names) : null;
    const basin = a ? await basinArea(a.points, code, `${a.records === 1 ? "Another record" : `${Number(doc.count) > 100 ? "Many" : a.records} other records`} of a place with this name ${a.records === 1 ? "has" : "have"} coordinates there.`, p.locality, look) : null;
    if (basin) return basin;
  }
  const own = statesOf(names, p.state);
  const river = p.held ? null : await riverArea(p, code, own, look, o.country(code));
  if (river) return river;
  const ids = own.length ? own : statesOf(names, p.locality);
  if (ids.length && ids.length < Math.max(2, Object.keys(names || {}).length)) {
    const said = own.length ? p.state : p.locality;
    return { tier: "state", ids, code, label: `${said}, ${o.country(code)}`, how: `The record names ${said}.`, quote: p.words && own.length ? p.locality : "" };
  }
  return { ...country, how: silent ? "GBIF did not answer when we asked for the place on the label; try again later." : p.words && code === p.code && country.how ? "The place on the label could not be found with certainty." : country.how, quote: p.words ? p.locality : "" };
}

export interface AreaGroup { area: Area; records: number; keys: string[]; quotes: string[] }
const RANK: Record<Tier, number> = { basin: 0, river: 1, state: 2, country: 3 };

/** Areas with their records, the most exact first. */
export function groupAreas(found: { area: Area | null; list: NoPoint[] }[]): AreaGroup[] {
  const by = new Map<string, AreaGroup>();
  for (const { area, list } of found) {
    if (!area) continue;
    const k = `${area.tier} ${area.ids.join(" ")}`, g = by.get(k) || { area, records: 0, keys: [], quotes: [] };
    g.records += list.length;
    g.keys.push(...list.map((p) => p.key));
    if (area.quote && !g.quotes.includes(area.quote)) g.quotes.push(area.quote);
    by.set(k, g);
  }
  return [...by.values()].sort((a, b) => RANK[a.area.tier] - RANK[b.area.tier] || b.records - a.records);
}

// --- in words --------------------------------------------------------------------------------------------------------------------

const many = (n: number, one: string, more = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : more}`;
export const AREAS_NOTE = "Shaded areas are our reading of the words on these records. The fish was found somewhere inside them, if the label and its name are right; it was not found all over them. They count in no basin and in no number on this site.";
export const CAREFUL_NOTE = "This species is threatened or traded, so we show the country and do not work out a closer place.";
const WHAT: Record<Tier, string> = { basin: "River basin", river: "River named on the label", state: "State or province", country: "Country only" };

/** The list of areas. `id` of a button is its place in `groups`. */
export function areasHtml(groups: AreaGroup[], esc: (v: any) => string): string {
  return `<ul class="np-list">${groups.map((g, i) => `<li><span class="np-swatch np-${g.area.tier}" aria-hidden="true"></span><div><button type="button" class="link-btn" data-np-area="${i}">${esc(g.area.label)}</button>
      <span class="muted">${esc(WHAT[g.area.tier])} · ${esc(many(g.records, "record"))}</span>
      ${g.quotes.length || g.area.how ? `<div class="muted-note">${g.quotes.length ? `“${g.quotes.slice(0, 3).map(esc).join("”, “")}”${g.quotes.length > 3 ? ` and ${g.quotes.length - 3} more` : ""}. ` : ""}${g.quotes.length > 1 ? "" : esc(g.area.how)}</div>` : ""}</div></li>`).join("")}</ul>`;
}

/** "4 more records: 3 from aquariums, 1 without a country." */
export function leftOutLine(list: NoPoint[], homeless: number): string {
  const captive = list.filter((p) => p.skip === "captive").length, fossil = list.filter((p) => p.skip === "fossil").length;
  const parts = [captive ? `${captive} from an aquarium or a hatchery` : "", fossil ? many(fossil, "fossil") : "", homeless ? `${homeless} without a country` : ""].filter(Boolean);
  return parts.length ? `Not shown: ${parts.join(", ")}.` : "";
}
