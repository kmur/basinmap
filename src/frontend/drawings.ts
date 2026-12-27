// 2026-12-27: the drawings of the fishes: on the illustrators' pages (illustrators.ts), on an expedition's page (expedition.ts) and on
// the species report. A drawing is never counted as a record. Unit-tested in tests/illustrators.test.mts.

/** One fish on a sheet: today's name and its key on our maps, and `lib`, the library's name where it is another or only a genus or family. */
export interface Drawn { s?: string; k?: string; lib?: string }
/** as: the name written with the drawing; stops: the museum's numbers of the journey's stops at that place. */
export interface Drawing { id: string; as?: string; fish: Drawn[]; date?: string; place?: string; stops?: string[]; words?: string; no: string; url: string; img: string; w: number; h: number }
export interface Card { id: string; name: string; short: string; years: string; nation: string[]; decades: number[]; first: number; did: string; drawings: number; species: number; groups: string[] }
export interface Illustrator extends Omit<Card, "drawings" | "species" | "groups"> { bio: string; sources: [string, string][]; with: [string, string, string][]; holdings: string; holder: string; rights: string; rightsUrl: string; note: string; read: string; left: number; drawings: Drawing[] }

export const plain = (s: any) => String(s ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export const esc = (s: any) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const many = (n: number, one: string) => `${n.toLocaleString("en-US")} ${one}${n === 1 ? "" : "s"}`;
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "23 August 1865", "August 1865" or "1865": never more than the holder's catalogue says. */
export function drawnOn(date = ""): string {
  const [y, m, d] = date.split("-").map(Number);
  return !y ? "" : !m ? String(y) : `${d ? `${d} ` : ""}${MONTHS[m - 1]} ${y}`;
}

/** The drawings with every word typed, in either name, the place, the date or the number. */
export function finding(rows: Drawing[], text: string): Drawing[] {
  const words = plain(text).split(/\s+/).filter(Boolean);
  return words.length ? rows.filter((d) => { const t = plain([d.as, d.words, ...d.fish.flatMap((x) => [x.s, x.lib]), d.place, drawnOn(d.date), d.no].join(" ")); return words.every((w) => t.includes(w)); }) : rows;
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
  return listed(d.fish.map((f) => (f.s ? fish(f.s, f.k) : /idae$/.test(f.lib!) ? `a fish of the family ${esc(f.lib)}` : `a fish of the genus <em>${esc(f.lib)}</em>`)));
}
const capital = (html: string) => html.replace(/^a /, "A ");

/** One sheet. The picture leads to the file with the library's whole description. */
export function figure(d: Drawing, p: Pick<Illustrator, "name" | "holder" | "rights" | "rightsUrl">): string {
  const when = [d.place, drawnOn(d.date)].filter(Boolean).join(", "), older = d.fish.filter((f) => f.s && f.lib).map((f) => `<em>${esc(f.lib)}</em>`);
  const alt = `Drawing by ${p.name} of ${d.fish.map((f) => f.s || f.lib).join(", ")}${when ? `, ${when}` : ""}`;
  return `<figure class="ill" id="${esc(d.id)}"><a href="${esc(d.url)}" target="_blank" rel="noopener noreferrer"><img src="${esc(d.img)}" width="${d.w}" height="${d.h}" loading="lazy" alt="${esc(alt)}" /></a>
    <figcaption><strong>${capital(whatIs(d))}</strong>${when ? `<span>${esc(when)}</span>` : ""}${d.as ? `<span>Called “${esc(d.as)}” on the sheet</span>` : ""}${older.length ? `<span class="rv-care">In the library’s catalogue as ${listed(older)}</span>` : ""}
    ${d.words ? `<details class="col-more"><summary>Written on the sheet</summary><p>${esc(d.words)}</p></details>` : ""}<span class="rv-care">${esc(p.holder)}, ${esc(d.no)}. <a href="${esc(p.rightsUrl)}" target="_blank" rel="noopener noreferrer">${esc(p.rights)}</a></span></figcaption></figure>`;
}

/** A small picture that leads to the sheet on the illustrator's page. */
export function thumb(d: Drawing, who: string, name: string, home = ""): string {
  const what = d.fish.map((f) => f.s || f.lib).join(", "), when = [d.place, drawnOn(d.date)].filter(Boolean).join(", ");
  return `<a class="ill-small" href="${esc(home)}/illustrators?who=${esc(who)}&amp;q=${encodeURIComponent(d.no)}"><img src="${esc(home + d.img)}" width="${d.w}" height="${d.h}" loading="lazy" alt="Drawing by ${esc(name)} of ${esc(what)}" /><span>${esc(what)}</span>${when ? `<span class="rv-care">${esc(when)}</span>` : ""}</a>`;
}

/** What the species report shows: up to three sheets of each person who drew the fish (`drew` in beginnings/<x>.json). */
export interface Drew { id: string; name: string; holder: string; rights: string; rightsUrl: string; n: number; name_of: string; sheets: Drawing[] }
export function drewHtml(rows: Drew[] | undefined, noun = "fish", home = ""): string {
  if (!rows?.length) return "";
  return `<h3>Historical drawings</h3>${rows.map((p) => `<p>${p.n === 1 ? "A drawing" : `${p.n > p.sheets.length ? `${p.sheets.length} of ${p.n}` : p.n} drawings`} by <a href="${esc(home)}/illustrators?who=${esc(p.id)}&amp;q=${encodeURIComponent(p.name_of)}">${esc(p.name)}</a>.</p>
    <div class="ills-small">${p.sheets.map((d) => thumb(d, p.id, p.name, home)).join("")}</div><p class="muted-note">${esc(p.holder)}. <a href="${esc(p.rightsUrl)}" target="_blank" rel="noopener noreferrer">${esc(p.rights)}</a>. The library says which ${esc(noun)} it is. A drawing is not counted as a record.</p>`).join("")}`;
}

