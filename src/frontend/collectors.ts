// 2026-12-25: /collector, the people behind the killifish: what a well-known collector's name stands on in GBIF, where, when,
// the type specimens, and the species they named. The records are read ahead of time into collectors.json
// (data-pipeline/killi_collectors.py), because most have no coordinates and so are on no map. ?who=<id> opens one person.
// 2026-12-26: a person with `all` (George Latimer Bates, Dirk Thys van den Audenaerde, William John Ansorge) has every fish they collected, not only killifishes: their page adds
// the groups of fishes, the rivers with their names today, the years in which the museum entered the fish, and their other animals and plants.

import { fetchWithin } from "./fetchwithin.ts";
import { authorHtml, pageUnder, peopleIndex } from "./people.ts";
import { beforeCollections } from "./beforecollections.ts";
import { addWorldNames, nameOfBasin, parseBasinNames } from "./basinnames.ts";
import { askedKind, fillKinds, fishThumb, fishesDrawn, isKind, kindLists, type Card as Drawer, type Drawn } from "./drawings.ts";
import { drawnHtml, portraitHtml, worksHtml, type Pictures } from "./personpictures.ts";
import { connectionsHtml, eponymsHtml, firstHtml, type Eponym, type Ties } from "./connections.ts";
import { dotsOf, isOf, placesOf, treeOfRecords, viewOf, type Kin } from "./collectortree.ts";
import { drawTrip, type Trip } from "./expedition.ts";
import { BASEMAPS } from "./explore.ts";
import { countryCell, countryOf, placeNote, placeOn, recounted, usePlaces } from "./labelplaces.ts";
import { origins } from "./origins.ts";
import { bionomiaLink, elsewhere, nationalities, nationality, neighbours, bySurname } from "./neighbours.ts";
import { NAME_TERMS, glossHtml } from "./glossary.ts";
import { coverageHtml, coverageOf, eponymsLine } from "./peoplefacts.ts";
import { lookUp, type Name } from "./killinames.ts";
import { repairsCsv, repairsOf, saveCsv, type Gap, type Repairs } from "./repairs.ts";
import { kindsOn } from "./fishkinds.ts";
import { MUSEUMS } from "./museums.ts";
import { mountTree } from "./treemap.ts";
import { drawStill } from "./stillmap.ts";

export interface Rec { s: string; k?: string; c: string; m: string; y?: number; t?: string; a?: 1; x?: 1; f?: 1; g?: number; n?: string; p?: string; xy?: [number, number]; w?: string[];
  o?: string; b?: string; e?: number; d?: 1; v?: 1; q?: [number, number] } // for `all`: group of fishes, river as written, year the museum entered it, known only as its giver, placed at the village it names; q: the museum’s point, which lies in another country (build_dist.py), so not on the map
export interface Person { id: string; name: string; short: string; years: string; nation?: string[]; given?: 1; bio: string; sources: [string, string][]; see?: [string, string][]; wikidata?: string; bionomia?: 1;
  after: Eponym[]; named: { s: string; by: string; k?: string }[]; records: Rec[];
  all?: 1; trip?: 1; ties?: Ties; kin?: Kin; fam?: Record<string, string>; giver?: 1; note?: string; read?: string; rivers?: [string, string, string][]; also?: { groups: [string, number][]; names: string[] } }
export interface Doc { read: string; datasets: { key: string; title: string; licence: string }[]; people: Person[] }

const plain = (s: any) => String(s ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const isSpecies = (r: Rec) => r.s.includes(" ");

function tally(rows: string[]): [string, number][] {
  const n = new Map<string, number>();
  for (const r of rows) if (r) n.set(r, (n.get(r) || 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

export interface Sum { records: number; species: number; countries: [string, number][]; from: number; to: number; undated: number; types: number; dots: number; aquarium: number; museums: [string, number][]; beside: [string, number][] }

/** One person's records in numbers. Fish kept in an aquarium count as records, not as places. */
export function sumOf(p: Person): Sum {
  const wild = p.records.filter((r) => !r.a);
  const years = p.records.map((r) => r.y || 0).filter(Boolean);
  return { records: p.records.length, species: new Set(p.records.filter(isSpecies).map((r) => r.k || r.s)).size, countries: tally(wild.map(countryOf)),
    from: years.length ? Math.min(...years) : 0, to: years.length ? Math.max(...years) : 0, undated: p.records.length - years.length,
    types: p.records.filter((r) => r.t).length, dots: wild.filter((r) => r.xy).length, aquarium: p.records.length - wild.length,
    museums: tally(p.records.map((r) => r.m)), beside: tally(p.records.flatMap((r) => r.w || [])) };
}

/** The species with their records, most first. */
export function speciesOf(p: Person): { s: string; k?: string; n: number; types: number }[] {
  const m = new Map<string, { s: string; k?: string; n: number; types: number }>();
  for (const r of p.records) {
    if (!isSpecies(r)) continue;
    const e = m.get(r.s) || { s: r.s, k: r.k, n: 0, types: 0 };
    e.n++;
    if (r.t) e.types++;
    m.set(r.s, e);
  }
  return [...m.values()].sort((a, b) => b.n - a.n || a.s.localeCompare(b.s));
}

/** Every year from the first to the last, with its records: of collecting, or in which the museum entered them. */
export function yearsOf(p: Person, of: "y" | "e" = "y"): { y: number; n: number }[] {
  const n = new Map<number, number>();
  for (const r of p.records) if (r[of]) n.set(r[of]!, (n.get(r[of]!) || 0) + 1);
  if (!n.size) return [];
  const from = Math.min(...n.keys()), to = Math.max(...n.keys());
  return Array.from({ length: to - from + 1 }, (_v, i) => ({ y: from + i, n: n.get(from + i) || 0 }));
}

/** The rivers as the labels write them, most records first, with today's name and the river's page. */
export function riversOf(p: Person): { name: string; today: string; basin: string; n: number }[] {
  const n = new Map(tally(p.records.map((r) => r.b || "")));
  return (p.rivers || []).map(([name, today, basin]) => ({ name, today, basin, n: n.get(name) || 0 })).filter((r) => r.n).sort((a, b) => b.n - a.n);
}

/** The groups of fishes, with their records and species; "Other fishes" last. */
export function groupsOf(p: Person): { name: string; n: number; species: number }[] {
  return tally(p.records.map((r) => r.o || "")).map(([name, n]) => ({ name, n, species: new Set(p.records.filter((r) => r.o === name && isSpecies(r)).map((r) => r.s)).size }))
    .sort((a, b) => Number(a.name === "Other fishes") - Number(b.name === "Other fishes"));
}

/** The records with every word typed, in the fish, its kind, place, year, country, museum or number. */
export function matching(rows: Rec[], text: string, country: (code: string) => string, kind: (name: string) => string = () => ""): Rec[] {
  const words = plain(text).split(/\s+/).filter(Boolean);
  if (!words.length) return rows;
  return rows.filter((r) => { const now = placeOn(r), t = plain([r.s, r.p, now?.now, now && country(countryOf(r)), r.y, country(r.c), r.m, r.n, r.t, r.o, r.b, kind(r.s)].join(" ")); return words.every((w) => t.includes(w)); });
}

/** Who found it: the people with records of what was typed, most first. An old fish name is looked up as today's (`names`). */
export function whoFound(people: Person[], text: string, country: (code: string) => string, names: Name[] = []): { p: Person; n: number; q: string }[] {
  const at = (q: string) => people.map((p) => ({ p, n: matching(p.records, q, country).length, q })).filter((x) => x.n);
  if (plain(text).replace(/\s/g, "").length < 3) return [];
  let rows = at(text);
  if (!rows.length) {
    const today = new Map<string, { p: Person; n: number; q: string }>();
    for (const { row } of lookUp(names, text).slice(0, 5)) for (const x of at(row.s)) { const had = today.get(x.p.id); if (!had || had.n < x.n) today.set(x.p.id, x); }
    rows = [...today.values()];
  }
  return rows.sort((a, b) => b.n - a.n || a.p.short.localeCompare(b.p.short));
}

export { placesOf, viewOf };

const esc = (s: any) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" } as any)[c]);
const $ = (id: string): any => document.getElementById(id);
const many = (n: number, one: string, more = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : more}`;
const FIRST = 25;
const MORE = 1000; // rows a press adds: some people have twenty thousand records

function countryName(code: string): string {
  if (!code) return "";
  if (code === "CD" || code === "CG") return code === "CD" ? "DR Congo" : "Republic of the Congo";
  try { return new Intl.DisplayNames(["en"], { type: "region" }).of(code) || code; } catch (_err) { return code; }
}
let map = "dataset=default&amp;"; // killifishes are on the killifish map; for a person with every fish the site finds each one's map
const fish = (s: string, k?: string) => { const n = s ? `<em>${esc(s)}</em>` : "Not identified"; return k ? `<a href="/?${map}report=species&amp;species=${encodeURIComponent(k)}">${n}</a>` : n; };
let kind: (name: string) => string = () => ""; // "armored catfish", set for the person whose page is open
const kindDot = (name: string) => (kind(name) ? `${esc(kind(name))} · ` : "");
const span = (s: Sum) => (s.from ? (s.from === s.to ? String(s.from) : `${s.from} to ${s.to}`) : "");
const folded = (rows: string[], shown: number, what: string) => `<ul class="bag-places">${rows.slice(0, shown).join("")}</ul>${rows.length > shown ? `<details class="col-more"><summary>All ${rows.length} ${what}</summary><ul class="bag-places">${rows.slice(shown).join("")}</ul></details>` : ""}`;

const isNamed = (p: { name: string }, text: string) => plain(text).split(/\s+/).filter(Boolean).every((w) => plain(p.name).split(/[\s.]+/).some((x) => x.startsWith(w)));

const GROUPS: [string, string, string[]][] = [ // address, title, and what the two kinds of page call them
  ["killifishes", "Killifishes and livebearers", ["Killifishes", "Killifishes and livebearers"]], ["cichlids", "Cichlids", ["Cichlids"]], ["catfishes", "Catfishes", ["Catfishes"]], ["characins", "Characins", ["Characins"]],
  ["carps", "Barbs, danios, carps and loaches", ["Barbs and other carps", "Carps and minnows", "Loaches"]], ["rainbowfishes", "Rainbowfishes and silversides", ["Rainbowfishes and silversides"]],
  ["gouramis", "Bettas and gouramis", ["Bettas and gouramis"]], ["snakeheads", "Climbing perches and snakeheads", ["Climbing perches and snakeheads"]], ["elephantfishes", "Elephantfishes and other old lineages", ["Elephantfishes", "Elephantfishes and other old lineages"]],
  ["gobies", "Gobies and sleepers", ["Gobies and sleepers"]], ["eels", "Eels and spiny eels", ["Spiny eels", "Eels and spiny eels"]], ["knifefishes", "Knifefishes", ["Knifefishes"]], ["darters", "Perches and darters", ["Perches and darters"]],
  ["sunfishes", "Sunfishes and black bass", ["Sunfishes and black bass"]], ["salmon", "Salmon, trout and whitefishes", ["Salmon, trout and whitefishes"]],
  ["mussels", "Freshwater mussels", ["Freshwater mussels"]], ["crayfishes", "Crayfishes", ["Crayfishes"]], ["frogs", "Poison frogs", ["Poison frogs"]]];

export interface Front { id: string; name: string; short: string; years: string; nation: string[]; decades: number[]; first?: number | null; records: number; species: number; types: number; countries: string[]; by: [string, number, number][]; gave?: number; trip?: 1 }
export interface NamedFront { id: string; name: string; short: string; years: string; nation: string[]; decades: number[]; first?: number | null; own?: number; species: number; did?: string; by: [string, number][]; drew?: number; face?: Drawer["face"]; where?: string; span?: [string, string] }
export interface Choice { group?: string; decade?: string; nation?: string; role?: string } // as in the address: group=cichlids&decade=1900&nation=DE&role=illustrators
interface Someone { trip?: 1; id: string; name: string; short: string; gave?: number; years: string; url: string; nation: string[]; decades: number[]; first?: number | null; own?: number; caught: number; caughtSpecies: number; named: number; what: string; where: string; did?: string; drew?: number; face?: Drawer["face"]; span?: [string, string] }

/** A card of illustrators.json among those of the authors: no species named, but the groups of fishes drawn. */
export const asIllustrator = (p: Drawer): NamedFront => ({ ...p, species: 0, drew: p.drawings, by: p.groups.map((g) => [g, 0]) });

/** What somebody is here for, each with its own button and address (Ken, 2026-12-27, to find the illustrations sooner). */
const ROLES: [string, string, string][] = [["illustrators", "Illustrators", "Illustrator"], ["collectors", "Field collectors", "Field collector"], ["authors", "Authors of names", "Author of names"], ["others", "Other museum work", "Other work"], ["expeditions", "Expeditions", "Expedition"]];
const role = (p: Pick<Someone, "trip" | "caught" | "drew" | "named">) => (p.trip ? "Expedition" : p.caught ? "Field collector" : p.drew ? "Illustrator" : p.named ? "Author of names" : "Other work");

/** Everybody on every kind of page, or those of one group of animals, decade of work and nationality. */
export function peopleOf(caught: Front[], named: NamedFront[], pick: Choice = {}): Someone[] {
  const kinds = GROUPS.find((g) => g[0] === pick.group)?.[2], sum = (rows: any[], i: number) => rows.filter((r) => !kinds || kinds.includes(r[0])).reduce((a, r) => a + r[i], 0);
  const fits = (p: { nation: string[]; decades: number[] }) => (!pick.decade || p.decades.includes(Number(pick.decade))) && (!pick.nation || p.nation.includes(pick.nation));
  const a = caught.filter(fits).map((p) => ({ ...p, url: `/collector?who=${p.id}`, caught: sum(p.by, 1), caughtSpecies: kinds ? sum(p.by, 2) : p.species, gave: kinds ? 0 : p.gave, named: 0, what: p.types && !kinds ? ` ${many(p.types, "record")} ${p.types === 1 ? "is" : "are"} of type specimens.` : "", where: p.countries.map(countryName).join(", ") }));
  const b = named.filter(fits).map((p) => ({ ...p, url: `/${p.drew ? "illustrators" : "ichthyologists"}?who=${p.id}`, caught: 0, caughtSpecies: 0, named: sum(p.by, 1), what: "", where: p.where || "" }));
  const all: Someone[] = [...a.filter((p) => p.caught), ...b.filter((p) => p.named || !kinds || p.by.some(([name, n]) => !n && kinds.includes(name))).map((p) => (kinds ? { ...p, own: 0 } : p))]; // `own` is not counted by group
  const is = ROLES.find((r) => r[0] === pick.role)?.[2];
  return is ? all.filter((p) => role(p) === is) : all;
}

/** 2027-01-02: an expedition by the name it is shown under, without "The": its key had been that of a surname ("Congo, American Museum"). */
export const byTitle = <T extends { name: string }>(trips: T[]): T[] => { const key = (p: T) => p.name.replace(/^(the|a|an)\s+/i, ""); return [...trips].sort((a, b) => key(a).localeCompare(key(b), "en", { sensitivity: "base" })); };

/** The orders of the directory. By surname unless asked otherwise, never in the order in which the pages were made (Ken, 2026-12-26).
 *  Time is the year of the earliest catch or name we know of; nobody's year is guessed, so who has none comes last. */
export function sorted<T extends Pick<Someone, "short" | "caught" | "caughtSpecies" | "named" | "first" | "own">>(people: T[], by = ""): T[] {
  const how: Record<string, (a: T, b: T) => number> = { dates: (a, b) => (a.first || 9999) - (b.first || 9999),
    records: (a, b) => (b.caught || b.own || 0) - (a.caught || a.own || 0), species: (a, b) => (b.caughtSpecies || b.named) - (a.caughtSpecies || a.named) };
  return Object.hasOwn(how, by) ? bySurname(people).sort(how[by]) : bySurname(people);
}
const ORDERS = [["", "By surname", ""], ["dates", "Through time", "The year is that of the earliest dated catch or name on the person’s page, or of their first work where there is neither. They can have begun earlier."],
  ["records", "Most records", "Records on GBIF that name the person as collector or giver. Who has none is listed last, by surname."], ["species", "Most species", "Species caught for field collectors, species named and still in use for authors. Only animals that basinmap covers are counted: fishes of fresh water, freshwater mussels, crayfishes and poison frogs."]];

const PERIODS: [number, string][] = [[1800, "Before 1800"], [1850, "1800 to 1849"], [1900, "1850 to 1899"], [1950, "1900 to 1949"], [2000, "1950 to 1999"], [9999, "2000 and later"]];
/** The cards through time, in parts of a century. */
export function periods<T extends { first?: number | null }>(people: T[]): [string, T[]][] {
  const of = (p: T) => (p.first ? PERIODS.find(([before]) => p.first! < before)![1] : "Dates not known");
  return [...PERIODS.map(([, title]) => title), "Dates not known"].map((title) => [title, people.filter((p) => of(p) === title)] as [string, T[]]).filter(([, rows]) => rows.length);
}

/** What each of the lists offers, with how many people fit it together with the other two choices. */
export function choices(caught: Front[], named: NamedFront[], pick: Choice): Record<keyof Choice, { id: string; title: string; n: number }[]> {
  const all = [...caught, ...named], count = (id: string, title: string, of: keyof Choice) => ({ id, title, n: peopleOf(caught, named, { ...pick, [of]: id }).length });
  const some = (of: keyof Choice, rows: { id: string; title: string; n: number }[]) => rows.filter((r) => r.n || r.id === pick[of]);
  return { role: some("role", ROLES.map(([id, title]) => count(id, title, "role"))), group: some("group", GROUPS.map(([id, title]) => count(id, title, "group")).sort((x, y) => x.title.localeCompare(y.title))),
    decade: some("decade", [...new Set(all.flatMap((p) => p.decades))].sort((x, y) => x - y).map((d) => count(String(d), `${d}s`, "decade"))),
    nation: some("nation", [...new Set(all.flatMap((p) => p.nation))].map((c) => count(c, nationality(c), "nation")).sort((x, y) => x.title.localeCompare(y.title))) };
}

/** "1930s, 1950s to 1970s": decades without a gap are drawn together. */
export function decadesText(decades: number[]): string {
  const runs: number[][] = [];
  for (const d of decades) if (runs.length && d - runs[runs.length - 1][1] === 10) runs[runs.length - 1][1] = d; else runs.push([d, d]);
  return runs.map(([from, to]) => (from === to ? `${from}s` : `${from}s to ${to}s`)).join(", ");
}

function cards(people: Someone[], dated = false): string {
  return `<div class="col-cards">${people.map((p) => `<a class="rv-panel col-card" href="${esc(p.url)}">${p.face ? `<img${p.face[2] > p.face[1] * 1.45 ? ' class="tall"' : ""} src="${esc(p.face[0])}" width="${p.face[1]}" height="${p.face[2]}" loading="lazy" alt="" />` : ""}<p class="col-role">${dated && p.first ? `<b>${p.first}</b> ` : ""}${role(p)}</p><h3>${esc(p.name)}</h3><p class="rv-care">${esc([nationalities(p.nation), p.years].filter(Boolean).join(", ") || "Nationality and years not known to us")}</p><p>${p.caught ? `${many(p.caught, "record")}, ${many(p.caughtSpecies, "species", "species")}.${p.what}${p.gave ? ` ${p.gave === p.caught ? "All" : p.gave.toLocaleString("en-US")} name ${esc(p.short)} only as giver.` : ""}`
    : p.drew ? esc(p.did) : p.named ? `Named: ${many(p.named, "species", "species")} still in use.` : esc(p.did || "Looked after a museum’s fishes.")}${p.own ? ` ${many(p.own, "record")} ${p.own === 1 ? "names" : "name"} ${esc(p.short)} as collector.` : ""}</p>${p.where || p.decades.length ? `<p class="rv-care">${esc([p.where, p.span ? [...new Set(p.span)].join(" to ") : decadesText(p.decades), p.drew ? many(p.drew, "drawing") : ""].filter(Boolean).join(" · "))}</p>` : ""}</a>`).join("")}</div>`;
}

/** The front page: a search over every record, three lists to choose from, and a card for each person who fits. */
function drawAll(caught: Front[], drawers: Drawer[], authors: NamedFront[], pick: Choice): void {
  const named = [...authors, ...drawers.map(asIllustrator)], KEYS: (keyof Choice)[] = ["role", "group", "decade", "nation"];
  const LISTS: [keyof Choice, string, string][] = [["group", "Group of animals", "All groups"], ["decade", "Decade of work", "All decades"], ["nation", "Nationality", "All nationalities"]];
  $("col-out").innerHTML = `<div class="col-order" id="col-roles" role="group" aria-label="Who to show"></div><div class="col-lists">${LISTS.map(([id, title]) => `<label>${title}<select id="col-by-${id}"></select></label>`).join("")}<button type="button" class="link-btn" id="col-none" hidden>Show everybody</button></div>
    <div class="col-find" role="search"><input id="col-who" type="search" autocomplete="off" spellcheck="false" placeholder="Person, fish or place: gardneri, Peru" aria-label="Find a person, a fish or a place" /></div>
    <div id="col-hits" aria-live="polite"></div>${beforeCollections(window.location.hash === "#before")}<div class="col-order" id="col-sort" role="group" aria-label="Order of the directory">${ORDERS.map(([id, title]) => `<button type="button" data-sort="${id}">${title}</button>`).join("")}</div><div id="col-everyone"></div>`;
  if (window.location.hash === "#before") $("before").scrollIntoView();
  const wanted = new URLSearchParams(window.location.search).get("sort") || "";
  let order = ORDERS.some(([id]) => id === wanted) ? wanted : "";
  const part = (title: string, rows: Someone[]) => (rows.length ? `<section class="rv-sec"><h2>${title}</h2>${cards(rows, order === "dates")}</section>` : "");
  const heading = [$("col-title").textContent, $("col-lead").textContent];
  const fill = () => {
    const offer = choices(caught, named, pick), shown = sorted(peopleOf(caught, named, pick), order), group = GROUPS.find((g) => g[0] === pick.group), any = KEYS.some((id) => pick[id]);
    $("col-roles").innerHTML = [{ id: "", title: "Everybody", n: peopleOf(caught, named, { ...pick, role: "" }).length }, ...offer.role].map((o) => `<button type="button" data-role="${o.id}" aria-pressed="${(pick.role || "") === o.id}">${o.title}${o.n ? ` (${o.n})` : ""}</button>`).join("");
    for (const [id, , all] of LISTS) {
      $(`col-by-${id}`).innerHTML = `<option value="">${all}</option>${offer[id].map((o) => `<option value="${esc(o.id)}">${esc(o.title)} (${o.n})</option>`).join("")}`;
      $(`col-by-${id}`).value = pick[id] || "";
    }
    $("col-none").hidden = !any;
    $("col-title").textContent = pick.role === "illustrators" ? "Illustrators of fishes and frogs" : heading[0];
    $("col-lead").textContent = pick.role === "illustrators" ? "They drew the fishes of rivers and lakes, and a few poison frogs, on expeditions and for the first books. Choose a person, or look through the drawings by species." : heading[1];
    $("before").hidden = $("col-sort").hidden = pick.role === "illustrators"; // the pictures sooner
    const what = group ? esc(group[1].toLowerCase()) : "";
    const trips = pick.role === "expeditions" && !order ? byTitle(shown.filter((p) => p.trip)) : sorted(shown.filter((p) => p.trip), pick.role === "expeditions" ? order : "dates"), people = shown.filter((p) => !p.trip), kind = ROLES.find((r) => r[0] === pick.role)?.[1] || "Collectors, authors and illustrators", title = what ? `${kind} of ${what}` : kind;
    $("col-sort").querySelectorAll("button").forEach((b: any) => { b.setAttribute("aria-pressed", String(b.dataset.sort === order)); if (!b.dataset.sort) b.textContent = pick.role === "expeditions" ? "By name" : ORDERS[0][1]; });
    // 2027-01-02: counted are the kinds that are shown: "6 expeditions", not "0 people and 6 expeditions"
    const roles = !pick.role && offer.role.length > 1 ? " Each is listed once, under the work we have most about; many did more than one kind." : "";
    const counted = [people.length || !trips.length ? many(people.length, "person", "people") : "", trips.length ? many(trips.length, "expedition") : ""].filter(Boolean).join(" and ");
    const told = pick.role === "expeditions" ? { dates: "The year is the first in which the expedition collected.", records: "Records on GBIF from the expedition.", species: "Species among its records. Only animals that basinmap covers are counted." }[order] || "" : ORDERS.find(([id]) => id === order)![2];
    $("col-everyone").innerHTML = `<p class="rv-care" aria-live="polite">${counted}.${roles} ${told}${pick.decade ? " A decade counts if somebody collected or named fishes in it." : ""}${pick.nation ? " Nationalities are from published sources; nobody without one is listed here." : ""}</p>${part("Expeditions", trips)}${order === "dates" ? periods(people).map(([when, rows]) => part(when, rows)).join("") : part(title, people)}${pick.role === "illustrators" ? `<section class="rv-sec" id="drawn"><h2>Species with drawings</h2><div class="col-order" id="col-where" role="group" aria-label="Where they were drawn"></div>${kindLists}<div class="col-find"><input id="col-fish" type="search" autocomplete="off" spellcheck="false" placeholder="A species or an illustrator" aria-label="Find a fish with drawings" /></div><p class="rv-care" id="col-fish-n" aria-live="polite"></p><div class="ills-small" id="col-fishes"></div><button type="button" class="btn" id="col-fish-all" hidden></button></section>` : ""}`;
    if (pick.role === "illustrators") fishes(drawers.filter((p) => shown.some((o) => o.drew && o.id === p.id)), group?.[2] || null);
  };
  const kin = askedKind(), kinOf = (f: Drawer["fishes"][number]): Drawn => ({ s: f[0], f: f[7] });
  let region = "";
  const fishes = (everyone: Drawer[], kinds: string[] | null) => { // a picture of every fish drawn, by its name
    const q = $("col-fish"), all = $("col-fish-all"), places = [...new Set(everyone.map((p) => p.where))].sort();
    if (!places.includes(region)) region = "";
    const show = (whole = false) => {
      const people = everyone.filter((p) => !region || p.where === region);
      $("col-where").innerHTML = ["", ...places].map((w) => `<button type="button" data-where="${esc(w)}" aria-pressed="${w === region}">${esc(w || "Everywhere")}</button>`).join("");
      fillKinds($, fishesDrawn(people, kinds).map((r) => [kinOf(r.f)]), kin);
      const rows = fishesDrawn(people, kinds, q.value).filter((r) => isKind(kinOf(r.f), kin)), cut = !whole && rows.length > 24;
      $("col-fish-n").textContent = rows.length ? `${many(new Set(rows.map((r) => r.f[0])).size, "species", "species")}, by today’s name${cut ? ", the first 24 pictures shown" : ""}.${rows.length > new Set(rows.map((r) => r.f[0])).size ? " A species drawn by two illustrators has a picture from each." : ""} A drawing is not counted as a record.` : "No drawing fits all of this.";
      $("col-fishes").innerHTML = (cut ? rows.slice(0, 24) : rows).map(fishThumb).join("");
      all.hidden = !cut;
      all.textContent = `Show all ${rows.length} pictures`;
    };
    q.addEventListener("input", () => show());
    $("col-where").addEventListener("click", (e: any) => { const b = e.target.closest("button"); if (b) { region = b.dataset.where; show(); $("col-where").querySelector('[aria-pressed="true"]')?.focus(); } });
    for (const list of ["family", "genus"] as const) $(`kin-${list}`).addEventListener("change", (e: any) => { kin[list] = e.target.value; show(); });
    all.addEventListener("click", () => show(true));
    show();
  };
  const go = () => {
    const url = new URL(window.location.href);
    for (const id of KEYS) if (pick[id]) url.searchParams.set(id, pick[id]!); else url.searchParams.delete(id);
    if (order) url.searchParams.set("sort", order); else url.searchParams.delete("sort");
    window.history.replaceState(null, "", url);
    fill();
  };
  $("col-sort").querySelectorAll("button").forEach((b: any) => b.addEventListener("click", () => { order = b.dataset.sort; go(); }));
  for (const [id] of LISTS) $(`col-by-${id}`).addEventListener("change", (e: any) => { pick = { ...pick, [id]: e.target.value }; go(); });
  $("col-roles").addEventListener("click", (e: any) => { const b = e.target.closest("button"); if (b) { pick = { ...pick, role: b.dataset.role }; go(); $("col-roles").querySelector('[aria-pressed="true"]')?.focus(); } });
  $("col-none").addEventListener("click", () => { pick = {}; go(); });
  const offered = choices(caught, named, {});
  for (const id of KEYS) if (!offered[id].some((o) => o.id === pick[id])) delete pick[id]; // an address with something we do not have
  fill();
  const q = $("col-who"), everybody = sorted(peopleOf(caught, named));
  let doc: Doc | null = null, names: Name[] = [], asked = false;
  const look = () => {
    const t = q.value.trim(), url = new URL(window.location.href);
    if (t) url.searchParams.set("q", t); else url.searchParams.delete("q");
    window.history.replaceState(null, "", url);
    const people = t ? everybody.filter((p) => isNamed(p, t)) : [], short = plain(t).length < 3 && !people.length;
    $("col-everyone").hidden = $("col-roles").hidden = Boolean(t) && !short;
    $("col-sort").hidden = $("col-everyone").hidden || pick.role === "illustrators";
    if (!t || short || people.length) { $("col-hits").innerHTML = people.length ? cards(people) : ""; return; }
    if (!doc) { // everybody's records, read when somebody first looks for a fish or a place
      $("col-hits").innerHTML = `<p class="rv-loading">Reading the records…</p>`;
      if (!asked) { asked = true; Promise.all([read("collectors"), read("killi-names")]).then(([d, n]) => { doc = d; names = n.species || []; look(); }).catch(() => { asked = false; $("col-hits").innerHTML = `<p class="banner">The records could not be read just now. Please try again in a moment.</p>`; }); }
      return;
    }
    const hits = whoFound(doc.people, t, countryName, names);
    $("col-hits").innerHTML = hits.length
      ? `<p class="rv-care">${hits[0].q === t ? "" : `Looked up under today’s name. `}${hits.length === 1 ? "One of these collectors has" : `${hits.length} of these collectors have`} records of it.</p><ul class="bag-places col-hits">${hits.map((h) => `<li><a href="/collector?who=${esc(h.p.id)}&amp;q=${encodeURIComponent(h.q)}">${esc(h.p.name)}</a> <span class="rv-care">${many(h.n, "record")}${hits[0].q === t ? "" : ` of <em>${esc(h.q)}</em>`}</span></li>`).join("")}</ul>`
      : `<p class="rv-panel">None of these ${doc.people.length} collectors has a record with all of these words.</p>`;
  };
  q.value = new URLSearchParams(window.location.search).get("q") || "";
  q.addEventListener("input", look);
  if (q.value) look();
}

function yearChart(p: Person, of: "y" | "e" = "y"): string {
  const rows = yearsOf(p, of);
  if (rows.length < 2) return "";
  const W = 420, H = 150, top = Math.max(...rows.map((r) => r.n)), step = (W - 20) / rows.length;
  const bars = rows.map((r, i) => (r.n ? `<rect x="${(10 + i * step + step * 0.12).toFixed(1)}" y="${(H - 24 - (r.n / top) * 100).toFixed(1)}" width="${(step * 0.76).toFixed(1)}" height="${((r.n / top) * 100).toFixed(1)}" rx="1.5" fill="#0f766e"><title>${r.y}: ${many(r.n, "record")}</title></rect>` : "")).join("");
  const best = rows.reduce((a, b) => (b.n > a.n ? b : a)), bx = 10 + (best.y - rows[0].y + 0.5) * step;
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Records by year, ${rows[0].y} to ${rows[rows.length - 1].y}; most in ${best.y}, ${best.n}">${bars}<line x1="10" x2="${W - 10}" y1="${H - 24}" y2="${H - 24}" stroke="#94a3b8"/>
    <text x="${Math.max(48, Math.min(W - 48, bx)).toFixed(0)}" y="${H - 130}" text-anchor="middle" font-size="12" fill="#334155">${best.y}: ${best.n}</text>
    <text x="10" y="${H - 7}" font-size="12" fill="#475569">${rows[0].y}</text><text x="${W - 10}" y="${H - 7}" text-anchor="end" font-size="12" fill="#475569">${rows[rows.length - 1].y}</text></svg>`;
}

/** A map of the page: land and names below, `dots` with the layers given. Throws where the browser cannot draw it. */
function pageMap(el: any, v: { lon: number; lat: number; zoom: number }, dots: any, layers: any[], more: any = {}): any {
  const lib = (window as any).maplibregl, base: any = BASEMAPS[0];
  const layer = (name: string, ext: string) => [`https://tiles.maps.eox.at/wmts/1.0.0/${name}/default/g/{z}/{y}/{x}.${ext}`];
  const map = new lib.Map({ container: el, center: [v.lon, v.lat], zoom: v.zoom, maxZoom: 11, cooperativeGestures: true, attributionControl: { compact: true }, dragRotate: false, ...more,
    style: { version: 8, sources: {
      land: { type: "raster", tiles: base.tiles, tileSize: 256, maxzoom: base.maxzoom, attribution: base.attribution },
      names: { type: "raster", tiles: layer("overlay_base_bright_3857", "png"), tileSize: 256, maxzoom: 14 },
      dots: { type: "geojson", data: dots },
    }, layers: [{ id: "sea", type: "background", paint: { "background-color": "#dfe9f0" } }, { id: "land", type: "raster", source: "land" }, { id: "names", type: "raster", source: "names" }, ...layers] } });
  map.addControl(new lib.NavigationControl({ showCompass: false }));
  map.touchZoomRotate.disableRotation();
  for (const [on, look] of [["mouseenter", "pointer"], ["mouseleave", ""]]) map.on(on, "dots", () => { map.getCanvas().style.cursor = look; });
  el.map = map;
  return map;
}

/** 2027-01-02: the same stops on a still map, for a browser without WebGL; it answers what the full map is asked (expedition.ts). */
function stillTrip(el: any, spots: [number, number][], first: any): any {
  let clicked: (e: any) => void = () => undefined;
  const draw = (dots: any) => drawStill(el, { what: "Map of the stops", maxZoom: 8, focus: spots.map((at) => [[at]]),
    dots: [...dots.features].sort((a: any, b: any) => a.properties.on - b.properties.on).map(({ properties: p, geometry }: any) => ({ id: String(p.i), at: geometry.coordinates, r: p.on ? 11 : p.no === "" ? 5 : 7, color: p.on ? "#c2410c" : p.no === "" ? "#94a3b8" : "#0b2c42", opacity: 0.9, title: p.no === "" ? "A stop without a date" : `Stop ${p.no}` })) },
    (id) => clicked({ features: [{ properties: { i: id } }] }));
  draw(first);
  return { getSource: () => ({ setData: draw }), getZoom: () => 5, easeTo: () => undefined, on: (_event: string, layer: any, answer?: any) => { if (layer === "dots") clicked = answer; } };
}

/** The stops of an expedition: dated ones dark, the others pale, the open one ringed. */
function tripMap(el: any, spots: [number, number][], dots: any): any {
  const v = viewOf(spots.map((xy) => ({ s: "", c: "", m: "", xy })), Math.min(560, window.innerWidth - 32), 384);
  try {
    if (!v) throw new Error("no place");
    return pageMap(el, v, dots, [{ id: "dots", type: "circle", source: "dots", layout: { "circle-sort-key": ["get", "on"] }, paint: { "circle-radius": ["case", ["==", ["get", "on"], 1], 11, ["==", ["get", "no"], ""], 5, 7], "circle-color": ["case", ["==", ["get", "on"], 1], "#c2410c", ["==", ["get", "no"], ""], "#94a3b8", "#0b2c42"], "circle-opacity": 0.9, "circle-stroke-color": "#fff", "circle-stroke-width": 1.5 } }]);
  } catch (_err) { return spots.length ? stillTrip(el, spots, dots) : null; }
}

const GAPS: Record<Gap, [string, string]> = { point: ["Without coordinates", "without coordinates"], year: ["Without a year", "without a year of collecting"], place: ["Without a place name", "without a place name"],
  country: ["Country to check", "whose country does not fit the place on the label, or is missing"], away: ["Point in the wrong country", "whose coordinates lie in another country, or at 0, 0, and are left off the map"], round: ["Rounded coordinates", "with coordinates in whole degrees only, which can lie 50 km off or be a stand-in"], twice: ["Perhaps twice", "that may be on GBIF twice: same species and number, written in two ways"] };

/** What a record lacks, and what we can offer: a record with the same words, or for a killifish the search for its place. */
function repairNote(r: Rec, all: Repairs, gap: Gap): string {
  const h = all.hints.get(r) || {}, other = (o?: Rec) => (o?.g ? `<a href="https://www.gbif.org/occurrence/${o.g}" target="_blank" rel="noopener noreferrer">${esc(o.n || "another record")}</a>` : esc(o?.n || "another record"));
  const note = gap === "away" ? `The museum’s point is ${r.q![1]}, ${r.q![0]}.` : gap === "point" && h.xy ? `Same words as ${other(h.from)}, which has ${h.xy[1]}, ${h.xy[0]}.`
    : gap === "point" && r.p && isSpecies(r) && (r.o || "Killifishes") === "Killifishes" ? `<a href="/bag?name=${encodeURIComponent(`${r.s} ${r.p}`)}">Look for this place</a>`
    : gap === "year" && h.y ? `Perhaps ${h.y}: so is every dated record with these words.` : gap === "twice" && h.twin ? `Compare ${other(h.twin)}${h.twin.p && h.twin.p !== r.p ? `: “${esc(h.twin.p)}”` : ""}.` : "";
  return note ? `<br /><span class="rv-care">${note}</span>` : "";
}

/** The records that somebody with the label, the field notes or the paper at hand could complete. */
function repairPanel(p: Person, r: Repairs): string {
  const gaps = (Object.keys(GAPS) as Gap[]).filter((g) => r.gaps[g].length), hints = [...r.hints.values()], xy = hints.filter((h) => h.xy).length, y = hints.filter((h) => h.y).length;
  if (!gaps.length) return "";
  const left = [r.withheld ? `${many(r.withheld, "record")} whose place we keep back` : "", r.aquarium ? `${many(r.aquarium, "record")} of aquarium fish` : ""].filter(Boolean).join(" and ");
  const checked = p.records.length - r.withheld - r.aquarium, placed = r.gaps.point.filter((x) => x.v).length, overlap = r.gaps.point.filter((x) => !x.y).length;
  return `<section class="rv-sec" id="repair"><h2>What could be improved</h2>
      <p class="rv-sub">Gaps that a label, field notes or an old paper could fill. Choose one to see its records, each with a link to GBIF.${left ? ` We looked at ${checked.toLocaleString("en-US")} of the ${many(p.records.length, "record")}, without ${left}.` : ` All ${many(p.records.length, "record")} were looked at.`}${overlap > 0 ? ` One record can have more than one gap: ${overlap.toLocaleString("en-US")} ${overlap === 1 ? "lacks" : "lack"} both coordinates and a year.` : ""}</p>
      <ul class="bag-places">${gaps.map((g) => `<li><button type="button" class="link-btn" data-gap="${g}">${many(r.gaps[g].length, "record")}</button> ${GAPS[g][1]}${g === "point" && placed ? `, ${placed} of them on our map only because the label names a village we could find` : ""}${g === "point" && xy ? `. For ${xy}, another record with the same words for the place has a point` : g === "year" && y ? `. For ${y}, every dated record of the same place is of one year` : ""}.</li>`).join("")}</ul>
      <div class="rv-actions"><button type="button" class="btn" id="col-repair">Download the list (CSV)</button></div>
      <p class="rv-care">The table keeps what the museum has apart from our reading of the place, with its reason, source and how sure it is, and has empty columns for your correction, your evidence and notes. Ours are suggestions that nobody has checked against the specimen. basinmap sends nothing: check a suggestion against the label or the paper, then write to the museum, which alone can change its record.</p>
      <p class="rv-care">Tools that help: <a href="/papers">check a paper’s species list</a>, <a href="/?tool=digitise">take points from a printed map</a>, <a href="/?tool=points">see your own places on the map</a>.</p></section>`;
}

function row(r: Rec, given?: 1, note = ""): string {
  const where = r.x && r.p ? `${esc(r.p)}; the exact site is withheld to protect the wild fish` : r.x ? "Place left out here: a threatened or traded species" : r.a ? `${r.p && !/^aquarium$/i.test(r.p) ? `${esc(r.p)} · ` : ""}aquarium fish` : esc(r.p || "No place given");
  const no = r.x ? "" : r.g ? `<a href="https://www.gbif.org/occurrence/${r.g}" target="_blank" rel="noopener noreferrer">${esc(r.n || "record")}</a>` : esc(r.n);
  return `<tr><td>${fish(r.s, r.k)}${r.t ? ` <span class="col-type">${esc(r.t)}</span>` : ""}${kind(r.s) ? `<br /><span class="rv-care">${esc(kind(r.s))}</span>` : ""}</td><td>${where}${placeNote(r)}${note}${r.w ? `<br /><span class="rv-care">${given ? "collected by" : "with"} ${esc(r.w.join(", "))}</span>` : ""}${r.d ? `<br /><span class="rv-care">the museum has the name only as its giver</span>` : ""}</td><td>${r.a ? "" : countryCell(r, countryName)}</td><td class="col-year">${r.y || (r.e ? `<span class="rv-care" title="The year in which the museum entered it">entered ${r.e}</span>` : "")}</td><td><span title="${esc(MUSEUMS[r.m] || "")}">${esc(r.m)}</span> <span class="rv-care">${no}${r.f ? " (via FishBase)" : ""}</span></td></tr>`;
}

/** What a person with every fish has more: groups, rivers, and the animals and plants that are not fishes. */
function morePanels(p: Person): string {
  const rivers = riversOf(p), also = p.also?.groups.filter(([, n]) => n) || [];
  const gbif = p.also ? `https://www.gbif.org/occurrence/search?${p.also.names.filter((n) => new RegExp(p.short, "i").test(n)).map((n) => `recorded_by=${encodeURIComponent(n)}`).join("&")}` : "";
  return `<div class="rv-panel"><h3>Kinds of fishes</h3><ul class="bag-places">${groupsOf(p).map((g) => `<li><button type="button" class="link-btn" data-o="${esc(g.name)}">${esc(g.name)}</button> <span class="rv-care">${g.species ? `${many(g.species, "species", "species")}, ` : ""}${many(g.n, "record")}</span></li>`).join("")}</ul></div>
      ${rivers.length ? `<div class="rv-panel"><h3>Rivers</h3><ul class="bag-places">${rivers.map((r) => `<li><button type="button" class="link-btn" data-b="${esc(r.name)}">${esc(r.name)}</button> <span class="rv-care">${esc(r.today)}, ${many(r.n, "record")}.</span>${r.basin ? ` <a href="/river?basin=${esc(r.basin)}">What is recorded there now</a>` : ""}</li>`).join("")}</ul><p class="rv-care">As the labels write them. The river pages show one part of a river, near the places named.</p></div>` : ""}
      ${also.length ? `<div class="rv-panel"><h3>Not only fishes</h3><ul class="bag-places">${also.map(([name, n]) => `<li>${esc(name)} <span class="rv-care">${many(n, "record")}</span></li>`).join("")}</ul><p class="rv-care">Counted on GBIF, not on basinmap’s maps. <a href="${esc(gbif)}" target="_blank" rel="noopener noreferrer">See them on GBIF</a></p></div>` : ""}`;
}

const aboutAll = (p: Person) => `These are the fish records on GBIF that name ${esc(p.name)} as ${p.given ? "the one who passed them on" : `collector${p.giver ? " or as giver" : ""}`}: what museums have put online, not everything that was collected. ${p.giver ? `The museum in London names ${esc(p.short)} only as the giver of ${p.records.filter((r) => r.d).length} of the ${p.records.length} records; they come from the same rivers and years, so they are counted here and marked. ` : ""}A record is one fish or a jar of them. One that FishBase lists as well as its museum is counted once. Fish names are today’s; the label may have an older one. The place of a threatened species is not shown. Below an old or misplaced name stands how we read it today, with its source; the label stays as it is.${p.records.some((r) => r.a) ? " Some fish were bred in an aquarium first." : ""}${p.note ? ` ${esc(p.note)}` : ""}`;

function drawPerson(people: Front[], p: Person): (title: string, keys: number[]) => void {
  if (p.all) map = "";
  kind = kindsOn(p.records.map((r) => r.s).filter(Boolean), { ...p.kin?.genera, ...p.fam });
  const repairs = repairsOf(p), giver = p.given ? p.records.length : p.records.filter((r) => r.d).length;
  const entered = yearsOf(p, "e");
  const coverage = coverageOf(p.records);
  const moved = recounted(p.records);
  const s = sumOf(p), list = speciesOf(p), types = p.records.filter((r) => r.t);
  const out = $("col-out");
  const tree = p.kin && p.records.some((r) => r.s);
  const others = people.filter((o) => o.id !== p.id);
  const known = (name: string) => others.find((o) => o.short === name);
  out.innerHTML = `<section class="rv-sec person-top">${portraitHtml(p, esc)}${bionomiaLink(p, esc)}<p class="rv-sub col-bio">${esc(p.bio)} <span class="rv-care">Sources: ${p.sources.map(([t, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(t)}</a>`).join(", ")}.</span>${elsewhere(p)}${p.see ? ` See also ${p.see.map(([t, u]) => `<a href="${esc(u)}">${esc(t)}</a>`).join(", ")}.` : ""}</p>
      <dl class="col-facts"><div><dt>Records</dt><dd>${s.records.toLocaleString("en-US")}</dd></div>${s.species ? `<div><dt>Species</dt><dd>${s.species.toLocaleString("en-US")}</dd></div>` : ""}<div><dt>Type specimens</dt><dd>${s.types}</dd></div>${p.all && entered.length ? `<div><dt>Reached London</dt><dd>${entered[0].y} to ${entered[entered.length - 1].y}</dd></div>` : s.from ? `<div><dt>Dated</dt><dd>${span(s)}</dd></div>` : ""}</dl>${giver || s.aquarium ? `<p class="rv-care">${[s.records > giver ? `${many(s.records - giver, "record")} ${s.records - giver === 1 ? "names" : "name"} ${esc(p.short)} as collector` : "", giver ? `${giver.toLocaleString("en-US")} only as the giver` : "", s.aquarium ? `${s.aquarium} of all ${s.aquarium === 1 ? "is" : "are"} of aquarium fish` : ""].filter(Boolean).join(", ")}.</p>` : ""}${eponymsLine(p.after, p.trip ? p.name : p.short, kind, fish, esc)}</section>
    ${tree ? `<section class="rv-sec" id="col-tree"><h2>Family tree and map</h2><p class="rv-sub">Only the fishes in these records. Choose up to four species, genera or whole families to see where they were collected, or a dot to see its fish.</p><div id="col-tree-box"></div></section>` : ""}
    <div class="bag-two">
      <div class="rv-panel"><h3>Where</h3><ul class="bag-places">${s.countries.slice(0, 10).map(([c, n]) => `<li>${esc(countryName(c))} <span class="rv-care">${many(n, "record")}</span></li>`).join("")}</ul>
        ${moved ? `<p class="rv-care">For ${many(moved, "record")} we count another country than the museum gives, or one where it gives none, with the reason in <a href="#col-list">the list</a>.</p>` : ""}
        ${s.aquarium ? `<p class="rv-care">${many(s.aquarium, "more record")} ${s.aquarium === 1 ? "is of" : "are of"} aquarium fish.</p>` : ""}
        ${s.beside.length ? `<p>${p.given ? "Most of them collected by" : "Collected with"} ${s.beside.slice(0, 4).map(([n, c]) => { const o = known(n); return `${o ? `<a href="/collector?who=${o.id}">${esc(n)}</a>` : esc(n)} <span class="rv-care">(${c})</span>`; }).join(", ")}.</p>` : ""}</div>
      ${coverageHtml(coverage, p.short, esc)}
      ${connectionsHtml(p.ties, esc)}
      ${worksHtml(p, esc)}
      <div class="rv-panel" id="col-shares" hidden></div>
      ${p.all ? morePanels(p) : ""}
      ${p.all && entered.length > 1 ? `<div class="rv-panel"><h3>When they reached London</h3>${yearChart(p, "e")}<p class="rv-care">The year in which the museum entered the fish in its books, known for ${p.records.filter((r) => r.e).length} of ${many(s.records, "record")}. They can have been caught years earlier. ${s.records > s.undated ? `Only ${many(s.records - s.undated, "record")} ${s.records - s.undated === 1 ? "has" : "have"} a year of collecting: ${span(s)}.` : "None of the records has a year of collecting."}</p></div>` : ""}
      ${!(p.all && entered.length) && s.from && s.to > s.from ? `<div class="rv-panel"><h3>When</h3>${yearChart(p)}<p class="rv-care">${s.undated ? `From the ${(s.records - s.undated).toLocaleString("en-US")} of ${many(s.records, "record")} that have a year of collecting. ` : ""}Years as the museums wrote them.</p></div>` : ""}
      ${list.length ? `<div class="rv-panel"><h3>What</h3>${folded(list.map((x) => `<li>${fish(x.s, x.k)} <span class="rv-care">${kindDot(x.s)}${many(x.n, "record")}${x.types ? `, ${many(x.types, "type")}` : ""}</span></li>`), 10, "species")}</div>` : ""}
      ${p.named.length ? `<div class="rv-panel"><h3>Species ${esc(p.name)} named</h3>${folded(p.named.map((x) => `<li>${fish(x.s, x.k)} <span class="rv-care">${kindDot(x.s)}${authorHtml(x.by, esc, { key: x.k, name: x.s })}</span></li>`), 10, "species")}<p class="rv-care">${p.all ? "Freshwater fishes" : "Killifishes and livebearers"} whose name is accepted today, alone or with others. Brackets mean that the fish was first placed in another genus.</p></div>` : ""}
      ${eponymsHtml(p.after, p.name, p.short, esc, fish)}
      ${firstHtml(p.ties, p.short, esc, fish, kind)}
    </div>
    ${drawnHtml(p, esc)}
    <section class="rv-sec" id="trip" hidden></section>
    <section class="rv-sec" id="col-list"><h2>Every record</h2>
      <p class="rv-sub">Kept in ${s.museums.filter(([m]) => m).slice(0, 5).map(([m, n]) => `${esc(MUSEUMS[m] || m)} (${n})`).join("; ")}.</p>
      <div class="col-find"><input id="col-q" type="search" autocomplete="off" placeholder="Fish, place, year or museum" aria-label="Find in these records" />${types.length ? `<button type="button" class="life-chip" id="col-types" aria-pressed="false">Type specimens <span>${types.length}</span></button>` : ""}<button type="button" class="life-chip on" id="col-pick" hidden></button><button type="button" class="life-chip on" id="col-gap" hidden></button><button type="button" class="life-chip on" id="col-stop" hidden></button></div>
      <p class="rv-care" id="col-count" aria-live="polite"></p>
      <div class="col-scroll"><table class="col-table"><thead><tr><th>Fish</th><th>Place, as written</th><th>Country</th><th>Year</th><th>Museum and number</th></tr></thead><tbody id="col-rows"></tbody></table></div>
      ${types.length || entered.length ? glossHtml(NAME_TERMS) : ""}
      <button type="button" class="btn" id="col-all" hidden>Show all</button></section>
    ${repairPanel(p, repairs)}
    <section class="rv-sec"><h2>What this can and cannot tell you</h2><p class="rv-sub">${p.all ? aboutAll(p) : `These are the records of killifishes and livebearers that carry the name on GBIF: what museums have put online, not everything ${esc(p.name)} ${p.given ? "passed on" : "collected"}. A record is one fish or a jar of them. One that FishBase lists as well as its museum is counted once, and DNA sequences are not counted. Some fish were bred in an aquarium first, and a few places or countries are wrong on the record itself. Where we know a place by its name of today, or in another country, we say so below the label and give the source; the label and the museum’s country stay as they are.`}</p></section>`;
  out.querySelectorAll("[data-go]").forEach((b: any) => b.addEventListener("click", () => $(b.dataset.go)?.scrollIntoView({ behavior: "smooth" })));
  let stop: ((r: Rec) => boolean) | null = null, shown = FIRST, only = false, gap: Gap | "" = "", pick: ["o" | "b", string] | null = null; // pick: one group of fishes or one river
  const fill = () => {
    const q = $("col-q").value, rows = matching((gap ? repairs.gaps[gap] : p.records).filter((r) => (!only || r.t) && (!stop || stop(r))).filter((r) => !pick || r[pick[0]] === pick[1]), q, countryName, kind);
    const cut = rows.length > shown + 5;
    $("col-rows").innerHTML = (cut ? rows.slice(0, shown) : rows).map((r) => row(r, p.given, gap ? repairNote(r, repairs, gap) : "")).join("");
    $("col-count").textContent = rows.length ? `${many(rows.length, "record")}${cut ? `, the first ${shown} shown` : ""}` : "No record has all of these words.";
    $("col-all").hidden = !cut;
    $("col-all").textContent = rows.length - shown > MORE ? `Show ${MORE} more` : `Show all ${rows.length.toLocaleString("en-US")}`;
  };
  const choose = (of: "o" | "b", name: string) => {
    pick = name ? [of, name] : null;
    shown = FIRST;
    $("col-pick").hidden = !pick;
    $("col-pick").textContent = pick ? `${of === "b" ? `River ${name}` : name} ×` : "";
    $("col-pick").setAttribute("aria-label", pick ? `Only ${name}. Show every record again` : "");
    fill();
  };
  const mend = (g: Gap | "") => {
    gap = g;
    shown = FIRST;
    $("col-gap").hidden = !g;
    $("col-gap").textContent = g ? `${GAPS[g][0]} ×` : "";
    $("col-gap").setAttribute("aria-label", g ? `Only records ${GAPS[g][1]}. Show every record again` : "");
    if (g) repairs.gaps[g] = [...repairs.gaps[g]].sort((a, b) => Number(Boolean(repairNote(b, repairs, g).includes("occurrence/"))) - Number(Boolean(repairNote(a, repairs, g).includes("occurrence/")))); // ours to offer first
    fill();
  };
  out.querySelectorAll("[data-gap]").forEach((b: any) => b.addEventListener("click", () => { $("col-q").value = ""; mend(b.dataset.gap); $("col-list").scrollIntoView({ behavior: "smooth" }); }));
  $("col-gap").addEventListener("click", () => mend(""));
  $("col-repair")?.addEventListener("click", () => saveCsv(p.id, repairsCsv(p, repairs)));
  $("col-q").addEventListener("input", fill);
  out.querySelectorAll("[data-o], [data-b]").forEach((b: any) => b.addEventListener("click", () => { choose(b.dataset.o ? "o" : "b", b.dataset.o || b.dataset.b); $("col-list").scrollIntoView({ behavior: "smooth" }); }));
  $("col-pick").addEventListener("click", () => choose("o", ""));
  $("col-all").addEventListener("click", () => { shown = (shown === FIRST ? 0 : shown) + MORE; fill(); });
  $("col-types")?.addEventListener("click", (e: any) => { only = !only; const b = e.currentTarget; b.classList.toggle("on", only); b.setAttribute("aria-pressed", String(only)); fill(); });
  $("col-q").value = new URLSearchParams(window.location.search).get("q") || "";
  fill();
  if ($("col-q").value) $("col-list").scrollIntoView();
  $("col-stop").addEventListener("click", () => { stop = null; $("col-stop").hidden = true; fill(); });
  const showOnly = (title: string, which: (r: Rec) => boolean) => {
    stop = which;
    shown = FIRST;
    $("col-q").value = "";
    $("col-stop").hidden = false;
    $("col-stop").textContent = `${title} ×`;
    $("col-stop").setAttribute("aria-label", `Only ${title}. Show every record again`);
    fill();
    $("col-list").scrollIntoView({ behavior: "smooth" });
  };
  if (tree) mountTree($("col-tree-box"), { families: treeOfRecords(p.records, p.kin!), dots: dotsOf(p, (keys, title) => showOnly(title, isOf(keys))) });
  return (title, keys) => { const mine = new Set(keys); showOnly(title, (r) => mine.has(r.g || 0)); }; // the records of one stop of an expedition
}

async function drawExpedition(p: Person, show: (title: string, keys: number[]) => void): Promise<void> {
  const t: Trip = await read(`expedition-${p.id}`), box = $("trip"), drawn = t.drawn && (await read(`illustrator-${t.drawn}`).catch(() => undefined));
  box.hidden = false; // before the map, which measures its frame
  drawTrip(box, t, p.short, { esc, fish, kindDot, folded, map: tripMap, show, museums: tally(p.records.map((r) => MUSEUMS[r.m] || r.m)), drawn });
}

export type Share = [string, number, number]; // level 6 basin, the person's fish records there, all of them on our maps (data-pipeline/collector_rivers.py)

/** "more than half", "about a third": the counts beside it are exact. */
export function shareText(mine: number, all: number): string {
  const part = mine / all;
  return part >= 0.95 ? "nearly all" : part > 0.55 ? "more than half" : part >= 0.45 ? "about half" : part >= 0.29 ? "about a third" : part >= 0.225 ? "about a quarter" : part >= 0.175 ? "about a fifth" : `about ${Math.round(part * 100)}%`;
}

/** Rivers whose map would look different without this person. Filled in after the page, and left out if a file cannot be read. */
async function drawShares(p: Person): Promise<void> {
  const box = $("col-shares"), rows: Share[] = (await read("collector-rivers")).people[p.id] || [];
  if (!box || !rows.length) return;
  const names = parseBasinNames(await read("basin-names").catch(() => null));
  for (const part of new Set(rows.map((r) => r[0][0]))) addWorldNames(names, await read(`basin-names/${part}`).catch(() => null) || {});
  const river = (id: string) => nameOfBasin(names, { hybas_id: id, pfaf_id: names.world.get(id)?.pfaf || "" })?.name || `River basin ${id}`;
  box.innerHTML = `<h3>${p.given ? `What passed through ${esc(p.short)}’s hands on today’s map` : `${esc(p.short)} on today’s map`}</h3><ul class="bag-places">${rows.map(([id, mine, all]) => `<li><a href="/river?basin=${esc(id)}">${esc(river(id))}</a> <span class="rv-care">${shareText(mine, all)} of the fish records: ${mine.toLocaleString("en-US")} of ${all.toLocaleString("en-US")}</span></li>`).join("")}</ul>
    <p class="rv-care">Parts of rivers where one name stands behind many of the records on our maps. Many records there say where ${esc(p.short)} worked, not that more fishes live there than next door.</p>`;
  box.hidden = false;
}

async function read(file: string): Promise<any> {
  const r = await fetchWithin(`/${file}.json`);
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}

async function start(): Promise<void> {
  const out = $("col-out");
  try {
    usePlaces((await read("label-places").catch(() => ({ places: [] }))).places);
    const front: { read: string; datasets: Doc["datasets"]; people: Front[] } = await read("collectors-front");
    const ask = new URLSearchParams(window.location.search), who = plain(ask.get("who")), card = front.people.find((x) => x.id === who);
    const p: Person | undefined = card && (await read(`collector-${card.id}`)).people[0];
    $("col-data").innerHTML = `Records: <a href="https://www.gbif.org">GBIF</a>, read on ${esc(new Date(`${p?.read || front.read}T12:00:00Z`).toLocaleDateString("en-US", { day: "numeric", month: "long", year: "numeric" }))}. <details class="col-more"><summary>The ${front.datasets.length} collections and lists they come from</summary>${front.datasets.map((d) => `<a href="https://www.gbif.org/dataset/${esc(d.key)}">${esc(d.title)}</a> (${esc(d.licence)})`).join(", ")}.</details>`;
    if (p) $("col-data").insertAdjacentHTML("beforeend", origins("collector"));
    const other = !p && who ? pageUnder(await peopleIndex(), who, "/collector") : "";
    if (other) { window.location.replace(other); return; }
    if (!p) {
      const [named, drew] = await Promise.all([read("ichthyologists"), read("illustrators").catch(() => ({ people: [] }))]);
      drawAll(front.people, drew.people, named.people, { role: ask.get("role") || "", group: ask.get("group") || "", decade: ask.get("decade") || "", nation: ask.get("nation") || "" }); return; }
    document.title = `${p.name}${p.trip ? "" : `, ${p.all ? "fish" : "killifish"} collector`} · basinmap.org`;
    $("col-title").textContent = p.name;
    $("col-lead").textContent = [nationalities(p.nation), p.years].filter(Boolean).join(", ");
    $("col-lead").hidden = !$("col-lead").textContent;
    $("col-people").innerHTML = neighbours(front.people, card!, "/collector");
    const show = drawPerson(front.people, p);
    if (p.trip) drawExpedition(p, show).catch(() => { $("trip").hidden = true; });
    drawShares(p).catch(() => undefined);
  } catch (_err) {
    out.innerHTML = `<p class="banner">The records could not be read just now. Please try again in a moment.</p>`;
  }
}

if (typeof document !== "undefined") void start();
