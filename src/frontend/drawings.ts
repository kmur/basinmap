// 2026-12-27: the drawings of the fishes: on the illustrators' pages (illustrators.ts), on an expedition's page (expedition.ts) and on
// the species report. A drawing is never counted as a record. Unit-tested in tests/illustrators.test.mts.
import { photoLicence } from "./photos.ts";
import type { Photo } from "./photos.ts";

/** One fish on a sheet: today's name and its key on our maps, and `lib`, the library's name where it is another or only a genus or family; f: the family; c: the everyday name;
 *  w: not a fish of fresh water only: s lives in the sea, d travels between river and sea, e is of a family of the sea and of river mouths. */
export interface Drawn { s?: string; k?: string; lib?: string; f?: string; c?: string; w?: "s" | "d" | "e" }
/** Whose word the names are; a library's if not given. `from`: the book, where more than one artist drew for it. */
export type Keeper = "museum" | "book" | "report";
export const printed = (k?: Keeper) => k === "book" || k === "report";
/** as: the name written with the drawing; by: what a plate of a book says of its artist, where the page is not of one artist; stops: the museum's numbers of the journey's stops at that place. */
export interface Drawing { id: string; as?: string; by?: string; fish: Drawn[]; date?: string; place?: string; stops?: string[]; words?: string; no: string; url: string; img: string; w: number; h: number;
  /** the sheet at full size, and its page in the keeper's own catalogue or in the scanned book */
  full?: string; cat?: string }
export interface Card { id: string; name: string; short: string; years: string; nation: string[]; decades: number[]; first: number; did: string; from?: string; where: string; span: [string, string]; face: [string, number, number]; drawings: number; species: number; groups: string[];
  /** today's name, key on our maps, group, sheets, and the sheet to show with its width and height, family, everyday name */
  fishes: [string, string, string, number, string, number, number, string, string?][] }
export interface Illustrator extends Omit<Card, "drawings" | "species" | "groups" | "fishes" | "face" | "span"> { face: string; bio: string; sources: [string, string][]; with: [string, string, string][]; holdings: string; keeper?: Keeper; holder: string; rights: string; rightsUrl: string; note: string; rest: string; read: string; left: number; drawings: Drawing[] }

export const plain = (s: any) => String(s ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export const esc = (s: any) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const many = (n: number, one: string) => `${n.toLocaleString("en-US")} ${one}${n === 1 ? "" : "s"}`;
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "23 August 1865", "August 1865" or "1865": never more than the holder's catalogue says. */
export function drawnOn(date = ""): string {
  if (date.includes("/")) return date.replace("/", " to ");
  const [y, m, d] = date.split("-").map(Number);
  return !y ? "" : !m ? String(y) : `${d ? `${d} ` : ""}${MONTHS[m - 1]} ${y}`;
}

/** The drawings with every word typed, in either name, the place, the date or the number. */
export function finding(rows: Drawing[], text: string): Drawing[] {
  const words = plain(text).split(/\s+/).filter(Boolean);
  return words.length ? rows.filter((d) => { const t = plain([d.as, d.words, ...d.fish.flatMap((x) => [x.s, x.lib, x.f, x.c]), d.place, drawnOn(d.date), d.no].join(" ")); return words.every((w) => t.includes(w)); }) : rows;
}

/** Family and genus to look through the drawings by (Ken, 2026-12-27), in today's names; in the address family=Cichlidae&genus=Cichla. */
export interface Kind { family?: string; genus?: string }
export function kindOf(x: Drawn): Required<Kind> {
  const name = x.s || x.lib || "";
  return { family: x.f || "", genus: /idae$/.test(name) ? "" : name.split(" ")[0] };
}
export const isKind = (x: Drawn, pick: Kind) => { const k = kindOf(x); return (!pick.family || k.family === pick.family) && (!pick.genus || k.genus === pick.genus); };
/** What the two lists offer, with how many sheets or pictures each has: every family, and the genera of the one chosen. */
export function kinds(items: Drawn[][], pick: Kind): Record<keyof Kind, [string, number][]> {
  const count = (of: keyof Kind, within: Kind) => {
    const n = new Map<string, number>();
    for (const fishes of items) for (const name of new Set(fishes.filter((x) => isKind(x, within)).map((x) => kindOf(x)[of]))) if (name) n.set(name, (n.get(name) || 0) + 1);
    return [...n].sort((a, b) => a[0].localeCompare(b[0]));
  };
  return { family: count("family", {}), genus: count("genus", { family: pick.family }) };
}
export const kindLists = `<div class="col-lists"><label>Family<select id="kin-family"></select></label><label>Genus<select id="kin-genus"></select></label><p class="rv-care" id="kin-more"></p></div>`;
/** Fills the two lists, drops a genus that is not of the family, and keeps the choice in the address. */
export function fillKinds($: (id: string) => any, items: Drawn[][], pick: Kind): void {
  const offer = kinds(items, pick);
  for (const list of ["family", "genus"] as const) {
    if (pick[list] && !offer[list].some(([name]) => name === pick[list])) { delete pick[list]; if (list === "family") offer.genus = kinds(items, pick).genus; }
    $(`kin-${list}`).innerHTML = `<option value="">${list === "family" ? "All families" : "All genera"}</option>${offer[list].map(([name, n]) => `<option value="${esc(name)}">${esc(name)} (${n})</option>`).join("")}`;
    $(`kin-${list}`).value = pick[list] || "";
  }
  $("kin-more").innerHTML = pick.genus ? `<a href="/genus?name=${encodeURIComponent(pick.genus)}">All species of <em>${esc(pick.genus)}</em></a>` : "";
  const url = new URL(window.location.href);
  for (const list of ["family", "genus"] as const) if (pick[list]) url.searchParams.set(list, pick[list]!); else url.searchParams.delete(list);
  window.history.replaceState(null, "", url);
}
/** The choice in the address when the page opens. */
export function askedKind(): Kind { const q = new URLSearchParams(window.location.search); return { family: q.get("family") || "", genus: q.get("genus") || "" }; }

/** Every fish drawn, by name and then by who drew it: those of one group of animals (`kinds`), and with every word typed. */
export function fishesDrawn(people: Card[], kinds: string[] | null, text = ""): { who: Card; f: Card["fishes"][number] }[] {
  const words = plain(text).split(/\s+/).filter(Boolean);
  return people.flatMap((who) => who.fishes.map((f) => ({ who, f })))
    .filter(({ who, f }) => (!kinds || kinds.includes(f[2])) && words.every((w) => plain(`${f[0]} ${f[7]} ${f[8] || ""} ${who.name}`).includes(w)))
    .sort((a, b) => a.f[0].localeCompare(b.f[0]) || a.who.name.localeCompare(b.who.name));
}
/** One of them as a small picture that leads to the drawings of that fish. */
export function fishThumb({ who, f: [s, , , n, id, w, h, , common] }: { who: Card; f: Card["fishes"][number] }): string {
  return `<a class="ill-small" href="/illustrators?who=${esc(who.id)}&amp;q=${encodeURIComponent(s)}"><img src="/drawings/${esc(who.id)}/${esc(id)}.jpg" width="${w}" height="${h}" loading="lazy" alt="Drawing of ${esc(s)}, ${esc(who.name)}" /><span><em>${esc(s)}</em></span>${common ? `<span>${esc(common)}</span>` : ""}<span class="rv-care">${many(n, "drawing")} ${who.from ? `from ${esc(who.from)}` : `by ${esc(who.short)}`}</span></a>`;
}

/** The species drawn, by name, each with how many sheets show it; a fish known only to its genus or family is in none. */
export function speciesDrawn(rows: Drawing[]): { s: string; k?: string; n: number }[] {
  const m = new Map<string, { s: string; k?: string; n: number }>();
  for (const d of rows) for (const f of d.fish) if (f.s) { const x = m.get(f.s) || { s: f.s, k: f.k, n: 0 }; x.n++; m.set(f.s, x); }
  return [...m.values()].sort((a, b) => a.s.localeCompare(b.s));
}

export const fish = (s: string, k?: string) => (k ? `<a href="/?report=species&amp;species=${encodeURIComponent(k)}"><em>${esc(s)}</em></a>` : `<em>${esc(s)}</em>`);
const listed = (rows: string[]) => (rows.length > 1 ? `${rows.slice(0, -1).join(", ")} and ${rows[rows.length - 1]}` : rows[0] || "");

/** The fishes on a sheet: "Cichla temensis", or "a fish of the genus Metynnis". */
export function whatIs(d: Drawing): string {
  return listed([...new Set(d.fish.map((f) => (f.s ? `${fish(f.s, f.k)}${f.c ? ` <span class="ill-common">(${esc(f.c)})</span>` : ""}` : / /.test(f.lib!) ? `<em>${esc(f.lib)}</em>, a name we cannot put into today’s` : /idae$/.test(f.lib!) ? `a fish of the family ${esc(f.lib)}` : `a fish of the genus <em>${esc(f.lib)}</em>`)))]);
}
const capital = (html: string) => html.replace(/^a /, "A ");

const WATER = { s: "listed as a fish of the sea", d: "travels between river and sea", e: "of a family of the sea and of river mouths" };
/** Fishes on a sheet that are not of fresh water only: "Travels between river and sea", with the name where there are several fishes. */
export function waters(d: Drawing): string {
  const some = d.fish.filter((f, i) => f.w && d.fish.findIndex((o) => o.s === f.s) === i);
  return some.map((f) => (d.fish.length > 1 ? `<em>${esc(f.s)}</em>: ${WATER[f.w!]}` : WATER[f.w!][0].toUpperCase() + WATER[f.w!].slice(1))).join("; ");
}
/** Whether today's name is of a species first named otherwise: the old one was joined with it later. Another genus, ending or spelling is not that. */
export function joined({ s, lib }: Drawn): boolean {
  const word = (name = "") => plain(name.split(" ")[1]).slice(0, 4);
  return Boolean(word(s) && word(lib)) && word(s) !== word(lib);
}
/** Where the original's own page is, in words. */
function originals(d: Drawing, keeper?: Keeper): string {
  const at = !d.cat ? "" : /biodiversitylibrary/.test(d.cat) ? `The page in the ${printed(keeper) ? keeper : "book"}` : `In the ${keeper === "museum" ? "museum" : "library"}’s catalogue`;
  return [at && `<a href="${esc(d.cat)}" target="_blank" rel="noopener noreferrer">${at}</a>`, `<a href="${esc(d.url)}" target="_blank" rel="noopener noreferrer">On Wikimedia Commons</a>`].filter(Boolean).join(" · ");
}
type Source = Pick<Illustrator, "name" | "holder" | "rights" | "rightsUrl" | "keeper" | "from">;
const seen = (d: Drawing) => [d.place, drawnOn(d.date)].filter(Boolean).join(", ");
const altOf = (d: Drawing, p: Source) => `${p.from ? `Plate from ${p.from}:` : `Drawing by ${p.name} of`} ${d.fish.map((f) => f.s || f.lib).join(", ")}${seen(d) ? `, ${seen(d)}` : ""}`;

/** What to ask Wikimedia for when the full sheet does not come at once: the same made size again, or for a whole file its 1280 px copy. */
const second = (url: string) => (url.includes("//upload.") ? url.replace(/\/\/upload(\.wikimedia\.org\/wikipedia\/commons)\/(\w\/\w\w\/)([^/]+)$/, "//thumb$1/thumb/$2$3/1280px-$3") : `${url}?again`);

/** The sheets as photoviewer.ts shows them: at full size, to zoom into, with who drew them, who keeps them and their rights. */
export function sheets(rows: Drawing[], p: Source): Photo[] {
  return rows.map((d) => ({ occurrenceKey: "", identifier: d.id, thumb: d.img, link: d.url, creator: p.name, rightsHolder: p.holder, licence: photoLicence(""), dataset: "", origin: "", document: false, show: true, reason: "",
    sheet: { large: d.full || d.img, again: second(d.full || d.img), alt: altOf(d, p), w: d.w, h: d.h,
      caption: `<strong>${capital(whatIs(d))}</strong>${d.as ? ` · called “${esc(d.as)}”` : ""}${seen(d) ? ` · ${esc(seen(d))}` : ""}<br>${p.from ? `Plate from ${esc(p.from)}${d.by ? `. ${esc(d.by)}` : ""}` : `Drawn by ${esc(p.name)}`} · ${esc(p.holder)}, ${esc(d.no)} · <a href="${esc(p.rightsUrl)}" target="_blank" rel="noopener noreferrer">${esc(p.rights)}</a> · ${originals(d, p.keeper)}` } }));
}

/** One sheet. Pressing the picture opens it in the viewer (`data-sheet`); without that it leads to the file. */
export function figure(d: Drawing, p: Source, large = ""): string {
  const when = seen(d), older = d.fish.filter((f) => f.s && f.lib).map((f) => `<em>${esc(f.lib)}</em>`), doubt = d.fish.filter(joined), water = waters(d);
  return `<figure class="ill${large ? " ill-face" : ""}"${large ? "" : ` id="${esc(d.id)}"`}><a href="${esc(d.url)}" data-sheet="${esc(d.id)}" title="Open the full sheet and zoom in"><img src="${esc(large || d.img)}" width="${d.w}" height="${d.h}"${large ? "" : ' loading="lazy"'} alt="${esc(altOf(d, p))}" /></a>
    <figcaption><strong>${capital(whatIs(d))}</strong>${when ? `<span>${esc(when)}</span>` : ""}${d.as ? `<span>Called “${esc(d.as)}” on the ${printed(p.keeper) ? "plate" : "sheet"}</span>` : ""}${d.by ? `<span>${esc(d.by)}</span>` : ""}${older.length ? `<span class="rv-care">In the ${printed(p.keeper) ? p.keeper : `${p.keeper || "library"}’s catalogue`} as ${listed(older)}</span>` : ""}
    ${doubt.length ? `<span class="ill-doubt">${d.fish.length > 1 ? `${listed([...new Set(doubt.map((f) => `<em>${esc(f.s)}</em>`))])}: today’s name` : "Today’s name"} by synonymy only. The old name was joined with this species later; we have not looked at the fish itself again.</span>` : ""}${water ? `<span class="ill-water">${water}</span>` : ""}
    ${d.words ? `<details class="col-more"><summary>Written on the sheet</summary><p>${esc(d.words)}</p></details>` : ""}<span class="rv-care">${esc(p.holder)}, ${esc(d.no)}. <a href="${esc(p.rightsUrl)}" target="_blank" rel="noopener noreferrer">${esc(p.rights)}</a></span><span>${originals(d, p.keeper)}</span></figcaption></figure>`;
}

/** A small picture that leads to the sheet on the illustrator's page. */
export function thumb(d: Drawing, who: string, name: string, home = ""): string {
  const what = d.fish.map((f) => f.s || f.lib).join(", "), when = [d.place, drawnOn(d.date)].filter(Boolean).join(", ");
  return `<a class="ill-small" href="${esc(home)}/illustrators?who=${esc(who)}&amp;q=${encodeURIComponent(d.no)}"><img src="${esc(home + d.img)}" width="${d.w}" height="${d.h}" loading="lazy" alt="Drawing of ${esc(what)}, ${esc(name)}" /><span>${esc(what)}</span>${when ? `<span class="rv-care">${esc(when)}</span>` : ""}</a>`;
}

/** What the species report shows: up to three sheets of each person who drew the fish (`drew` in beginnings/<x>.json). */
export interface Drew { id: string; name: string; holder: string; keeper?: Keeper; from?: string; rights: string; rightsUrl: string; n: number; name_of: string; sheets: Drawing[] }
export function drewHtml(rows: Drew[] | undefined, noun = "fish", home = ""): string {
  if (!rows?.length) return "";
  return `<h3>Historical drawings</h3>${rows.map((p) => `<p>${p.n === 1 ? "A drawing" : `${p.n > p.sheets.length ? `${p.sheets.length} of ${p.n}` : p.n} drawings`} ${p.from ? "from" : "by"} <a href="${esc(home)}/illustrators?who=${esc(p.id)}&amp;q=${encodeURIComponent(p.name_of)}">${esc(p.from || p.name)}</a>.</p>
    <div class="ills-small">${p.sheets.map((d) => thumb(d, p.id, p.name, home)).join("")}</div><p class="muted-note">${esc(p.holder)}. <a href="${esc(p.rightsUrl)}" target="_blank" rel="noopener noreferrer">${esc(p.rights)}</a>. The ${p.keeper || "library"} says which ${esc(noun)} it is. A drawing is not counted as a record.</p>`).join("")}`;
}

