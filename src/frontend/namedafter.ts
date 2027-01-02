// 2026-12-31 (Ken): from a genus or a species to the river, lake, town, region or country it is named after, and from those
// pages back to the fishes. Rows: named-after.json, made by data-pipeline/named_after.py from a table in which every line was
// read in the source it gives. The river pages tell the former names themselves (formernames.ts), so those are left out there.
// Unit-tested in tests/namedafter.test.mts.
import { otherAnimal } from "./animals.ts";
import { fetchWithin } from "./fetchwithin.ts";

/** the place, its kind, a country to add in words, its page, countries and states, basin, a river's name in our names, first digits of its parts */
export type NamedPlace = [string, string, string, string, string[], string, string?, string[]?];
/** name, key, map, place, source, what the place is called today */
export type NamedFish = [string, string, string, number, number, string?, string?];
export interface NamedAfter { sources: string[]; places: NamedPlace[]; fish: NamedFish[] }

type Esc = (s: any) => string;
let doc: Promise<NamedAfter | null> | null = null;
/** The file, read once a page; null where it cannot be read, and the next call tries again. */
export function readNamedAfter(): Promise<NamedAfter | null> {
  return (doc ??= fetchWithin("/named-after.json").then((r) => (r.ok ? r.json() : null)).then((d: any): NamedAfter | null => (d && Array.isArray(d.fish) && Array.isArray(d.places) ? d : null)).catch((): null => null).then((d) => { if (!d) doc = null; return d; }));
}

const bare = (place: string) => place.replace(/,$/, "");
const source = (url: string, esc: Esc) => `<span class="rv-former-src">(<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${/etyfish/.test(url) ? "ETYFish" : /wikipedia/.test(url) ? "Wikipedia" : "source"}</a>)</span>`;
export const fishUrl = ([name, key, map]: NamedFish) => (key ? `/?dataset=${encodeURIComponent(map)}&report=species&species=${encodeURIComponent(key)}` : `/genus?name=${encodeURIComponent(name)}`);

/** "Named after the Louessé River in Congo - Brazzaville", for a species by its key or a genus by its name; "" where we do not know. */
export function namedAfterHtml(doc: NamedAfter | null, who: string, country: (code: string) => string, esc: Esc): string {
  const f = doc?.fish.find((x) => (x[1] ? x[1] === who : x[0] === who));
  if (!doc || !f) return "";
  const [place, , code, url] = doc.places[f[3]];
  const where = code ? ` in <a href="/place?in=${esc(code)}">${esc(country(code))}</a>` : "";
  return `Named after <a href="${esc(url)}">${esc(bare(place))}</a>${where ? `${place.endsWith(",") ? "," : ""}${where}` : ""}.${f[5] ? ` ${esc(f[5])}` : ""}${f[6] ? ` ${esc(f[6])}` : ""} ${source(doc.sources[f[4]], esc)}`;
}

/** The fishes by the place they are named after, places with the most fishes first. */
function byPlace(doc: NamedAfter, fits: (p: NamedPlace, f: NamedFish) => boolean): [string, NamedFish[], NamedPlace][] {
  const out = new Map<string, [string, NamedFish[], NamedPlace]>();
  for (const f of doc.fish) {
    const p = doc.places[f[3]];
    if (!fits(p, f)) continue;
    const name = bare(p[0]);
    if (!out.has(name)) out.set(name, [name, [], p]);
    out.get(name)![1].push(f);
  }
  return [...out.values()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
}
const fishes = (list: NamedFish[], esc: Esc) => list.map((f) => `<a href="${esc(fishUrl(f))}"><em>${esc(f[0])}</em></a>`).join(", ");

/** On a river's page: the fishes named after this river, or after a lake, a town or a side river in this basin. */
export function namedHereHtml(doc: NamedAfter | null, id: string, pfaf: string, name: string, esc: Esc): string {
  if (!doc) return "";
  const river = (p: NamedPlace) => Boolean(p[6] && p[7]?.some((a) => pfaf.startsWith(a)) && new RegExp(`^((Upper|Middle|Lower|North|South|East|West) )*${p[6].replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?!\\p{L})(?! at its)`, "iu").test(name));
  const rows = byPlace(doc, (p, f) => !f[5] && (p[5] === id || river(p)));
  return rows.length ? `<div class="rv-former"><p>${rows.every(([, list]) => list.every((f) => !otherAnimal(f[2]))) ? "Fishes" : "Animals"} named after places here:</p><ul>${rows.map(([place, list]) => `<li>after ${esc(place)}: ${fishes(list, esc)}</li>`).join("")}</ul></div>` : "";
}

/** On a country's or a state's page: the fishes named after it, then those named after a place in it. */
export function namedInHtml(doc: NamedAfter | null, codes: string[], where: string, esc: Esc): string {
  if (!doc) return "";
  // a county or a hill range that leads to its state's page is a place in the state, not the state: its words must name it
  const fold = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase(), name = fold(where.split(",")[0]).replace(/^the (state|province|department) of |^the /, "").replace(/ (state|province|department|departament|islands)$/, "");
  const itself = (p: NamedPlace) => p[1] === "country" || (p[1] === "region" && fold(p[0]).includes(name) && p[4].some((c) => c.includes("-") && codes.includes(c)));
  const own = byPlace(doc, (p) => p[4].some((c) => codes.includes(c)) && itself(p)), other = byPlace(doc, (p) => p[4].some((c) => codes.includes(c)) && !itself(p));
  if (!own.length && !other.length) return "";
  const list = `<ul class="bag-places gn-cols">${other.map(([place, fish, p]) => `<li>after <a href="${esc(p[3])}">${esc(place)}</a>: ${fishes(fish, esc)}</li>`).join("")}</ul>`;
  return `<section class="rv-sec" id="named"><h2>Fishes named after ${codes.length > 1 ? "these places" : "this place"}</h2><p class="rv-sub">As far as we have read where the names come from: there are more. Each fish’s own page gives the source.</p>
    ${own.map(([place, fish]) => `<p>After ${esc(place)}: ${fishes(fish, esc)}.</p>`).join("")}
    ${!other.length ? "" : other.length > 12 ? `<details class="col-more"><summary>${other.length} rivers, lakes, towns and regions in ${esc(where)} with a fish named after them</summary>${list}</details>` : list}</section>`;
}
