// 2026-12-31: prototype on Boulenger's page (owner's brief, item 22): how his fishes reached him and what became of their names, year by year.
// No network diagram: rows of one kind, circles of one color, and every circle opens the species and museum records it counts. It counts the
// species of ichthyologist-<id>.json in the way the panels above it do, so the numbers agree. The reports beside a sender's name are chosen by
// hand (`journeys` in data-pipeline/people-pictures.json); a page without them has no chart. Unit-tested in tests/namingflow.test.mts.
import { authorHtml } from "./people.ts";
import type { Gone, Named, Type } from "./ichthyologists.ts";
import { countryOf } from "./labelplaces.ts";
import { senderKind } from "./senderkind.ts";

export interface Journey { from: string; title: string; url: string; page?: string } // from: the sender as the museum writes it; page: our page of the person
export interface Plates { book: string; url: string; scans: string; plates: number; by: [string, string, number][] }
export type View = "w" | "c" | "fate";
export interface Item { s: Named | Gone; types: Type[] }
export interface Row { key: string; years: Map<number, Item[]>; n: number }
type Esc = (s: any) => string;
interface Page { short: string; species: Named[]; gone: Gone[]; journeys?: Journey[]; plates?: Plates }

export const ROWS = 12;
const FATES: Record<string, string> = { stayed: "Still in the genus of the first description", moved: "Moved to another genus since", another: "Counted as another species today" };

/** A name that is only another spelling, or another genus, of a species in the list is not a second species; nor is a name of somebody else's
 * that stands in this person's books. `why` is the reason ichthyologists.py gives; without it the names themselves are compared. */
const again = (g: Gone & { why?: string }, names: Map<string, number>): boolean => g.why ? g.why === "spelling" || g.why === "used" : names.get(g.now) === g.y && g.s.split(" ").pop()!.slice(0, 4) === g.now.split(" ").pop()!.slice(0, 4);

/** One row for each sender, country or outcome, most species first; a species stands once in a row, in the year of its name. */
export function flowRows(p: Page, by: View): Row[] {
  const rows = new Map<string, Row>();
  const put = (key: string, item: Item) => {
    const row = rows.get(key) || { key, years: new Map(), n: 0 };
    row.years.set(item.s.y, [...(row.years.get(item.s.y) || []), item]);
    row.n++;
    rows.set(key, row);
  };
  if (by === "fate") {
    for (const s of p.species) put(s.a.startsWith("(") ? "moved" : "stayed", { s, types: s.t || [] });
    const names = new Map(p.species.map((s) => [s.s, s.y]));
    for (const g of p.gone) if (!again(g, names)) put("another", { s: g, types: [] });
    return Object.keys(FATES).flatMap((k) => rows.get(k) || []);
  }
  const of = (t: Type) => (by === "c" ? countryOf(t) : t.w || "");
  for (const s of p.species) for (const key of new Set((s.t || []).map(of))) if (key) put(key, { s, types: s.t!.filter((t) => of(t) === key) });
  return [...rows.values()].sort((a, b) => b.n - a.n || a.key.localeCompare(b.key));
}

/** The year with species that is nearest to the place pressed, so that a small circle needs no exact aim. */
export const nearest = (row: Row, year: number): number => [...row.years.keys()].reduce((a, b) => (Math.abs(b - year) < Math.abs(a - year) ? b : a));

const many = (n: number) => `${n} species`;
const link = (url: string, text: string, esc: Esc) => `<a href="${esc(url)}"${url.startsWith("/") ? "" : ` target="_blank" rel="noopener noreferrer"`}>${esc(text)}</a>`;

/** The species behind a row, or one year of it, each with the museum's record. Threatened or traded fishes keep place and record to themselves. */
export function evidenceHtml(row: Row, year: number | undefined, title: string, fish: (s: string, k?: string) => string, country: (code: string) => string, esc: Esc): string {
  const items = [...row.years].filter(([y]) => year === undefined || y === year).sort((a, b) => a[0] - b[0]).flatMap(([, list]) => list);
  const one = ({ s, types }: Item) => {
    if ("now" in s) return `<li><em>${esc(s.s)}</em> <span class="rv-care">${s.y}, today</span> ${fish(s.now, s.k)}</li>`;
    const t = types.find((x) => !x.x && x.g) || types[0];
    const said = !t ? "no type specimen found on GBIF" : t.x || types.some((x) => x.x) ? "place and record not shown: threatened or traded"
      : `${[t.p, country(countryOf(t))].filter(Boolean).map(esc).join(", ") || "no place given"}${t.g ? `, ${link(`https://www.gbif.org/occurrence/${t.g}`, `${t.h} ${t.n || "record"}`, esc)}` : ""}${types.length > 1 ? ` and ${types.length - 1} more` : ""}`;
    return `<li>${fish(s.s, s.k)} <span class="rv-care">${authorHtml(s.a, esc, { key: s.k, name: s.s })}: ${said}</span></li>`;
  };
  const list = (rows: Item[]) => `<ul class="bag-places">${rows.map(one).join("")}</ul>`;
  return `<h3>${title}${year === undefined ? "" : `, ${year}`}: ${many(items.length)}</h3>${list(items.slice(0, 8))}${items.length > 8 ? `<details class="col-more"><summary>${items.length - 8} more</summary>${list(items.slice(8))}</details>` : ""}`;
}

function chart(p: Page, by: View, label: (key: string) => string, esc: Esc): string {
  const rows = flowRows(p, by), shown = rows.slice(0, ROWS), all = [...p.species, ...p.gone].map((s) => s.y);
  const from = Math.min(...all), span = Math.max(...all) - from, most = Math.max(...shown.flatMap((r) => [...r.years.values()].map((x) => x.length)));
  const at = (y: number) => (((y - from) / span) * 100).toFixed(2), ticks = [];
  for (let y = Math.ceil(from / 10) * 10; y <= from + span; y += 10) ticks.push(y);
  const line = (r: Row, i: number) => {
    const j = by === "w" ? p.journeys?.find((x) => x.from === r.key) : undefined, kind = by === "w" ? senderKind(r.key) : "person";
    return `<li><span class="flow-name"><button type="button" class="link-btn" data-row="${i}">${esc(label(r.key))}</button>${kind === "government" ? ` <span class="rv-care">an office, not a person</span>` : ""}${j ? `<small>${link(j.url, j.title, esc)}${j.page ? ` · ${link(j.page, "profile", esc)}` : ""}</small>` : ""}</span>
      <span class="flow-strip" data-strip="${i}">${[...r.years].map(([y, x]) => `<i style="left:${at(y)}%;width:${Math.max(4, 24 * Math.sqrt(x.length / most)).toFixed(1)}px" title="${esc(label(r.key))}, ${y}: ${many(x.length)}"></i>`).join("")}</span><b>${r.n}</b></li>`;
  };
  return `<ul class="flow" data-from="${from}" data-span="${span}">${shown.map(line).join("")}</ul>
    <p class="flow-axis" aria-hidden="true"><span>${ticks.map((y) => `<i style="left:${at(y)}%">${y}</i>`).join("")}</span></p>
    <p class="rv-care">A circle is one year, its area the number of species, ${most} in the largest. The number at the end is the whole row.${rows.length > ROWS ? ` ${rows.length - ROWS} more ${by === "w" ? "senders" : "countries"}, with fewer species, are in “${by === "w" ? "Who sent them" : "Where they came from"}” above.` : ""} ${by === "fate"
      ? "Brackets around the author in a scientific name say that the species was first placed in another genus. Names that only changed in spelling or genus are not counted a second time."
      : `Counted from the type specimens on GBIF, so species without one there are missing. A species with specimens from two ${by === "w" ? "senders" : "countries"} counts in both rows.${by === "w" ? " A name is what the museum wrote on the label, as collector or giver. It does not prove that the two met." : ""}`}</p>`;
}

const VIEWS: [View, string][] = [["w", "Who sent them"], ["c", "Where they came from"], ["fate", "What became of the names"]];

export function flowHtml(p: Page, esc: Esc): string {
  if (!p.journeys) return "";
  const o = p.plates;
  return `<section class="rv-sec" id="flow"><h2>How the fishes reached ${esc(p.short)}, and what became of the names</h2>
    <p class="rv-sub">Each row is a sender, a country or an outcome, through the years in which ${esc(p.short)} named fishes. Press a name or a circle to see the species and museum records behind it.</p>
    <div class="life-chips" role="group" aria-label="What the rows show">${VIEWS.map(([v, text], i) => `<button type="button" class="life-chip${i ? "" : " on"}" data-view="${v}" aria-pressed="${!i}">${text}</button>`).join("")}</div>
    <div id="flow-chart"></div><div id="flow-proof" aria-live="polite"></div>
    ${o ? `<p class="rv-care">Who drew the fishes: of the ${o.plates} plates in ${link(o.url, o.book, esc)}, ${o.by.map(([who, page, n]) => `${n} are signed by ${link(page, who, esc)}`).join(" and ")} (${link(o.scans, "see the plates", esc)}). The artists of ${esc(p.short)}’s other books are not counted here.</p>` : ""}</section>`;
}

/** Fills the section and answers to its buttons; `country` gives the name of a country code. */
export function startFlow(p: Page, fish: (s: string, k?: string) => string, country: (code: string) => string, esc: Esc): void {
  const box = document.getElementById("flow"), out = document.getElementById("flow-chart"), proof = document.getElementById("flow-proof");
  if (!box || !out || !proof) return;
  let by: View = "w", rows: Row[] = [];
  const label = (key: string) => (by === "c" ? country(key) : by === "fate" ? FATES[key] : key);
  const draw = () => { rows = flowRows(p, by); out.innerHTML = chart(p, by, label, esc); proof.innerHTML = ""; };
  box.addEventListener("click", (e) => {
    const on = e.target as HTMLElement, view = on.closest<HTMLElement>("[data-view]"), row = on.closest<HTMLElement>("[data-row]"), strip = on.closest<HTMLElement>("[data-strip]");
    if (view) {
      by = view.dataset.view as View;
      box.querySelectorAll<HTMLElement>("[data-view]").forEach((b) => { b.classList.toggle("on", b === view); b.setAttribute("aria-pressed", String(b === view)); });
      draw();
    } else if (row || strip) {
      const r = rows[Number(row ? row.dataset.row : strip!.dataset.strip)], list = out.querySelector<HTMLElement>(".flow")!, wide = strip?.getBoundingClientRect();
      const year = wide ? nearest(r, Number(list.dataset.from) + (((e as MouseEvent).clientX - wide.left) / wide.width) * Number(list.dataset.span)) : undefined;
      proof.innerHTML = evidenceHtml(r, year, esc(label(r.key)), fish, country, esc);
      proof.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  });
  draw();
}
