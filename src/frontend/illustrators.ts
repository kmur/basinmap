// 2026-12-27: /illustrators?who=<id>, the people who drew the fishes. They stand in the one directory on /collector with
// collectors and authors; this is only the page of one person. A drawing is a historical document: it is never counted as a
// record, and today's name beside it says where that name comes from. Data: data-pipeline/illustrators.py.
// Unit-tested in tests/illustrators.test.mts.
import { bySurname, nationalities } from "./neighbours.ts";

/** as: the name written with the drawing; s, k: today's name and its key on our maps; how: who says so. */
export interface Drawing { id: string; as: string; s?: string; k?: string; how?: "holder" | "name"; date?: string; place?: string; holder: string; no: string; url: string; rights: string; rightsUrl: string; img: string; w: number; h: number; words?: string }
export interface Illustrator { id: string; name: string; short: string; years: string; nation: string[]; first: number; did: string; bio: string; sources: [string, string][]; with: [string, string, string][]; holdings: string; note: string; read: string; drawings: Drawing[] }

const plain = (s: any) => String(s ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const esc = (s: any) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const many = (n: number, one: string) => `${n.toLocaleString("en-US")} ${one}${n === 1 ? "" : "s"}`;
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "23 August 1865", "August 1865" or "1865": never more than the holder's catalogue says. */
export function drawnOn(date = ""): string {
  const [y, m, d] = date.split("-").map(Number);
  return !y ? "" : !m ? String(y) : `${d ? `${d} ` : ""}${MONTHS[m - 1]} ${y}`;
}

/** The drawings with every word typed, in either name, the place, the date or the number. */
export function finding(rows: Drawing[], text: string): Drawing[] {
  const words = plain(text).split(/\s+/).filter(Boolean);
  return words.length ? rows.filter((d) => { const t = plain([d.as, d.s, d.place, drawnOn(d.date), d.no].join(" ")); return words.every((w) => t.includes(w)); }) : rows;
}

/** The species drawn, by name, each with how many drawings; a drawing without today's name is in none. */
export function speciesDrawn(rows: Drawing[]): { s: string; k?: string; n: number }[] {
  const m = new Map<string, { s: string; k?: string; n: number }>();
  for (const d of rows) if (d.s) { const x = m.get(d.s) || { s: d.s, k: d.k, n: 0 }; x.n++; m.set(d.s, x); }
  return [...m.values()].sort((a, b) => a.s.localeCompare(b.s));
}

/** What the name under a drawing rests on. */
export function nameRests(d: Pick<Drawing, "s" | "how">): string {
  if (!d.s) return "Not matched to a species in use today";
  return d.how === "holder" ? "Today’s name as the library gives it" : "Today’s name for the name written with the drawing; nobody has checked the fish itself";
}

const fish = (s: string, k?: string) => (k ? `<a href="/?report=species&amp;species=${encodeURIComponent(k)}"><em>${esc(s)}</em></a>` : `<em>${esc(s)}</em>`);

export function figure(d: Drawing, by: string): string {
  const when = [d.place, drawnOn(d.date)].filter(Boolean).join(", ");
  return `<figure class="ill" id="d-${esc(d.id)}"><a href="${esc(d.url)}" target="_blank" rel="noopener noreferrer"><img src="${esc(d.img)}" width="${d.w}" height="${d.h}" loading="lazy" alt="Drawing by ${esc(by)}, labelled ${esc(d.as)}" /></a>
    <figcaption><strong>${d.s ? fish(d.s, d.k) : esc(d.as)}</strong>${d.s ? `<span>Labelled “${esc(d.as)}”</span>` : ""}${when ? `<span>${esc(when)}</span>` : ""}${d.words ? `<span>Written on it: “${esc(d.words)}”</span>` : ""}
    <span class="rv-care">${esc(nameRests(d))}.</span><span class="rv-care">${esc(d.holder)}, ${esc(d.no)}. <a href="${esc(d.rightsUrl)}" target="_blank" rel="noopener noreferrer">${esc(d.rights)}</a></span></figcaption></figure>`;
}

const FIRST = 24;

function draw(p: Illustrator, $: (id: string) => any): void {
  const drawn = speciesDrawn(p.drawings);
  $("col-out").innerHTML = `<section class="rv-sec"><p class="rv-sub col-bio">${esc(p.bio)} <span class="rv-care">Sources: ${p.sources.map(([t, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(t)}</a>`).join(", ")}.</span></p>
      <dl class="col-facts"><div><dt>Drawings here</dt><dd>${p.drawings.length}</dd></div><div><dt>Species matched</dt><dd>${drawn.length}</dd></div></dl></section>
    <div class="bag-two"><div class="rv-panel"><h3>Worked with</h3><ul class="bag-places">${p.with.map(([t, u, what]) => `<li>${u ? `<a href="${esc(u)}">${esc(t)}</a>` : esc(t)} <span class="rv-care">${esc(what)}</span></li>`).join("")}</ul></div>
      <div class="rv-panel"><h3>Where the drawings are</h3><p>${esc(p.holdings)}</p></div>
      ${drawn.length ? `<div class="rv-panel"><h3>Species drawn</h3><details class="col-more"><summary>All ${drawn.length} species</summary><ul class="bag-places">${drawn.map((x) => `<li>${fish(x.s, x.k)} <span class="rv-care">${many(x.n, "drawing")}</span></li>`).join("")}</ul></details></div>` : ""}</div>
    <section class="rv-sec" id="drawings"><h2>The drawings</h2><div class="col-find"><input id="col-q" type="search" autocomplete="off" placeholder="Fish, place or year" aria-label="Find in these drawings" /></div>
      <p class="rv-care" id="col-count" aria-live="polite"></p><div class="ills" id="col-rows"></div><button type="button" class="btn" id="col-all" hidden></button></section>
    <section class="rv-sec"><h2>What this can and cannot tell you</h2><p class="rv-sub">A drawing shows what an artist saw, often the colours of a living fish that a museum jar has lost. It is not a record of where a species lives, and it is counted in none of our maps or numbers. The name written with it is that of its time. Today’s name is a match of names, not a new identification of the fish. ${esc(p.note)}</p></section>`;
  let whole = false;
  const q = $("col-q"), fill = () => {
    const rows = finding(p.drawings, q.value), cut = !whole && rows.length > FIRST;
    $("col-rows").innerHTML = (cut ? rows.slice(0, FIRST) : rows).map((d) => figure(d, p.name)).join("");
    $("col-count").textContent = rows.length ? `${many(rows.length, "drawing")}${cut ? `, the first ${FIRST} shown` : ""}` : "No drawing has all of these words.";
    $("col-all").hidden = !cut;
    $("col-all").textContent = `Show all ${rows.length}`;
  };
  q.value = new URLSearchParams(window.location.search).get("q") || "";
  q.addEventListener("input", () => { whole = false; fill(); });
  $("col-all").addEventListener("click", () => { whole = true; fill(); });
  fill();
  if (q.value) $("drawings").scrollIntoView();
}

async function start(): Promise<void> {
  const $ = (id: string): any => document.getElementById(id);
  const read = async (file: string) => { const r = await fetch(`/${file}.json`); if (!r.ok) throw new Error(String(r.status)); return (await r.json()) as any; };
  try {
    const { people }: { people: Illustrator[] } = await read("illustrators");
    const who = plain(new URLSearchParams(window.location.search).get("who")), here = people.find((p) => p.id === who);
    if (!here) { window.location.replace("/collector"); return; }
    const p: Illustrator = await read(`illustrator-${here.id}`);
    document.title = `${p.name}, illustrator · basinmap.org`;
    $("col-title").textContent = p.name;
    $("col-lead").textContent = [nationalities(p.nation), "illustrator", p.years].filter(Boolean).join(", ");
    $("col-people").innerHTML = `<a class="life-chip" href="/collector">All people</a>${bySurname(people).map((o) => `<a class="life-chip${o === here ? " on" : ""}" href="/illustrators?who=${esc(o.id)}"${o === here ? ' aria-current="page"' : ""}>${esc(o.short)}</a>`).join("")}`;
    $("col-data").textContent = `Drawings and their labels: ${[...new Set(p.drawings.map((d) => d.holder))].join(", ")}. Read on ${new Date(`${p.read}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}.`;
    draw(p, $);
  } catch (_err) {
    $("col-out").innerHTML = `<p class="banner">The drawings could not be read just now. Please try again in a moment.</p>`;
  }
}

if (typeof document !== "undefined") void start();
