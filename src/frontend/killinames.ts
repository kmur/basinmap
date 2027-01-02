// 2026-12-25: /killi-names, what became of the old killifish names: eight chapters (Haplochilus, Fundulus, Aphyosemion,
// Roloffia, Cynolebias, Rivulus, Cyprinodon, Aphanius), each with where its species are today, and a search over every name a killifish has carried.
// The names are read ahead of time (data-pipeline/killi_names.py). ?q=<name> opens one. Unit-tested in tests/killinames.test.mts.

import { fetchWithin } from "./fetchwithin.ts";
import { authorHtml } from "./people.ts";
import { genusUrl } from "./genuslinks.ts";

export interface Name { s: string; a: string; y: number; f: string; g: string[]; n: string[]; o: [string, string][]; k?: string }
export interface Chapter { id: string; genera: string[]; title: string; when: string; text: string[]; sources: [string, string][] }
export interface Doc { read: string; left: { goodeids: number; livebearers: number }; notes: Record<string, string>; genera: Record<string, number>; chapters: Chapter[]; species: Name[] }

const plain = (s: any) => String(s ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z ]+/g, " ").replace(/\s+/g, " ").trim();
const genusOf = (name: string) => name.split(" ")[0];

/** The species that have carried a genus name, by the genus they are in today, most first. */
export function todayOf(species: Name[], genus: string): { genus: string; species: Name[] }[] {
  const by = new Map<string, Name[]>();
  for (const r of species) if (r.g.includes(genus)) by.set(genusOf(r.s), [...(by.get(genusOf(r.s)) || []), r]);
  return [...by].map(([g, rows]) => ({ genus: g, species: rows })).sort((a, b) => b.species.length - a.species.length || a.genus.localeCompare(b.genus));
}

/** gularis, gulare: the ending follows the genus, so it does not count. */
const stem = (w: string) => (w.length > 5 ? w.replace(/(?:orum|arum|us|um|is|er|ra|rum|ii|a|e|i)$/, "") : w);

/** Every name of a species: today's, the first, the same name under other genera, then names once given to it. */
const namesOf = (row: Name): string[] => {
  const own = (n: string) => stem(plain(n).split(" ").pop() || "") === stem(plain(row.s).split(" ").pop() || "");
  return [row.s, ...(row.f ? [row.f] : []), ...row.n.filter(own), ...row.o.map((o) => o[0]), ...row.n.filter((n) => !own(n))];
};

/** A genus typed alone, and the genera its species are in today, most first; undefined if it is no genus name of a killifish. */
export function genusLook(doc: Pick<Doc, "genera" | "species">, typed: string): { genus: string; year: number; today: [string, number][] } | undefined {
  const genus = Object.keys(doc.genera).find((g) => plain(g) === plain(typed));
  if (!genus) return undefined;
  const n = new Map<string, number>();
  for (const r of doc.species) if (namesOf(r).some((x) => genusOf(x) === genus)) n.set(genusOf(r.s), (n.get(genusOf(r.s)) || 0) + 1);
  return { genus, year: doc.genera[genus], today: [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])) };
}

/** The species that carry or carried the name typed: whole names first, then a genus, then a last word alone (Panchax is both), then parts. */
export function lookUp(species: Name[], typed: string): { row: Name; as: string }[] {
  // "Aph. gardneri", "Fp gardneri Makurdi": an abbreviated genus is any genus that has the species
  const words = plain(typed).split(" ").filter(Boolean);
  if (!words.length || words.join("").length < 3) return [];
  const [g, e] = words;
  const out: { row: Name; as: string; rank: number }[] = [];
  for (const row of species) {
    const names = namesOf(row);
    let best = { as: "", rank: 9 };
    for (const n of names) {
      const p = plain(n).split(" "), last = p[p.length - 1];
      let rank = 9;
      if (e) {
        const same = stem(last) === stem(e);
        rank = p[0] === g && same ? 0 : same && g.length <= 4 && p[0].startsWith(g === "fp" ? "fundulopanchax" : g) ? 1 : p[0] === g && last.startsWith(e) ? 2 : same ? 3 : 9;
      } else rank = p[0] === g ? 1 : stem(last) === stem(g) ? 1.5 : g.length > 3 && (last.startsWith(g) || p[0].startsWith(g)) ? 3 : 9;
      if (rank < best.rank) best = { as: n, rank };
    }
    if (best.rank < 9) out.push({ row, ...best });
  }
  const top = Math.min(...out.map((x) => x.rank));
  return out.filter((x) => (top <= 1 ? x.rank < 2 : x.rank === top)).filter((x) => top > 0 || x.rank === 0).sort((a, b) => a.rank - b.rank || a.row.s.localeCompare(b.row.s)).map(({ row, as }) => ({ row, as }));
}

/** How many of the species known before a year were first described in each genus, most first. */
export function firstBefore(species: Name[], year: number): { known: number; genera: [string, number][] } {
  const rows = species.filter((r) => r.y < year), n = new Map<string, number>();
  for (const r of rows) if (r.f) n.set(genusOf(r.f), (n.get(genusOf(r.f)) || 0) + 1);
  return { known: rows.length, genera: [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])) };
}

/** What to say of a name once given to a fish of this species; the older one normally wins, so an older one needs a reason. */
export function givenText(doc: Pick<Doc, "notes">, row: Name, given: [string, string]): string {
  const why = whyNot(doc, row, given);
  return `${given[1]} gave that name to a fish that is counted as this species today.${why ? ` ${why}` : ""}`;
}

/** Why a name older than today's is not used, or "" for a younger one. */
export function whyNot(doc: Pick<Doc, "notes">, row: Name, given: [string, string]): string {
  const older = Number((given[1].match(/\d{4}/g) || []).pop() || 9999) < row.y;
  return doc.notes[given[0]] || (older ? "It is older than today’s name, and the older name normally wins; our sources do not say why this one is not used." : "");
}

const esc = (s: any) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" } as any)[c]);
const $ = (id: string): any => document.getElementById(id);
const many = (n: number, one: string, more = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : more}`;
const link = (r: Name) => (r.k ? `<a href="/?dataset=default&amp;report=species&amp;species=${encodeURIComponent(r.k)}"><em>${esc(r.s)}</em></a>` : `<em>${esc(r.s)}</em>`);

/** A name in italics, but not its "var.". */
const called = (name: string) => `<em>${esc(name).replace(" var. ", "</em> var. <em>")}</em>`;

function bars(doc: Doc, genus: string): string {
  const rows = todayOf(doc.species, genus), all = rows.reduce((n, r) => n + r.species.length, 0), top = rows[0]?.species.length || 1;
  const few = rows.filter((r) => r.species.length === 1 && r.genus !== genus), fold = few.length > 3 ? few : [];
  const line = (x: Name) => `<li>${link(x)} <span class="rv-care">${authorHtml(x.a, esc, { key: x.k, name: x.s })}${x.f && x.f !== x.s ? `, described as ${called(x.f)}` : ""}</span></li>`;
  return `<div class="rv-panel kn-bars"><h3>Where the ${many(all, "species", "species")} once called <em>${esc(genus)}</em> ${all === 1 ? "is" : "are"} today</h3>
    ${rows.filter((r) => !fold.includes(r)).map((r) => `<details><summary><em>${esc(r.genus)}</em><span class="kn-bar"><i${r.genus === genus ? ' class="same"' : ""} style="width:${((r.species.length / top) * 62).toFixed(1)}%"></i><span>${r.species.length}${r.genus === genus ? ' <span class="rv-care">kept the name</span>' : ""}</span></span></summary>
      <ul class="bag-places">${r.species.map(line).join("")}</ul><p class="rv-care"><a href="${genusUrl(r.genus)}">The genus <em>${esc(r.genus)}</em> and all its species</a></p></details>`).join("")}
    ${fold.length ? `<details class="kn-few"><summary>${fold.length} more genera with one species each</summary><ul class="bag-places">${fold.map((r) => line(r.species[0])).join("")}</ul></details>` : ""}</div>`;
}

/** Genus names in the text in italics, as they are written. */
function prose(doc: Doc, text: string): string {
  return esc(text).replace(/[A-Z][a-z]+/g, (w) => (doc.genera[w] ? `<em>${w}</em>` : w));
}

function chapter(doc: Doc, c: Chapter): string {
  return `<section class="rv-sec kn-chapter" id="${esc(c.id)}"><h2>${prose(doc, c.title)}</h2><p class="rv-care">${esc(c.when)}</p>${c.text.map((t) => `<p class="kn-text">${prose(doc, t)}</p>`).join("")}
    ${c.genera.map((g) => bars(doc, g)).join("")}
    <p class="rv-care">Sources: ${c.sources.map(([t, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(t)}</a>`).join(", ")}.</p></section>`;
}

/** Genera that once held one of these killifishes and are used today for fishes the page does not cover. */
const OTHER_FISHES = new Set(["Cobitis", "Crenichthys", "Esox", "Gambusia", "Heterandria", "Limia", "Oryzias", "Poecilia", "Semotilus", "Zoogoneticus"]);

/** What became of a genus that was typed alone. */
/** 2027-01-02: genera that recent work uses and the Catalogue of Life, whose names we use, does not (yet): "is now Austrolebias" said
 *  the newer name was the old one. */
const REVISIONS: { from: string; names: Set<string>; html: string }[] = [
  { from: "Austrolebias", names: new Set(["Acantholebias", "Acrolebias", "Amatolebias", "Argolebias", "Cypholebias", "Garcialebias", "Gymnolebias", "Matilebias", "Megalebias", "Titanolebias"]),
    html: `In 2023 Alonso and others split <em>Austrolebias</em> into several genera, this one among them (<a href="https://doi.org/10.5281/zenodo.8326350" target="_blank" rel="noopener">From the mud to the tree</a>). The Catalogue of Life, whose names we use, keeps these fishes in <em>Austrolebias</em>, so here they stand under that name. Other sources use the newer one. Both mean the same fish.` },
];
const revisionOf = (name: string, today: string) => REVISIONS.find((r) => r.from === today.split(" ")[0] && r.names.has(name.split(" ")[0]));

function genusCard(doc: Doc, typed: string): string {
  const g = genusLook(doc, typed);
  if (!g) return "";
  const kept = g.today.find(([n]) => n === g.genus)?.[1] || 0, rest = g.today.filter(([n]) => n !== g.genus), SHOWN = 6;
  const list = rest.slice(0, SHOWN).map(([n, c]) => `<a href="${genusUrl(n)}"><em>${esc(n)}</em></a> (${c})`).join(", ") + (rest.length > SHOWN ? ` and ${rest.length - SHOWN} more` : "");
  return `<div class="rv-panel kn-hit"><p style="margin:0"><strong><em>${esc(g.genus)}</em></strong> ${kept ? `is a genus name of ${g.year} and still in use, for ${many(kept, "species", "species")} here.` : OTHER_FISHES.has(g.genus) ? `is a genus name of ${g.year} and still in use, but for other fishes. No species here is called that today.` : `is a genus name of ${g.year}. No species here is called that today.`}</p>
    ${doc.notes[g.genus] ? `<p class="rv-care">${prose(doc, doc.notes[g.genus])}</p>` : ""}
    ${list ? `<p class="rv-care">${kept ? "Others that have carried it are now in" : "The species that have carried it are now in"} ${list}. Names since joined with another species are counted too.</p>` : ""}</div>`;
}

function found(doc: Doc, typed: string): string {
  if (plain(typed).replace(/ /g, "").length < 3) return "";
  const hits = lookUp(doc.species, typed), SHOWN = 20;
  if (!hits.length) return `<p class="rv-panel">No killifish here carries or carried that name. Check the spelling, or type only the last word. Goodeids and livebearers, such as guppies and platies, are not covered.</p>`;
  const revised = hits.map((h) => revisionOf(h.as, h.row.s)).find(Boolean);
  return `${genusCard(doc, typed)}${revised ? `<p class="rv-panel">${revised.html}</p>` : ""}<p class="rv-care">${many(hits.length, "species", "species")}${hits.length > SHOWN ? `, the first ${SHOWN} shown` : ""}</p>${hits.slice(0, SHOWN).map(({ row, as }) => {
    const chain = row.g.map((g) => `<li><em>${esc(g)}</em></li>`).join("");
    const last = (n: string) => stem(plain(n).split(" ").pop() || "");
    const given = row.o.find((o) => o[0] === as) || (last(as) === last(row.s) ? undefined : row.o.find((o) => last(o[0]) === last(as)));
    const others = row.o.filter((o) => o !== given), older = others.filter((o) => whyNot(doc, row, o));
    return `<div class="rv-panel kn-hit"><p style="margin:0">${as === row.s ? "" : `<em>${esc(as)}</em> ${revisionOf(as, row.s) ? "stands here as" : "is now"} `}<strong>${link(row)}</strong> <span class="rv-care">${authorHtml(row.a, esc, { key: row.k, name: row.s })}</span></p>
      ${given ? `<p class="rv-care">${prose(doc, givenText(doc, row, given))}</p>` : ""}
      ${row.g.length > 1 ? `<ol class="kn-chain" aria-label="Genera it has been in">${chain}</ol>` : `<p class="rv-care">No other genus known here.</p>`}
      ${row.f && row.f !== row.s ? `<p class="rv-care">First described in ${row.y} as ${called(row.f)}.</p>` : ""}
      ${others.length ? `<p class="rv-care">Also counted as this species: ${others.slice(0, 6).map((o) => `<em>${esc(o[0])}</em> ${authorHtml(o[1], esc, { name: o[0] })}`).join("; ")}${others.length > 6 ? ` and ${others.length - 6} more` : ""}.</p>` : ""}${older.map((o) => `<p class="rv-care"><em>${esc(o[0])}</em>: ${prose(doc, whyNot(doc, row, o))}</p>`).join("")}</div>`;
  }).join("")}`;
}

async function start(): Promise<void> {
  const out = $("kn-out");
  try {
    const r = await fetchWithin("/killi-names.json");
    if (!r.ok) throw new Error(String(r.status));
    const doc: Doc = await r.json();
    const then = firstBefore(doc.species, 1924), now = new Set(doc.species.map((s) => genusOf(s.s))).size;
    out.innerHTML = `<nav class="life-chips" aria-label="Chapters" style="margin-top:1.4rem">${doc.chapters.map((c) => `<a class="life-chip" href="#${esc(c.id)}">${esc(c.genera[0])}</a>`).join("")}</nav>
      <dl class="col-facts"><div><dt>Known before 1924</dt><dd>${then.known}</dd></div>${then.genera.slice(0, 3).map(([g, n]) => `<div><dt>described as ${esc(g)}</dt><dd>${n}</dd></div>`).join("")}<div><dt>Known today</dt><dd>${doc.species.length.toLocaleString("en-US")}</dd></div><div><dt>in genera</dt><dd>${now}</dd></div></dl>
      <p class="rv-care">Choose a genus in any list to see its species.</p>
      ${doc.chapters.map((c) => chapter(doc, c)).join("")}
      <section class="rv-sec"><h2>What this can and cannot tell you</h2><p class="rv-sub">The ${doc.species.length.toLocaleString("en-US")} species are today’s accepted egg-laying killifishes of the whole world. Left out are the ${doc.left.goodeids} goodeids and the ${doc.left.livebearers} livebearers, which belong to the same order; with them it has about ${(Math.round((doc.species.length + doc.left.goodeids + doc.left.livebearers) / 50) * 50).toLocaleString("en-US")} species. Subspecies are not counted. A species counts under an old genus if it was described in it or if the source lists it there later; combinations the source has missed are missing here. The genera of a species are given with the one it was described in first and today’s last; those between are in the order the genera were published, which need not be the order of the moves. An author in brackets described the fish in another genus. Specialists do not agree on every split, and other lists may use another genus.</p></section>`;
    $("kn-data").innerHTML = `Names: <a href="https://www.gbif.org/dataset/d7dddbf4-2cf0-4f39-9b2a-bb099caae36c">GBIF Backbone Taxonomy</a> (CC BY 4.0), corrected and completed with the <a href="https://www.checklistbank.org/dataset/317069">Catalogue of Life</a> (CC BY 4.0), read on ${esc(new Date(`${doc.read}T12:00:00Z`).toLocaleDateString("en-US", { day: "numeric", month: "long", year: "numeric" }))}.`;
    const q = $("kn-q");
    const look = () => {
      $("kn-found").innerHTML = found(doc, q.value);
      const u = new URL(window.location.href);
      if (q.value.trim()) u.searchParams.set("q", q.value.trim()); else u.searchParams.delete("q");
      window.history.replaceState(null, "", u);
    };
    q.addEventListener("input", look);
    $("kn-form").addEventListener("submit", (e: any) => { e.preventDefault(); look(); });
    q.value = new URLSearchParams(window.location.search).get("q") || "";
    if (q.value) look();
    if (window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
  } catch (_err) {
    out.innerHTML = `<p class="banner">The names could not be read just now. Please try again in a moment.</p>`;
  }
}

if (typeof document !== "undefined" && document.getElementById("kn-out")) void start();
