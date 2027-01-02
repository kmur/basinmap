// 2026-12-24: the river page (/river?basin=<HYBAS_ID>): everything recorded in one river, and "this river through time".
// It reads the maps' own files for the basin (riverdata.ts), sorts and counts them (riverlife.ts) and draws no map, so
// it opens quickly on a phone. Without a river in the address it asks which one (riverask.ts).
import { counted } from "./count.ts"; // 2027-01-02
import { kindHtml } from "./fishkinds.ts";
import { pointFromLink } from "./specieslink.ts";
import { basinPlaces, formerNames, smallRivers, nameOfBasin, namesRiver, parseBasinNames, type BasinNames, type FormerName } from "./basinnames.ts";
import { FOLLOW_MAX, followedRivers, newsFor, newsText, saveFollowed, snapshot, type RiverNews } from "./follow.ts";
import { IUCN_NAMES, filterLife, groupChipsHtml, iucnHtml, noneLeft, standingBadgeHtml, standingChipsHtml, traitChoicesHtml, type LifeFilter } from "./lifeview.ts";
import { addTraits, traitsChosen, traitsText, waterOf, waterText } from "./traits.ts";
import { riverNote, storiesHere } from "./rivernotes.ts";
import { formerHtml, smallHereHtml } from "./formernames.ts"; // 2026-12-31
import { fillLakes } from "./lakeways.ts";
import { namedHereHtml, readNamedAfter } from "./namedafter.ts"; // 2026-12-31
import { guessedNoteHtml } from "./guessedplaces.ts"; // 2026-12-31
import { emptyNoteHtml } from "./emptynote.ts"; // 2026-12-26
import { completeness, completenessHtml, FAIRLY } from "./completeness.ts"; // 2026-12-24
import { loadBasinLists, levelOfBasin, downloadsOf, mapsWith, readJson, type BasinLists } from "./riverdata.ts";
import { askHits, askHtml, bindAsk, lakesAt, pageOfHit } from "./riverask.ts";
import { basinTiles, compositionHtml, tilesHtml } from "./glance.ts"; // 2026-12-26
import { climateChartSvg } from "./report.ts";
import { genusNames } from "./genuslinks.ts";
import { askTaxa } from "./asktaxa.ts"; // 2026-12-26
import { buildTaxonEntries, searchTaxa } from "./explore.ts";
import { codeNote } from "./fishcodes.ts";
import { findFiltered, mayBeFiltered, placesReader, riverAndWhere, type Found, type Sources } from "./groupplace.ts"; // 2026-12-25: "cichlids in Mexico"
import { basinShapes, drawMini } from "./minimap.ts"; // 2026-12-25
import { dataAt, lite, maps, names, nativity, which } from "./pagedata.ts"; // 2026-12-26
import { LISTS } from "./nativity.ts";
import { collectorsIn, samplingHtml, samplingOf } from "./sampling.ts";
import { publicMaps } from "./publicmaps.ts";
import { recordsLeftOut, checkedOf, countLabels, labelName, NATIVE_LABELS, labelAbout, groupAbout, LIFE_GROUPS, EXTINCT, atRisk, unsure, NATIVE_LONG, NATIVE_SHORT, NEW, QUIET, STANDINGS, THREATENED, countStandings, counts, groupName, groupsHere, knownIn, lifeSaid, maybeRenamed, mergeLife, perDecade, timeStory, yearsText, type LifeSpecies, type MapList, type RiverLife } from "./riverlife.ts";

const esc = (s: any) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" } as any)[c]);
const num = (n: number) => Number(n || 0).toLocaleString("en-US");
const $ = (id: string): any => document.getElementById(id);
const today = () => new Date().toISOString().slice(0, 10);
const NOW = new Date().getFullYear();
const FEW = typeof window !== "undefined" && window.matchMedia("(max-width: 700px)").matches ? 12 : 30; // species shown before "Show all"
const WHOLE_MAX = 12; // basins read together for "the whole river upstream"

let regionNames: any = null; // made once: a search asks for every country at every key

function countryName(code: string): string {
  try { return (regionNames ??= new Intl.DisplayNames([navigator.language || "en"], { type: "region" })).of(code) || code; } catch (_err) { return code; }
}

// --- what every river needs ------------------------------------------------------------------------------

let traitsLoad: Promise<any> | null = null;
const fishTraits = () => (traitsLoad ??= readJson("/fish-traits.json", 20000).catch(() => { traitsLoad = null; return null; }));
let traitsOpen = false;

let waterDoc: any = null; // 2026-12-24: what FishBase reports of temperature, pH and hardness, once a species is opened
let waterLoad: Promise<any> | null = null;
const fishWater = () => (waterLoad ??= readJson("/fish-water.json", 20000).then((d) => (waterDoc = d)).catch(() => { waterLoad = null; return null; }));

let townsLoad: Promise<any> | null = null;
const towns = () => (townsLoad ??= readJson("/river-towns.json", 20000).catch(() => { townsLoad = null; return null; }));

let wholeLoad: Promise<any> | null = null;
/** Rivers with a page for all their basins together (data-pipeline/whole_rivers.py): [name, lowest basin, basins, 1 if there is a file, context]. */
const wholes = () => (wholeLoad ??= readJson("/whole-rivers.json").catch(() => null));

let lakeLoad: Promise<any> | null = null;
const lakes = () => (lakeLoad ??= readJson("/lakes.json").catch(() => null));

let netLoad: Promise<any[]> | null = null;
/** The river network at level 6: [id, next down, …, km² upstream]. */
function network(): Promise<any[]> {
  netLoad ??= maps().then(async (all) => {
    const at = await dataAt();
    const main = all.find((m) => m.id === "default");
    const man = main ? await readJson(at("/releases/manifest.json")) : null;
    const path = man && man.layers && man.layers.network && man.layers.network["06"] && man.layers.network["06"].path;
    const doc = path ? await readJson(at(path), 20000) : null;
    return doc && Array.isArray(doc.basins) ? doc.basins : [];
  });
  return netLoad;
}

// --- one river ---------------------------------------------------------------------------------------------

interface River { id: string; parent: string; whole: boolean; own: string; name: string; context: string; life: RiverLife; lists: MapList[]; failed: string[]; basins: string[]; doi: Map<string, string>; former: FormerName[]; pfaf: string }

let river: River | null = null;
const filter: LifeFilter = { group: "", standing: "", query: "" };
let sort = "time";
let all = false;
let year = 0;
let open = "";
let axis = { from: 1900, to: 2026 };
let reader = "new";
let playing: any = null;

const pfafOf = (n: BasinNames, id: string, lists: MapList[]) => String(n.world.get(id)?.pfaf || lists[0]?.entry?.basin?.pfaf_id || "");

function middle(lists: MapList[], id: string): [number, number] {
  const l = lists.find((x) => String(x.entry?.basin?.hybas_id) === id) || lists[0];
  const b = l && Array.isArray(l.entry.bbox) ? l.entry.bbox.map(Number) : [];
  return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
}

async function readRiver(id: string, parent: string, whole: boolean): Promise<River> {
  const [at, all_, n, l, w, native] = await Promise.all([dataAt(), maps(), names(id[0]).catch(() => parseBasinNames(null)), lite(), which(id[0]), /^[1-9]/.test(id) ? nativity(id[0]) : null]);
  if (!all_.length) throw new Error("no maps");
  let ids = [id];
  const got: BasinLists[] = [];
  let own = "", flows = ""; // the river's name, where all of it is shown
  if (whole && levelOfBasin(id) === "06") {
    const [up, rows] = await Promise.all([network().then((net) => upstreamOf(net, id)), wholes()]);
    const row = rows && Array.isArray(rows.rivers) ? rows.rivers.find((r: any) => String(r[1]) === id) : null;
    const doc = row && row[3] ? await readJson(`/whole-river-${id}.json`, 20000).catch(() => null) : null;
    ids = up.slice(0, WHOLE_MAX);
    if (doc && doc.schema === "basinmap-whole-river/1") {
      ids = doc.basins.map(String);
      got.push({ failed: [], lists: doc.lists.map((x: any) => ({ id: x.id, title: all_.find((m) => m.id === x.id)?.title || x.id, entry: x.entry })) });
    }
    if (row && ids.length === up.length) [own, flows] = [String(row[0]), String(row[4] || "")];
  }
  let read = 0;
  const said = () => { const el = document.querySelector(".rv-loading"); if (el && ids.length > 1) el.textContent = `Reading the river, basin by basin: ${read} of ${ids.length}…`; };
  if (!got.length) said();
  if (!got.length) got.push(...await Promise.all(ids.map((x) => loadBasinLists(mapsWith(w, all_, x), x, at, parent).then((g) => { read++; said(); return g; }))));
  const lists = got.flatMap((g) => g.lists);
  const [lon, lat] = middle(lists, id);
  const life = mergeLife(lists, l, id, lon, lat, native, ids.length > 1 ? ids.map((x) => String(n.world.get(x)?.pfaf || "")).filter(Boolean) : []);
  const shown = nameOfBasin(n, { hybas_id: id, pfaf_id: pfafOf(n, id, lists) });
  const former = formerNames(n, pfafOf(n, id, lists), own || shown?.name || ""); // 2026-12-31
  if (own) return { id, parent, whole, own, name: `${own}: the whole river`, context: [flows, `from ${shown?.name || "its lowest basin"} up to the springs`].filter(Boolean).join(", "), life, lists, failed: [...new Set(got.flatMap((g) => g.failed))], basins: ids, doi: downloadsOf(w, all_), former, pfaf: pfafOf(n, id, lists) };
  // a lake's shore: headed by the lake where it was looked for, named beside the river elsewhere
  const shores = levelOfBasin(id) === "06" ? lakesAt(await lakes(), id) : [];
  const asked = shores.find((x) => x.name === new URLSearchParams(window.location.search).get("lake"));
  if (asked) return { id, parent, whole, own, name: `${asked.name}${asked.town ? ` at ${asked.town}` : ""}`, context: `This page covers the whole basin that holds this shore, ${shown?.name || id}, so some species here live in its streams and not in the lake`, life, lists, failed: [...new Set(got.flatMap((g) => g.failed))], basins: ids, doi: downloadsOf(w, all_), former, pfaf: pfafOf(n, id, lists) };
  if (shown && shores.length && !shores.some((x) => shown.name.includes(x.name))) shown.context = [shown.context, `on ${shores.map((x) => x.name).slice(0, 2).join(" and ")}`].filter(Boolean).join(" · ");
  return { id, parent, whole, own, name: shown?.name || `River basin ${id}`, context: shown?.context || "", life, lists, failed: [...new Set(got.flatMap((g) => g.failed))], basins: ids, doi: downloadsOf(w, all_), former, pfaf: pfafOf(n, id, lists) };
}

/** The basin and all that drain to it, the largest first. */
function upstreamOf(net: any[], id: string): string[] {
  const into = new Map<string, any[]>();
  for (const r of net) { const k = String(r[1]); const v = into.get(k); if (v) v.push(r); else into.set(k, [r]); }
  const out: any[] = [];
  let next = into.get(id) || [];
  while (next.length && out.length < 5000) { out.push(...next); next = next.flatMap((r) => into.get(String(r[0])) || []); }
  return [id, ...out.sort((a, b) => Number(b[3]) - Number(a[3])).map((r) => String(r[0]))];
}

const pageOf = (id: string, parent = "", whole = false) => `/river?basin=${id}${parent ? `&in=${parent}` : ""}${whole ? "&whole=1" : ""}`;
/** The species page beside its map. The same address without "report=species" opens it too, so there is no second link "its map". */
const pageOfSpecies = (s: LifeSpecies) => `/?dataset=${encodeURIComponent(s.map)}&report=species&species=${encodeURIComponent(s.key)}`;


// --- this river through time ---------------------------------------------------------------------------------

/** The axis starts where the records begin in earnest: one lone early record does not squeeze two centuries into it. */
function axisOf(life: RiverLife): { from: number; to: number } {
  const ys = Object.entries(life.years).map(([y, n]) => [Number(y), n] as [number, number]).filter(([y]) => y > 0).sort((a, b) => a[0] - b[0]);
  if (!ys.length) return { from: 1950, to: new Date().getFullYear() };
  const total = ys.reduce((a, [, n]) => a + n, 0);
  let sum = 0;
  let from = ys[0][0];
  for (const [y, n] of ys) { sum += n; if (sum >= total * 0.004) { from = y; break; } }
  const to = ys[ys.length - 1][0];
  from = Math.floor(Math.min(from, to - 40) / 10) * 10;
  return { from, to };
}

const at100 = (y: number) => Math.max(0, Math.min(100, ((y - axis.from) / Math.max(1, axis.to - axis.from)) * 100));

function rowsShown(life: RiverLife): { rows: LifeSpecies[]; total: number } {
  const left = filterLife(life.species, filter);
  const rows = all ? [...left] : left.slice(0, FEW); // the most recorded ones
  const first = (s: LifeSpecies) => s.first || 9999;
  if (sort === "time") rows.sort((a, b) => first(a) - first(b) || b.count - a.count);
  else if (sort === "last") rows.sort((a, b) => (a.last || 9999) - (b.last || 9999) || b.count - a.count);
  else if (sort === "name") rows.sort((a, b) => (a.common || a.name).localeCompare(b.common || b.name));
  return { rows, total: left.length };
}

/** The Pfafstetter code of the river shown, for its notes. */
const pfafHere = (): string => String((river?.lists || []).find((l: any) => l.entry?.basin?.pfaf_id)?.entry.basin.pfaf_id || "");

/** What is known of a species here in plain words, under its row. */
function aboutSpecies(s: LifeSpecies, life: RiverLife): string {
  const silent = s.last ? NOW - s.last : 0;
  const note = riverNote(s.name, pfafHere());
  if (!waterDoc) void fishWater().then((doc) => { const el = document.getElementById("tm-water"); if (doc && el) el.textContent = waterText(waterOf(doc, el.dataset.key || "")); });
  return `<div class="tm-more" id="tm-more">
    <p>${standingBadgeHtml(s, esc)} ${esc(s.why || (s.checked ? "Native here." : "Nothing we have says people brought it."))}</p>
    <p class="rv-src">${s.checked ? `Published source: ${sourceHtml(s.checked)}.` : "No published source checked for this yet."}</p>
    ${traitsText(s.traits, s.family) ? `<p>${esc(traitsText(s.traits, s.family))} <span class="muted-note">(FishBase)</span></p>` : ""}
    <p id="tm-water" data-key="${esc(s.key)}">${esc(waterText(waterOf(waterDoc, s.key)))}</p>
    ${note ? `<p>${esc(note.text)} <a href="${esc(note.url)}">${esc(note.source)}</a></p>` : ""}
    ${s.note ? `<p><strong>One fish, two names.</strong> ${esc(s.note)} ${s.joined.map((j) => `As <em>${esc(j.name)}</em>: ${num(j.count)} record${j.count === 1 ? "" : "s"}, ${esc(yearsText(j))}.`).join(" ")}</p>` : ""}
    <p>${s.first ? `Recorded ${num(s.count)} time${s.count === 1 ? "" : "s"}, ${s.first === s.last ? `in ${s.first}` : `from ${s.first} to ${s.last}`}.` : `Recorded ${num(s.count)} time${s.count === 1 ? "" : "s"}, without a date.`}
      ${EXTINCT.has(s.iucn) ? "Extinct, by the IUCN Red List." : silent >= QUIET ? `No record for ${silent} years. That may mean it is gone, or that nobody looked.` : ""}</p>
    <p>${esc(groupName(s.group))}${s.family ? `, family ${esc(s.family)}` : ""}. IUCN Red List, worldwide: ${iucnHtml(s.iucn, esc, true)} ${esc(IUCN_NAMES[s.iucn] || "")}${s.standing === "introduced" && THREATENED.has(s.iucn) ? ". That is for the species as a whole. It says nothing about the ones brought here" : ""}</p>
    <p class="tm-links"><a class="btn btn-small btn-primary" href="${esc(pageOfSpecies(s))}">Species page, with its map</a>${river && !river.whole && levelOfBasin(river.id) === "06" ? ` <a href="/habitat?dataset=${esc(encodeURIComponent(s.map))}&amp;species=${esc(s.key)}&amp;basin=${esc(river.id)}">Its home in this river: seasons, land, collecting places</a>` : ""}</p></div>`;
}

/** The river's own story, for fishes on its list. */
function knownForHtml(life: RiverLife): string {
  const here = storiesHere(pfafHere()).map((n) => ({ n, s: life.species.find((s) => s.name === n.name) })).filter((x) => x.s || (x.n.lost && river?.name.startsWith(x.n.lost))).slice(0, 2);
  return here.map(({ n, s }) => `<section class="rv-known"><h2>${esc(n.head)}</h2><p class="rv-known-fish">${s ? nameHtml(s) : `<i>${esc(n.name)}</i>, without a record in this stretch`}</p><p>${esc(n.text)}</p><p class="rv-care">Source: <a href="${esc(n.url)}">${esc(n.source)}</a>${n.more ? ` and <a href="${esc(n.more[1])}">${esc(n.more[0])}</a>` : ""}</p></section>`).join("");
}

function trackStyle(): string {
  const span = axis.to - axis.from;
  const step = span > 160 ? 50 : span > 70 ? 20 : 10;
  const first = Math.ceil(axis.from / step) * step;
  return `--step:${(step / span) * 100}%;--off:0`.replace("--off:0", `--off:${first === axis.from ? 0 : 0}px`);
}

function ticksHtml(): string {
  const span = axis.to - axis.from;
  const step = span > 160 ? 50 : span > 70 ? 20 : 10;
  const ticks: number[] = [axis.from];
  for (let y = Math.ceil((axis.from + 1) / step) * step; y < axis.to; y += step) if (y - axis.from > span * 0.14 && axis.to - y > span * 0.14) ticks.push(y);
  ticks.push(axis.to);
  return ticks.map((y) => `<span style="left:${at100(y)}%">${y}</span>`).join("");
}

/** A source with its link: one of the two lists, or a DOI. */
function sourceHtml(text: string): string {
  let out = esc(text).replace(/\b(10\.\d{4,9}\/[^\s,;)]+)/g, (d) => `<a href="https://doi.org/${d}">${d}</a>`);
  for (const l of Object.values(LISTS)) out = out.replace(esc(l.name), `<a href="${l.url}">${esc(l.name)}</a>`);
  return out;
}

function rowHtml(s: LifeSpecies, life: RiverLife): string {
  const from = at100(s.first), to = at100(s.last);
  const width = Math.max(0, to - from);
  const change = s.joined.length ? Math.max(...s.joined.map((j) => j.last)) : 0;
  return `<li class="tm-row is-${s.standing}" data-key="${esc(s.key)}" data-first="${s.first}" data-last="${s.last}">
    <button type="button" aria-expanded="${open === s.key}" title="${esc(`${s.name}: ${num(s.count)} record${s.count === 1 ? "" : "s"}, ${yearsText(s)}`)}">
      <span class="tm-name">${s.common ? `<strong>${esc(s.common)}</strong> ` : ""}<em>${esc(s.name)}</em>${kindHtml(s, esc)} ${standingBadgeHtml(s, esc)} ${iucnHtml(s.iucn, esc, false, s.standing === "introduced")}</span>
      <span class="tm-track">${s.first ? `<span class="tm-bar${s.first < axis.from ? " cut" : ""}" style="left:min(${from}%, calc(100% - 8px));width:${width}%"></span>` : ""}${change && change > axis.from ? `<span class="tm-was" style="left:${at100(change)}%" title="Its name changed: ${esc(s.joined[0].name)} until about ${change}"></span>` : ""}</span>
      <span class="tm-nums">${num(s.count)}<small>${esc(yearsText(s))}</small></span></button>
    ${open === s.key ? aboutSpecies(s, life) : ""}</li>`;
}

function decadesHtml(life: RiverLife): string {
  const ds = perDecade(life.years).filter(([d]) => d + 9 >= axis.from);
  const top = Math.max(1, ...ds.map(([, n]) => Math.sqrt(n)));
  return ds.map(([d, n]) => { const l = at100(Math.max(d, axis.from)), r = at100(Math.min(d + 10, axis.to)); return `<i class="${n ? "" : "none"}" title="${d}s: ${num(n)} record${n === 1 ? "" : "s"}" style="left:calc(${l}% + 1px);width:calc(${Math.max(0.6, r - l)}% - 2px);height:${n ? Math.max(5, (Math.sqrt(n) / top) * 100) : 0}%"></i>`; }).join("");
}

/** What was known by the year on the slider. */
function yearSaid(life: RiverLife, y: number): string {
  const real = life.species.filter((s) => counts(s) && s.first);
  const known = real.filter((s) => s.first <= y);
  const c = countStandings(known);
  const that = real.filter((s) => s.first === y);
  const decade = Math.floor(y / 10) * 10;
  const inDecade = Object.entries(life.years).reduce((a, [k, n]) => a + (Math.floor(Number(k) / 10) * 10 === decade ? n : 0), 0);
  if (!known.length) return `Nothing had been recorded here yet. That says who had looked, not what lived here.`;
  const news = that.length ? ` New that year: ${that.slice(0, 3).map((s) => `${s.common || s.name}${s.standing === "introduced" ? " (introduced)" : ""}`).join(", ")}${that.length > 3 ? ` and ${that.length - 3} more` : ""}.` : "";
  if (y >= axis.to && (filter.group || filter.standing || traitsChosen(filter.traits))) { // 2027-01-02: of the species chosen, as the list under it
    const mine = filterLife(life.species, filter), dated = mine.filter((s) => s.first), brought = mine.filter((s) => s.standing === "introduced").length;
    return `<strong>${num(mine.length)}</strong> species chosen${dated.length < mine.length ? `, ${num(dated.length)} of them recorded with a date` : ""}${brought && brought < mine.length ? `, ${num(brought)} of them introduced` : ""}. The bars per decade and the counts while the years play are of all ${num(real.length)} species here.`;
  }
  if (y >= axis.to) return `<strong>${num(known.length)}</strong> species recorded with a date, ${num(c.introduced)} of them introduced. Drag the year back, or press play, to see how that came about.`;
  return `<strong>${num(known.length)}</strong> of today's ${num(real.length)} species had been recorded, ${num(c.introduced)} of them introduced.${esc(news)} <span class="muted-note">${num(inDecade)} record${inDecade === 1 ? "" : "s"} from the ${decade}s.</span>`;
}

function setYear(y: number): void {
  if (!river) return;
  year = Math.max(axis.from, Math.min(axis.to, y));
  const grid = $("tm-grid");
  if (!grid) return;
  grid.style.setProperty("--at", String(at100(year)));
  $("tm-year").textContent = String(year);
  $("tm-said").innerHTML = yearSaid(river.life, year);
  const sl = $("tm-slide");
  sl.value = String(year);
  sl.setAttribute("aria-valuetext", String(year));
  grid.querySelectorAll(".tm-row").forEach((r: any) => {
    const s = { first: Number(r.dataset.first), last: Number(r.dataset.last) } as LifeSpecies;
    const k = knownIn(s, year);
    r.classList.toggle("ahead", k === "before");
    r.classList.toggle("silent", k === "after" && s.last < year - 10);
    r.classList.toggle("just", s.first > 0 && year < axis.to && year - s.first >= 0 && year - s.first < 3);
  });
}

function stopPlay(): void {
  if (playing) clearInterval(playing);
  playing = null;
  const b = $("tm-play");
  if (b) b.textContent = "▶ Play the years";
}

function play(): void {
  if (playing) { stopPlay(); return; }
  if (year >= axis.to) setYear(axis.from);
  $("tm-play").textContent = "❚❚ Pause";
  playing = setInterval(() => { if (year >= axis.to) stopPlay(); else setYear(year + 1); }, Math.max(70, 14000 / (axis.to - axis.from)));
}

function drawTime(): void {
  if (!river) return;
  const { life } = river;
  const { rows, total } = rowsShown(life);
  $("tm-standings").innerHTML = standingChipsHtml(life, filter, esc);
  $("tm-groups").innerHTML = groupChipsHtml(life, filter, esc);
  $("tm-traits").innerHTML = traitChoicesHtml(life, filter, traitsOpen, esc);
  $("tm-traits").querySelector("details")?.addEventListener("toggle", (e: any) => { traitsOpen = e.target.open; });
  $("tm-about").textContent = [filter.group ? groupAbout(filter.group, life.species.filter((s) => s.group === filter.group)) : "", filter.standing ? labelAbout(filter.standing) : ""].filter(Boolean).join(" ") || "Choose a group or a kind to see only those.";
  $("tm-list").innerHTML = rows.length ? rows.map((s) => rowHtml(s, life)).join("") : `<li class="muted-note">${esc(noneLeft(filter))}</li>`;
  $("tm-all").innerHTML = total > rows.length ? `<button type="button" class="btn btn-small" id="tm-showall">Show all ${num(total)} species</button> <span class="muted-note">These are the ${rows.length} with most records.</span>`
    : all && total > FEW ? `<button type="button" class="btn btn-small" id="tm-showfew">Show only the ${FEW} most recorded</button>` : "";
  $("tm-showall")?.addEventListener("click", () => { all = true; drawTime(); });
  $("tm-showfew")?.addEventListener("click", () => { all = false; drawTime(); $("time").scrollIntoView(); });
  setYear(year);
}

function timeHtml(life: RiverLife): string {
  return `<section class="rv-sec" id="time" aria-labelledby="time-h">
    <h2 id="time-h">This river through time</h2>
    <p class="rv-sub">Each bar runs from a species' first record here to its latest. Move the year to go back. Click a species for its story here and a link to its species page.</p>
    <div class="rv-panel">
      <div class="life-chips" id="tm-standings" role="group" aria-label="Native, introduced or uncertain"></div>
      <details class="rv-native" id="native"><summary>${esc(NATIVE_SHORT)} <span class="rv-native-more">Read more</span></summary>${NATIVE_LONG.map(([h, t]) => `<p><strong>${esc(h)}</strong> ${esc(t)}</p>`).join("")}</details>
      <div class="life-chips" id="tm-groups" role="group" aria-label="Groups"></div>
      <div id="tm-traits"></div>
      <p class="tm-about" id="tm-about"></p>
      <div class="tm-tools">
        <input id="tm-q" type="search" placeholder="Find a species here" aria-label="Find a species in this river" value="${esc(filter.query)}" />
        <label>Order <select id="tm-sort"><option value="time">first recorded</option><option value="count">most records</option><option value="last">longest without a record</option><option value="name">name</option></select></label>
        <button type="button" class="btn btn-small btn-ghost" data-csv>Download all species here (CSV)</button>
      </div>
      <div class="tm-grid" id="tm-grid" style="${trackStyle()}">
        <div class="tm-now" aria-live="off"><span class="tm-year" id="tm-year"></span><span class="tm-said" id="tm-said"></span></div>
        <div class="tm-axisrow tm-head"><button type="button" class="tm-play" id="tm-play">▶ Play the years</button>
          <div><input id="tm-slide" class="tm-slide" type="range" min="${axis.from}" max="${axis.to}" step="1" aria-label="Year" /><div class="tm-ticks" aria-hidden="true">${ticksHtml()}</div></div><span></span></div>
        <ul class="tm-list" id="tm-list"></ul>
        <div class="tm-axisrow tm-foot"><span class="tm-lab">Records in each decade. Where this is low, a gap above means little.${life.minYear && life.minYear < axis.from ? ` The scale starts in ${axis.from}; the few older records go back to ${life.minYear}.` : ""}</span><div class="tm-dec">${decadesHtml(life)}</div><span></span></div>
      </div>
      <div class="tm-all" id="tm-all"></div>
    </div>
    <div class="rv-panel" id="sampling"></div>
  </section>`;
}

/** 2026-12-26: when the records were made and by whom. The collectors are added once their file is read. */
let basinCollectors: Promise<any> | null = null;
async function drawSampling(r: River): Promise<void> {
  const s = samplingOf(r.lists);
  const put = (doc: any) => { const box = $("sampling"); if (box && river === r) box.innerHTML = `<h3>Sampling history</h3>${samplingHtml(s, collectorsIn(doc, r.basins), NOW, esc)}`; };
  put(null);
  basinCollectors ??= readJson("/basin-collectors.json").catch(() => null);
  const doc = await basinCollectors;
  if (collectorsIn(doc, r.basins).length) put(doc);
}

// --- the stories in it ---------------------------------------------------------------------------------------------

const nameHtml = (s: LifeSpecies) => `<a href="${esc(pageOfSpecies(s))}">${s.common ? `${esc(s.common)} <em>${esc(s.name)}</em>` : `<em>${esc(s.name)}</em>`}</a>`;
const listHtml = (rows: LifeSpecies[], what: (s: LifeSpecies) => string, max = 8) => `<ul>${rows.slice(0, max).map((s) => `<li><span>${nameHtml(s)}${kindHtml(s, esc)}</span><span>${what(s)}</span></li>`).join("")}</ul>${rows.length > max ? `<p class="rv-care">and ${rows.length - max} more, in the list above.</p>` : ""}`;

function storiesHtml(life: RiverLife): string {
  const t = timeStory(life);
  const threatened = life.species.filter(atRisk).sort((a, b) => "CR EN VU".indexOf(a.iucn) - "CR EN VU".indexOf(b.iucn) || b.count - a.count);
  const joined = life.species.filter((s) => s.joined.length);
  const pairs = maybeRenamed(life.species).slice(0, 4);
  const cards: string[] = [];
  if (t.arrived.length) cards.push(`<div class="rv-panel"><h3>Newer arrivals</h3><p>Species that people brought, or possibly did, first recorded since ${t.since}.</p>${listHtml(t.arrived, (s) => String(s.first))}
    <p class="rv-care">The year is the first record on GBIF. The animals themselves usually came earlier.</p></div>`);
  if (t.quiet.length) cards.push(`<div class="rv-panel"><h3>Not recorded lately</h3><p>Native species, documented or presumed, with no record since ${t.quietBefore} or before.</p>${listHtml(t.quiet, (s) => `last ${s.last}`)}
    <p class="rv-care">Silence is not proof of loss: old names, small bottom fishes and mussels are easily missed. Each is a good question for a survey.</p></div>`);
  if (threatened.length) cards.push(`<div class="rv-panel"><h3>Threatened species</h3><p>At risk of extinction worldwide, on the IUCN Red List.</p>${listHtml(threatened, (s) => `${iucnHtml(s.iucn, esc)} ${s.last ? `last ${s.last}` : "undated"}`)}</div>`);
  const gone = life.species.filter((s) => counts(s) && !unsure(s) && EXTINCT.has(s.iucn)).sort((a, b) => a.last - b.last);
  if (gone.length) cards.push(`<div class="rv-panel"><h3>Gone for good</h3><p>Once recorded here, now extinct everywhere${gone.some((s) => s.iucn === "EW") ? " or alive only in captivity (EW)" : ""}, by the IUCN Red List.</p>${listHtml(gone, (s) => (s.last ? `last ${s.last}` : "undated"))}
    <p class="rv-care">A later year than the known loss is usually when a shell or an old specimen was cataloged, or a fish that some still list under this name.</p></div>`);
  if (joined.length || pairs.length) cards.push(`<div class="rv-panel"><h3>One fish, two names</h3>
    ${joined.map((s) => `<p>${esc(s.note)}</p><p class="rv-care">Here: ${s.joined.map((j) => `<em>${esc(j.name)}</em> ${esc(yearsText(j))}, ${counted(j.count, "record")}`).join("; ")}${(() => { const own = s.count - s.joined.reduce((a, j) => a + j.count, 0); return own > 0 ? `, joined with <em>${esc(s.name)}</em>, ${num(own)} record${own === 1 ? "" : "s"}` : `; none yet under the present name, <em>${esc(s.name)}</em>`; })()}.</p>`).join("")}
    ${pairs.length ? `<p>Perhaps also one species under two names, not joined here:</p><ul>${pairs.map(([a, b]) => `<li><span><em>${esc(a.name)}</em> then <em>${esc(b.name)}</em></span><span>${a.last} / ${b.first}</span></li>`).join("")}</ul>` : ""}
    <p class="rv-care">Without this, a new name looks like one fish lost and another arrived.</p></div>`);
  return cards.length ? `<section class="rv-sec" aria-labelledby="st-h"><h2 id="st-h">What stands out</h2><div class="rv-cards">${cards.join("")}</div></section>` : "";
}

// --- for each kind of reader ----------------------------------------------------------------------------------------------

const inWords = (parts: string[]) => (parts.length < 2 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`);
/** Much kept fishes: named first in the aquarium list. */
const KEPT = new Set("Paracheirodon Pterophyllum Symphysodon Hemigrammus Hyphessobrycon Nannostomus Carnegiella Gasteropelecus Corydoras Hoplisoma Brochis Otocinclus Apistogramma Mikrogeophagus Dicrossus Ancistrus Hypancistrus Peckoltia Moenkhausia Petitella Pristella Copella Danio Celestichthys Devario Rasbora Trigonostigma Boraras Puntius Pethia Dawkinsia Desmopuntius Tanichthys Betta Trichogaster Trichopodus Trichopsis Sphaerichthys Macropodus Botia Ambastaia Pangio Yasuhikotakia Phenacogrammus Arnoldichthys Congochromis Pelvicachromis Nanochromis Steatocranus Synodontis Neolamprologus Julidochromis Tropheus Cyprichromis Aulonocara Pseudotropheus Maylandia Labidochromis Aphyosemion Fundulopanchax Epiplatys Nothobranchius Poecilia Xiphophorus Gambusia Goodea Characodon Ameca Melanotaenia Pseudomugil Iriatherina Etheostoma Notropis Cyprinella Chrosomus Lepomis Enneacanthus Elassoma Fundulus Heterandria Jordanella Rhodeus Gasterosteus Hypseleotris Philypnodon Mogurnda".split(" "));
/** The best known of all first (the neon tetras, angelfish and discus), then other much kept groups. */
const keptRank = (s: LifeSpecies) => (/^(Paracheirodon|Pterophyllum|Symphysodon) /.test(s.name) ? 2 : KEPT.has(s.name.split(" ")[0]) ? 1 : 0);
const ANGLED = new Set("Micropterus Lepomis Pomoxis Ambloplites Morone Perca Sander Esox Salmo Salvelinus Oncorhynchus Thymallus Hucho Coregonus Ictalurus Ameiurus Pylodictis Silurus Channa Cyprinus Tinca Abramis Rutilus Barbus Squalius Leuciscus Lates Cichla Hoplias Salminus Pseudoplatystoma Brachyplatystoma Phractocephalus Hydrocynus Arapaima Alosa Lota Maccullochella Macquaria Tor Colossoma Piaractus Oreochromis Lepisosteus Atractosteus Amia Aplodinotus Hampala Wallago Pangasius Pangasianodon Clarias Bidyanus Tandanus".split(" "));
/** 2027-01-02: small fishes that the others eat and that are used as bait: shown apart, not among the fishes that anglers look for. */
const FORAGE = new Set("Dorosoma Notemigonus Pimephales Semotilus Campostoma Alburnus Atherinella Menidia Labidesthes".split(" "));
const TANKED = new Set(["characin", "cichlid", "killi", "labyrinth", "rainbow", "loach", "catfish", "carp", "perch", "bass", "goby", "knifefish", "stickleback"]);
/** "&dataset=": the map with most records of this river's wild species, for its dots; the first map needs no name. */
function mostOn(life: RiverLife): string {
  const on = new Map<string, number>();
  for (const x of life.species) if (x.standing === "wild" && x.map !== "invasive-watch") on.set(x.map, (on.get(x.map) || 0) + x.count);
  const top = [...on].sort((a, b) => b[1] - a[1])[0];
  return top && top[0] !== "default" ? `&dataset=${encodeURIComponent(top[0])}` : "";
}

const LARGE = new Set("Dicentrarchus Tinca Perca Cyprinus Ctenopharyngodon Hypophthalmichthys Mylopharyngodon Micropterus Sander Silurus Wallago Pangasius Pangasianodon Brachyplatystoma Pseudoplatystoma Phractocephalus Ictalurus Pylodictis Ameiurus Hydrocynus Colossoma Piaractus Luciobarbus Abramis Tor Catlocarpio Labeo Morone Barbus Squalius Aspius Bagarius Maccullochella Macquaria Cichla Pygocentrus Serrasalmus Brycon Hemibagrus Helicophagus Prochilodus Leporinus Schizodon Mylossoma Myleus Hydrolycus Rhaphiodon Clarias Hoplias Salminus".split(" "));

/** The figures of BasinATLAS for the basin of this page. Land and climate are averages inside that one basin: 2027-01-01, never given
 *  for a whole river, whose tabs had shown those of its lowest basin as if they spoke for all of it. */
function environment(): any {
  return river && river.basins.length > 1 ? null : atlasOf(river);
}

/** The flow that leaves a basin and the share of it that reservoirs hold are taken at its lower end, so for the lowest basin they do
 *  speak for everything upstream (BasinATLAS dis_m3_pyr and dor_pc_pva, "p": at the pour point). */
function atTheEnd(r: River | null): any {
  const s = r && atlasOf(r)?.scalars;
  return s ? { discharge_m3s: s.discharge_m3s, regulation_pc: s.regulation_pc } : {};
}

function atlasOf(river: River | null): any {
  const id = river?.basins[0];
  for (const l of river?.lists || []) if (l.entry?.environment?.scalars && (river!.basins.length < 2 || String(l.entry.basin?.hybas_id || "") === id)) return l.entry.environment;
  return null;
}

/** 2026-12-26: the land and climate of the basin, and through its species' maps the way back to where else such water is. */
/** How much of a year's flow the reservoirs upstream hold (BasinATLAS), for Habitat and Conservation alike. */
const damsText = (pc: unknown): string => `${Number(pc) >= 1 ? `Reservoirs upstream can hold back ${Number(pc) >= 150 ? `about ${Math.round(Number(pc) / 10) / 10} years of flow` : `about ${Math.round(Number(pc))}% of a year's flow`}` : "Hardly any of the yearly flow is held back by reservoirs"}`;

/** 2027-01-01: for a whole river only what is measured at its lower end, and why there is no more. */
export function wholeHabitatSays(basins: number, end: { discharge_m3s?: unknown; regulation_pc?: unknown }): string[] {
  const good = (v: unknown) => v !== undefined && v !== null && Number.isFinite(Number(v)) && Number(v) >= 0;
  return [good(end.discharge_m3s) && Number(end.discharge_m3s) > 0 ? `About ${Number(end.discharge_m3s).toLocaleString("en-US", { maximumFractionDigits: Number(end.discharge_m3s) < 10 ? 1 : 0 })} m³ of water a second leave its lowest basin, a long-term average from a model.` : "",
    good(end.regulation_pc) ? `${damsText(end.regulation_pc)}.` : "",
    `Temperature, rain, height, forest and other land figures are averages inside one basin. We do not average or add them up over the ${basins} basins of a whole river, since a mountain stream and a delta would meet in a number that fits neither.`].filter(Boolean);
}
function wholeHabitatHtml(r: River): string {
  return `<section class="rv-sec" aria-labelledby="hab-h"><h2 id="hab-h">Habitat</h2><p>${esc(wholeHabitatSays(r.basins.length, atTheEnd(r)).join(" "))} <a href="${esc(pageOf(r.id))}">See those of its lowest basin</a>, or open another basin from the map above.</p>
    <p class="rv-care">BasinATLAS v1.0 (Linke and others 2019, CC BY 4.0). Flow and reservoirs are taken at the lower end of the lowest basin, where all the water of the river comes by.</p></section>`;
}

function habitatHtml(r: River): string {
  if (r.basins.length > 1) return wholeHabitatHtml(r);
  const env = environment();
  const tiles = env ? basinTiles(env.scalars, env.monthly) : [];
  if (!tiles.length) return "";
  const chart = climateChartSvg(env.monthly || {}, 520, 200);
  return `<section class="rv-sec" aria-labelledby="hab-h"><h2 id="hab-h">Habitat</h2>
    <p class="rv-sub">The land and climate of this river basin as a whole, not of the stream itself.</p>
    ${tilesHtml(tiles, esc)}
    ${chart ? `<details class="rv-climate"><summary>Climate through the year</summary>${chart}<p class="rv-care"><span class="glance-key" style="background:#93c5fd"></span> Rain, mm a month <span class="glance-key" style="background:#dc2626"></span> Air temperature, °C</p></details>` : ""}
    ${Number.isFinite(Number(env!.scalars.regulation_pc ?? NaN)) ? `<p><strong>Dams:</strong> ${esc(damsText(env!.scalars.regulation_pc))}. That is water held back. It does not say whether a fish can get past a dam. <button type="button" class="link-btn" data-go-reader="conservation">Dams, land use and threatened species</button></p>` : ""}
    <p class="rv-care">BasinATLAS v1.0 (Linke and others 2019, CC BY 4.0); climate averages of 1950 to 2000 from WorldClim.</p></section>`;
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** Lets the first three species of each genus through, so that seven small sunfishes do not crowd out the catfishes. */
function threeOfAKind(): (s: LifeSpecies) => boolean {
  const seen = new Map<string, number>();
  return (s) => { const g = s.name.split(" ")[0]; seen.set(g, (seen.get(g) || 0) + 1); return seen.get(g)! <= 3; };
}

function forReader(life: RiverLife): string {
  const alive = life.species.filter((s) => counts(s));
  const c = countStandings(life.species);
  const env = environment();
  const e: any = env ? env.scalars : {}, dams = atTheEnd(river).regulation_pc;
  const has = (v: any) => v !== undefined && v !== null && Number.isFinite(Number(v));
  if (reader === "angler") {
    const known = (s: LifeSpecies) => riverNote(s.name, pfafHere())?.angler || "";
    const fish = alive.filter((s) => ANGLED.has(s.name.split(" ")[0]) && s.last >= NOW - 25).sort((a, b) => Number(Boolean(known(b))) - Number(Boolean(known(a)))).filter(threeOfAKind()).slice(0, 16);
    const food = alive.filter((s) => FORAGE.has(s.name.split(" ")[0]) && s.last >= NOW - 25).slice(0, 6);
    return fish.length ? `<p>Fishes that anglers look for, recorded here in the last 25 years${fish.some(known) ? ", the one this river is known for first, then by number of records" : ", most records first"}: at most three of a genus.</p>
      ${listHtml(fish, (s) => `${s.standing === "wild" ? "" : `${esc(labelName(s))} · `}last ${s.last}${known(s) ? `; ${esc(known(s))}` : ""}`, 16)}
      ${food.length ? `<p><strong>Food and bait fishes here:</strong> ${esc(inWords(food.map((s) => s.common || s.name)))}. Predatory fishes among those above feed on fishes like these; they are more often bait than catch.</p>` : ""}
      ${fish.some(atRisk) ? `<p><strong>Put back:</strong> ${esc(inWords(fish.filter(atRisk).map((s) => s.common || s.name)))}, threatened worldwide.</p>` : ""}
      <p>A record says that a fish was found, not that it may be caught or eaten. Seasons, sizes and advice on eating fish are set locally: check them first. Never carry live fish, crayfish or bait from one river to another; that is how introduced species get around.</p>`
      : `<p>No well-known angling fish has a record here from the last 25 years. Much local knowledge never reaches GBIF; a photo on iNaturalist does.</p>`;
  }
  if (reader === "aquarist") {
    const small = alive.filter((s) => TANKED.has(s.group) && s.standing === "wild" && !THREATENED.has(s.iucn) && !EXTINCT.has(s.iucn) && !LARGE.has(s.name.split(" ")[0])).sort((a, b) => keptRank(b) - keptRank(a)).slice(0, 16);
    const temps: any = env && env.monthly && (env.monthly.air_temp_c || env.monthly.temp_c);
    const rain: any = env && env.monthly && env.monthly.precip_mm;
    const wet = Array.isArray(rain) ? rain.indexOf(Math.max(...rain.map(Number))) : -1;
    const dry = Array.isArray(rain) ? rain.indexOf(Math.min(...rain.map(Number))) : -1;
    return `<p>For a tank that shows this river: smaller native fishes recorded here together, those of much kept groups first, threatened ones left out. Not every one suits a tank; look each up before you buy.</p>
      ${small.length ? listHtml(small, (s) => `${num(s.count)} record${s.count === 1 ? "" : "s"}`, 16) : `<p>No smaller native fishes recorded here on our maps.</p>`}
      <dl>${has(e.air_temp_c) ? `<dt>Air, yearly mean</dt><dd>${esc(e.air_temp_c)} °C${Array.isArray(temps) ? `, from ${Math.min(...temps.map(Number))} °C in the coldest month to ${Math.max(...temps.map(Number))} °C in the warmest` : ""}. Water swings less.</dd>` : ""}
      ${wet >= 0 ? `<dt>Rain</dt><dd>Wettest in ${MONTHS[wet]} (${Math.round(rain[wet])} mm), driest in ${MONTHS[dry]} (${Math.round(rain[dry])} mm). Many fishes spawn as the water rises.</dd>` : ""}
      ${has(e.elevation_m) ? `<dt>Height</dt><dd>${num(Math.round(e.elevation_m))} m above the sea on average</dd>` : ""}</dl>
      <p>We have no water chemistry. Take tank-bred fish of threatened species, keep to your country's rules for native ones, and never let tank animals go: pet fishes are among the introduced species of rivers on every inhabited continent.</p>`;
  }
  if (reader === "conservation") {
    const threatened = alive.filter(atRisk);
    const gone = alive.filter((s) => EXTINCT.has(s.iucn) && !unsure(s));
    const t = timeStory(life);
    const recent = Object.entries(life.years).reduce((a, [y, n]) => a + (Number(y) > NOW - 10 ? n : 0), 0);
    return `<dl><dt>Threatened worldwide</dt><dd>${threatened.length ? `${threatened.length} species, ${threatened.filter((s) => s.last > NOW - 10).length} of them recorded in the last 10 years: ${threatened.slice(0, 12).map((s) => `${nameHtml(s)} (${esc(s.iucn)})`).join(", ")}${threatened.length > 12 ? ` and ${threatened.length - 12} more` : ""}` : "none recorded"}</dd>
      ${gone.length ? `<dt>Extinct</dt><dd>${gone.length}: ${gone.slice(0, 6).map((s) => nameHtml(s)).join(", ")}${gone.length > 6 ? ` and ${gone.length - 6} more` : ""}</dd>` : ""}
      <dt>Native species unrecorded for ${QUIET} years</dt><dd>${t.quiet.length}</dd>
      <dt>Introduced</dt><dd>${c.introduced}${c.maybe ? `, and ${c.maybe} possibly` : ""}${t.arrived.length ? `; ${t.arrived.length} first recorded in the last ${NEW} years` : ""}</dd>
      <dt>Looking lately</dt><dd>${num(recent)} of ${num(life.records)} records are from the last 10 years</dd>
      ${has(e.protected_pc) ? `<dt>Protected land</dt><dd>${esc(e.protected_pc)}% of the basin</dd>` : ""}
      ${has(e.urban_pc) ? `<dt>Land use</dt><dd>${esc(e.urban_pc)}% built up, ${esc(e.cropland_pc ?? 0)}% cropland, ${esc(e.forest_pc ?? 0)}% forest. These are separate measures that overlap, so they can add up to more than 100%.</dd>` : ""}
      ${has(dams) ? `<dt>Dams</dt><dd>${esc(damsText(dams))}</dd>` : ""}</dl>${river!.basins.length > 1 ? `<p>Protected land and land use are known for each basin, not for a whole river: open one basin to see them.</p>` : ""}
      <p>The absence of records is where a survey would tell most. Use the order “longest without a record” above, and <button type="button" class="link-btn" data-csv>download the table (CSV)</button> for your own work. Land figures: BasinATLAS (HydroSHEDS); Red List status is worldwide and can differ from your country's own list.</p>`;
  }
  if (reader === "expert") {
    const kinds: Record<string, number> = {};
    const sets = new Set<string>();
    const dois = new Set<string>(doisOf());
    for (const l of river?.lists || []) {
      if (l.id === "invasive-watch") continue;
      for (const [k, n] of Object.entries(l.entry.basis_of_record || {})) kinds[k] = (kinds[k] || 0) + Number(n);
      for (const d of l.entry.datasets || []) sets.add(String(d.datasetName));
    }
    const total = Object.values(kinds).reduce((a, b) => a + b, 0) || 1;
    const nice = (k: string) => k.toLowerCase().replace(/_/g, " ");
    return `<dl>${sets.size ? `<dt>Evidence</dt><dd>${Object.entries(kinds).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, n]) => `${esc(nice(k))} ${Math.max(1, Math.round((n / total) * 100))}%`).join(", ")}</dd>
      <dt>Sources</dt><dd>${num(sets.size)} dataset${sets.size === 1 ? "" : "s"}. The largest, and the periods they cover, are under <a href="#sampling">Sampling history</a>.</dd>` : `<dt>Evidence</dt><dd>Kinds of record and their publishers are listed on the pages of single stretches. The links are at the top of this page.</dd>`}
      <dt>GBIF downloads</dt><dd>${[...dois].slice(0, 40).map((d) => `<a href="https://doi.org/${esc(d)}">${esc(d.replace("10.15468/", ""))}</a>`).join(", ")}</dd>
      <dt>Unit</dt><dd>HydroBASINS level ${Number(levelOfBasin(river!.id))}, ${esc(river!.basins.length > 1 ? `${river!.basins.length} basins upstream of ${river!.id}` : river!.id)}</dd></dl>
      <p><strong>Names</strong> follow the Catalogue of Life; synonyms share one key. A split that moved a name to another fish is joined only by a sourced rule with a place limit (so far the largemouth and Florida bass, and the tubenose gobies). Pairs that look like one species are pointed out, not joined.</p>
      <p><strong>Standing.</strong> ${(([n, of, land]) => `${num(n)} of the ${num(of)} species counted here have a published source for this river, or for the larger river or region it belongs to${land ? ` and ${num(land)} more only for the country` : ""}: `)(checkedOf(life.species))}in North America ${sourceHtml(LISTS.usgs.name)} (native ranges by watershed) comes first, then everywhere ${sourceHtml(LISTS.world.name)} (each river as one), or a work named in the species' story. For mussels: ${sourceHtml(LISTS.mussels.name)} in the United States and ${sourceHtml(LISTS.europe.name)} in Europe; for crayfishes of the United States: ${sourceHtml(LISTS.nas.name)}, which maps introductions and describes the native range of the best-known ones; for poison frogs: ${sourceHtml(LISTS.santos.name)}, by country. Where none speaks, rules decide, and ${sourceHtml(LISTS.fishbase.name)} (by country, CC BY-NC) confirms or corrects them where all countries here agree. Sea fish: the Catalogue of Life gives it sea or brackish water but no fresh water; listed, not counted. Uncertain record, not counted: the species is known from this part of the world only by a few strays; or the world list knows it from other rivers, does not name it in this one, and the whole river has only a few records of it; or it is a fossil or a hybrid. A species with only far-off records here is an uncertain record too, unless a published source has it in this river or its country. Introduced: more publishers here say introduced than native (establishmentMeans, degreeOfEstablishment), the species is native only to other continents, our own list for this river system says so (not yet reviewed by an ichthyologist), or GRIIS lists it for the country and nearly all its records are in another part of the world. Possibly introduced: the sources disagree, or GRIIS lists it for the country and nothing is said about this river. The rest are shown as presumed native, which is an assumption where publishers are silent.</p>
      <p><strong>Limits.</strong> Records are evidence of looking. First and last years are of records, not of arrival or loss. Determinations are the publishers'. Some groups of animals have no map, among them snails, crabs and most frogs, and a few of fishes, so their species are missing here.</p>
      <p><button type="button" class="btn btn-small" data-csv>Download this table (CSV)</button> <button type="button" class="btn btn-small btn-ghost" id="rv-cite">Copy a citation</button> <span id="rv-cited" role="status" class="muted-note"></span></p>`;
  }
  const labels = countLabels(life.species);
  return `<dl><dt>River basin</dt><dd>All the land whose rain ends up in one stretch of river. This page covers ${river!.basins.length > 1 ? `${river!.basins.length} such basins, from this one up to the springs` : "one such basin"}.</dd>
    <dt>Record</dt><dd>One animal found at one place on one day: a jar in a museum, a catch in a survey, or a photo by someone like you.</dd>
    ${[...NATIVE_LABELS, ...STANDINGS.filter((s) => s.id !== "wild")].filter((s) => labels[s.id]).map((s) => `<dt>${esc(s.name)}</dt><dd>${esc(s.about)}</dd>`).join("")}</dl>
    <p><strong>Try this:</strong> press “Play the years”${c.introduced ? " and watch the orange bars. They are the species people brought" : ""}. Then choose one group, such as ${esc((GROUP_FIRST(life) || "Catfishes").toLowerCase())}, and click a name.</p>
    <p>Few records do not mean few animals. Some rivers have been searched for two hundred years, others hardly at all. You can add to them: a clear photo with a place and date on <a href="https://www.inaturalist.org">iNaturalist</a> reaches GBIF, and from there this page.</p>`;
}

const GROUP_FIRST = (life: RiverLife) => { const s = life.species.find((x) => x.standing === "wild"); return s ? groupName(s.group) : ""; };
const READERS: [string, string][] = [["new", "New to this"], ["angler", "Fishing"], ["aquarist", "Aquarium"], ["conservation", "Conservation"], ["expert", "Science"]];

function drawReader(): void {
  if (!river) return;
  document.querySelectorAll("[data-reader]").forEach((b: any) => { const on = b.dataset.reader === reader; b.setAttribute("aria-selected", String(on)); b.tabIndex = on ? 0 : -1; });
  const el = $("rv-for");
  el.setAttribute("aria-labelledby", `tab-${reader}`);
  el.innerHTML = forReader(river.life);
  $("rv-cite")?.addEventListener("click", copyCitation);
}

function doisOf(): string[] {
  return [...new Set((river?.lists || []).filter((l) => l.id !== "invasive-watch").map((l) => String(l.entry.provenance?.gbif_doi || river?.doi.get(l.id) || "")).filter(Boolean))];
}

// the button beside the species, the one under Science and the words under Conservation
if (typeof document !== "undefined") document.addEventListener("click", (e: any) => {
  if (e.target?.closest?.("[data-csv]")) downloadCsv();
  const to = e.target?.closest?.("[data-go-reader]")?.dataset.goReader; // 2026-12-31: from Habitat to the tab that has more
  if (to) { reader = to; drawReader(); const tab = document.getElementById(`tab-${to}`); tab?.focus({ preventScroll: true }); tab?.scrollIntoView({ block: "start" }); }
});
function downloadCsv(): void {
  if (!river) return;
  const cell = (v: any) => { const t = String(v ?? ""); return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
  const head = ["scientific_name", "everyday_name", "group", "family", "catalogue_of_life_key", "standing", "why", "checked_against", "iucn_red_list", "records", "first_year", "last_year", "joined_names", "map"];
  const rows = river.life.species.map((s) => [s.name, s.common, groupName(s.group), s.family, s.key, labelName(s), s.why || (s.checked ? "Native here." : "Nothing we have says people brought it."), s.checked, s.iucn, s.count, s.first || "", s.last || "", s.joined.map((j) => j.name).join("; "), s.map]);
  const about = [["#", `Species recorded in ${river.name} (HydroBASINS ${river.id}${river.basins.length > 1 ? ` and ${river.basins.length - 1} basins upstream` : ""}), read ${today()} at ${window.location.origin}${pageOf(river.id, river.parent, river.whole)}`],
    ["#", `Records from GBIF occurrence downloads: ${doisOf().map((d) => `https://doi.org/${d}`).join(" ")}`], ["#", "Names: Catalogue of Life. Threat status: IUCN Red List. Introduced lists: GRIIS."], ["#", `Disclaimer: ${NATIVE_SHORT} Do not rely on them alone for stocking, removal, permits, legal or conservation decisions.`]];
  const blob = new Blob(["\ufeff", [head, ...rows, ...about].map((r) => r.map(cell).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `basinmap-river-${river.id}-${today()}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

function copyCitation(): void {
  if (!river) return;
  const text = `basinmap.org (${new Date().getFullYear()}). Freshwater species recorded in ${river.name} (HydroBASINS ${river.id}). ${window.location.origin}${pageOf(river.id, river.parent, river.whole)}, read ${today()}. Records: GBIF.org occurrence downloads ${doisOf().map((d) => `https://doi.org/${d}`).join(", ")}.`;
  navigator.clipboard.writeText(text).then(() => { $("rv-cited").textContent = "Copied."; }, () => { $("rv-cited").textContent = text; });
}

// --- following a river -----------------------------------------------------------------------------------------------------

const isFollowed = (id: string) => followedRivers().some((r) => r.id === id);

function newsHtml(n: RiverNews): string {
  const sp = n.species.slice(0, 12).map((s) => `<li><span>${nameHtml(s)} ${standingBadgeHtml(s, esc)}</span><span>${esc(yearsText(s))}</span></li>`).join("");
  const more = n.more.slice(0, 8).map((x) => `<li><span>${nameHtml(x.s)}</span><span>+${num(x.n)}</span></li>`).join("");
  return `<section class="rv-sec rv-cards"><div class="rv-panel"><h3>New since you last looked: ${esc(newsText(n))}</h3>${sp ? `<p>First records for this river:</p><ul>${sp}</ul>` : ""}${more ? `<p>More records:</p><ul>${more}</ul>` : ""}
    <p class="rv-care">New here means newly published. Museums also publish old finds, so check the years.</p></div></section>`;
}

function toggleFollow(): void {
  if (!river) return;
  const list = followedRivers();
  const said = $("rv-said");
  if (isFollowed(river.id)) {
    saveFollowed(list.filter((r) => r.id !== river!.id));
    said.textContent = "You no longer follow this river.";
  } else if (list.length >= FOLLOW_MAX) {
    said.textContent = `You follow ${FOLLOW_MAX} rivers already. Stop following one first, under Find a river.`;
  } else {
    const ok = saveFollowed([...list, { id: river.id, parent: river.parent, name: river.name, since: today(), seen: snapshot(river.life, today()) }]);
    said.textContent = ok ? "Followed. When you come back, this page and Find a river show what is new. It is remembered in this browser only: no account, no e-mail." : "This browser does not let the page remember anything, so the river cannot be followed here.";
  }
  followLabel();
}

function followLabel(): void {
  const b = $("rv-follow");
  if (!b || !river) return;
  const on = isFollowed(river.id);
  b.textContent = on ? "✓ Following" : "Follow this river";
  b.setAttribute("aria-pressed", String(on));
}

/** The rivers followed, each compared with what was there when last looked at. */
async function drawMine(el: any): Promise<void> {
  const mine = followedRivers();
  if (!mine.length) return;
  el.innerHTML = `<h2>Your rivers</h2><ul>${mine.map((r) => `<li data-mine="${esc(r.id)}"><a href="${esc(pageOf(r.id, r.parent))}"><strong>${esc(r.name)}</strong></a><span class="rv-news">Looking for new records…</span><button type="button" class="link-btn" data-unfollow="${esc(r.id)}" aria-label="Stop following ${esc(r.name)}">Stop following</button></li>`).join("")}</ul>`;
  el.querySelectorAll("[data-unfollow]").forEach((b: any) => b.addEventListener("click", () => {
    saveFollowed(followedRivers().filter((r) => r.id !== b.dataset.unfollow));
    b.closest("li").remove();
    if (!followedRivers().length) el.innerHTML = "";
  }));
  for (const r of mine) {
    const at = el.querySelector(`[data-mine="${r.id}"] .rv-news`);
    try {
      const now = await readRiver(r.id, r.parent, false);
      if (now.failed.length) throw new Error("incomplete");
      const n = newsFor(r, now.life);
      if (at) { at.textContent = newsText(n); at.classList.toggle("has", Boolean(n.species.length || n.records)); }
    } catch (_err) {
      if (at) at.textContent = "could not be checked just now";
    }
  }
}

// --- the page ----------------------------------------------------------------------------------------------------------------

/** A whole river system: links to its stretches and side rivers, those with most land upstream first. */
async function drawParts(r: River): Promise<void> {
  const w = $("rv-whole");
  if (!w) return;
  const n = await names(r.id[0]).catch(() => null);
  const at = n?.world.get(r.id)?.pfaf || "";
  const parts = !n || !at ? [] : [...n.world].filter(([, b]) => b.level === "06" && b.pfaf.startsWith(at) && namesRiver(b) && !/^Tributary of |, part \d|, \d+ km /.test(b.name)).sort((a, b) => (a[1].rank ?? 0) - (b[1].rank ?? 0));
  if (river === r && parts.length) w.innerHTML = `<details><summary>This is a whole river system. Open one of its stretches or side rivers</summary><p class="rv-parts">${parts.slice(0, 60).map(([id, b]) => `<a href="${esc(pageOf(id))}">${esc(nameOfBasin(n!, { hybas_id: id, pfaf_id: b.pfaf })?.name || b.name)}</a>`).join(" · ")}${parts.length > 60 ? ` · and ${parts.length - 60} smaller ones: search for them by name` : ""}</p></details>`;
}

async function drawNear(r: River): Promise<void> {
  const el = $("rv-near");
  if (levelOfBasin(r.id) === "03") return drawParts(r);
  if (!el || levelOfBasin(r.id) !== "06") return;
  const [net, n] = await Promise.all([network().catch(() => []), names(r.id[0]).catch(() => null)]);
  if (river !== r || !net.length || !n) return;
  const nameFor = (id: string) => nameOfBasin(n, { hybas_id: id, pfaf_id: n.world.get(id)?.pfaf || "" })?.name || "the next basin";
  const me = net.find((x: any) => String(x[0]) === r.id);
  const down = me && Number(me[1]) ? String(me[1]) : "";
  const ups = net.filter((x: any) => String(x[1]) === r.id).sort((a: any, b: any) => Number(b[3]) - Number(a[3])).slice(0, 8);
  const count = upstreamOf(net, r.id).length;
  const big = n.worldByPfaf.get(String(n.world.get(r.id)?.pfaf || "").slice(0, 3));
  const link = (id: string, label: string) => `<a class="life-chip" href="${esc(pageOf(id))}">${esc(label)}</a>`;
  el.innerHTML = `<h2>Along the water</h2>
    ${down ? `<p>Downstream</p><div class="rv-near">${link(down, nameFor(down))}</div>` : ""}
    ${ups.length ? `<p>Upstream</p><div class="rv-near">${ups.map((x: any) => link(String(x[0]), nameFor(String(x[0])))).join("")}</div>` : ""}
    ${big && namesRiver(big) ? `<p>The larger basin</p><div class="rv-near">${link(big.id, big.name)}</div>` : ""}`;
  const w = $("rv-whole");
  if (w && count > 1) {
    w.innerHTML = r.whole ? `Showing ${r.basins.length === count ? `all ${count} basins` : `the ${r.basins.length} largest of ${count} basins`} from here up to the springs. <a href="${esc(pageOf(r.id))}">Show only this basin</a>`
      : `This is one stretch of river and the land that drains into it, its basin. <a href="${esc(pageOf(r.id, "", true))}">Show ${count <= WHOLE_MAX ? `the whole river above it, ${count} basins together` : `it with the largest basins above it`}</a>`;
  }
}

/** Where the button and the small map lead: this river on the big map. */
const bigMapOf = (r: River) => (levelOfBasin(r.id) === "08" ? `/?report=basin&level=08&basin=${r.id}&shard=${encodeURIComponent(`basins_l08/${r.parent}.json`)}` : `/?river=${r.id}${mostOn(r.life)}`);

/** The small map: the basin, or all of them for a whole river. A level 8 basin is a spot in the basin that holds it. */
async function drawWhere(r: River, title: string): Promise<void> {
  const n = await names(r.id[0]).catch(() => null);
  const small = levelOfBasin(r.id) === "08";
  const shapes = n ? await basinShapes((small ? [r.parent] : r.basins).map((id): [string, string] => [String(n.world.get(id)?.pfaf || ""), id])) : [];
  const own = (await readJson("/lake-pages.json").catch(() => null))?.lakes?.filter((l: any) => l.catchment !== "crater" && l.basins.some((b: any) => String(b[0]) === r.id)) || []; // 2027-01-01
  if (river === r && $("rv-lake")) $("rv-lake").innerHTML = own.map((l: any) => `This basin lies on ${esc(l.name)}. <a href="/lake?id=${esc(l.id)}">What lives in the lake itself</a>`).join(" · ");
  if (river === r) drawMini($("rv-mini"), { shapes, spot: small ? middle(r.lists, r.id) : undefined, href: bigMapOf(r), label: `Small map: where ${title} lies. Open the map.` });
}

function drawRiver(r: River): void {
  const { life } = r;
  river = r;
  axis = axisOf(life);
  year = axis.to;
  const title = r.basins.length > 1 && !r.own ? `${r.name} and upstream` : r.name;
  document.title = `${title}: what lives in this river · basinmap.org`;
  const places = basinPlaces(Object.entries(life.countries).sort((a, b) => b[1] - a[1]).map(([c]) => countryName(c)));
  const mine = r.whole ? undefined : followedRivers().find((f) => f.id === r.id);
  const news = mine && !r.failed.length ? newsFor(mine, life) : null;
  const known = completeness(life.species.filter(counts).map((s) => s.count));
  $("river-body").innerHTML = `<div class="rv-head"><div><h1>${esc(title)}</h1>
    <p class="rv-where">${esc([r.context, places].filter(Boolean).join(" · "))}</p><p class="rv-where" id="rv-lake"></p>
    ${formerHtml(r.former, life.species.map((s) => ({ name: s.name, url: pageOfSpecies(s) })), !r.failed.length, esc)}
    <div id="rv-named"></div><p id="rv-lakes"></p>
    <div id="rv-small"></div>
    <p class="rv-where" id="rv-whole"></p></div><div class="mini-box" id="rv-mini"></div><div>
    <p class="rv-lead">${esc(lifeSaid(life)[0])}</p>
    <p class="rv-more">${esc(lifeSaid(life)[1])}${life.records ? ` ${esc(`${counted(life.records, "record")}${life.minYear ? `, ${life.minYear} to ${life.maxYear}` : ""}.`)}` : ""}</p>
    ${life.species.length ? completenessHtml(known, esc, recordsLeftOut(life, known?.records || 0)) : ""}${known && known.coverage >= FAIRLY ? "" : emptyNoteHtml()}
    ${guessedNoteHtml(life.guessed || [], countryName, (s) => `<a href="${esc(pageOfSpecies(s as any))}"><em>${esc(s.name)}</em></a>`, esc)}
    <div class="rv-actions">${life.species.length && !r.whole ? `<button type="button" class="btn btn-primary" id="rv-follow"></button>` : ""}
      <a class="btn" href="${esc(bigMapOf(r))}">See it on the map</a>
      <button type="button" class="btn btn-ghost" id="rv-share">Share</button></div>
    <p class="rv-said" id="rv-said" role="status"></p></div></div>
    ${life.species.length ? `<p class="rv-jump"><span>Straight to what matters for</span> ${READERS.filter(([x]) => x !== "new").map(([x, label]) => `<button type="button" data-jump="${x}">${esc(label.toLowerCase())}</button>`).join(" ")}</p>` : ""}
    ${r.failed.length ? `<p class="banner">${r.failed.length} of the maps could not be read, so species may be missing. Reload to try again.</p>` : ""}
    ${news && (news.species.length || news.records) ? newsHtml(news) : ""}
    ${groupsHere(life.species).length > 1 ? `<section class="rv-sec rv-comp" aria-labelledby="comp-h"><h2 id="comp-h">What lives here, by group</h2>${compositionHtml(groupsHere(life.species), esc)}</section>` : ""}
    ${habitatHtml(r)}
    ${knownForHtml(life)}
    ${life.species.length ? `${timeHtml(life)}${storiesHtml(life)}
    <section class="rv-sec" aria-labelledby="for-h"><h2 id="for-h">What it means for you</h2>
      <div class="rv-tabs" role="tablist" aria-label="Reader">${READERS.map(([id, label]) => `<button type="button" role="tab" id="tab-${id}" data-reader="${id}" aria-controls="rv-for">${esc(label)}</button>`).join("")}</div>
      <div class="rv-panel rv-for" id="rv-for" role="tabpanel"></div></section>` : `<section class="rv-sec"><p class="rv-sub">Try a neighboring basin, or <a href="/river">another river</a>. If you know this water, a photo on <a href="https://www.inaturalist.org">iNaturalist</a> with place and date would be among its first records.</p></section>`}
    <section class="rv-sec" id="rv-near"></section>
    <p class="rv-care">Some groups of animals have no map, among them snails, crabs and most frogs, and a few of fishes, so a species you know from here may be missing.</p>`;
  if (mine && news && saveFollowed(followedRivers().map((f) => (f.id === r.id ? { ...f, name: r.name, seen: snapshot(life, today()) } : f)))) { /* looked at: news starts over */ }
  $("rv-share").addEventListener("click", async () => {
    const lake = new URLSearchParams(window.location.search).get("lake");
    const url = window.location.origin + pageOf(r.id, r.parent, r.whole) + (lake && r.name.startsWith(lake) ? `&lake=${encodeURIComponent(lake)}` : "");
    const nav: any = navigator;
    if (nav.share && window.matchMedia("(pointer: coarse)").matches) { nav.share({ title: document.title, url }).catch(() => undefined); return; }
    navigator.clipboard.writeText(url).then(() => { $("rv-said").textContent = "Link copied."; }, () => { $("rv-said").textContent = url; });
  });
  void drawNear(r);
  void drawWhere(r, title);
  void fillLakes($("rv-lakes"), "basins", String(r.id), esc);
  void readNamedAfter().then((doc) => { const el = $("rv-named"); if (el) el.innerHTML = namedHereHtml(doc, r.id, r.pfaf, r.name, esc); }); // 2026-12-31
  if (r.pfaf && r.basins.length === 1 && !r.whole) void readJson(`/small-rivers/${r.pfaf.slice(0, 2)}.json`).then((doc) => { // 2027-01-01
    const el = $("rv-small");
    if (el && river === r) el.innerHTML = smallHereHtml(smallRivers(doc).filter((x) => x.id === r.id).map((x) => x.name), new URLSearchParams(window.location.search).get("small") || "", r.name, esc);
  }).catch(() => undefined);
  if (!life.species.length) return;
  followLabel();
  $("rv-follow")?.addEventListener("click", toggleFollow);
  void drawSampling(r);
  bindTime(life);
  bindReaders();
  drawTime();
  drawReader();
}

/** 2027-01-01: the group and the kind chosen stay in the address, so that a link, a reload and "back" show the same list. */
function keepInAddress(): void {
  const u = new URL(window.location.href);
  for (const k of ["group", "standing"] as const) { if (filter[k]) u.searchParams.set(k, filter[k]); else u.searchParams.delete(k); }
  window.history.replaceState(window.history.state, "", u);
}

function bindTime(life: RiverLife): void {
  const box = $("time");
  box.addEventListener("click", (ev: any) => {
    const g = ev.target.closest("[data-life-group]"), st = ev.target.closest("[data-life-standing]"), row = ev.target.closest(".tm-row > button");
    if (g) filter.group = String(g.dataset.lifeGroup);
    else if (st) filter.standing = filter.standing === st.dataset.lifeStanding ? "" : st.dataset.lifeStanding;
    else if (row) {
      const key = String(row.parentElement.dataset.key);
      open = open === key ? "" : key;
      drawTime();
      (Array.from(document.querySelectorAll(".tm-row")) as any[]).find((x) => x.dataset.key === key)?.querySelector("button")?.focus({ preventScroll: true });
      return;
    } else return;
    open = "";
    try { sessionStorage.setItem(`bm.rv.${river!.id}`, JSON.stringify({ group: filter.group, standing: filter.standing })); } catch (_err) { /* not kept */ }
    keepInAddress();
    const again = g ? `[data-life-group="${g.dataset.lifeGroup}"]` : `[data-life-standing="${st.dataset.lifeStanding}"]`;
    drawTime();
    box.querySelector(again)?.focus({ preventScroll: true });
  });
  const setTraits = (traits: any, back: string) => { filter.traits = traits; open = ""; traitsOpen = true; drawTime(); (box.querySelector(back) as any)?.focus({ preventScroll: true }); };
  box.addEventListener("change", (ev: any) => { const id = ev.target?.dataset?.lifeTrait; if (id) setTraits({ ...filter.traits, [id]: String(ev.target.value) }, `[data-life-trait="${id}"]`); });
  box.addEventListener("click", (ev: any) => { if (ev.target.closest("[data-life-trait-clear]")) setTraits({}, ".life-traits summary"); });
  void fishTraits().then((doc) => { if (doc && river && river.life === life) { addTraits(life.species, doc); drawTime(); } });
  $("tm-q").addEventListener("input", (e: any) => { filter.query = String(e.target.value); drawTime(); });
  $("tm-sort").value = sort;
  $("tm-sort").addEventListener("change", (e: any) => { sort = String(e.target.value); drawTime(); });
  $("tm-slide").addEventListener("input", (e: any) => { stopPlay(); setYear(Number(e.target.value)); });
  $("tm-play").addEventListener("click", play);
}

function bindReaders(): void {
  const tabs: any[] = Array.from(document.querySelectorAll("[data-reader]"));
  document.querySelectorAll("[data-jump]").forEach((b: any) => b.addEventListener("click", () => {
    const tab: any = $(`tab-${b.dataset.jump}`);
    tab.click();
    $("for-h").scrollIntoView({ block: "start" });
    tab.focus({ preventScroll: true });
  }));
  tabs.forEach((b, i) => {
    b.addEventListener("click", () => { reader = b.dataset.reader; try { localStorage.setItem("bm.reader", reader); } catch (_err) { /* not kept */ } drawReader(); });
    b.addEventListener("keydown", (e: any) => { if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return; const n = tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length]; n.click(); n.focus(); });
  });
}

/** 2026-12-25: every map's names and lists of places, for a line such as "cichlids in Mexico" (as filteredSources in app.ts). */
let sourcesLoad: Promise<Sources> | null = null;
function sources(): Promise<Sources> {
  sourcesLoad ??= (async (): Promise<Sources> => {
    const at = await dataAt();
    const doc = await readJson(at("/releases/datasets.json"));
    const datasets: any[] = publicMaps(doc);
    const manifests = new Map(datasets.map((d) => [String(d.id), readJson(at(String(d.manifest_path || "/releases/manifest.json"))).catch(() => null)] as [string, Promise<any>]));
    const indexes = await Promise.all(datasets.map(async (d) => {
      const layers = (await manifests.get(String(d.id)))?.layers || {};
      const [index, aliases] = await Promise.all([layers.species_index, layers.taxonomy_aliases].map((f) => (f ? readJson(at(String(f)), 20000).catch(() => null) : null)));
      return { id: String(d.id), title: String(d.title || d.id), entries: index ? buildTaxonEntries(index, aliases) : [] };
    }));
    return { datasets, indexes, search: searchTaxa, country: countryName, places: placesReader((id) => manifests.get(id) || Promise.resolve(null), (path) => readJson(at(path), 20000)),
      rivers: async (place, dataset) => {
        const d = datasets.find((x) => x.id === dataset);
        if (!dataset) return askHits(await names(), place, countryName, null, await wholes().catch(() => null), await lakes().catch(() => null)).filter((h) => !h.small).map((h) => ({ ...h, url: pageOfHit(h) }));
        const [n, shores, table] = await Promise.all([names(), lakes(), readJson("/basin-maps.json").catch(() => null)]);
        return !d ? [] : askHits(n, place, countryName, null, null, shores).filter((h) => !h.small && mapsWith(table, [{ id: "", version: "" }, { id: String(d.id), version: String(d.version) }], h.id).length > 1);
      } };
  })();
  sourcesLoad.catch(() => { sourcesLoad = null; });
  return sourcesLoad;
}

const filtered = async (q: string): Promise<Found | null> => findFiltered(q, await sources());

function drawAsk(note = ""): void {
  $("river-body").innerHTML = `<div class="ask">${note ? `<p class="banner">${esc(note)}</p>` : ""}${askHtml("h1", Boolean(navigator.geolocation))}<p class="ask-note"><a href="/lakes">See the lakes</a> · <a href="/?map=1">Explore the world map instead</a></p><div id="rv-mine" class="rv-mine"></div></div>`;
  bindAsk($("river-body"), { names, towns, rivers: wholes, lakes, open: (hit) => window.location.assign(pageOfHit(hit)), nearMe: () => window.location.assign("/?map=1&near=1"), country: countryName,
    filtered, line: (q) => mayBeFiltered(q, countryName), taxa: async (q) => askTaxa(q, { ...(await sources()), genera: await genusNames() }), split: (q) => riverAndWhere(q, countryName), about: codeNote, openMap: (act) => window.location.assign(act.url) });
  $("ask-input").focus({ preventScroll: true });
  const find = new URLSearchParams(window.location.search).get("find") || new URLSearchParams(window.location.search).get("q"); // from the search of a page without rivers (pagesearch.ts); 2026-12-31: ?q= from other sites
  if (find) { $("ask-input").value = find.slice(0, 80); $("ask-input").dispatchEvent(new Event("input")); }
  void drawMine($("rv-mine"));
}

async function start(): Promise<void> {
  const q = new URLSearchParams(window.location.search);
  const id = String(q.get("basin") || q.get("hybas") || ""); // 2026-12-31: hybas=, as the basin's own number is called
  const spot = id ? null : pointFromLink(window.location.search);
  if (spot) { window.location.replace(`/?map=1&lat=${spot.lat}&lon=${spot.lon}`); return; } // the map finds the basin of a place
  const parent = /^\d{10}$/.test(String(q.get("in"))) ? String(q.get("in")) : "";
  try { reader = READERS.some(([r]) => r === localStorage.getItem("bm.reader")) ? String(localStorage.getItem("bm.reader")) : "new"; } catch (_err) { /* default */ }
  if (!id) { drawAsk(); return; }
  const level = levelOfBasin(id);
  if (!["03", "06", "08"].includes(level) || (level === "08" && !parent)) { drawAsk("That link does not name a river we know. Search for it here."); return; }
  setTimeout(() => { // 2027-01-02: says so while it waits; every file has its own limit, after which the page goes on without it
    const load = document.querySelector(".rv-loading");
    if (load) load.insertAdjacentHTML("afterend", `<p class="ask-note" role="status">This takes longer than usual. You can wait, <a href="${esc(window.location.pathname + window.location.search)}">try again</a> or <a href="/river">choose another river</a>.</p>`);
  }, 10000);
  void maps().catch(() => undefined); // asked for while the names are on their way
  void lite();
  void which(id[0]);
  void Promise.all([names(id[0]), q.get("whole") === "1" ? wholes().catch(() => null) : null]).then(([n, all]) => { // the name first, the records as they come
    // 2027-01-02: a whole river by its own name: the Tennessee said "Kentucky Lake", the basin at its mouth, while it loaded
    const river = ((all as any)?.rivers || []).find((r: any) => String(r[1]) === id);
    const shown = river ? { name: `${river[0]}: the whole river` } : nameOfBasin(n, { hybas_id: id, pfaf_id: n.world.get(id)?.pfaf || "" });
    const load = document.querySelector(".rv-loading");
    if (shown && load) load.innerHTML = `<strong>${esc(shown.name)}</strong><br/>Reading every map for this river…`;
  }).catch(() => undefined);
  const known = await names(id[0]).catch(() => null);
  if (known && level !== "08" && !known.world.has(id) && !known.byId.has(id) && !known.huc.has(id)) { drawAsk("That link does not name a river we know. Search for it here."); return; }
  try { // coming back from a species' map: the same groups
    const kept = q.has("group") || q.has("standing") ? { group: q.get("group"), standing: q.get("standing") } : JSON.parse(sessionStorage.getItem(`bm.rv.${id}`) || "{}");
    filter.group = LIFE_GROUPS.some((g) => g.id === kept.group) ? kept.group : ""; filter.standing = [...STANDINGS, ...NATIVE_LABELS].find((x) => x.id === kept.standing)?.id || "";
  } catch (_err) { /* all groups */ }
  drawRiver(await readRiver(id, parent, q.get("whole") === "1"));
  if (window.location.hash === "#native") { const d: any = $("native"); if (d) { d.open = true; d.scrollIntoView({ block: "center" }); } }
}

if (typeof document !== "undefined") {
  start().catch((e) => {
    const busy = /HTTP 429/.test(String(e));
    $("river-body").innerHTML = `<p class="rv-loading">${busy ? "The site has had too many visits for now and cannot open this river. Wait a little and" : "This river could not be opened. Check your connection and"} <a href="${esc(window.location.pathname + window.location.search)}">try again</a>, or <a href="/river">choose another</a>.</p>`;
  });
}
