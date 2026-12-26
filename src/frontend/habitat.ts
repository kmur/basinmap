// 2026-12-26: /habitat, the Habitat and Biotope Explorer: one species' home, first over its whole range, then in one of its
// river basins (year, land, satellite picture, the species recorded there), then at one collecting place (who, when, the
// habitat they noted, what else was recorded that day). The three scales carry their name on the page and are never mixed.
// Sums and sentences: biotope.ts; pictures: satpicture.ts. GBIF is read live for the collecting places; nothing is kept.
import { askTaxa } from "./asktaxa.ts";
import type { AskHit } from "./riverask.ts";
import { basinPlaces, nameOfBasin, parseBasinNames, type BasinNames } from "./basinnames.ts";
import { caughtWords, findOf, floodWords, inShape, landRows, monthsCaught, placesOf, rainWords, seasonDates, sheetText, warmthWords, withIt, type Find, type LandRow, type Place, type With } from "./biotope.ts";
import { MONTH_SHORT } from "./climate.ts";
import { buildTaxonEntries, searchTaxa } from "./explore.ts";
import { feowAbout, feowName } from "./feow.ts";
import { COL_XR_CHECKLIST, gbifSearchPage, searchUrl, taxonParams } from "./gbifrecords.ts";
import { basinTiles, HABITAT_NOTE, habitatSentence, habitatTiles, speciesSentence, tilesHtml } from "./glance.ts";
import { afterDrawing, fold } from "./globalsearch.ts";
import { groupChipsHtml, type LifeFilter } from "./lifeview.ts";
import { basinShapes, drawMini, type Ring } from "./minimap.ts";
import { dataAt, lite, maps, names, nativity, which } from "./pagedata.ts";
import { gbifImageCacheUrl, heroPhoto, photosFromSearch } from "./photos.ts";
import { fmt, profileCompare, profileRows, type ProfileRow } from "./profile.ts";
import { basinsOfSet, defaultSet, judgeBasins, profileFrom, type BasinUse, type ProfileSet } from "./profilesets.ts";
import { climateChartSvg, envValue, METRICS } from "./report.ts";
import { downloadsOf, loadBasinLists, mapsWith, readJson } from "./riverdata.ts";
import { LIFE_SKIP, mergeLife, THREATENED, type LifeSpecies, type RiverLife } from "./riverlife.ts";
import { frameAt, frameOfBasin, SAT_CREDIT, SAT_MAX, SAT_MIN, satHtml, WATER_CREDIT } from "./satpicture.ts";
import { sensitiveInfo } from "./sensitive.ts";
import { addTraits, traitsText, waterHtml, waterOf, waterText } from "./traits.ts";

const esc = (s: any) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" } as any)[c]);
const $ = (id: string): any => document.getElementById(id);
const num = (n: number) => Number(n || 0).toLocaleString("en-US");
const many = (n: number, one: string, more = `${one}s`) => `${num(n)} ${n === 1 ? one : more}`;
const today = () => new Date().toISOString().slice(0, 10);
const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** name, map, key, and why it is worth a look */
const EXAMPLES: [string, string, string, string][] = [
  ["Cardinal tetra", "characiformes", "4CPDX", "Blackwater forest streams of the Rio Negro and the Orinoco"],
  ["Agassiz’s dwarf cichlid", "cichlidae", "FN9R", "Floodplains of the Amazon"],
  ["Harlequin rasbora", "cyprinidae", "58TCG", "Singapore, Malaysia and Sumatra: rain all year"],
  ["Redtail notho", "default", "47SLW", "Pools of Zanzibar that dry out"],
  ["Pearl gourami", "gouramis-snakeheads", "58HQN", "Lowland swamps of Malaysia, Sumatra and Borneo"],
  ["Rainbow darter", "percidae", "3BL2Q", "Cool, stony streams of North America"],
];
const BADGE = { range: "Whole range", basin: "Whole river basin", place: "One place" };
const badge = (k: keyof typeof BADGE) => `<span class="hb-scale hb-${k}">${BADGE[k]}</span>`;

let regionNames: any = null;
function countryName(code: string): string {
  try { return (regionNames ??= new Intl.DisplayNames(["en"], { type: "region" })).of(code) || code; } catch (_err) { return code; }
}

// --- the search -------------------------------------------------------------------------------------------

let indexLoad: Promise<any[]> | null = null;
/** Every map's names, about 2 MB: read once somebody types. */
function indexes(): Promise<any[]> {
  indexLoad ??= (async () => {
    const at = await dataAt(), doc = await readJson(at("/releases/datasets.json"));
    return Promise.all((doc?.datasets || []).filter((d: any) => !LIFE_SKIP.has(String(d.id))).map(async (d: any) => {
      const layers = (await readJson(at(String(d.manifest_path || "/releases/manifest.json"))).catch(() => null))?.layers || {};
      const [index, aliases] = await Promise.all([layers.species_index, layers.taxonomy_aliases].map((f) => (f ? readJson(at(String(f)), 20000).catch(() => null) : null)));
      return { id: String(d.id), title: String(d.title || d.id), entries: index ? buildTaxonEntries(index, aliases) : [] };
    }));
  })();
  indexLoad.catch(() => { indexLoad = null; });
  return indexLoad;
}

const pageOf = (dataset: string, key: string, basin = "") => `/habitat?${dataset === "default" ? "" : `dataset=${encodeURIComponent(dataset)}&`}species=${encodeURIComponent(key)}${basin ? `&basin=${encodeURIComponent(basin)}` : ""}`;

/** A species' address on the map as its address here; "" for a genus or a country. */
function hereOf(h: AskHit): string {
  const p = new URLSearchParams(String(h.act?.url || "").split("?")[1] || ""), key = p.get("species");
  return key ? pageOf(p.get("dataset") || "default", key) : "";
}

function bindSearch(): void {
  const input = $("hb-q"), list = $("hb-list"), note = $("hb-note");
  let hits: { label: string; detail: string; url: string }[] = [], at = 0, seq = 0, waiting = false;
  const draw = () => {
    list.hidden = !hits.length;
    input.setAttribute("aria-expanded", String(hits.length > 0));
    if (hits.length) input.setAttribute("aria-activedescendant", `hb-o${at}`); else input.removeAttribute("aria-activedescendant");
    list.innerHTML = hits.map((h, i) => `<div role="option" id="hb-o${i}" class="ask-hit${i === at ? " on" : ""}" aria-selected="${i === at}" data-i="${i}"><div class="ask-what"><strong>${esc(h.label)}</strong><span>${esc(h.detail)}</span></div></div>`).join("");
  };
  const go = (i: number) => { if (hits[i]) window.location.assign(hits[i].url); };
  const look = async () => {
    const mine = ++seq, q = String(input.value).trim();
    if (q.length < 3) { hits = []; note.textContent = ""; draw(); return; }
    note.textContent = "Reading the names…";
    const all = await indexes().catch(() => null);
    if (mine !== seq) return;
    hits = !all ? [] : askTaxa(q, { indexes: all, search: searchTaxa, country: (c: string) => c } as any, 14).map((h) => ({ label: h.label, detail: h.detail, url: hereOf(h) })).filter((h) => h.url).slice(0, 8);
    at = 0;
    note.textContent = !all ? "The names could not be read. Please try again." : hits.length ? "" : "No species of that name on our maps. Try its scientific name, or the beginning of it.";
    draw();
    if (waiting) { waiting = false; go(0); }
  };
  const typed = afterDrawing();
  input.addEventListener("input", () => { waiting = false; typed.ask(() => void look()); });
  input.addEventListener("keydown", (e: any) => {
    if (e.key === "ArrowDown" && hits.length) { at = (at + 1) % hits.length; draw(); e.preventDefault(); }
    else if (e.key === "ArrowUp" && hits.length) { at = (at - 1 + hits.length) % hits.length; draw(); e.preventDefault(); }
    else if (e.key === "Escape") { hits = []; draw(); }
    else if (e.key === "Enter") { e.preventDefault(); if (hits.length && !note.textContent) go(at); else { waiting = true; typed.now(); } }
  });
  list.addEventListener("mousedown", (e: any) => { const o = e.target.closest("[data-i]"); if (o) { e.preventDefault(); go(Number(o.dataset.i)); } });
  input.addEventListener("blur", () => setTimeout(() => { list.hidden = true; }, 150));
  input.addEventListener("focus", () => { if (hits.length) list.hidden = false; });
}

// --- the species ------------------------------------------------------------------------------------------

interface Home {
  dataset: string; key: string; keyType: string; row: any; common: string; sensitive: boolean; doi: string;
  uses: BasinUse[]; used: BasinUse[]; set: ProfileSet; env: Map<string, any[]>; rows: ProfileRow[]; n: number; months: any; names: BasinNames;
}

/** Map files are known by their place: only the first map stands at the root. */
const manifestOf = (dataset: string) => (dataset === "default" ? "/releases/manifest.json" : `/releases/datasets/${encodeURIComponent(dataset)}/manifest.json`);

async function readHome(dataset: string, key: string): Promise<Home | null> {
  const at = await dataAt(), man = await readJson(at(manifestOf(dataset))), l = man?.layers;
  if (!l?.species_index || !l.species_basins) return null;
  const [index, doc, sensitive, small] = await Promise.all([readJson(at(l.species_index), 25000), readJson(at(l.species_basins.path), 25000), l.sensitive ? readJson(at(l.sensitive.path)) : null, lite()]);
  const row = (index?.species || []).find((s: any) => String(s.key) === key);
  if (!row) return null;
  const mine: any[] = doc?.species?.[key] || [];
  const regions = [...new Set(mine.map((r) => String(r[0])[0]))].filter((r) => /^[1-9]$/.test(r));
  const [envs, lists, known] = await Promise.all([Promise.all(regions.map((r) => readJson(`/basin-env-${r}.json`, 20000).catch(() => null))), Promise.all(regions.map((r) => nativity(r).catch(() => null))),
    Promise.all(regions.map((r) => names(r).catch(() => parseBasinNames(null))))]);
  const env = new Map<string, any[]>(mine.map((r) => [String(r[0]), envs[regions.indexOf(String(r[0])[0])]?.basins?.[String(r[0])]] as [string, any[]]).filter(([, v]) => v));
  const uses = judgeBasins({ key, name: String(row.name), family: String(row.family || ""), map: dataset, bbox: row.bbox }, mine, doc?.basin_info || {}, env, small, Object.fromEntries(regions.map((r, i) => [r, lists[i]])))
    .sort((a, b) => b.records - a.records);
  const set = defaultSet(uses), used = basinsOfSet(uses, set);
  const p = profileFrom(used, env, envs.find(Boolean)?.columns || []);
  const defs = METRICS.filter((m) => m.envKey && !m.classField && (m.kind === "value" || m.kind === "bands")).map((m) => ({ key: m.envKey, label: m.label, unit: m.unit }));
  const all = parseBasinNames(null);
  for (const n of known) for (const part of ["byId", "byPfaf", "huc", "world", "worldByPfaf"] as const) n[part].forEach((v: any, k: string) => (all[part] as Map<string, any>).set(k, v));
  const said = small?.species?.[key]?.[0] || (row.vernacular || [])[0] || "";
  return { dataset, key, keyType: String(index.key_type || ""), row, common: said ? upper(String(said)) : "", sensitive: Boolean(sensitiveInfo(sensitive, key)), doi: "", uses, used, set, env,
    rows: profileRows({ species: { [key]: p } }, key, defs, (k: string, v: any) => envValue(null, k, v)), n: p.n, months: p.m || null, names: all };
}

const basinName = (h: Home, id: string): { name: string; context: string } => nameOfBasin(h.names, { hybas_id: id, pfaf_id: h.env.get(id)?.[0] || h.names.world.get(id)?.pfaf || "" }) || { name: `River basin ${id}`, context: "" };
const landOf = (b: BasinUse) => (b.country ? countryName(b.country) : "");
const fishName = (h: Home) => `<em>${esc(h.row.name)}</em>`;
/** Its basins lie north and south of the equator, where the rain comes at opposite times. */
const bothSides = (h: Home) => { const lat = h.used.map((b) => Number(h.env.get(b.id)?.[2])).filter(Number.isFinite); return lat.some((x) => x > 3) && lat.some((x) => x < -3); };

let home: Home | null = null;
const files: Record<string, Promise<any> | undefined> = {};
const once = (url: string) => (files[url] ??= readJson(url, 20000).catch(() => { files[url] = undefined; return null; }));
/** GBIF turns callers away for a moment when many ask at once: asked again a little later, twice. */
const gbif = (url: string) => (files[url] ??= (async () => {
  for (let go = 0; ; go++) {
    try { return await readJson(url, 20000); } catch (e) { if (go === 2) { files[url] = undefined; throw e; } await new Promise((r) => setTimeout(r, 1500 * (go + 1))); }
  }
})());

function drawHome(h: Home, basin: string): void {
  const s = h.row, title = h.common || s.name;
  document.title = `${title}: habitat and biotope · basinmap.org`;
  const lands = new Map<string, number>();
  for (const b of h.used) if (b.country) lands.set(b.country, (lands.get(b.country) || 0) + b.records);
  const records = h.used.reduce((a, b) => a + b.records, 0);
  const left = h.uses.length - h.used.length;
  const flood = h.rows.find((r) => r.key === "inundation_pc");
  const tiles = [...habitatTiles(h.rows, h.n), ...(flood ? [{ label: "Land that can flood", value: `${fmt(flood.q[h.n < 5 ? 0 : 1])} to ${fmt(flood.q[h.n < 5 ? 6 : 5])}%` }] : [])];
  const chart = h.months && !bothSides(h) ? climateChartSvg({ air_temp_c: h.months.t, precip_mm: h.months.p }, 520, 190) : "";
  const report = `/?${h.dataset === "default" ? "" : `dataset=${encodeURIComponent(h.dataset)}&`}report=species&species=${encodeURIComponent(h.key)}`;
  const which = h.set === "native" ? "its native basins on record" : h.set === "checked" ? "the basins whose records pass our checks" : "every basin with a record";
  $("hb-find-label").textContent = "Another species";
  $("hb-out").innerHTML = `<div class="hb-head"><div><p class="hb-kicker">Habitat and Biotope Explorer</p>
      <h1>${h.common ? `${esc(h.common)} <small><em>${esc(s.name)}</em></small>` : `<em>${esc(s.name)}</em>`}</h1>
      <p class="rv-lead">${esc(speciesSentence({ records, basins: h.used.length, countries: [...lands].map(([c, count]) => ({ name: countryName(c), count })), first: s.first_year || undefined, last: s.last_year || undefined }))}${left ? ` <span class="hb-left">${many(left, "more basin")} with introduced, uncertain or stray records ${left === 1 ? "is" : "are"} left out.</span>` : ""}</p>
      <div class="rv-actions"><a class="btn btn-primary" href="${esc(report)}">Its full report</a><a class="btn" href="${esc(report.replace("report=species&", ""))}">See it on the map</a></div></div>
      <div class="mini-box" id="hb-mini"></div><div id="hb-photo"></div></div>
    ${h.used.length ? "" : `<section class="rv-sec"><p class="rv-sub">No record of it has coordinates in a river basin, so there is no habitat to show. Its report has what else is known.</p></section>`}
    ${tiles.length ? `<section class="rv-sec" aria-labelledby="hb-range"><h2 id="hb-range">Its home at a glance ${badge("range")}</h2>
      <p class="rv-sub">${esc(habitatSentence(h.rows, h.n, h.set === "native" ? "native" : h.set === "checked" ? "checked" : ""))}</p>${tilesHtml(tiles, esc)}
      <div class="hb-two">${chart ? `<div>${chart}${CHART_KEY}<p class="rv-care">The middle one of ${which}, month by month.</p></div>`
        : h.months ? `<p class="rv-care">It lives north and south of the equator, where the rains come at opposite times of the year. Its year is shown river by river below.</p>` : ""}<div id="hb-water"></div></div>
      <p class="rv-care">${esc(HABITAT_NOTE)}</p></section>` : ""}
    ${h.uses.length ? `<section class="rv-sec hb-pick" aria-labelledby="hb-in"><h2 id="hb-in">Look closer at one of its rivers</h2>
      <p class="rv-sub">A range is a wide place. A biotope begins with one river: choose it here, the one with most records first.</p>
      <div class="hb-choose"><div class="life-chips" id="hb-chips" role="group" aria-label="River basins with most records"></div>${h.uses.length > 5 ? `<label>All its basins <select id="hb-basins"></select></label>` : ""}</div>
      <div id="hb-river"></div></section>` : ""}
    <section class="rv-sec"><h2>How far this page can be trusted</h2>
      <dl class="hb-scales"><div><dt>${badge("range")}</dt><dd>Averages of all its river basins: what kind of country it comes from. Not limits of what it stands.</dd></div>
      <div><dt>${badge("basin")}</dt><dd>One river with its land, often larger than a county. Two species recorded here may live in different streams, one in rapids, one in a swamp.</dd></div>
      <div><dt>${badge("place")}</dt><dd>A single record: the place, the day, and what its collector wrote. The closest these data come to a microhabitat, and only as good as the label.</dd></div></dl>
      <p class="rv-sub">None of it measures the water. For temperature, acidity and hardness of a stream you need someone who measured it there: look for the paper or trip report behind the record.</p></section>`;
  void basinShapes(h.used.slice(0, 60).map((b) => [String(h.env.get(b.id)?.[0] || ""), b.id])).then((shapes) => {
    if (home === h) drawMini($("hb-mini"), shapes.length ? { shapes, href: report.replace("report=species&", ""), label: `Small map: the river basins of ${title}. Open the map.`, maxZoom: 7 } : null);
  });
  void once("/fish-water.json").then((doc) => { if (home === h && $("hb-water")) $("hb-water").innerHTML = waterHtml(waterOf(doc, h.key), esc); });
  void gbif(searchUrl([...taxonParams(h.key, h.keyType), ["mediaType", "StillImage"], ["limit", "24"]])).then((json) => {
    const p = heroPhoto(photosFromSearch(json, false, 24)), box = $("hb-photo");
    if (home !== h || !box || !p) return;
    const who = p.creator || p.rightsHolder;
    box.innerHTML = `<figure class="hb-photo"><img src="${esc(gbifImageCacheUrl(p.occurrenceKey, p.identifier, "400x"))}" alt="${esc(`${title}, ${p.origin === "Museum specimen" ? "museum specimen" : "photo from a GBIF record"}`)}" />
      <figcaption>${p.origin === "Museum specimen" ? "Museum specimen. " : ""}${who ? `Photo: ${esc(who)}` : "Photo"}, ${p.licence.url ? `<a href="${esc(p.licence.url)}" target="_blank" rel="noopener noreferrer license">${esc(p.licence.name)}</a>` : esc(p.licence.name)}, <a href="${esc(p.link)}" target="_blank" rel="noopener noreferrer">source</a></figcaption></figure>`;
    box.querySelector("img").addEventListener("error", () => { box.innerHTML = ""; });
  }).catch(() => undefined);
  if (!h.uses.length) return;
  const order = [...h.used, ...h.uses.filter((b) => !h.used.includes(b))];
  const start = order.find((b) => b.id === basin) || order[0];
  const chips = $("hb-chips"), pick = $("hb-basins");
  const label = (b: BasinUse) => `${basinName(h, b.id).name}${landOf(b) ? `, ${landOf(b)}` : ""}`;
  chips.innerHTML = order.slice(0, 5).map((b) => `<button type="button" class="life-chip" data-basin="${esc(b.id)}">${esc(label(b))} <span>${num(b.records)}</span></button>`).join("");
  if (pick) {
    const options = (list: BasinUse[]) => [...list].map((b) => [label(b), b] as [string, BasinUse]).sort((a, b) => a[0].localeCompare(b[0])).map(([t, b]) => `<option value="${esc(b.id)}">${esc(t)} (${many(b.records, "record")})</option>`).join("");
    const rest = h.uses.filter((b) => !h.used.includes(b));
    pick.innerHTML = `${options(h.used)}${rest.length ? `<optgroup label="Introduced, uncertain or stray records">${options(rest)}</optgroup>` : ""}`;
  }
  const open = (id: string, push: boolean) => {
    const b = order.find((x) => x.id === id);
    if (!b) return;
    chips.querySelectorAll("[data-basin]").forEach((c: any) => { const on = c.dataset.basin === id; c.classList.toggle("on", on); c.setAttribute("aria-pressed", String(on)); });
    if (pick) pick.value = id;
    if (push) try { window.history.replaceState(window.history.state, "", pageOf(h.dataset, h.key, id)); } catch (_err) { /* stays */ }
    void drawRiver(h, b);
  };
  chips.addEventListener("click", (e: any) => { const c = e.target.closest("[data-basin]"); if (c) open(c.dataset.basin, true); });
  pick?.addEventListener("change", () => open(pick.value, true));
  open(start.id, false);
}

const CHART_KEY = `<p class="rv-care hb-key"><span class="glance-key" style="background:#93c5fd"></span> Rain, mm a month <span class="glance-key" style="background:#dc2626"></span> Air temperature, °C</p>`;

// --- one river of its range --------------------------------------------------------------------------------

interface Here { use: BasinUse; name: string; context: string; rings: Ring[]; life: RiverLife; native: LifeSpecies[]; land: LandRow[]; months: any; year: string[]; doi: string[]; place: Place | null; with: With[] }

let turn = 0;
let here: Here | null = null;
const filter: LifeFilter = { group: "", standing: "", query: "" };
let allShown = false;

async function drawRiver(h: Home, use: BasinUse): Promise<void> {
  const mine = ++turn, box = $("hb-river");
  here = null;
  filter.group = "";
  allShown = false;
  const { name, context } = basinName(h, use.id);
  box.innerHTML = `<p class="rv-loading">Reading ${esc(name)}…</p>`;
  const pfaf = String(h.env.get(use.id)?.[0] || "");
  const [at, all, small, table, lists, traits, classes, shapes] = await Promise.all([dataAt(), maps().catch(() => []), lite(), which(use.id[0]), nativity(use.id[0]).catch(() => null), once("/fish-traits.json"), once("/basin-classes.json"), basinShapes([[pfaf, use.id]])]);
  const asked = mapsWith(table, all, use.id);
  const got = await loadBasinLists(asked, use.id, at);
  if (mine !== turn || home !== h) return;
  if (!got.lists.length) { box.innerHTML = `<p class="banner">This river could not be read just now. <button type="button" class="link-btn" id="hb-again">Try again</button></p>`; $("hb-again").addEventListener("click", () => void drawRiver(h, use)); return; }
  const bb = (got.lists[0].entry.bbox || []).map(Number), mid = [(bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2];
  const life = mergeLife(got.lists, small, use.id, mid[0], mid[1], lists);
  addTraits(life.species, traits);
  const env = got.lists.map((l) => l.entry.environment).find((e: any) => e?.scalars) || { scalars: {}, monthly: {} };
  const value = (k: string) => envValue(null, k, env.scalars[k]);
  const [eco, rock] = classes?.basins?.[use.id] || [0, 0];
  const land = landRows(value, feowName(eco) ? { name: feowName(eco), about: feowAbout(eco) } : null, Number(rock) || 0);
  const months = env.monthly || {};
  const year = [rainWords(months.precip_mm), warmthWords(months.air_temp_c), floodWords(value("inundation_min_pc"), value("inundation_max_pc"), value("inundation_pc"))].filter(Boolean);
  const words: Record<string, any> = { air_temp_c: { more: "warmer", less: "cooler" }, precip_mm: { more: "wetter", less: "drier" }, elevation_m: { more: "higher", less: "lower" }, forest_pc: { more: "more wooded", less: "less wooded" } };
  const unlike = h.n >= 5 ? h.rows.filter((r) => words[r.key] && value(r.key) !== null).map((r) => profileCompare(r, value(r.key)!, words[r.key])).filter(Boolean) : [];
  const chart = climateChartSvg(months, 520, 200);
  const dois = downloadsOf(table, asked);
  const native = life.species.filter((s) => s.standing === "wild" && s.key !== h.key);
  here = { use, name, context, rings: shapes[0] || [], life, native, land, months, year, doi: [...new Set(got.lists.map((l) => dois.get(l.id) || String(l.entry.provenance?.gbif_doi || "")).filter(Boolean))], place: null, with: [] };
  const dates = seasonDates(months.precip_mm, addDays(-10));
  const view = `${mid[0].toFixed(2)},${mid[1].toFixed(2)},7`;
  box.innerHTML = `<h3 class="hb-name"><a href="/river?basin=${esc(use.id)}">${esc(name)}</a></h3>
    <p class="rv-where">${esc([context, basinPlaces(Object.entries(life.countries).sort((a, b) => b[1] - a[1]).map(([c]) => countryName(c)))].filter(Boolean).join(" · "))}</p>
    <p class="hb-status"><strong>${esc(use.label)}</strong> here, ${many(use.records, "record")}${use.first ? ` since ${use.first}` : ""}. ${esc(use.why || (use.checked ? `Checked against ${use.checked}.` : ""))}</p>
    ${got.failed.length ? `<p class="banner">${many(got.failed.length, "map")} could not be read, so species may be missing.</p>` : ""}
    <div class="hb-block"><h3>Its year ${badge("basin")}</h3>
      <div class="hb-two"><ul class="hb-say">${year.map((y) => `<li>${esc(y)}</li>`).join("")}<li id="hb-caught" hidden></li></ul>${chart ? `<div>${chart}${CHART_KEY}<div id="hb-months"></div></div>` : ""}</div>
      ${unlike.length ? `<p class="rv-sub">Among its own rivers this one stands out: ${esc(unlike.join(", and "))}.</p>` : ""}
      ${dates ? `<p class="rv-care"><a href="/?${h.dataset === "default" ? "" : `dataset=${esc(encodeURIComponent(h.dataset))}&amp;`}m=none&amp;bg=gibs&amp;d=${dates.dry}&amp;cmp=1&amp;d2=${dates.wet}&amp;v=${esc(view)}" target="_blank" rel="noopener">Compare its driest and wettest month from space</a>: NASA’s daily picture of ${esc(dates.dry)} beside that of ${esc(dates.wet)}. Rainy days are cloudy, so try a few days before or after.</p>` : ""}</div>
    <div class="hb-block"><h3>Land and water ${badge("basin")}</h3>
      <div class="hb-two"><dl class="hb-land">${land.map((r) => `<div><dt>${esc(r.label)}</dt><dd>${esc(r.value)}${r.note ? ` <span>${esc(r.note)}</span>` : ""}</dd></div>`).join("")}</dl><div id="hb-sat"></div></div></div>
    <div class="hb-block" id="hb-places"><h3>Where it was collected ${badge("place")}</h3><p class="rv-loading">Asking GBIF for the records here…</p></div>
    <div class="hb-block" id="hb-life"></div>
    <div class="hb-block hb-take"><h3>Take it with you</h3><p class="rv-sub">All of this river as plain text with its sources, for a notebook, a talk or the plan of a biotope tank.</p>
      <div class="rv-actions"><button type="button" class="btn btn-primary" id="hb-save">Save as text</button><button type="button" class="btn" id="hb-copy">Copy</button><button type="button" class="btn btn-ghost" id="hb-link">Copy the link</button></div><p class="rv-said" id="hb-said" role="status"></p></div>`;
  drawSat($("hb-sat"), here.rings, null, name);
  drawLife(h);
  bindTake(h);
  void drawPlaces(h, mine, bb);
}

const addDays = (n: number) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);

/** A satellite picture with its switch for the water and, for a place, steps closer and wider. */
function drawSat(box: HTMLElement | null, rings: Ring[], spot: Place | null, name: string): void {
  if (!box || (!rings.length && !spot)) return;
  let water = true, zoom = 13;
  const draw = () => {
    const frame = spot ? frameAt(spot.lon, spot.lat, zoom) : frameOfBasin(rings);
    box.innerHTML = `<figure class="hb-sat">${satHtml({ frame, rings: spot && zoom > 11 ? [] : rings, spot: Boolean(spot), water, label: spot ? `Satellite picture around ${spot.name || "the place"}, marked with a ring` : `Satellite picture of ${name}, outlined` })}
      <div class="hb-sat-bar"><label><input type="checkbox" data-water${water ? " checked" : ""} /> Show the water</label>${water ? `<span class="hb-legend"><i style="background:#99d9ea"></i> some months <i style="background:#0000aa"></i> all year</span>` : ""}
        ${spot ? `<span class="hb-zoom"><button type="button" class="btn btn-small" data-zoom="1"${zoom >= SAT_MAX ? " disabled" : ""}>Closer</button><button type="button" class="btn btn-small" data-zoom="-1"${zoom <= SAT_MIN + 2 ? " disabled" : ""}>Wider</button></span>` : ""}</div>
      <figcaption>${SAT_CREDIT}${water ? ` ${WATER_CREDIT}` : ""}</figcaption></figure>`;
    box.querySelectorAll("image").forEach((i) => i.addEventListener("error", () => i.remove()));
    box.querySelector("[data-water]")!.addEventListener("change", (e: any) => { water = e.target.checked; draw(); (box.querySelector("[data-water]") as HTMLElement).focus(); });
    box.querySelectorAll("[data-zoom]").forEach((b: any) => b.addEventListener("click", () => { zoom = Math.max(SAT_MIN + 2, Math.min(SAT_MAX, zoom + Number(b.dataset.zoom))); draw(); (box.querySelector(`[data-zoom="${b.dataset.zoom}"]:not([disabled])`) as HTMLElement | null)?.focus(); }));
  };
  draw();
}

// --- the species of the same basin --------------------------------------------------------------------------

const SMALL_CM = 12, FEW = typeof window !== "undefined" && window.matchMedia("(max-width: 700px)").matches ? 6 : 12;

function drawLife(h: Home): void {
  const box = $("hb-life"), r = here;
  if (!box || !r) return;
  const pool = r.native.filter((s) => !filter.group || s.group === filter.group);
  const small = pool.filter((s) => s.traits && s.traits.size > 0 && s.traits.size <= SMALL_CM), large = pool.filter((s) => s.traits && s.traits.size > SMALL_CM), rest = pool.filter((s) => !s.traits || !s.traits.size);
  const line = (s: LifeSpecies) => `<li><a href="${esc(pageOf(s.map, s.key, r.use.id))}">${s.common ? `${esc(upper(s.common))} ` : ""}<em>${esc(s.name)}</em></a>${THREATENED.has(s.iucn) ? ` <span class="hb-iucn" title="IUCN Red List, worldwide">${esc(s.iucn)}</span>` : ""}
    <span>${esc(traitsText(s.traits, s.family) || `${many(s.count, "record")}.`)}</span></li>`;
  const part = (title: string, list: LifeSpecies[]) => (list.length ? `<div><h4>${title} <span>${num(list.length)}</span></h4><ul class="hb-fish">${(allShown ? list : list.slice(0, FEW)).map(line).join("")}</ul>${!allShown && list.length > FEW ? `<p class="rv-care">and ${num(list.length - FEW)} more</p>` : ""}</div>` : "");
  const fold = [small, large, rest].some((l) => l.length > FEW);
  box.innerHTML = `<h3>Native species of the same river basin ${badge("basin")}</h3>
    ${r.native.length ? `<p class="rv-sub">${many(r.native.length, "other native species", "other native species")} on our maps ${r.native.length === 1 ? "has" : "have"} records here. They share a river basin, not necessarily a stream: candidates to read up on, not a stocking list. Each name opens its own home in this river.</p>
      <div class="life-chips" role="group" aria-label="Species groups">${groupChipsHtml({ ...r.life, species: r.native }, filter, esc)}</div>
      <div class="hb-cols">${part(`Up to ${SMALL_CM} cm`, small)}${part(`Over ${SMALL_CM} cm`, large)}${part("Size not known to us", rest)}</div>
      ${fold ? `<button type="button" class="btn btn-small" id="hb-all">${allShown ? "Show fewer" : "Show all of them"}</button>` : ""}
      <p class="rv-care">Those with most records first, which also says where people looked. Size and habits: FishBase. <a href="/river?basin=${esc(r.use.id)}">Introduced species, and this river through time</a></p>` : `<p class="rv-sub">No other native species is recorded in this basin on our maps. <a href="/river?basin=${esc(r.use.id)}">Its page</a></p>`}`;
  box.querySelectorAll("[data-life-group]").forEach((b: any) => b.addEventListener("click", () => { filter.group = b.dataset.lifeGroup; drawLife(h); (Array.from(box.querySelectorAll("[data-life-group]")) as any[]).find((x) => x.dataset.lifeGroup === filter.group)?.focus(); }));
  $("hb-all")?.addEventListener("click", () => { allShown = !allShown; drawLife(h); $("hb-all")?.focus(); });
}

// --- the collecting places ----------------------------------------------------------------------------------

const MOST = 300; // records read at once: the most that GBIF gives in one answer

async function drawPlaces(h: Home, mine: number, bbox: number[]): Promise<void> {
  const r = here!, box = $("hb-places"), title = `<h3>Where it was collected ${badge("place")}</h3>`;
  const all = `<a href="${esc(gbifSearchPage(h.key, h.keyType))}" target="_blank" rel="noopener noreferrer">All its records on GBIF</a>`;
  if (h.sensitive) { box.innerHTML = `${title}<p class="rv-sub">This species is threatened, or sought after by collectors, so this page stops at the river basin: no single places, no close-up pictures.</p>`; return; }
  const pts = r.rings.flat(), slack = 0.03;
  const [w, s, e, n] = pts.length ? [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))] : bbox;
  let finds: Find[] = [], count = 0;
  try {
    const clip = (v: number, m: number) => Math.max(-m, Math.min(m, v)).toFixed(3);
    const json = await gbif(searchUrl([...taxonParams(h.key, h.keyType), ["decimalLatitude", `${clip(s - slack, 90)},${clip(n + slack, 90)}`], ["decimalLongitude", `${clip(w - slack, 180)},${clip(e + slack, 180)}`], ["limit", String(MOST)]]));
    count = Number(json?.count) || 0;
    finds = (json?.results || []).map(findOf).filter((f: Find | null): f is Find => Boolean(f) && (!r.rings.length || inShape(r.rings, f!.lon, f!.lat, slack)));
  } catch (_err) {
    if (mine === turn) box.innerHTML = `${title}<p class="rv-sub">GBIF did not answer just now. ${all}</p>`;
    return;
  }
  if (mine !== turn || here !== r) return;
  const places = placesOf(finds);
  if (!places.length) { box.innerHTML = `${title}<p class="rv-sub">GBIF has no record here today that names a place. ${all}</p>`; return; }
  const months = monthsCaught(finds), said = `${count > MOST ? "In the records read below: " : ""}${caughtWords(months)}`;
  if (months.some(Boolean)) { const li = $("hb-caught"); if (li) { li.textContent = said; li.hidden = false; } }
  const most = Math.max(...months);
  if (most && $("hb-months")) $("hb-months").innerHTML = `<div class="hb-months" role="img" aria-label="${esc(`Dated collections by month: ${months.map((k, i) => `${MONTH_SHORT[i]} ${k}`).join(", ")}`)}">${months.map((k, i) => `<span title="${esc(`${MONTH_SHORT[i]}: ${many(k, "dated collection")}`)}"><i style="opacity:${k ? (0.3 + (0.7 * k) / most).toFixed(2) : 0}"></i></span>`).join("")}</div><p class="rv-care hb-key">Below the months: when it was collected here, the darker the more often</p>`;
  const noted = places.filter((p) => p.habitats.length).length;
  let shown = 6;
  const line = (p: Place) => `<li><button type="button" data-place="${esc(p.id)}"><strong>${esc(p.name || p.water || `${p.lat.toFixed(3)}, ${p.lon.toFixed(3)}`)}</strong>
    <span>${esc([many(p.finds.length, "record"), p.first ? (p.first === p.last ? String(p.first) : `${p.first} to ${p.last}`) : "undated", p.habitats.length ? "habitat noted" : ""].filter(Boolean).join(" · "))}</span></button></li>`;
  box.innerHTML = `${title}<p class="rv-sub">${many(finds.length, "record")} at ${many(places.length, "place")}${count > MOST ? `, among the first ${MOST} that GBIF gives for this area` : ""}, read from GBIF today, so they can differ from the map’s. ${noted ? `At ${num(noted)} the collector wrote something about the habitat; ${noted === 1 ? "it stands" : "those stand"} first.` : "None of them carries a note about the habitat, which is common."}</p>
    <div class="hb-places"><div><ul class="hb-spots" id="hb-spots"></ul><button type="button" class="btn btn-small" id="hb-spots-more">Show more places</button></div><div id="hb-spot"></div></div>`;
  const list = $("hb-spots");
  const draw = () => { list.innerHTML = places.slice(0, shown).map(line).join(""); $("hb-spots-more").hidden = shown >= places.length; mark(); };
  const mark = () => list.querySelectorAll("[data-place]").forEach((b: any) => b.setAttribute("aria-pressed", String(b.dataset.place === here?.place?.id)));
  list.addEventListener("click", (ev: any) => { const b = ev.target.closest("[data-place]"), p = b && places.find((x) => x.id === b.dataset.place); if (p) { drawPlace(h, r, p); mark(); if (window.matchMedia("(max-width: 860px)").matches) $("hb-spot").scrollIntoView({ block: "start" }); } });
  $("hb-spots-more").addEventListener("click", () => { shown += 20; draw(); });
  drawPlace(h, r, places[0]);
  draw();
}

function drawPlace(h: Home, r: Here, p: Place): void {
  r.place = p;
  r.with = [];
  const box = $("hb-spot");
  const collectors = [...new Set(p.finds.map((f) => f.collector).filter(Boolean))], museums = [...new Set(p.finds.map((f) => f.museum).filter(Boolean))];
  const bare = (x: string) => fold(x).replace(/[^a-z0-9]+/g, " ").trim(), told = new Set([bare(p.name)]);
  const others = p.finds.map((f) => f.locality).filter((x) => x && !told.has(bare(x)) && Boolean(told.add(bare(x)))); // each once, without regard to accents and points
  const rows: [string, string][] = [["Habitat, in the collector’s words", p.habitats.map((x) => `“${esc(x)}”`).join("<br />")], ["Water", esc(p.water)], ["Also written", others.slice(0, 4).map(esc).join("<br />")], ["Collected by", esc(collectors.slice(0, 4).join("; "))], ["Held by", esc(museums.slice(0, 6).join(", "))],
    ["Position", `${p.lat.toFixed(3)}, ${p.lon.toFixed(3)}. ${p.unsure ? `Good to about ${p.unsure >= 1000 ? `${fmt(p.unsure / 1000)} km` : `${num(p.unsure)} m`}, says the record.${p.unsure > 5000 ? " The picture may show another place." : ""}` : `How exact it is, the record does not say${p.first && p.first < 1990 ? "; old ones often give the nearest town" : ""}.`}`],
    ["Records", p.finds.slice(0, 6).map((f) => `<a href="https://www.gbif.org/occurrence/${esc(f.key)}" target="_blank" rel="noopener noreferrer">${esc(f.date || "undated")}</a>`).join(", ") + (p.finds.length > 6 ? ` and ${p.finds.length - 6} more` : "")]];
  box.innerHTML = `<h4>${esc(p.name || p.water || "A place without a name")}</h4><dl class="hb-facts">${rows.filter(([, v]) => v).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl><div id="hb-with"></div><div id="hb-close"></div>`;
  drawSat($("hb-close"), r.rings, p, r.name);
  const byDay = p.dates.map((d) => [d, p.finds.filter((f) => f.date === d).length] as [string, number]).sort((a, b) => b[1] - a[1] || b[0].localeCompare(a[0]));
  if (byDay.length) void drawWith(h, r, p, byDay.slice(0, 5).map(([d]) => d), byDay[0][0]);
  else $("hb-with").innerHTML = `<p class="rv-care">No record here has a full date, so what was caught along with it cannot be told.</p>`;
}

/** What else was recorded at the same position on the same day. */
async function drawWith(h: Home, r: Here, p: Place, days: string[], day: string): Promise<void> {
  const box = $("hb-with"), d = 0.0015;
  const chips = days.length > 1 ? `<div class="life-chips" role="group" aria-label="Day">${days.map((x) => `<button type="button" class="life-chip${x === day ? " on" : ""}" data-day="${x}" aria-pressed="${x === day}">${x}</button>`).join("")}</div>` : "";
  box.innerHTML = `<h5>Recorded with it on ${esc(day)}</h5>${chips}<p class="rv-care">Asking GBIF…</p>`;
  box.querySelectorAll("[data-day]").forEach((b: any) => b.addEventListener("click", () => void drawWith(h, r, p, days, b.dataset.day)));
  const current = () => here === r && r.place === p && (days.length < 2 || box.querySelector(".on")?.dataset.day === day);
  let list: With[] = [], count = 0;
  try {
    const json = await gbif(searchUrl([["checklistKey", COL_XR_CHECKLIST], ["decimalLatitude", `${(p.lat - d).toFixed(4)},${(p.lat + d).toFixed(4)}`], ["decimalLongitude", `${(p.lon - d).toFixed(4)},${(p.lon + d).toFixed(4)}`], ["eventDate", day], ["limit", "300"]]));
    count = Number(json?.count) || 0;
    list = withIt(json?.results || [], h.keyType === "col" ? h.key : "", COL_XR_CHECKLIST, p.finds.filter((f) => f.date === day).map((f) => f.locality)).filter((x) => x.name !== h.row.name);
  } catch (_err) {
    if (current()) (box.lastElementChild as HTMLElement).textContent = "GBIF did not answer just now.";
    return;
  }
  if (!current()) return;
  r.with = list;
  const known = new Map(r.life.species.map((s) => [s.key, s]));
  const item = (x: With) => { const s = known.get(x.key); return s ? `<a href="${esc(pageOf(s.map, s.key, r.use.id))}">${s.common ? `${esc(upper(s.common))} ` : ""}<em>${esc(x.name)}</em></a>` : `<em>${esc(x.name)}</em>`; };
  const row = (xs: With[]) => (xs.length <= 18 ? `${xs.map(item).join(", ")}.` : `${xs.slice(0, 15).map(item).join(", ")}<details class="hb-more"><summary>and ${xs.length - 15} more</summary>${xs.slice(15).map(item).join(", ")}.</details>`);
  const same = list.filter((x) => x.same), near = list.filter((x) => !x.same);
  (box.lastElementChild as HTMLElement).outerHTML = !list.length ? `<p class="rv-care">No other fish species has a record of that place and day${count >= 300 ? " among the first 300" : ""}. Collectors often publish only part of a catch.</p>`
    : `<div>${same.length ? `<div class="hb-same"><strong>Under the same place name, ${many(same.length, "species", "species")}:</strong> ${row(same)}</div>` : ""}
      ${near.length ? `<div class="hb-same"><strong>${same.length ? "Same position, another place name" : "At the same position"}, ${many(near.length, "species", "species")}:</strong> ${row(near)}</div>` : ""}
      <p class="rv-care">${same.length ? "The first are as close to found together as these records come." : "One position can stand for several streams around a town."} Names as in the Catalogue of Life.</p></div>`;
}

// --- to take along -----------------------------------------------------------------------------------------

async function sheet(h: Home): Promise<string> {
  const r = here!, p = r.place;
  const water = waterText(waterOf(await once("/fish-water.json"), h.key));
  const tiles = habitatTiles(h.rows, h.n);
  const twelve = (v: any) => (Array.isArray(v) && v.length === 12 ? v.map(Number) : null);
  const main = r.native.filter((s) => s.traits).slice(0, 40);
  return sheetText({ fish: h.common ? `${h.row.name} (${h.common})` : h.row.name, basin: [r.name, r.context, landOf(r.use)].filter(Boolean).join(", "), url: `${window.location.origin}${pageOf(h.dataset, h.key, r.use.id)}`, date: today(),
    range: [habitatSentence(h.rows, h.n, h.set === "native" ? "native" : h.set === "checked" ? "checked" : ""), ...tiles.map((t) => `${t.label}: ${t.value}`)],
    year: r.year, months: { t: twelve(r.months.air_temp_c), p: twelve(r.months.precip_mm) }, land: r.land, water,
    fishes: main.map((s) => ({ name: s.name, common: s.common, note: traitsText(s.traits, s.family) })), total: r.native.length,
    place: p ? { name: p.name || p.water || "Without a name", at: `${p.lat.toFixed(3)}, ${p.lon.toFixed(3)}${p.unsure ? `, good to about ${num(p.unsure)} m` : ""}`, dates: p.dates.length ? `Collected ${p.dates.slice(0, 6).join(", ")}` : "", habitat: p.habitats, with: r.with.filter((x) => x.same).map((x) => x.name),
      record: `https://www.gbif.org/occurrence/${p.finds[0].key}` } : null, downloads: r.doi });
}

function bindTake(h: Home): void {
  const said = (t: string) => { $("hb-said").textContent = t; };
  const copy = (text: string, done: string) => navigator.clipboard.writeText(text).then(() => said(done), () => said("Your browser did not allow copying. Use Save instead."));
  $("hb-save").addEventListener("click", async () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([await sheet(h)], { type: "text/plain;charset=utf-8" }));
    a.download = `habitat-${`${h.row.name} ${here!.name}`.normalize("NFD").replace(/[^A-Za-z0-9]+/g, "-").replace(/-+$/, "").toLowerCase()}.txt`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    said("Saved.");
  });
  $("hb-copy").addEventListener("click", async () => void copy(await sheet(h), "Copied."));
  $("hb-link").addEventListener("click", () => void copy(`${window.location.origin}${pageOf(h.dataset, h.key, here!.use.id)}`, "Link copied."));
}

// --- start --------------------------------------------------------------------------------------------------

function drawStart(note = ""): void {
  $("hb-out").innerHTML = `${note ? `<p class="banner">${esc(note)}</p>` : ""}<div class="hb-start"><h1>Habitat and Biotope Explorer</h1>
    <p class="rv-lead">Where does a fish come from, and what is it like there? Type a species to see its home on one page: the rains and the dry season, the land from space, the species of the same rivers, and the places where people collected it.</p>
    <ul class="hb-examples">${EXAMPLES.map(([name, map, key, why]) => `<li><a href="${esc(pageOf(map, key))}"><strong>${esc(name)}</strong><span>${esc(why)}</span></a></li>`).join("")}</ul></div>`;
  document.querySelector(".hb-find")!.before($("hb-out").querySelector("h1"), $("hb-out").querySelector(".rv-lead")!);
}

async function start(): Promise<void> {
  bindSearch();
  const q = new URLSearchParams(window.location.search), key = String(q.get("species") || ""), dataset = String(q.get("dataset") || "default");
  if (!key) { drawStart(); $("hb-q").focus({ preventScroll: true }); return; }
  if (!/^[A-Za-z0-9]{1,20}$/.test(key) || !/^[a-z0-9-]{1,60}$/.test(dataset)) { drawStart("That link does not name a species we know. Search for it here."); return; }
  $("hb-out").innerHTML = `<p class="rv-loading">Reading its rivers…</p>`;
  void maps().catch(() => undefined);
  home = await readHome(dataset, key);
  if (!home) { drawStart("That link does not name a species we know. Search for it here."); return; }
  drawHome(home, String(q.get("basin") || ""));
}

if (typeof document !== "undefined") {
  start().catch((e) => {
    $("hb-out").innerHTML = `<p class="rv-loading">${/HTTP 429/.test(String(e)) ? "The site has had too many visits for now. Wait a little and" : "This page could not be read. Check your connection and"} <a href="${esc(window.location.pathname + window.location.search)}">try again</a>.</p>`;
  });
}
