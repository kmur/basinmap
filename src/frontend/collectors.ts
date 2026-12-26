// 2026-12-25: /collector, the people behind the killifish: what a well-known collector's name stands on in GBIF, where, when,
// the type specimens, and the species they named. The records are read ahead of time into collectors.json
// (data-pipeline/killi_collectors.py), because most have no coordinates and so are on no map. ?who=<id> opens one person.
// 2026-12-26: a person with `all` (George Latimer Bates, Dirk Thys van den Audenaerde, William John Ansorge) has every fish they collected, not only killifishes: their page adds
// the groups of fishes, the rivers with their names today, the years in which the museum entered the fish, and their other animals and plants.

import { BASEMAPS } from "./explore.ts";
import { lookUp, type Name } from "./killinames.ts";

export interface Rec { s: string; k?: string; c: string; m: string; y?: number; t?: string; a?: 1; x?: 1; f?: 1; g?: number; n?: string; p?: string; xy?: [number, number]; w?: string[];
  o?: string; b?: string; e?: number; d?: 1; v?: 1 } // for `all`: group of fishes, river as written, year the museum entered it, known only as its giver, placed at the village it names
export interface Person { id: string; name: string; short: string; years: string; given?: 1; bio: string; sources: [string, string][];
  after: { s: string; note: string; k?: string }[]; named: { s: string; by: string; k?: string }[]; records: Rec[];
  all?: 1; giver?: 1; note?: string; read?: string; rivers?: [string, string, string][]; also?: { groups: [string, number][]; names: string[] } }
export interface Doc { read: string; datasets: { key: string; title: string; licence: string }[]; people: Person[] }

const plain = (s: any) => String(s ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const isSpecies = (r: Rec) => r.s.includes(" ");

function tally(rows: string[]): [string, number][] {
  const n = new Map<string, number>();
  for (const r of rows) if (r) n.set(r, (n.get(r) || 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

export interface Sum { records: number; species: number; countries: [string, number][]; from: number; to: number; undated: number; types: number; dots: number; aquarium: number; museums: [string, number][]; beside: [string, number][] }

/** One person's records in numbers. Fish kept in an aquarium count as records, not as places. */
export function sumOf(p: Person): Sum {
  const wild = p.records.filter((r) => !r.a);
  const years = p.records.map((r) => r.y || 0).filter(Boolean);
  return { records: p.records.length, species: new Set(p.records.filter(isSpecies).map((r) => r.k || r.s)).size, countries: tally(wild.map((r) => r.c)),
    from: years.length ? Math.min(...years) : 0, to: years.length ? Math.max(...years) : 0, undated: p.records.length - years.length,
    types: p.records.filter((r) => r.t).length, dots: wild.filter((r) => r.xy).length, aquarium: p.records.length - wild.length,
    museums: tally(p.records.map((r) => r.m)), beside: tally(p.records.flatMap((r) => r.w || [])) };
}

/** The species with their records, most first. */
export function speciesOf(p: Person): { s: string; k?: string; n: number; types: number }[] {
  const m = new Map<string, { s: string; k?: string; n: number; types: number }>();
  for (const r of p.records) {
    if (!isSpecies(r)) continue;
    const e = m.get(r.s) || { s: r.s, k: r.k, n: 0, types: 0 };
    e.n++;
    if (r.t) e.types++;
    m.set(r.s, e);
  }
  return [...m.values()].sort((a, b) => b.n - a.n || a.s.localeCompare(b.s));
}

/** Every year from the first to the last, with its records: of collecting, or in which the museum entered them. */
export function yearsOf(p: Person, of: "y" | "e" = "y"): { y: number; n: number }[] {
  const n = new Map<number, number>();
  for (const r of p.records) if (r[of]) n.set(r[of]!, (n.get(r[of]!) || 0) + 1);
  if (!n.size) return [];
  const from = Math.min(...n.keys()), to = Math.max(...n.keys());
  return Array.from({ length: to - from + 1 }, (_v, i) => ({ y: from + i, n: n.get(from + i) || 0 }));
}

/** The rivers as the labels write them, most records first, with today's name and the river's page. */
export function riversOf(p: Person): { name: string; today: string; basin: string; n: number }[] {
  const n = new Map(tally(p.records.map((r) => r.b || "")));
  return (p.rivers || []).map(([name, today, basin]) => ({ name, today, basin, n: n.get(name) || 0 })).filter((r) => r.n).sort((a, b) => b.n - a.n);
}

/** The groups of fishes, with their records and species; "Other fishes" last. */
export function groupsOf(p: Person): { name: string; n: number; species: number }[] {
  return tally(p.records.map((r) => r.o || "")).map(([name, n]) => ({ name, n, species: new Set(p.records.filter((r) => r.o === name && isSpecies(r)).map((r) => r.s)).size }))
    .sort((a, b) => Number(a.name === "Other fishes") - Number(b.name === "Other fishes"));
}

/** The records with every word typed, in the fish, place, year, country, museum or number. */
export function matching(rows: Rec[], text: string, country: (code: string) => string): Rec[] {
  const words = plain(text).split(/\s+/).filter(Boolean);
  if (!words.length) return rows;
  return rows.filter((r) => { const t = plain([r.s, r.p, r.y, country(r.c), r.m, r.n, r.t, r.o, r.b].join(" ")); return words.every((w) => t.includes(w)); });
}

/** Who found it: the people with records of what was typed, most first. An old fish name is looked up as today's (`names`). */
export function whoFound(people: Person[], text: string, country: (code: string) => string, names: Name[] = []): { p: Person; n: number; q: string }[] {
  const at = (q: string) => people.map((p) => ({ p, n: matching(p.records, q, country).length, q })).filter((x) => x.n);
  if (plain(text).replace(/\s/g, "").length < 3) return [];
  let rows = at(text);
  if (!rows.length) {
    const today = new Map<string, { p: Person; n: number; q: string }>();
    for (const { row } of lookUp(names, text).slice(0, 5)) for (const x of at(row.s)) { const had = today.get(x.p.id); if (!had || had.n < x.n) today.set(x.p.id, x); }
    rows = [...today.values()];
  }
  return rows.sort((a, b) => b.n - a.n || a.p.short.localeCompare(b.p.short));
}

/** The dots: one for each place with coordinates, with its records. */
export function placesOf(p: Person): { lon: number; lat: number; records: Rec[] }[] {
  const at = new Map<string, { lon: number; lat: number; records: Rec[] }>();
  for (const r of p.records) {
    if (!r.xy || r.a) continue;
    const e = at.get(r.xy.join()) || { lon: r.xy[0], lat: r.xy[1], records: [] };
    e.records.push(r);
    at.set(r.xy.join(), e);
  }
  return [...at.values()];
}

/** Where a map of the dots opens: their middle, and a zoom that holds nearly all (single far ones may lie outside). */
export function viewOf(rows: Rec[], width: number, height: number): { lon: number; lat: number; zoom: number } | null {
  const xy = rows.filter((r) => r.xy && !r.a).map((r) => r.xy!);
  if (xy.length < 5) return null;
  const range = (i: 0 | 1) => { const v = xy.map((p) => p[i]).sort((a, b) => a - b), cut = Math.floor(v.length * 0.05); return [v[cut], v[v.length - 1 - cut]]; };
  const [w, e] = range(0), [s, n] = range(1);
  const zoom = Math.min(Math.log2((width * 360) / (512 * Math.max(e - w, 0.8))), Math.log2((height * 360) / (512 * Math.max(n - s, 0.8)))) - 0.5;
  return { lon: (w + e) / 2, lat: (s + n) / 2, zoom: Math.max(1.5, Math.min(7, Math.round(zoom * 10) / 10)) };
}

const esc = (s: any) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" } as any)[c]);
const $ = (id: string): any => document.getElementById(id);
const many = (n: number, one: string, more = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : more}`;
const FIRST = 25;
const MUSEUMS: Record<string, string> = { RMCA: "Africa Museum, Tervuren", MNHN: "Natural History Museum, Paris", MHNG: "Natural History Museum, Geneva", NHMD: "Natural History Museum of Denmark, Copenhagen",
  NHMUK: "Natural History Museum, London", ZMH: "Zoological Museum, Hamburg", ZMA: "Naturalis, Leiden", USNM: "Smithsonian, Washington", CAS: "California Academy of Sciences", ANSP: "Academy of Natural Sciences, Philadelphia",
  UFRJ: "Federal University of Rio de Janeiro", FMNH: "Field Museum, Chicago", ZFMK: "Museum Koenig, Bonn", "PUC-RS": "Pontifical Catholic University, Porto Alegre", UMMZ: "University of Michigan", SAIAB: "South African Institute for Aquatic Biodiversity",
  MTD: "Museum of Zoology, Dresden", MNCN: "National Museum of Natural Sciences, Madrid", MCNG: "Museum of Natural Sciences, Guanare", MCZ: "Museum of Comparative Zoology, Harvard", ROM: "Royal Ontario Museum, Toronto",
  GNM: "Gothenburg Natural History Museum", INHS: "Illinois Natural History Survey", UF: "Florida Museum of Natural History", AUM: "Auburn University Museum", UFRGS: "Federal University of Rio Grande do Sul", MCP: "Pontifical Catholic University, Porto Alegre", ICMBio: "Chico Mendes Institute, Brazil",
  IAvH: "Humboldt Institute, Colombia", ZSM: "Bavarian State Collection of Zoology, Munich", UTBC: "University of Texas", AMNH: "American Museum of Natural History, New York" };

function countryName(code: string): string {
  if (!code) return "";
  if (code === "CD" || code === "CG") return code === "CD" ? "DR Congo" : "Republic of the Congo";
  try { return new Intl.DisplayNames(["en"], { type: "region" }).of(code) || code; } catch (_err) { return code; }
}
let map = "dataset=default&amp;"; // killifishes are on the killifish map; for a person with every fish the site finds each one's map
const fish = (s: string, k?: string) => { const n = s ? `<em>${esc(s)}</em>` : "Not identified"; return k ? `<a href="/?${map}report=species&amp;species=${encodeURIComponent(k)}">${n}</a>` : n; };
const span = (s: Sum) => (s.from ? (s.from === s.to ? String(s.from) : `${s.from} to ${s.to}`) : "");
const folded = (rows: string[], shown: number, what: string) => `<ul class="bag-places">${rows.slice(0, shown).join("")}</ul>${rows.length > shown ? `<details class="col-more"><summary>All ${rows.length} ${what}</summary><ul class="bag-places">${rows.slice(shown).join("")}</ul></details>` : ""}`;

const isNamed = (p: Person, text: string) => plain(text).split(/\s+/).filter(Boolean).every((w) => plain(p.name).split(/[\s.]+/).some((x) => x.startsWith(w)));

/** The front page: a search over every record, and a card for each person. */
function drawAll(doc: Doc): void {
  $("col-out").innerHTML = `<div class="col-find" role="search"><input id="col-who" type="search" autocomplete="off" spellcheck="false" placeholder="Who found it? Try gardneri, Synodontis or Tanzania" aria-label="Find a fish, a place or a collector" /></div>
    <div id="col-hits" aria-live="polite"></div><div id="col-everyone">${everyone(doc.people)}</div>`;
  const q = $("col-who");
  let names: Name[] = [], asked = false;
  const look = () => {
    const t = q.value.trim(), url = new URL(window.location.href);
    if (t) url.searchParams.set("q", t); else url.searchParams.delete("q");
    window.history.replaceState(null, "", url);
    const people = t ? doc.people.filter((p) => isNamed(p, t)) : [], hits = people.length ? [] : whoFound(doc.people, t, countryName, names);
    const short = plain(t).length < 3 && !people.length;
    if (t && !short && !people.length && !hits.length && !asked) { // perhaps an old name
      asked = true;
      fetch("/killi-names.json").then((r) => r.json()).then((d: any) => { names = d.species || []; look(); }).catch(() => undefined);
    }
    $("col-everyone").hidden = Boolean(t) && !short;
    $("col-hits").innerHTML = !t || short ? "" : people.length ? cards(people) : hits.length
      ? `<p class="rv-care">${hits[0].q === t ? "" : `Looked up under today’s name. `}${hits.length === 1 ? "One of these collectors has" : `${hits.length} of these collectors have`} records of it.</p><ul class="bag-places col-hits">${hits.map((h) => `<li><a href="/collector?who=${esc(h.p.id)}&amp;q=${encodeURIComponent(h.q)}">${esc(h.p.name)}</a> <span class="rv-care">${many(h.n, "record")}${hits[0].q === t ? "" : ` of <em>${esc(h.q)}</em>`}</span></li>`).join("")}</ul>`
      : `<p class="rv-panel">None of these ${doc.people.length} collectors has a record with all of these words.</p>`;
  };
  q.value = new URLSearchParams(window.location.search).get("q") || "";
  q.addEventListener("input", look);
  if (q.value) look();
}

/** Killifish people, and those with every kind of fish apart. */
function everyone(people: Person[]): string {
  const all = people.filter((p) => p.all);
  return `${all.length ? `<section class="rv-sec"><h2>Every kind of freshwater fish</h2>${cards(all)}</section>` : ""}<section class="rv-sec"><h2>Killifishes</h2>${cards(people.filter((p) => !p.all))}</section>`;
}

function cards(people: Person[]): string {
  return `<div class="col-cards">${people.map((p) => {
    const s = sumOf(p);
    return `<a class="rv-panel col-card" href="/collector?who=${esc(p.id)}"><h2>${esc(p.name)}</h2>${p.years ? `<p class="rv-care">${esc(p.years)}</p>` : ""}<p>${many(s.species, "species", "species")} in ${many(s.records, "record")}${s.types ? `, ${s.types} of them type specimens` : ""}.</p><p class="rv-care">${s.countries.slice(0, 3).map(([c]) => esc(countryName(c))).join(", ")}</p></a>`;
  }).join("")}</div>`;
}

function yearChart(p: Person, of: "y" | "e" = "y"): string {
  const rows = yearsOf(p, of);
  if (rows.length < 2) return "";
  const W = 420, H = 150, top = Math.max(...rows.map((r) => r.n)), step = (W - 20) / rows.length;
  const bars = rows.map((r, i) => (r.n ? `<rect x="${(10 + i * step + step * 0.12).toFixed(1)}" y="${(H - 24 - (r.n / top) * 100).toFixed(1)}" width="${(step * 0.76).toFixed(1)}" height="${((r.n / top) * 100).toFixed(1)}" rx="1.5" fill="#0f766e"><title>${r.y}: ${many(r.n, "record")}</title></rect>` : "")).join("");
  const best = rows.reduce((a, b) => (b.n > a.n ? b : a)), bx = 10 + (best.y - rows[0].y + 0.5) * step;
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Records by year, ${rows[0].y} to ${rows[rows.length - 1].y}; most in ${best.y}, ${best.n}">${bars}<line x1="10" x2="${W - 10}" y1="${H - 24}" y2="${H - 24}" stroke="#94a3b8"/>
    <text x="${Math.max(48, Math.min(W - 48, bx)).toFixed(0)}" y="${H - 130}" text-anchor="middle" font-size="12" fill="#334155">${best.y}: ${best.n}</text>
    <text x="10" y="${H - 7}" font-size="12" fill="#475569">${rows[0].y}</text><text x="${W - 10}" y="${H - 7}" text-anchor="end" font-size="12" fill="#475569">${rows[rows.length - 1].y}</text></svg>`;
}

function drawMap(p: Person, v: { lon: number; lat: number; zoom: number }): void {
  const lib = (window as any).maplibregl, el = $("col-map");
  if (!lib) { el.innerHTML = `<p class="rv-loading">The map could not be loaded.</p>`; return; }
  const places = placesOf(p), base: any = BASEMAPS[0];
  const layer = (name: string, ext: string) => [`https://tiles.maps.eox.at/wmts/1.0.0/${name}/default/g/{z}/{y}/{x}.${ext}`];
  try {
    const map = new lib.Map({ container: el, center: [v.lon, v.lat], zoom: v.zoom, maxZoom: 11, cooperativeGestures: true, attributionControl: { compact: true }, dragRotate: false,
      style: { version: 8, sources: {
        land: { type: "raster", tiles: base.tiles, tileSize: 256, maxzoom: base.maxzoom, attribution: base.attribution },
        names: { type: "raster", tiles: layer("overlay_base_bright_3857", "png"), tileSize: 256, maxzoom: 14 },
        dots: { type: "geojson", data: { type: "FeatureCollection", features: places.map((d, i) => ({ type: "Feature", properties: { i, n: d.records.length }, geometry: { type: "Point", coordinates: [d.lon, d.lat] } })) } },
      }, layers: [{ id: "sea", type: "background", paint: { "background-color": "#dfe9f0" } }, { id: "land", type: "raster", source: "land" }, { id: "names", type: "raster", source: "names" },
        { id: "dots", type: "circle", source: "dots", paint: { "circle-radius": ["interpolate", ["linear"], ["get", "n"], 1, 5, 40, 13], "circle-color": "#c2410c", "circle-opacity": 0.85, "circle-stroke-color": "#fff", "circle-stroke-width": 1.5 } }] } });
    map.addControl(new lib.NavigationControl({ showCompass: false }));
    map.touchZoomRotate.disableRotation();
    map.on("click", "dots", (e: any) => {
      const d = places[e.features[0].properties.i], names = tally(d.records.map((r) => r.s || "Not identified")), years = [...new Set(d.records.map((r) => r.y).filter(Boolean))].sort();
      new lib.Popup({ maxWidth: "260px" }).setLngLat([d.lon, d.lat]).setHTML(`<strong>${esc(d.records.find((r) => r.p)?.p || "No place name")}</strong><br />${names.slice(0, 6).map(([n, c]) => `<em>${esc(n)}</em> (${c})`).join("<br />")}${names.length > 6 ? `<br />and ${names.length - 6} more` : ""}${years.length ? `<br />${years.join(", ")}` : ""}`).addTo(map);
    });
    for (const [on, look] of [["mouseenter", "pointer"], ["mouseleave", ""]]) map.on(on, "dots", () => { map.getCanvas().style.cursor = look; });
    (el as any).map = map;
  } catch (_err) { el.innerHTML = `<p class="rv-loading">This browser cannot draw the map. The places are in the list below.</p>`; }
}

function row(r: Rec, given?: 1): string {
  const where = r.x ? "Place not shown: threatened or traded" : r.a ? `${r.p && !/^aquarium$/i.test(r.p) ? `${esc(r.p)} · ` : ""}aquarium fish` : esc(r.p || "No place given");
  const no = r.x ? "" : r.g ? `<a href="https://www.gbif.org/occurrence/${r.g}" target="_blank" rel="noopener noreferrer">${esc(r.n || "record")}</a>` : esc(r.n);
  return `<tr><td>${fish(r.s, r.k)}${r.t ? ` <span class="col-type">${esc(r.t)}</span>` : ""}</td><td>${where}${r.w ? `<br /><span class="rv-care">${given ? "collected by" : "with"} ${esc(r.w.join(", "))}</span>` : ""}${r.d ? `<br /><span class="rv-care">the museum has the name only as its giver</span>` : ""}</td><td>${esc(countryName(r.a ? "" : r.c))}</td><td class="col-year">${r.y || (r.e ? `<span class="rv-care" title="The year in which the museum entered it">entered ${r.e}</span>` : "")}</td><td><span title="${esc(MUSEUMS[r.m] || "")}">${esc(r.m)}</span> <span class="rv-care">${no}${r.f ? " (via FishBase)" : ""}</span></td></tr>`;
}

/** What a person with every fish has more: groups, rivers, and the animals and plants that are not fishes. */
function morePanels(p: Person): string {
  const rivers = riversOf(p), also = p.also?.groups.filter(([, n]) => n) || [];
  const gbif = p.also ? `https://www.gbif.org/occurrence/search?${p.also.names.filter((n) => new RegExp(p.short, "i").test(n)).map((n) => `recorded_by=${encodeURIComponent(n)}`).join("&")}` : "";
  return `<div class="rv-panel"><h3>Kinds of fishes</h3><ul class="bag-places">${groupsOf(p).map((g) => `<li><button type="button" class="link-btn" data-o="${esc(g.name)}">${esc(g.name)}</button> <span class="rv-care">${many(g.species, "species", "species")}, ${many(g.n, "record")}</span></li>`).join("")}</ul></div>
      ${rivers.length ? `<div class="rv-panel"><h3>Rivers</h3><ul class="bag-places">${rivers.map((r) => `<li><button type="button" class="link-btn" data-b="${esc(r.name)}">${esc(r.name)}</button> <span class="rv-care">${esc(r.today)}, ${many(r.n, "record")}.</span>${r.basin ? ` <a href="/river?basin=${esc(r.basin)}">What is recorded there now</a>` : ""}</li>`).join("")}</ul><p class="rv-care">As the labels write them. The river pages show one part of a river, near the places named.</p></div>` : ""}
      ${also.length ? `<div class="rv-panel"><h3>Not only fishes</h3><ul class="bag-places">${also.map(([name, n]) => `<li>${esc(name)} <span class="rv-care">${many(n, "record")}</span></li>`).join("")}</ul><p class="rv-care">Counted on GBIF, not on basinmap’s maps. <a href="${esc(gbif)}" target="_blank" rel="noopener noreferrer">See them on GBIF</a></p></div>` : ""}`;
}

const aboutAll = (p: Person) => `These are the fish records on GBIF that name ${esc(p.name)} as collector${p.giver ? " or as giver" : ""}: what museums have put online, not everything that was collected. ${p.giver ? `The museum in London names ${esc(p.short)} only as the giver of ${p.records.filter((r) => r.d).length} of the ${p.records.length} records; they come from the same rivers and years, so they are counted here and marked. ` : ""}A record is one fish or a jar of them. One that FishBase lists as well as its museum is counted once. Fish names are today’s; the label may have an older one. The place of a threatened species is not shown.${p.note ? ` ${esc(p.note)}` : ""}`;

function drawPerson(doc: Doc, p: Person): void {
  if (p.all) map = "";
  const placed = p.records.filter((r) => r.v).length, entered = yearsOf(p, "e");
  const s = sumOf(p), list = speciesOf(p), types = p.records.filter((r) => r.t);
  const out = $("col-out");
  const v = viewOf(p.records, Math.min(560, window.innerWidth - 32), 384);
  const others = doc.people.filter((o) => o !== p);
  const known = (name: string) => others.find((o) => o.short === name);
  out.innerHTML = `<section class="rv-sec"><p class="rv-sub col-bio">${esc(p.bio)} <span class="rv-care">Sources: ${p.sources.map(([t, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(t)}</a>`).join(", ")}.</span></p>
      <dl class="col-facts"><div><dt>Records</dt><dd>${s.records.toLocaleString("en-US")}</dd></div><div><dt>Species</dt><dd>${s.species}</dd></div><div><dt>Type specimens</dt><dd>${s.types}</dd></div>${p.all && entered.length ? `<div><dt>Reached London</dt><dd>${entered[0].y} to ${entered[entered.length - 1].y}</dd></div>` : s.from ? `<div><dt>Dated</dt><dd>${span(s)}</dd></div>` : ""}</dl></section>
    <div class="bag-two">
      ${v ? `<div><div class="bag-map" id="col-map" role="region" aria-label="Map of the places with coordinates"></div>
        <p class="rv-care">The dots are the places with coordinates: ${s.dots} of the ${s.records} records. ${placed ? `The museums give ${s.dots - placed} of them; we put the other ${placed} at the village their label names, so they are near, not exact. ` : ""}Choose a dot to see its fish. The other places are in the list below.</p></div>` : ""}
      <div class="rv-panel"><h3>Where</h3><ul class="bag-places">${s.countries.slice(0, 10).map(([c, n]) => `<li>${esc(countryName(c))} <span class="rv-care">${many(n, "record")}</span></li>`).join("")}</ul>
        ${v ? "" : `<p class="rv-care">${s.dots ? `Only ${s.dots} of these records ${s.dots === 1 ? "has" : "have"}` : "None of these records has"} coordinates, so there is no map. The places are in the list below.</p>`}
        ${s.aquarium ? `<p class="rv-care">${many(s.aquarium, "more record")} ${s.aquarium === 1 ? "is of" : "are of"} aquarium fish.</p>` : ""}
        ${s.beside.length ? `<p>${p.given ? "Most of them collected by" : "Collected with"} ${s.beside.slice(0, 4).map(([n, c]) => { const o = known(n); return `${o ? `<a href="/collector?who=${o.id}">${esc(n)}</a>` : esc(n)} <span class="rv-care">(${c})</span>`; }).join(", ")}.</p>` : ""}</div>
      ${p.all ? morePanels(p) : ""}
      ${p.all && entered.length > 1 ? `<div class="rv-panel"><h3>When they reached London</h3>${yearChart(p, "e")}<p class="rv-care">The year in which the museum entered each fish in its books. Only ${many(s.records - s.undated, "record")} ${s.records - s.undated === 1 ? "has" : "have"} a year of collecting: ${span(s)}.</p></div>` : ""}
      ${!(p.all && entered.length) && s.from && s.to > s.from ? `<div class="rv-panel"><h3>When</h3>${yearChart(p)}<p class="rv-care">${s.undated ? `${many(s.undated, "record")} ${s.undated === 1 ? "has" : "have"} no year of collecting. ` : ""}Years as the museums wrote them.</p></div>` : ""}
      <div class="rv-panel"><h3>What</h3>${folded(list.map((x) => `<li>${fish(x.s, x.k)} <span class="rv-care">${many(x.n, "record")}${x.types ? `, ${many(x.types, "type")}` : ""}</span></li>`), 10, "species")}</div>
      ${p.named.length ? `<div class="rv-panel"><h3>Species ${esc(p.name)} named</h3>${folded(p.named.map((x) => `<li>${fish(x.s, x.k)} <span class="rv-care">${esc(x.by)}</span></li>`), 10, "species")}<p class="rv-care">${p.all ? "Freshwater fishes" : "Killifishes and livebearers"} whose name is accepted today, alone or with others. Brackets mean that the fish was first placed in another genus.</p></div>` : ""}
      ${p.after.length ? `<div class="rv-panel"><h3>Named after ${esc(p.name)}</h3><ul class="bag-places">${p.after.map((x) => `<li>${fish(x.s, x.k)}${x.note ? ` <span class="rv-care">${esc(x.note)}</span>` : ""}</li>`).join("")}</ul></div>` : ""}
    </div>
    <section class="rv-sec" id="col-list"><h2>Every record</h2>
      <p class="rv-sub">Kept in ${s.museums.filter(([m]) => m).slice(0, 5).map(([m, n]) => `${esc(MUSEUMS[m] || m)} (${n})`).join("; ")}.</p>
      <div class="col-find"><input id="col-q" type="search" autocomplete="off" placeholder="Fish, place, year or museum" aria-label="Find in these records" />${types.length ? `<button type="button" class="life-chip" id="col-types" aria-pressed="false">Type specimens <span>${types.length}</span></button>` : ""}<button type="button" class="life-chip on" id="col-pick" hidden></button></div>
      <p class="rv-care" id="col-count" aria-live="polite"></p>
      <div class="col-scroll"><table class="col-table"><thead><tr><th>Fish</th><th>Place, as written</th><th>Country</th><th>Year</th><th>Museum and number</th></tr></thead><tbody id="col-rows"></tbody></table></div>
      <button type="button" class="btn" id="col-all" hidden>Show all</button></section>
    <section class="rv-sec"><h2>What this can and cannot tell you</h2><p class="rv-sub">${p.all ? aboutAll(p) : `These are the records of killifishes and livebearers that carry the name on GBIF: what museums have put online, not everything ${esc(p.name)} ${p.given ? "passed on" : "collected"}. A record is one fish or a jar of them. One that FishBase lists as well as its museum is counted once, and DNA sequences are not counted. Some fish were bred in an aquarium first, and a few places or countries are wrong on the record itself.`}</p></section>`;
  if (v) drawMap(p, v);
  let all = false, only = false, pick: ["o" | "b", string] | null = null; // pick: one group of fishes or one river
  const fill = () => {
    const q = $("col-q").value, rows = matching((only ? types : p.records).filter((r) => !pick || r[pick[0]] === pick[1]), q, countryName);
    const cut = !all && rows.length > FIRST + 5;
    $("col-rows").innerHTML = (cut ? rows.slice(0, FIRST) : rows).map((r) => row(r, p.given)).join("");
    $("col-count").textContent = rows.length ? `${many(rows.length, "record")}${cut ? `, the first ${FIRST} shown` : ""}` : "No record has all of these words.";
    $("col-all").hidden = !cut;
    $("col-all").textContent = `Show all ${rows.length}`;
  };
  const choose = (of: "o" | "b", name: string) => {
    pick = name ? [of, name] : null;
    all = false;
    $("col-pick").hidden = !pick;
    $("col-pick").textContent = pick ? `${of === "b" ? `River ${name}` : name} ×` : "";
    $("col-pick").setAttribute("aria-label", pick ? `Only ${name}. Show every record again` : "");
    fill();
  };
  $("col-q").addEventListener("input", fill);
  out.querySelectorAll("[data-o], [data-b]").forEach((b: any) => b.addEventListener("click", () => { choose(b.dataset.o ? "o" : "b", b.dataset.o || b.dataset.b); $("col-list").scrollIntoView({ behavior: "smooth" }); }));
  $("col-pick").addEventListener("click", () => choose("o", ""));
  $("col-all").addEventListener("click", () => { all = true; fill(); });
  $("col-types")?.addEventListener("click", (e: any) => { only = !only; const b = e.currentTarget; b.classList.toggle("on", only); b.setAttribute("aria-pressed", String(only)); fill(); });
  $("col-q").value = new URLSearchParams(window.location.search).get("q") || "";
  fill();
  if ($("col-q").value) $("col-list").scrollIntoView();
}

async function start(): Promise<void> {
  const out = $("col-out");
  try {
    const r = await fetch("/collectors.json");
    if (!r.ok) throw new Error(String(r.status));
    const doc: Doc = await r.json();
    const who = new URLSearchParams(window.location.search).get("who") || "";
    const p = doc.people.find((x) => x.id === plain(who));
    const read = p?.read || doc.read;
    $("col-data").innerHTML = `Records: <a href="https://www.gbif.org">GBIF</a>, read on ${esc(new Date(`${read}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }))}. <details class="col-more"><summary>The ${doc.datasets.length} collections and lists they come from</summary>${doc.datasets.map((d) => `<a href="https://www.gbif.org/dataset/${esc(d.key)}">${esc(d.title)}</a> (${esc(d.licence)})`).join(", ")}.</details>`;
    if (!p) { drawAll(doc); return; }
    document.title = `${p.name}, ${p.all ? "fish" : "killifish"} collector · basinmap.org`;
    $("col-title").textContent = p.name;
    $("col-lead").textContent = p.years;
    $("col-lead").hidden = !p.years;
    $("col-people").innerHTML = `<a class="life-chip" href="/collector">All collectors</a>${doc.people.map((o) => `<a class="life-chip${o === p ? " on" : ""}" href="/collector?who=${esc(o.id)}"${o === p ? ' aria-current="page"' : ""}>${esc(o.short)}</a>`).join("")}`;
    const row = $("col-people"), on = row.querySelector(".on");
    if (on && row.scrollWidth > row.clientWidth) row.scrollLeft = on.offsetLeft - row.offsetLeft - (row.firstElementChild as HTMLElement).offsetWidth - 12; // one line on phones
    drawPerson(doc, p);
  } catch (_err) {
    out.innerHTML = `<p class="banner">The records could not be read just now. Please try again in a moment.</p>`;
  }
}

if (typeof document !== "undefined") void start();
