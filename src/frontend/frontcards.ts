// 2026-12-26: what the opening page says of the whole site: its figures and the four ways in, each with a picture. Pure
// functions, unit-tested in tests/frontcards.test.mts. front.ts draws them before the map's own code is here.
import { counted } from "./count.ts"; // 2027-01-02
import { ATLAS } from "./atlasnumbers.ts";

export const TAGLINE = "A global atlas of freshwater biodiversity";
export const SCOPE = "See where freshwater species live, what their habitats are like, how river communities change through time, and where nobody has looked yet.";

export interface FrontCard { id: string; title: string; text: string; go: string; href?: string; img: string; alt: string; credit?: { text: string; href?: string } }

/** A species a day, each with an openly licensed photo taken in its river (CC BY 4.0; THIRD_PARTY_NOTICES.md). */
export const SPECIES_OF_THE_DAY: { key: string; map: string; name: string; file: string; by: string; source: string }[] = [
  { key: "3BL2Q", map: "percidae", name: "rainbow darter", file: "darter.jpg", by: "Dominic", source: "https://www.gbif.org/occurrence/6129816411" },
  { key: "49JFH", map: "salmonidae", name: "sockeye salmon", file: "sockeye.jpg", by: "Caleb Catto", source: "https://www.gbif.org/occurrence/6519040391" },
  { key: "687DP", map: "characiformes", name: "Mexican tetra", file: "tetra.jpg", by: "Joseph Aubert", source: "https://www.gbif.org/occurrence/6480336588" },
];

const IMG = "/stories-media/front/";

/** The four ways in; `day`: days since 1970, for the species shown. */
export function frontCards(day: number): FrontCard[] {
  const s = SPECIES_OF_THE_DAY[((Math.floor(day) % SPECIES_OF_THE_DAY.length) + SPECIES_OF_THE_DAY.length) % SPECIES_OF_THE_DAY.length];
  return [
    { id: "river", title: "Explore a river", text: "Its species, group by group, and how the record of them grew.", go: "Open the Madeira in Brazil", href: "/river?basin=6060457560",
      img: `${IMG}madeira.jpg`, alt: "The Madeira River from space, brown water between forest and fields", credit: { text: "Landsat 8, USGS" } },
    { id: "species", title: "Explore a species", text: "Its home on one page: seasons, land, satellite pictures, and the species found with it.", go: `Open the ${s.name}`, href: `/habitat?dataset=${s.map}&species=${s.key}`,
      img: `${IMG}${s.file}`, alt: `A ${s.name} under water`, credit: { text: `${s.by}, CC BY 4.0`, href: s.source } },
    { id: "tools", title: "Research tools", text: "Compare basins, screen an invasive species, find rivers nobody has sampled.", go: "See all tools",
      img: `${IMG}studied.jpg`, alt: "Map of Europe and North Africa, river basins colored by how well their fishes are studied", credit: { text: "OpenStreetMap contributors, EOX" } },
    { id: "papers", title: "Recover data from papers", text: "Find what a paper reports and GBIF lacks, and save it as Darwin Core.", go: "See how it works", href: "/papers",
      img: `${IMG}paper.svg`, alt: "Fish names marked in a paper, and beside it a table with the names used today" },
  ];
}

const esc = (s: any) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" } as any)[c]);

export function cardsHtml(cards: FrontCard[]): string {
  return `<ul class="front-cards">${cards.map((c) => `<li class="front-card"><img src="${esc(c.img)}" alt="${esc(c.alt)}" width="640" height="360" loading="lazy" decoding="async" />
      <div class="fc-text"><h3>${esc(c.title)}</h3><p>${esc(c.text)}</p>${c.href ? `<a class="fc-go" href="${esc(c.href)}">${esc(c.go)}</a>` : `<button type="button" class="fc-go" id="ask-${esc(c.id)}">${esc(c.go)}</button>`}</div>
      ${c.credit ? `<small class="fc-credit">Picture: ${c.credit.href ? `<a href="${esc(c.credit.href)}" target="_blank" rel="noopener noreferrer">${esc(c.credit.text)}</a>` : esc(c.credit.text)}</small>` : ""}</li>`).join("")}</ul>`;
}

/** 2026-12-27 (Ken: the drawings are to be seen all over the site): one drawing of each kind of source, below everything else on the opening page. */
export const DRAWN: { who: string; id: string; w: number; h: number; fish: string; by: string }[] = [
  { who: "burkhardt", id: "arc-209-332", w: 500, h: 377, fish: "redtail catfish", by: "Jacques Burkhardt, Brazil, 1865" },
  { who: "keiga", id: "rmnh-art-31", w: 500, h: 343, fish: "common carp", by: "Kawahara Keiga, Japan, 1820s" },
  { who: "denton", id: "42995", w: 500, h: 275, fish: "brook trout", by: "Sherman F. Denton, North America, 1890s" },
  { who: "day", id: "plate-154", w: 500, h: 666, fish: "loaches", by: "Francis Day’s Fishes of India, 1870s" },
  { who: "smit", id: "plate-074", w: 500, h: 403, fish: "upside-down catfish", by: "P. J. Smit, the Nile, 1907" },
  { who: "lesueur", id: "1953-6-276", w: 500, h: 284, fish: "rock bass", by: "Charles Alexandre Lesueur, North America, 1820s" },
];
export function drawnHtml(rows = DRAWN): string {
  return `<section class="front-drawn" aria-labelledby="front-drawn-h"><h3 id="front-drawn-h">River fishes, drawn by hand</h3>
    <p>River fishes from Brazil, Japan, India, North America and the Nile, on sheets and plates of the 1800s and early 1900s.</p>
    <ul>${rows.map((d) => `<li><a href="/illustrators?who=${esc(d.who)}"><img src="/drawings/${esc(d.who)}/${esc(d.id)}.jpg" width="${d.w}" height="${d.h}" alt="Drawing: ${esc(d.fish)}" loading="lazy" decoding="async" /><span>${esc(d.fish[0].toUpperCase() + d.fish.slice(1))}</span><small>${esc(d.by)}</small></a></li>`).join("")}</ul>
    <a class="btn btn-ghost" href="/collector?role=illustrators">All illustrators and their drawings</a></section>`;
}

const num = (n: number) => n.toLocaleString("en-US");

/** 29,232,012 as "29.2 million": the last figures would claim more than a count over many downloads can. Rounded, not cut off (2027-01-02: 31,667,943 is 31.7 million). */
export function roughly(n: number): string {
  return n >= 1e6 ? `${(Math.round(n / 1e5) / 10).toFixed(1)} million` : num(n);
}

/** "2026-12-24" as "24 December 2026". */
export function dayInWords(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-US", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

export function atlasHtml(a: typeof ATLAS = ATLAS): string {
  const others = a.species - a.fishes;
  return `<dl class="atlas-numbers" aria-label="The whole site in numbers">
      <div><dt>species</dt><dd>${num(a.species)}</dd></div>
      <div><dt>published records</dt><dd>${roughly(a.records)}</dd></div>
      <div><dt>river basins with records</dt><dd>${num(a.basins)}</dd></div>
      <div><dt>maps, one for each group</dt><dd>${num(a.maps)}</dd></div></dl>
    <p class="atlas-note">${counted(a.fishes, "fish", "fishes")}; ${num(others)} crayfishes, mussels, shrimp, poison frogs, crocodilians and mammals. Records from GBIF, downloaded up to ${esc(dayInWords(a.newest))}, each species counted once over all maps. River basins from HydroSHEDS.</p>`;
}
