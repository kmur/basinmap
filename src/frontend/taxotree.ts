// 2026-12-27: the family tree that chooses what a map shows: order, family, genus, species. On species reports, /genus, /place and
// /tree (treemap.ts draws the map beside it and answers the clicks). Up to four species or genera are chosen at once; each has a
// colour and a letter, so that nobody has to tell them apart by colour alone. Pure; unit-tested in tests/taxotree.test.mts.

/** `n` records on `map`; `off`: on none of our maps; `open`: the Catalogue of Life has not settled the name */
export interface TreeSpecies { key: string; name: string; common?: string; n: number; map: string; off?: boolean; open?: boolean }
/** `rows` once the species are known; until then only how many there are, on our maps and on none */
export interface TreeGenus { name: string; on: number; off: number; rows?: TreeSpecies[] }
export interface TreeFamily { name: string; order: string; genera: TreeGenus[] }
export interface Pick { id: string; kind: "species" | "genus"; name: string; refs: TreeSpecies[] }
export interface TreeState { families: Set<string>; genera: Set<string>; every: Set<string>; picks: Pick[]; current: string; home: string; /** "in Ghana": what the numbers count */ where?: string }

/** Told apart by readers with any colour vision, every pair checked. Basins of several species are dark, as on /compare. */
export const PICK_COLORS = ["#2a78d6", "#eb6834", "#4a3aa7", "#b8336a"];
export const BOTH_COLOR = "#1f2937";
export const LETTERS = "ABCD";
const FEW = 12; // a family with more genera shows the open one first, the others on request

type Esc = (s: any) => string;
const num = (n: number) => n.toLocaleString("en-US");
export const speciesId = (key: string) => `s:${key}`;
export const genusId = (name: string) => `g:${name}`;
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
  return [...out].map(([name, g]) => ({ name, order: orders[name] || "", genera: [...g].map(([genus, list]) => ({ name: genus, on: list.length, off: 0, rows: list.sort((a, b) => a.name.localeCompare(b.name)) })).sort((a, b) => a.name.localeCompare(b.name)) }))
    .sort((a, b) => Number(!a.order) - Number(!b.order) || a.order.localeCompare(b.order) || a.name.localeCompare(b.name));
}

const chip = (at: number) => `<span class="tx-dot${at >= 0 ? " is-on" : ""}"${at >= 0 ? ` style="--c:${PICK_COLORS[at]}"` : ""} aria-hidden="true">${at >= 0 ? LETTERS[at] : ""}</span>`;

function speciesRow(s: TreeSpecies, st: TreeState, picks: (Pick | null)[], esc: Esc): string {
  const at = picks.findIndex((p) => p?.id === speciesId(s.key)), here = s.key === st.current;
  const name = `<em title="${esc(s.name)}">${esc(shortName(s.name))}</em>${s.common ? ` <span class="tx-common">${esc(s.common)}</span>` : ""}`;
  if (!s.n) return `<li class="tx-sp is-off${here ? " is-here" : ""}"><span class="tx-name">${chip(-1)}<span>${name} <span class="tx-n">${s.off ? "not on our maps" : "no records"}</span></span></span></li>`;
  return `<li class="tx-sp${here ? " is-here" : ""}"${here ? ` aria-current="true"` : ""}><button type="button" class="tx-name" data-sp="${esc(s.key)}" aria-pressed="${at >= 0}">${chip(at)}<span>${name}${s.open ? ` <span class="tx-n">name not settled</span>` : ""}</span></button>
    <span class="tx-n">${num(s.n)}<span class="sr-only"> records${esc(st.where ? ` ${st.where}` : "")}</span></span>${here ? "" : `<a class="tx-go" href="${esc(`${st.home}/?dataset=${encodeURIComponent(s.map)}&report=species&species=${encodeURIComponent(s.key)}`)}" aria-label="Report on ${esc(s.name)}">Report</a>`}</li>`;
}

function genusRow(g: TreeGenus, st: TreeState, picks: (Pick | null)[], esc: Esc): string {
  const open = st.genera.has(g.name), at = picks.findIndex((p) => p?.id === genusId(g.name));
  const count = g.on ? `${num(g.on)} species` : "not on our maps";
  return `<li class="tx-genus${open ? " is-open" : ""}"><div class="tx-row"><button type="button" class="tx-open" data-genus="${esc(g.name)}" aria-expanded="${open}"><span class="tx-tip" aria-hidden="true"></span><em>${esc(g.name)}</em> <span class="tx-n">${count}</span></button>
      ${g.on ? `<button type="button" class="tx-all" data-genus-pick="${esc(g.name)}" aria-pressed="${at >= 0}" title="The whole genus in one colour on the map" aria-label="Whole genus ${esc(g.name)}">${chip(at)}All</button>` : ""}</div>
    ${open ? (g.rows ? `<ul>${g.rows.map((s) => speciesRow(s, st, picks, esc)).join("")}</ul>` : `<p class="tx-n tx-wait">Reading the species…</p>`) : ""}</li>`;
}

export function treeHtml(families: TreeFamily[], st: TreeState, picks: (Pick | null)[], esc: Esc): string {
  const alone = families.length === 1;
  let order = "", html = "";
  for (const f of families) {
    if (f.order !== order || !html) html += `${html ? "</ul>" : ""}${f.order ? `<p class="tx-order">${esc(f.order)}</p>` : html ? `<p class="tx-order">Order not known</p>` : ""}<ul class="tx-families">`;
    order = f.order;
    const open = alone || st.families.has(f.name), species = f.genera.reduce((n, g) => n + g.on, 0);
    const head = alone ? `<p class="tx-family">${esc(f.name)}</p>` : `<button type="button" class="tx-open tx-family" data-family="${esc(f.name)}" aria-expanded="${open}"><span class="tx-tip" aria-hidden="true"></span>${esc(f.name)} <span class="tx-n">${num(species)} species</span></button>`;
    // in a big family the genera that are open or chosen, and a way to the rest
    const kept = f.genera.filter((g) => st.genera.has(g.name) || picks.some((p) => p?.name.split(" ")[0] === g.name));
    const all = !alone || f.genera.length <= FEW || st.every.has(f.name) || !kept.length, shown = all ? f.genera : kept, rest = f.genera.length - shown.length;
    html += `<li>${head}${open ? `<ul class="tx-genera">${shown.map((g) => genusRow(g, st, picks, esc)).join("")}</ul>${rest ? `<button type="button" class="link-btn tx-rest" data-every="${esc(f.name)}">Show the other ${num(rest)} ${rest === 1 ? "genus" : "genera"} of ${esc(f.name)}</button>` : ""}` : ""}</li>`;
  }
  return html ? `${html}</ul>` : "";
}

// --- what the map says ------------------------------------------------------------------------------------------------

/** Whether a basin's row is only a stray's: in a part of the world (the first digit of the basin's ID) that `away` names
 *  (species-lite.json; "!" there: in five basins or more, so perhaps settled), and not stated as introduced. */
export const isStray = (row: any[], away: string): boolean => !row[3] && away.split(" ").includes(String(row[0])[0]);

/** basin -> what is in it: the places of the choices (0 to 3), and whether the open genus is */
export type Drawn = Map<string, { at: number[]; base: boolean }>;
/** `basinsOf` gives the basins with records of a species. */
export function drawnBasins(picks: (Pick | null)[], base: TreeSpecies[], basinsOf: (s: TreeSpecies) => string[]): Drawn {
  const out: Drawn = new Map(), row = (id: string) => { if (!out.has(id)) out.set(id, { at: [], base: false }); return out.get(id)!; };
  for (const s of base) for (const id of basinsOf(s)) row(id).base = true;
  picks.forEach((p, i) => { for (const s of p?.refs || []) for (const id of basinsOf(s)) { const r = row(id); if (!r.at.includes(i)) r.at.push(i); } });
  return out;
}

export interface KeyRow { at: number; basins: number; records: number }
/** The key of the map, in words and numbers: also what a reader has who cannot see it. */
export function keyHtml(picks: (Pick | null)[], drawn: Drawn, base: string, records: (p: Pick) => number, esc: Esc): string {
  const cells = [...drawn.values()], count = (i: number) => cells.filter((c) => c.at.includes(i)).length, plural = (n: number, one: string) => `${num(n)} ${one}${n === 1 ? "" : "s"}`;
  const shown = picks.map((p, i) => ({ p, i })).filter((x) => x.p) as { p: Pick; i: number }[];
  const several = cells.filter((c) => c.at.length > 1).length, pale = cells.filter((c) => c.base && !c.at.length).length;
  const rows = shown.map(({ p, i }) => `<li>${chip(i)}<span><em>${esc(p.name)}</em> <span class="tx-n">${count(i) ? `${plural(records(p), "record")} in ${plural(count(i), "river basin")}` : "no river basin to show"}</span></span> <button type="button" class="link-btn" data-drop="${esc(p.id)}" aria-label="Take ${esc(p.name)} off the map">Remove</button></li>`);
  if (shown.length > 1) rows.push(`<li><span class="tx-dot is-on" style="--c:${BOTH_COLOR}" aria-hidden="true"></span><span>${several ? `More than one of them <span class="tx-n">${plural(several, "basin")}</span>` : `No basin has records of more than one of them`}</span></li>`);
  if (base && pale) rows.push(`<li><span class="tx-dot is-base" aria-hidden="true"></span><span>${shown.length ? "Only others of " : ""}<em>${esc(base)}</em> <span class="tx-n">${plural(pale, "basin")}</span></span></li>`);
  return rows.length ? `<ul class="tx-key">${rows.join("")}</ul>` : "";
}

/** Where the choices lead: the big map when one map has them all, and side by side for two or three species. */
export function linksHtml(picks: (Pick | null)[], home: string, esc: Esc): string {
  const on = picks.filter(Boolean) as Pick[], maps = new Set(on.flatMap((p) => p.refs.map((s) => s.map))), out: string[] = [];
  if (on.length && maps.size === 1) out.push(`<a class="btn btn-small btn-ghost" href="${esc(`${home}/?dataset=${encodeURIComponent([...maps][0])}&taxon=${on.map((p) => encodeURIComponent(`${p.kind}:${p.name}`)).join(",")}`)}">Open on the big map</a>`);
  if (on.length > 1 && on.length < 4 && on.every((p) => p.kind === "species")) out.push(`<a class="btn btn-small btn-ghost" href="${esc(`${home}/compare?species=${on.map((p) => (p.refs[0].map === "default" ? p.refs[0].key : `${p.refs[0].map}:${p.refs[0].key}`)).join(",")}`)}">Compare rivers, climate and records</a>`);
  return out.join(" ");
}
