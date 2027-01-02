// 2026-12-27: the family tree that chooses what a map shows: order, family, genus, species. On species reports, /genus, /place and
// /tree (treemap.ts draws the map beside it and answers the clicks). Up to four species or genera are chosen at once; each has a
// colour and a letter, so that nobody has to tell them apart by colour alone. Pure; unit-tested in tests/taxotree.test.mts.

import { lakeOf } from "./lakeshore.ts";
import { sameNameHtml } from "./homonyms.ts";
import { FAMILY_KIND, ORDER_KIND, kindOf } from "./fishkinds.ts";

/** `n` records on `map`; `off`: on none of our maps; `open`: the Catalogue of Life has not settled the name */
/** As many species as /compare takes (sidebyside.ts MOST; tests/taxotree.test.mts holds the two together). */
export const COMPARE_MOST = 3;

export interface TreeSpecies { key: string; name: string; common?: string; n: number; map: string; off?: boolean; open?: boolean }
/** `rows` once the species are known; until then only how many there are, on our maps and on none */
export interface TreeGenus { name: string; on: number; off: number; rows?: TreeSpecies[] }
export interface TreeFamily { name: string; order: string; genera: TreeGenus[] }
export interface Pick { id: string; kind: "species" | "genus" | "family" | "order"; name: string; refs: TreeSpecies[] }
export interface TreeState { families: Set<string>; genera: Set<string>; every: Set<string>; picks: Pick[]; current: string; home: string; /** "in Ghana": what the numbers count */ where?: string; /** the tree has all families of its orders (a country, a collector): an order can be chosen */ orders?: boolean }

/** Told apart by readers with any colour vision, every pair checked. Basins of several species are dark, as on /compare. */
export const PICK_COLORS = ["#2a78d6", "#eb6834", "#4a3aa7", "#b8336a"];
export const BOTH_COLOR = "#1f2937";
export const LETTERS = "ABCD";
const kindSpan = (kind: string | undefined, esc: Esc) => (kind ? `<span class="tx-n tx-kind">${esc(kind)}</span> ` : ""); // "cichlid", 2026-12-31
const FEW = 12; // a family with more genera shows the open one first, the others on request

type Esc = (s: any) => string;
const num = (n: number) => n.toLocaleString("en-US");
export const speciesId = (key: string) => `s:${key}`;
export const genusId = (name: string) => `g:${name}`;
export const familyId = (name: string) => `f:${name}`;
export const orderId = (name: string) => `o:${name}`;
/** A name as a title has it: only genera and species are in italics. */
export const nameHtml = (p: Pick, esc: Esc) => (p.kind === "species" || p.kind === "genus" ? `<em>${esc(p.name)}</em>` : esc(p.name));
/** "E. sexfasciatus": the genus stands above it. */
export const shortName = (name: string) => name.replace(/^([A-Z])\S+ /, "$1. ");

/** Adds or takes away a choice; the colours of the others stay, since a freed place is filled first. `null`: no place left. */
export function togglePick(picks: (Pick | null)[], pick: Pick): (Pick | null)[] | null {
  const at = picks.findIndex((p) => p?.id === pick.id);
  if (at >= 0) return picks.map((p, i) => (i === at ? null : p));
  const free = Array.from({ length: PICK_COLORS.length }, (_, i) => picks[i] || null);
  const to = free.indexOf(null);
  if (to < 0) return null;
  free[to] = pick;
  return free;
}

/** One row of /genera as the tree has it. */
export function speciesOf(g: { s?: any[]; x?: any[] } | undefined): TreeSpecies[] {
  return [...(g?.s || []).map(([key, name, common, n, , map, open]) => ({ key, name, common, n, map, open: Boolean(open) })), ...(g?.x || []).map(([key, name]) => ({ key, name, n: 0, map: "", off: true }))]
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** The fishes of a place as a tree: orders and families by name, those without a known order last. */
export function treeOf(rows: { key: string; name: string; common: string; family: string; count: number; map: string }[], orders: Record<string, string>): TreeFamily[] {
  const out = new Map<string, Map<string, TreeSpecies[]>>();
  for (const s of rows) {
    const family = s.family || "Family not known", genus = s.name.split(" ")[0];
    if (!out.has(family)) out.set(family, new Map());
    const g = out.get(family)!;
    if (!g.has(genus)) g.set(genus, []);
    g.get(genus)!.push({ key: s.key, name: s.name, common: s.common, n: s.count, map: s.map });
  }
  return [...out].map(([name, g]) => ({ name, order: orders[name] || "", genera: [...g].map(([genus, list]) => ({ name: genus, on: list.filter((s) => s.name !== genus).length, off: 0, rows: list.sort((a, b) => Number(a.name === genus) - Number(b.name === genus) || a.name.localeCompare(b.name)) })).sort((a, b) => a.name.localeCompare(b.name)) }))
    .sort((a, b) => Number(!a.order) - Number(!b.order) || a.order.localeCompare(b.order) || a.name.localeCompare(b.name));
}

const chip = (at: number) => `<span class="tx-dot${at >= 0 ? " is-on" : ""}"${at >= 0 ? ` style="--c:${PICK_COLORS[at]}"` : ""} aria-hidden="true">${at >= 0 ? LETTERS[at] : ""}</span>`;

function speciesRow(s: TreeSpecies, st: TreeState, picks: (Pick | null)[], esc: Esc): string {
  const at = picks.findIndex((p) => p?.id === speciesId(s.key)), here = s.key === st.current;
  const name = !s.name.includes(" ") ? "Species not known" : `<em title="${esc(s.name)}">${esc(shortName(s.name))}</em>${sameNameHtml(s.key, esc)}${s.common ? ` <span class="tx-common">${esc(s.common)}</span>` : ""}`;
  if (!s.n) return `<li class="tx-sp is-off${here ? " is-here" : ""}"><span class="tx-name">${chip(-1)}<span>${name} <span class="tx-n">${s.off ? "not on our maps" : `<abbr title="The Catalogue of Life recognizes this species, and this map has no usable record of it. That does not show that it is absent anywhere.">no records</abbr>`}</span></span>${s.off || !s.map ? "" : `<a class="tx-go" href="${esc(`${st.home}/?dataset=${encodeURIComponent(s.map)}&report=species&species=${encodeURIComponent(s.key)}`)}" aria-label="Why ${esc(s.name)} has no records here">Why?</a>`}</span></li>`;
  return `<li class="tx-sp${here ? " is-here" : ""}"${here ? ` aria-current="true"` : ""}><button type="button" class="tx-name" data-sp="${esc(s.key)}" aria-pressed="${at >= 0}">${chip(at)}<span>${name}${s.open ? ` <span class="tx-n">name not settled</span>` : ""}</span></button>
    <span class="tx-n">${num(s.n)}<span class="sr-only"> ${s.n === 1 ? "record" : "records"}${esc(st.where ? ` ${st.where}` : "")}</span></span>${here || !s.map ? "" : `<a class="tx-go" href="${esc(`${st.home}/?dataset=${encodeURIComponent(s.map)}&report=species&species=${encodeURIComponent(s.key)}`)}" aria-label="Report on ${esc(s.name)}">Report</a>`}</li>`;
}

/** The box beside a genus, family or order: all of it in one colour. `data`: which, for the click. */
const allBox = (data: string, id: string, what: string, name: string, picks: (Pick | null)[], esc: Esc): string => {
  const at = picks.findIndex((p) => p?.id === id);
  return `<button type="button" class="tx-all" ${data}="${esc(name)}" aria-pressed="${at >= 0}" title="The whole ${what} in one color on the map" aria-label="Whole ${what} ${esc(name)}">${chip(at)}All</button>`;
};

function genusRow(g: TreeGenus, family: string, st: TreeState, picks: (Pick | null)[], esc: Esc): string {
  const open = st.genera.has(g.name);
  const some = g.on || g.rows?.some((s) => s.n); // a collector's genus can have only records without a species
  const count = g.on ? `${num(g.on)} species` : some ? "species not known" : "not on our maps";
  return `<li class="tx-genus${open ? " is-open" : ""}"><div class="tx-row"><button type="button" class="tx-open" data-genus="${esc(g.name)}" aria-expanded="${open}"><span class="tx-tip" aria-hidden="true"></span><em>${esc(g.name)}</em> ${kindSpan(kindOf(g.name, family), esc)}<span class="tx-n">${count}</span></button>
      ${some ? allBox("data-genus-pick", genusId(g.name), "genus", g.name, picks, esc) : ""}</div>
    ${open ? (g.rows ? `<ul>${g.rows.map((s) => speciesRow(s, st, picks, esc)).join("")}</ul>` : `<p class="tx-n tx-wait">Reading the species…</p>`) : ""}</li>`;
}

export function treeHtml(families: TreeFamily[], st: TreeState, picks: (Pick | null)[], esc: Esc): string {
  const alone = families.length === 1;
  let order = "", html = "";
  for (const f of families) {
    if (f.order !== order || !html) html += `${html ? "</ul>" : ""}${f.order ? `<div class="tx-row"><p class="tx-order"><button type="button" class="tx-open" data-order-about="${esc(f.order)}" title="What these are">${esc(f.order)} ${kindSpan(ORDER_KIND.get(f.order), esc)}</button></p>${st.orders ? allBox("data-order-pick", orderId(f.order), "order", f.order, picks, esc) : ""}</div>` : html ? `<p class="tx-order">Order not known</p>` : ""}<ul class="tx-families">`;
    order = f.order;
    const open = alone || st.families.has(f.name), species = f.genera.reduce((n, g) => n + g.on, 0);
    const head = alone ? `<p class="tx-family"><button type="button" class="tx-open tx-family" data-family-about="${esc(f.name)}" title="What these are">${esc(f.name)} ${kindSpan(FAMILY_KIND.get(f.name), esc)}</button></p>` : `<button type="button" class="tx-open tx-family" data-family="${esc(f.name)}" aria-expanded="${open}"><span class="tx-tip" aria-hidden="true"></span>${esc(f.name)} ${kindSpan(FAMILY_KIND.get(f.name), esc)}<span class="tx-n">${species ? `${num(species)} species` : "species not known"}</span></button>`;
    // in a big family the genera that are open or chosen, and a way to the rest
    const kept = f.genera.filter((g) => st.genera.has(g.name) || picks.some((p) => p?.name.split(" ")[0] === g.name));
    const all = !alone || f.genera.length <= FEW || st.every.has(f.name) || !kept.length, shown = all ? f.genera : kept, rest = f.genera.length - shown.length;
    const box = species || f.genera.some((g) => g.rows?.some((s) => s.n)) ? allBox("data-family-pick", familyId(f.name), "family", f.name, picks, esc) : "";
    html += `<li><div class="tx-row">${head}${box}</div>${open ? `<ul class="tx-genera">${shown.map((g) => genusRow(g, f.name, st, picks, esc)).join("")}</ul>${rest ? `<button type="button" class="link-btn tx-rest" data-every="${esc(f.name)}">Show the other ${num(rest)} ${rest === 1 ? "genus" : "genera"} of ${esc(f.name)}</button>` : ""}` : ""}</li>`;
  }
  return html ? `${html}</ul>` : "";
}

// --- what the map says ------------------------------------------------------------------------------------------------

/** Whether a basin's row is only a stray's: in a part of the world (the first digit of the basin's ID) that `away` names
 *  (species-lite.json; "!" there: in five basins or more, so perhaps settled), and not stated as introduced. */
export const isStray = (row: any[], away: string): boolean => !row[3] && away.split(" ").includes(String(row[0])[0]);

/** basin -> what is in it: the places of the choices (0 to 3), those that colour it, and whether the open genus or family is.
 *  A species colours its basins over its own genus, family or order when both are chosen: they are not two things to compare. */
export type Drawn = Map<string, { at: number[]; top: number[]; base: boolean }>;
/** `basinsOf` gives the basins with records of a species. */
export function drawnBasins(picks: (Pick | null)[], base: TreeSpecies[], basinsOf: (s: TreeSpecies) => string[]): Drawn {
  const out: Drawn = new Map(), row = (id: string) => { if (!out.has(id)) out.set(id, { at: [], top: [], base: false }); return out.get(id)!; };
  for (const s of base) for (const id of basinsOf(s)) row(id).base = true;
  picks.forEach((p, i) => { for (const s of p?.refs || []) for (const id of basinsOf(s)) { const r = row(id); if (!r.at.includes(i)) r.at.push(i); } });
  const keys = picks.map((p) => new Set(p?.refs.map((s) => s.key))), over = (i: number, j: number) => (keys[i].size > keys[j].size || (keys[i].size === keys[j].size && i < j)) && [...keys[j]].every((k) => keys[i].has(k));
  const wider = keys.map((_a, i) => keys.map((_b, j) => i !== j && Boolean(picks[i] && picks[j]) && over(i, j)));
  for (const r of out.values()) r.top = r.at.filter((i) => !r.at.some((j) => wider[i][j]));
  return out;
}

export interface KeyRow { at: number; basins: number; records: number }
/** The key of the map, in words and numbers: also what a reader has who cannot see it. `unit`: what is coloured, in full and short. */
export function keyHtml(picks: (Pick | null)[], drawn: Drawn, base: string, records: (p: Pick) => number, esc: Esc, unit: [string, string] = ["river basin", "basin"], lakeName: (id: string) => string = (id) => id): string {
  const cells = [...drawn.values()], count = (i: number) => cells.filter((c) => c.at.includes(i)).length, plural = (n: number, one: string) => `${num(n)} ${one}${n === 1 ? "" : "s"}`;
  // 2027-01-01: fishes of one lake are drawn at its shore (lakeshore.ts): "Lake Tanganyika and 1 river basin"
  const ids = (test: (c: { at: number[]; top: number[]; base: boolean }) => boolean) => [...drawn].filter(([, c]) => test(c)).map(([id]) => id);
  const where = (of: string[], one: string, count = false): string => {
    const lakes = [...new Set(of.map(lakeOf).filter(Boolean))], basins = of.filter((id) => !lakeOf(id)).length, shore = of.filter((id) => / \d+$/.test(id)).length;
    const said = [...(count && shore ? [plural(shore, "stretch").replace("stretchs", "stretches") + " of shore"] : lakes.length > 3 ? [plural(lakes.length, "lake")] : lakes.map((id) => esc(lakeName(id)))), ...(basins || !of.length ? [plural(basins, one)] : [])];
    return said.length > 2 ? `${said.slice(0, -1).join(", ")} and ${said[said.length - 1]}` : said.join(" and ");
  };
  const anyLake = [...drawn.keys()].some(lakeOf);
  const shown = picks.map((p, i) => ({ p, i })).filter((x) => x.p) as { p: Pick; i: number }[];
  const several = cells.filter((c) => c.top.length > 1).length, nested = cells.some((c) => c.top.length < c.at.length), pale = cells.filter((c) => c.base && !c.at.length).length;
  const rows = shown.map(({ p, i }) => `<li>${chip(i)}<span>${nameHtml(p, esc)} <span class="tx-n">${count(i) ? `${plural(records(p), "record")} in ${where(ids((c) => c.at.includes(i)), unit[0])}` : `no ${unit[0]} to show`}</span></span> <button type="button" class="link-btn" data-drop="${esc(p.id)}" aria-label="Take ${esc(p.name)} off the map">Remove</button></li>`);
  if (shown.length > 1) rows.push(`<li><span class="tx-dot is-on" style="--c:${BOTH_COLOR}" aria-hidden="true"></span><span>${several ? `More than one of them <span class="tx-n">${where(ids((c) => c.top.length > 1), unit[1], true)}</span>` : nested ? "One choice is part of another and is drawn over it" : `No ${unit[1]}${anyLake ? " or stretch of shore" : ""} has records of more than one of them`}</span></li>`);
  if (base && pale) rows.push(`<li><span class="tx-dot is-base" aria-hidden="true"></span><span>${shown.length ? "Only others of " : ""}${/idae$|_|iformes$|^(Anura|Decapoda|Unionida)$/.test(base) ? esc(base) : `<em>${esc(base)}</em>`} <span class="tx-n">${where(ids((c) => c.base && !c.at.length), unit[1])}</span></span></li>`);
  return rows.length ? `<ul class="tx-key">${rows.join("")}</ul>` : "";
}

/** Where the choices lead: the big map when one map has them all, and side by side for two or three species. */
export function linksHtml(picks: (Pick | null)[], home: string, esc: Esc, big = "Open on the big map"): string {
  const on = picks.filter(Boolean) as Pick[], maps = new Set(on.flatMap((p) => { const m = p.refs.map((s) => s.map).filter(Boolean); return m.length ? m : [""]; })), out: string[] = [];
  if (on.length && on.every((p) => p.kind !== "order") && maps.size === 1 && !maps.has("")) out.push(`<a class="btn btn-small btn-ghost" href="${esc(`${home}/?dataset=${encodeURIComponent([...maps][0])}&taxon=${on.map((p) => encodeURIComponent(`${p.kind}:${p.name}`)).join(",")}`)}">${big}</a>`);
  // 2026-12-31: always there once something is chosen; a button that cannot work yet says why (/compare takes MOST species)
  const species = on.filter((p) => p.kind === "species" && p.refs[0]?.map), why = species.length < on.length ? "Comparing works with species, not with whole genera or families." : on.length === 1 ? "Choose one or two more species to compare." : on.length > COMPARE_MOST ? `The comparison takes ${COMPARE_MOST} species. Remove one to compare the rest.` : "";
  if (on.length && !why) out.push(`<a class="btn btn-small btn-primary" href="${esc(`${home}/compare?species=${on.map((p) => (p.refs[0].map === "default" ? p.refs[0].key : `${p.refs[0].map}:${p.refs[0].key}`)).join(",")}`)}">Compare selected (${on.length})</a>`);
  else if (on.length) out.push(`<button type="button" class="btn btn-small btn-ghost" disabled aria-describedby="tx-why">Compare selected</button> <span class="tx-note" id="tx-why">${why}</span>`);
  return out.join(" ");
}
