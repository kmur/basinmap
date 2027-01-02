// 2026-12-26: /ichthyologists, the people who named the freshwater fishes or looked after them. /collector shows what somebody
// caught; this shows what somebody named, where the type specimens came from and who sent them. ?who=<id> opens one person.
// Read ahead of time by data-pipeline/ichthyologists.py: ichthyologists.json for the front page, ichthyologist-<id>.json for a person.
import { fetchWithin } from "./fetchwithin.ts";
import { asideHtml, authorHtml, pageUnder, labelHtml, peopleIndex } from "./people.ts";
import { connectionsHtml, eponymsHtml, firstHtml, type Eponym, type Ties } from "./connections.ts";
import { kindsOn } from "./fishkinds.ts";
import { NAME_TERMS, glossHtml } from "./glossary.ts";
import { eponymsLine, goneByReason, namesGiven, type Why } from "./peoplefacts.ts";
import { countryCell, countryOf, placeNote, placeOn, recounted, usePlaces } from "./labelplaces.ts";
import { saveCsv, typesToCheck } from "./repairs.ts";
import { origins } from "./origins.ts";
import { drawnHtml, portraitHtml, worksHtml, type Pictures } from "./personpictures.ts";
import { flowHtml, startFlow } from "./namingflow.ts";
import { sendersByKind } from "./senderkind.ts";
import { bionomiaLink, elsewhere, nationalities, neighbours } from "./neighbours.ts";

export interface Type { t: string; c: string; w?: string; d?: 1; x?: 1; p?: string; g?: number; n?: string; h?: string } // status, country, sender (d: known only as the giver); x: place and record left out
export interface Named { s: string; a: string; y: number; u?: 1; k?: string; m?: string; r?: number; b?: number; o: string; t?: Type[] } // u: provisional; m, r, b: map, records, basins
export interface Gone { s: string; y: number; now: string; k?: string; also?: string[]; why?: Why }
export interface Author extends Pictures { id: string; name: string; short: string; years: string; nation?: string[]; kinds?: string[]; did?: string; bio: string; sources: [string, string][]; see?: [string, string][]; wikidata?: string; bionomia?: 1; bionomia_of?: [string, string]; species: Named[]; gone: Gone[];
  ties?: Ties; fam?: Record<string, string>; everywhere?: 1; also: [string, number][]; note: string; after: Eponym[]; collected?: { names: string[]; ways?: number; records: number; countries: [string, number][] };
  genera?: { s: string; a: string; y: number; n: number }[]; invented?: [string, string][]; invented_story?: string; read: string } // genera: n species today; invented: fishes that never were
export interface Card { id: string; name: string; short: string; years: string; kinds?: string[]; did?: string; species: number; genera?: number; gone: number; types: number; groups: string[] }

const plain = (s: any) => String(s ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function tally(rows: string[]): [string, number][] {
  const n = new Map<string, number>();
  for (const r of rows) if (r) n.set(r, (n.get(r) || 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

/** How many species have a type specimen from each country, or from each sender: ten jars of one fish count once. */
export const speciesBy = (rows: Named[], of: "c" | "w"): [string, number][] => tally(rows.flatMap((s) => [...new Set((s.t || []).map((t) => (of === "c" ? countryOf(t) : t.w || "")))]));

/** Of those, the species whose every type specimen from this sender was given, with no collector named. */
export const givenBy = (rows: Named[], who: string) => rows.filter((s) => { const from = (s.t || []).filter((t) => t.w === who); return from.length && from.every((t) => t.d); }).length;

/** The groups of fishes, most species first and "Other fishes" last, each with the map that shows most of them. */
export function groupsOf(p: Author): { name: string; n: number; url: string; shown: number }[] {
  return tally(p.species.map((s) => s.o)).sort((a, b) => Number(a[0] === "Other fishes") - Number(b[0] === "Other fishes")).map(([name, n]) => {
    const rows = p.species.filter((s) => s.o === name && s.k), map = tally(rows.map((s) => s.m!))[0]?.[0] || "";
    const keys = rows.filter((s) => s.m === map).map((s) => s.k!).slice(0, 200);
    const url = name !== "Other fishes" && keys.length > 1 ? `/?dataset=${encodeURIComponent(map)}&species=${keys.map(encodeURIComponent).join(",")}&label=${encodeURIComponent(`Named by ${p.short}`)}` : "";
    return { name, n, url, shown: url ? keys.length : 0 };
  });
}

/** Every year from the first to the last, with the species named in it. */
export function yearsOf(rows: Named[]): { y: number; n: number }[] {
  if (!rows.length) return [];
  const years = rows.map((r) => r.y), from = Math.min(...years), to = Math.max(...years);
  return Array.from({ length: to - from + 1 }, (_v, i) => ({ y: from + i, n: years.filter((y) => y === from + i).length }));
}

/** The type specimen that stands for the name, before the others of its series. */
export function mainType(s: Named): Type | undefined {
  const order = ["Holotype", "Lectotype", "Neotype", "Syntype", "Type", "Paralectotype", "Paratype"];
  return [...(s.t || [])].sort((a, b) => order.indexOf(a.t) - order.indexOf(b.t))[0];
}

/** The species with every word typed: in the fish, group, year, or the place, country or sender of a type specimen. */
export function matching(rows: Named[], text: string, country: (code: string) => string, kind: (name: string) => string = () => ""): Named[] {
  const words = plain(text).split(/\s+/).filter(Boolean);
  return words.length ? rows.filter((s) => { const t = plain([s.s, s.a, s.o, kind(s.s), ...(s.t || []).flatMap((x) => [x.p, placeOn(x)?.now, country(countryOf(x)), country(x.c), x.w, x.n, x.t])].join(" ")); return words.every((w) => t.includes(w)); }) : rows;
}

const LIFE: Record<string, [string, string]> = { fishes: ["freshwater fish", "freshwater fishes"], mussels: ["freshwater mussel", "freshwater mussels"], crayfishes: ["crayfish", "crayfishes"], frogs: ["poison frog", "poison frogs"] };

/** What to call the animals of a page: "freshwater fishes", or "freshwater fishes, crayfishes and poison frogs", and one of them. */
export function animals(kinds: string[] = ["fishes"]): { all: string; one: string; fishes: boolean; fresh: string } {
  const names = kinds.map((k) => LIFE[k][1]);
  return { all: names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names[0], one: kinds.length > 1 ? "species" : LIFE[kinds[0]][0], fishes: kinds.join() === "fishes", fresh: kinds.includes("frogs") ? "" : "freshwater " };
}
const KIND_GROUPS: Record<string, string> = { mussels: "Freshwater mussels", crayfishes: "Crayfishes", frogs: "Poison frogs" }; // `o` of a species that is no fish
const capital = (s: string) => s[0].toUpperCase() + s.slice(1);
const esc = (s: any) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" } as any)[c]);
const $ = (id: string): any => document.getElementById(id);
const many = (n: number, one: string, more = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : more}`;
const count = (n: number, [one, more]: string[]) => many(n, one, more);
const species = (n: number) => many(n, "species", "species");
const FIRST = 25;
let kind: (name: string) => string = () => ""; // "armored catfish", set for the person whose page is open

function countryName(code: string): string {
  if (!code) return "";
  if (code === "CD" || code === "CG") return code === "CD" ? "DR Congo" : "Republic of the Congo";
  try { return new Intl.DisplayNames(["en"], { type: "region" }).of(code) || code; } catch (_err) { return code; }
}
const fish = (s: string, k?: string) => (k ? `<a href="/?report=species&amp;species=${encodeURIComponent(k)}"><em>${esc(s)}</em></a>` : `<em>${esc(s)}</em>`);
const folded = (rows: string[], shown: number, what: string) => `<ul class="bag-places">${rows.slice(0, shown).join("")}</ul>${rows.length > shown ? `<details class="col-more"><summary>All ${rows.length} ${what}</summary><ul class="bag-places">${rows.slice(shown).join("")}</ul></details>` : ""}`;

function cards(people: Card[]): string {
  return `<div class="col-cards">${people.map((p) => `<a class="rv-panel col-card" href="/ichthyologists?who=${esc(p.id)}"><h2>${esc(p.name)}</h2>${p.years ? `<p class="rv-care">${esc(p.years)}</p>` : ""}<p>${p.species
    ? `Named ${p.species.toLocaleString("en-US")} ${animals(p.kinds).fresh}species still in use${p.genera ? `, and ${many(p.genera, "genus", "genera")}` : ""}${p.types ? `; type specimens of ${p.types} are on GBIF` : ""}.` : esc(p.did || "Looked after a museum’s fishes.")}</p>${p.groups.length ? `<p class="rv-care">${esc(p.groups.join(", "))}</p>` : ""}</a>`).join("")}</div>`;
}

function yearChart(rows: { y: number; n: number }[]): string {
  const W = 420, H = 150, top = Math.max(...rows.map((r) => r.n)), step = (W - 20) / rows.length;
  const bars = rows.map((r, i) => (r.n ? `<rect x="${(10 + i * step + step * 0.12).toFixed(1)}" y="${(H - 24 - (r.n / top) * 100).toFixed(1)}" width="${(step * 0.76).toFixed(1)}" height="${((r.n / top) * 100).toFixed(1)}" rx="1.5" fill="#0f766e"><title>${r.y}: ${species(r.n)}</title></rect>` : "")).join("");
  const best = rows.reduce((a, b) => (b.n > a.n ? b : a)), bx = 10 + (best.y - rows[0].y + 0.5) * step;
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Species named by year, ${rows[0].y} to ${rows[rows.length - 1].y}; most in ${best.y}, ${best.n}">${bars}<line x1="10" x2="${W - 10}" y1="${H - 24}" y2="${H - 24}" stroke="#94a3b8"/>
    <text x="${Math.max(48, Math.min(W - 48, bx)).toFixed(0)}" y="${H - 130}" text-anchor="middle" font-size="12" fill="#334155">${best.y}: ${best.n}</text>
    <text x="10" y="${H - 7}" font-size="12" fill="#475569">${rows[0].y}</text><text x="${W - 10}" y="${H - 7}" text-anchor="end" font-size="12" fill="#475569">${rows[rows.length - 1].y}</text></svg>`;
}

function row(s: Named): string {
  const t = mainType(s), more = (s.t?.length || 0) - 1;
  const place = !t ? `<span class="rv-care">No type specimen found on GBIF</span>` : `${t.x ? "Place not shown: threatened or traded" : `${esc(t.p || "No place given")}${placeNote(t)}`}${t.w ? `<br /><span class="rv-care">from ${labelHtml(t.w, esc, { museum: t.h, country: t.c })}</span>` : ""}`;
  const no = t?.g ? `${esc(t.h)} <a href="https://www.gbif.org/occurrence/${t.g}" target="_blank" rel="noopener noreferrer">${esc(t.n || "record")}</a>` : "";
  return `<tr><td>${fish(s.s, s.k)} <span class="rv-care">${authorHtml(s.a, esc, { key: s.k, name: s.s })}</span>${s.u ? ` <span class="col-type">provisional</span>` : ""}${kind(s.s) ? `<br /><span class="rv-care">${esc(kind(s.s))}</span>` : ""}</td><td>${place}</td><td>${t ? countryCell(t, countryName) : ""}</td><td>${t ? esc(t.t) : ""}</td><td>${no}${more > 0 ? ` <span class="rv-care">and ${more} more</span>` : ""}</td></tr>`;
}

/** What it is about, and what is missing. */
function about(p: Author, typed: number): string {
  const { all, fresh, fishes } = animals(p.kinds);
  return `${p.species.length ? `This page is about ${fishes ? "fishes" : all} that ${esc(p.short)} named, alone or with others, not about ${fishes ? "fishes" : "animals"} ${esc(p.short)} caught. A species is here if ${fresh ? "it lives in fresh water and " : ""}the Catalogue of Life still uses the name; “provisional” is the Catalogue’s own word for a name it has not settled. Brackets mean that the species was first placed in another genus. ` : ""}${typed
    ? `The type specimens are those ${p.everywhere ? "of all museums that are on GBIF under the name" : "of the Natural History Museum in London that are on GBIF"}. Countries are today’s, as the museum gives them. Where a place has another name today, or cannot be in that country, we say so below the label and give the source; the label stays as it is. The place of a threatened species is not shown.` : ""} ${esc(p.note)}`.trim();
}

function drawPerson(p: Author): void {
  const { all: life, one, fishes, fresh } = animals(p.kinds);
  const mussels = new Set(p.species.filter((s) => s.o === "Freshwater mussels").map((s) => s.s.split(" ")[0])); // the Catalogue has many without a family
  kind = kindsOn([...p.species.map((s) => s.s), ...p.gone.map((g) => g.now), ...(p.genera || []).map((g) => g.s)], p.fam || {}, (name) => (mussels.has(name.split(" ")[0]) ? "freshwater mussel" : ""));
  const out = $("col-out"), typed = p.species.filter((s) => s.t).length, years = yearsOf(p.species), groups = groupsOf(p);
  const moved = recounted(p.species.flatMap((s) => s.t || [])), check = typesToCheck(p);
  const lands = speciesBy(p.species, "c"), senders = speciesBy(p.species, "w"), also = p.also.filter(([, n]) => n);
  const button = (text: string, label = text) => `<button type="button" class="link-btn" data-find="${esc(text)}">${esc(label)}</button>`;
  const given = (w: string) => givenBy(p.species, w), counted = p.ties?.links?.some((t) => t.d && /^named species (collected by|from)/i.test(t.k));
  const kindsNamed = (p.kinds || ["fishes"]).map((k) => ({ word: LIFE[k], n: p.species.filter((s) => (KIND_GROUPS[k] || "") === (Object.values(KIND_GROUPS).includes(s.o) ? s.o : "")).length })).filter((x) => x.n);
  const elsewhereNamed = also.map(([name, n]) => `${name.toLowerCase()} (${n.toLocaleString("en-US")})`);
  const regrouped = p.species.filter((x) => x.a.startsWith("(")).length;
  const merged = namesGiven(p.gone), spelled = p.gone.filter((g) => g.why === "spelling").length;
  const gbif = p.collected ? `https://www.gbif.org/occurrence/search?${p.collected.names.map((n) => `recorded_by=${encodeURIComponent(n)}`).join("&")}` : "";
  const panel = (title: string, body: string, id = "") => `<div class="rv-panel"${id ? ` id="${id}"` : ""}><h3>${esc(title)}</h3>${body}</div>`;
  const panels = [
    connectionsHtml(p.ties, esc),
    worksHtml(p, esc),
    firstHtml(p.ties, p.short, esc, fish, kind),
    groups.length > 1 || groups[0]?.url ? panel(groups.length === 1 ? "On the map" : fishes ? "Kinds of fishes" : "Kinds of animals", `<ul class="bag-places">${groups.map((g) => `<li>${button(g.name)} <span class="rv-care">${species(g.n)}</span>${g.url ? ` <a href="${esc(g.url)}">${g.shown === g.n ? "On the map" : `${g.shown} on one map`}</a>` : ""}</li>`).join("")}</ul>`) : "",
    lands.length ? panel("Where they came from", `${folded(lands.map(([c, n]) => `<li>${button(countryName(c))} <span class="rv-care">${species(n)}</span></li>`), 10, "countries")}<p class="rv-care">Countries of the type specimens.${moved ? ` For ${many(moved, "specimen")} we count another country than the museum gives, or one where it gives none, with the reason in <a href="#col-list">the list</a>.` : ""}</p>`) : "",
    senders.length ? panel("Who sent them", `${sendersByKind(senders).map((g) => `${g.head ? `<p class="rv-care">${g.head}</p>` : ""}${folded(g.rows.map(([w, n]) => `<li>${button(w)} <span class="rv-care">${species(n)}${given(w) ? `, ${given(w) === n ? "" : `${given(w)} `}only as giver` : ""}</span>${asideHtml(w, esc, p.everywhere ? {} : { museum: "NHMUK" })}</li>`), g.head ? 4 : 10, g.head ? "labels" : "names")}`).join("")}<p class="rv-care">Species with a type specimen from each name, as ${p.everywhere ? "the museums write" : "the museum in London writes"} it, so one person can stand here under several spellings; we join them only where we are sure. A giver is not always the one who caught the fish.${counted ? ` Under Connections the numbers can differ: there a person’s spellings are joined, specimens caught after the species was named are left out${p.everywhere ? "" : ", and other museums count too, some of which name a collector where London has only a giver"}.` : ""}</p>`) : "",
    years.length > 1 ? panel("When they were named", `${yearChart(years)}<p class="rv-care">Species by the year of the name, only those still in use.</p>`) : "",
    p.genera?.length ? panel("Genera named", `${folded(p.genera.map((g) => `<li><em>${esc(g.s)}</em> <span class="rv-care">${kind(g.s) ? `${esc(kind(g.s))} · ` : ""}${g.y}, ${species(g.n)} today</span></li>`), 10, "genera")}<p class="rv-care">Genera of ${life} that are still in use, with all their living species, whoever named those.</p>`) : "",
    eponymsHtml(p.after, p.name, p.short, esc, fish),
    p.collected ? panel(p.kinds && !p.kinds.includes("fishes") ? `${capital(life)} collected` : "Fishes collected", `<p>${many(p.collected.records, p.kinds && !p.kinds.includes("fishes") ? "record" : "fish record")} on GBIF ${p.collected.records === 1 ? "names" : "name"} ${esc(p.short)} as collector, most of them from ${p.collected.countries.filter(([c]) => c && c !== "ZZ").slice(0, 4).map(([c, n]) => `${esc(countryName(c))} (${n})`).join(", ")}. <a href="${esc(gbif)}" target="_blank" rel="noopener noreferrer">See ${p.collected.ways ? "most of " : ""}them on GBIF</a></p>${p.collected.ways ? `<p class="rv-care">GBIF writes the name in ${p.collected.ways} ways; the link has the ${p.collected.names.length} most used. Records with only a surname or initial that others share are left out.</p>` : ""}`) : "",
    also.length && p.species.length ? panel(`Not only ${life}`, `<ul class="bag-places">${also.map(([name, n]) => `<li>${esc(name)} <span class="rv-care">${species(n)}</span></li>`).join("")}</ul><p class="rv-care">Also named by ${esc(p.short)} and still in use. Counted here, not listed.</p>`) : ""].join("");
  out.innerHTML = `<section class="rv-sec person-top">${portraitHtml(p, esc)}${bionomiaLink(p, esc)}<p class="rv-sub col-bio">${esc(p.bio)} <span class="rv-care">Sources: ${p.sources.map(([t, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(t)}</a>`).join(", ")}.</span>${elsewhere(p)}${p.see ? ` See also ${p.see.map(([t, u]) => `<a href="${esc(u)}">${esc(t)}</a>`).join(", ")}.` : ""}</p>
      ${p.species.length ? `<dl class="col-facts"><div><dt>${capital(life)} named, in use today</dt><dd>${p.species.length.toLocaleString("en-US")}</dd></div>${p.genera?.length ? `<div><dt>Genera named, in use today</dt><dd>${p.genera.length}</dd></div>` : ""}${typed ? `<div><dt>Of these species, with a type specimen ${p.everywhere ? "on GBIF" : "in London’s online records"}</dt><dd>${typed}</dd></div>` : ""}${merged ? `<div><dt>Names given but no longer used</dt><dd>${merged}</dd></div>` : ""}<div><dt>Named in</dt><dd>${years.length > 1 ? `${years[0].y} to ${years[years.length - 1].y}` : years[0].y}</dd></div></dl>
      <p class="rv-care col-scope">${kindsNamed.length > 1 ? `The ${p.species.length.toLocaleString("en-US")} species are ${kindsNamed.map((x) => count(x.n, x.word)).join(" and ")}. ` : ""}These figures cover only the animals basinmap has maps for, and only what its sources list. They are not ${esc(p.short)}’s whole work${elsewhereNamed.length ? `: the Catalogue of Life also credits ${esc(p.short)} with other species: ${elsewhereNamed.join(", ")}` : ""}.</p>
      <details class="col-more"><summary>What each figure counts</summary><ul class="bag-places">
        <li><b>${capital(life)} named:</b> species whose name by ${esc(p.short)}, alone or with others, the Catalogue of Life still uses.${fresh ? " Fishes that live only in the sea are not among them." : ""}</li>
        ${p.genera?.length ? `<li><b>Genera:</b> genera by ${esc(p.short)} that are still in use and hold at least one living ${fishes ? "freshwater fish" : "species of these groups"}. Genera since given up are not counted.</li>` : ""}
        ${typed ? `<li><b>Type specimens:</b> ${typed} of the ${p.species.length} species have a type specimen, under ${esc(p.short)}’s own name for the fish, in ${p.everywhere ? "the records that museums share on GBIF" : "the records that the Natural History Museum in London shares on GBIF"}. The other ${p.species.length - typed} can have theirs ${p.everywhere ? "" : "in another museum, or "}in a jar that is not online.</li>` : ""}
        ${p.gone.length ? `<li><b>Names no longer used:</b> ${merged ? `${count(merged, ["name", "names"])} given to what was taken for a new species.` : "none that was given to what was taken for a new species."}${spelled ? ` ${spelled} more on the list below ${spelled === 1 ? "is only another spelling and is" : "are only other spellings and are"} not counted.` : ""}</li>` : ""}</ul></details>` : ""}
      ${eponymsLine(p.after, p.short, kind, fish, esc)}</section>
    ${panels ? `<div class="bag-two">${panels}</div>` : ""}
    ${flowHtml(p, esc)}
    ${drawnHtml(p, esc)}
    ${p.species.length ? `<section class="rv-sec" id="col-list"><h2>${capital(life)} ${esc(p.short)} named</h2>
      ${p.species.length > 5 ? `<div class="col-find"><input id="col-q" type="search" autocomplete="off" placeholder="${fishes ? "Fish" : "Species"}, year, place or sender" aria-label="Find in these species" /></div>` : ""}
      <p class="rv-care" id="col-count" aria-live="polite"></p>
      <div class="col-scroll"><table class="col-table"><thead><tr><th>${fishes ? "Fish" : "Species"}, author and year</th><th>Type specimen from</th><th>Country</th><th>Kind of type</th><th>Museum and number</th></tr></thead><tbody id="col-rows"></tbody></table></div>
      ${glossHtml(NAME_TERMS)}
      <button type="button" class="btn" id="col-all" hidden>Show all</button></section>` : ""}
    ${check.n ? `<section class="rv-sec" id="repair"><h2>What could be improved</h2><p class="rv-sub">${many(check.n, "type specimen")} ${check.n === 1 ? "has" : "have"} on GBIF a country that does not fit the place on the label, or none.</p>
      <div class="rv-actions"><button type="button" class="btn" id="col-repair">Download the list (CSV)</button></div>
      <p class="rv-care">The table keeps what the museum has apart from our reading of the place, with its reason, source and how sure it is, and has empty columns for your correction, your evidence and notes. Ours are suggestions that nobody has checked against the specimen. basinmap sends nothing: only the museum can change its record.</p></section>` : ""}
    ${p.invented?.length ? `<section class="rv-sec" id="invented"><h2>Fishes that never existed</h2><p class="rv-sub">${esc(p.invented_story)}</p>
      <ul class="bag-places">${p.invented.map(([s, what]) => `<li><em>${esc(s)}</em> <span class="rv-care">${esc(what)}</span> <span class="col-type">invented</span></li>`).join("")}</ul></section>` : ""}
    ${p.gone.length ? `<section class="rv-sec" id="gone"><h2>Names no longer used</h2><p class="rv-sub">${merged ? `${count(merged, ["name", "names"])} that ${esc(p.short)} gave to ${fishes ? "fishes" : "animals"} and that the Catalogue of Life no longer uses, with today’s name` : `Names in ${esc(p.short)}’s books that the Catalogue of Life no longer uses, with today’s name`}. They are sorted by reason, as far as that list’s marks and the years of the names tell. ${spelled ? `Other spellings stand apart, because they are not species. ` : ""}A species that only moved to another genus keeps its name and is not listed here${regrouped ? `; that happened to ${regrouped} of the ${p.species.length} species above` : ""}.</p>
      ${goneByReason(p.gone).map((x) => `<h3>${x.title} <span class="rv-care">(${x.rows.length})</span></h3><p class="rv-care">${esc(x.text(p.short))}</p>${folded(x.rows.map((g) => `<li><em>${esc(g.s)}</em>${g.also ? ` <span class="rv-care">(also spelled ${g.also.map((o) => `<em>${esc(o)}</em>`).join(", ")})</span>` : ""} <span class="rv-care">${g.y}, today</span> ${fish(g.now, g.k)}${kind(g.now) ? ` <span class="rv-care">${esc(kind(g.now))}</span>` : ""}</li>`), 5, "names")}`).join("")}</section>` : ""}
    <section class="rv-sec"><h2>What this can and cannot tell you</h2><p class="rv-sub">${about(p, typed)}</p></section>`;
  out.querySelectorAll("[data-go]").forEach((b: any) => b.addEventListener("click", () => $(b.dataset.go)?.scrollIntoView({ behavior: "smooth" })));
  $("col-repair")?.addEventListener("click", () => saveCsv(p.id, check.csv()));
  if (!p.species.length) return;
  if (p.journeys) startFlow(p, fish, countryName, esc);
  let whole = false;
  const q = $("col-q");
  const fill = () => {
    const rows = matching(p.species, q?.value || "", countryName, kind), cut = !whole && rows.length > FIRST + 5;
    $("col-rows").innerHTML = (cut ? rows.slice(0, FIRST) : rows).map(row).join("");
    $("col-count").textContent = rows.length ? `${species(rows.length)}${cut ? `, the first ${FIRST} shown` : ""}` : "No species has all of these words.";
    $("col-all").hidden = !cut;
    $("col-all").textContent = `Show all ${rows.length}`;
  };
  q?.addEventListener("input", fill);
  $("col-all").addEventListener("click", () => { whole = true; fill(); });
  out.querySelectorAll("[data-find]").forEach((b: any) => b.addEventListener("click", () => { q.value = b.dataset.find; whole = false; fill(); $("col-list").scrollIntoView({ behavior: "smooth" }); }));
  if (q) q.value = new URLSearchParams(window.location.search).get("q") || "";
  fill();
  if (q?.value) $("col-list").scrollIntoView();
}

async function read(file: string): Promise<any> {
  const r = await fetchWithin(`/${file}.json`);
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}

async function start(): Promise<void> {
  try {
    const [{ people }, table]: [{ people: Card[] }, any] = await Promise.all([read("ichthyologists"), read("label-places").catch(() => ({ places: [] }))]);
    usePlaces(table.places);
    const who = plain(new URLSearchParams(window.location.search).get("who")), card = people.find((x) => x.id === who);
    const other = !card && who ? pageUnder(await peopleIndex(), who, "/ichthyologists") : "";
    if (other) { window.location.replace(other); return; }
    if (!card) { $("col-out").innerHTML = cards(people); return; }
    const p: Author = await read(`ichthyologist-${card.id}`);
    document.title = `${p.name}, ${p.kinds && !p.kinds.includes("fishes") ? animals(p.kinds).all : "ichthyologist"} · basinmap.org`;
    $("col-title").textContent = p.name;
    $("col-lead").textContent = [nationalities(p.nation), p.years].filter(Boolean).join(", ");
    $("col-lead").hidden = !$("col-lead").textContent;
    $("col-people").innerHTML = neighbours(people, card, "/ichthyologists");
    $("col-data").innerHTML = `Names: <a href="https://www.catalogueoflife.org">Catalogue of Life</a>. Type specimens: ${p.everywhere ? "the museums named in the list" : `<a href="https://www.gbif.org/dataset/7e380070-f762-11e1-a439-00145eb45e9a">Natural History Museum, London</a>`}, through <a href="https://www.gbif.org">GBIF</a>. Read on ${esc(new Date(`${p.read}T12:00:00Z`).toLocaleDateString("en-US", { day: "numeric", month: "long", year: "numeric" }))}.`;
    $("col-data").insertAdjacentHTML("beforeend", origins("ichthyologist"));
    drawPerson(p);
  } catch (_err) {
    $("col-out").innerHTML = `<p class="banner">The names could not be read just now. Please try again in a moment.</p>`;
  }
}

if (typeof document !== "undefined") void start();
