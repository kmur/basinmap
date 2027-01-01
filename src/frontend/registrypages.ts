// 2027-01-01: /museum and /publication, the pages of museums and publications that have a number in data-pipeline/registry. Without an id
// the page is the list of all of them. The connections are read from the same rows as those on the pages of people and journeys, so a new
// link stands on both pages at once. Unit-tested in tests/registrypages.test.mts.
import { connectionsHtml, type Ties } from "./connections.ts";
import { fold } from "./globalsearch.ts";
import { readJson } from "./riverdata.ts";

type Esc = (s: any) => string;
export interface Museum { id: string; name: string; city: string; country: string; codes: string[]; url: string; same: Record<string, string>; collections: { name: string; codes: string[]; same: Record<string, string> }[]; species: number; types: [string, number][]; countries: [string, number][]; people: [string, string, number][]; ties?: Ties }
export interface Publication { id: string; title: string; year: number; in?: string; access?: string; url: string; doi: string; authors: [string, string?][]; species: [string, string][]; ties?: Ties }

const escape: Esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" } as any)[c]);
const num = (n: number) => n.toLocaleString("en-US");
const country = (code: string) => { try { return new Intl.DisplayNames(["en"], { type: "region" }).of(code) || code; } catch (_err) { return code; } };
const out = (url: string, text: string, esc: Esc) => `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(text)} ↗</a>`;
const MOST = 20;
const list = (rows: string[], what: string) => `<ul class="bag-places">${rows.slice(0, MOST).join("")}</ul>${rows.length > MOST ? `<details class="col-more"><summary>All ${rows.length} ${what}</summary><ul class="bag-places">${rows.slice(MOST).join("")}</ul></details>` : ""}`;
const panel = (title: string, body: string) => (body ? `<div class="rv-panel"><h3>${title}</h3>${body}</div>` : "");
/** What the page's own first lines say already is not said again among the connections. */
const without = (ties: Ties | undefined, kinds: string[]): Ties => ({ links: (ties?.links || []).filter((t) => t.p || !kinds.includes(t.k)) });

export const museumName = (m: { name: string; city: string }) => (m.name.includes(m.city) ? m.name : `${m.name}, ${m.city}`);

export function museumHtml(m: Museum, esc: Esc): string {
  const codes = m.codes.filter((c) => c.length < 20), ids = [out(m.url, "The museum’s site", esc), m.same.grscicoll ? out(`https://www.gbif.org/grscicoll/institution/${m.same.grscicoll}`, "GRSciColl", esc) : "", m.same.ror ? out(`https://ror.org/${m.same.ror}`, "ROR", esc) : "", m.same.wikidata ? out(`https://www.wikidata.org/wiki/${m.same.wikidata}`, "Wikidata", esc) : ""].filter(Boolean);
  return `<p class="rv-lead">${esc(m.city)}, ${esc(country(m.country))}. Museum code on specimens: ${esc(codes.join(", "))}. ${m.species ? `It keeps the first specimen we show for ${num(m.species)} species.` : ""}</p>
    <p>${ids.join(" · ")}</p>
    ${m.collections.length ? `<p>Its collection of ${m.collections.length > 1 ? "these animals" : "fishes"} in GRSciColl, the register of collections: ${m.collections.map((c) => out(`https://www.gbif.org/grscicoll/collection/${c.same.grscicoll}`, c.name, esc)).join(", ")}. A museum and its collections have numbers of their own there.</p>` : ""}
    ${connectionsHtml(without(m.ties, ["includes"]), esc)}
    ${panel("Names most often on these first specimens", list(m.people.map(([n, u, c]) => `<li><a href="${esc(u)}">${esc(n)}</a> <span class="rv-care">${num(c)} species</span></li>`), "people"))}
    ${panel("Where most of them came from", list(m.countries.map(([c, n]) => `<li><a href="/place?in=${esc(c)}">${esc(country(c))}</a> <span class="rv-care">${num(n)} species</span></li>`), "countries"))}
    ${m.species ? `<p class="rv-care">Counted from the one type specimen that we show for each species, not from the whole collection: ${m.types.slice(0, 5).map(([t, n]) => `${num(n)} ${esc(t.toLowerCase())}${n === 1 ? "" : "s"}`).join(", ")}. Names stand here only where the way the museum writes them was checked and the person has a page; some gave the specimen and did not collect it. Countries are today’s.</p>` : ""}`;
}

export function publicationHtml(p: Publication, esc: Esc): string {
  const who = p.authors.map(([n, u]) => (u ? `<a href="${esc(u)}">${esc(n)}</a>` : esc(n))), by = who.length > 1 ? `${who.slice(0, -1).join(", ")} and ${who[who.length - 1]}` : who[0];
  return `<p class="rv-lead">By ${by}, ${p.year}.</p>
    ${p.in ? `<p>${esc(p.in)}.</p>` : ""}
    <p>${p.url ? out(p.url, p.access === "free" ? "Read it free online" : "Where it is published", esc) : "We have not linked a free copy of it yet."}${p.doi ? ` <span class="rv-care">DOI ${esc(p.doi)}</span>` : ""}</p>
    ${panel("Species first described here", p.species.length ? `${list(p.species.map(([k, n]) => `<li><a href="/?report=species&amp;species=${esc(encodeURIComponent(k))}"><em>${esc(n)}</em></a></li>`), "species")}<p class="rv-care">By the names they have today, as the Catalogue of Life cites them. The list can be incomplete: for many species it has no such citation, and names that were merged into another species later, and animals without a map here, are missing too. An author need not have collected the specimens.</p>` : "")}
    ${connectionsHtml(without(p.ties, ["written by"]), esc)}
    <p>Have you the paper as a PDF? <a href="/papers">Papers and data</a> reads its species list and compares it with GBIF.</p>`;
}

export const museumRow = (m: any, esc: Esc) => `<li><a href="/museum?id=${esc(m.id)}">${esc(museumName(m))}</a> <span class="rv-care">${esc(country(m.country))} · first specimens of ${num(m.species)} species</span></li>`;
export const publicationRow = (p: any, esc: Esc) => `<li><a href="/publication?id=${esc(p.id)}">${esc(p.title)}</a> <span class="rv-care">${esc(p.authors.map((a: string[]) => a[0]).join(", "))}, ${p.year}${p.species ? ` · ${num(p.species)} species` : ""}${p.access === "free" ? " · free to read" : ""}</span></li>`;
/** Every word typed stands somewhere in the row. */
export const fits = (row: any, q: string) => { const text = fold([row.name, row.city, row.country && country(row.country), ...(row.codes || []), row.title, row.year, ...(row.authors || []).map((a: string[]) => a[0])].filter(Boolean).join(" ")); return fold(q).split(" ").filter(Boolean).every((w) => text.includes(w)); };

async function start(main: any): Promise<void> {
  const kind: "museum" | "publication" = main.dataset.kind, asked = new URLSearchParams(window.location.search).get("id") || "", $ = (id: string): any => document.getElementById(id);
  const tell = (said: string) => { $("rg-list").innerHTML = `<li class="banner">${said}</li>`; };
  if (/^b[mp]-\d{4,}$/.test(asked)) {
    try {
      const doc = await readJson(`/${kind}-${asked}.json`);
      if (doc?.id !== asked) throw new Error("none");
      const name = kind === "museum" ? museumName(doc) : doc.title;
      document.title = `${name} · basinmap.org`;
      $("rg-h1").textContent = name; $("rg-up").hidden = false;
      $("rg-body").innerHTML = kind === "museum" ? museumHtml(doc, escape) : publicationHtml(doc, escape);
      return;
    } catch (_err) { /* the list, with a word on it */ }
  }
  try {
    const rows: any[] = (await readJson(`/${kind}s.json`)).rows, q = $("rg-q"), row = kind === "museum" ? museumRow : publicationRow;
    rows.sort(kind === "museum" ? (a, b) => b.species - a.species : (a, b) => a.authors[0][0].split(" ").pop()!.localeCompare(b.authors[0][0].split(" ").pop()!) || a.year - b.year);
    const draw = () => { const hits = rows.filter((r) => fits(r, q.value)); $("rg-list").innerHTML = hits.map((r) => row(r, escape)).join(""); $("rg-said").textContent = `${asked && !q.value ? `“${asked}” is not among them. ` : ""}${hits.length} of ${rows.length} ${kind}s`; };
    q.value = new URLSearchParams(window.location.search).get("q") || "";
    q.addEventListener("input", draw);
    draw();
  } catch (_err) { tell("The list could not be read just now. Please try again in a moment."); }
}

const main = typeof document !== "undefined" ? document.getElementById("main") : null;
if (main?.dataset.kind && document.getElementById("rg-body")) void start(main);
