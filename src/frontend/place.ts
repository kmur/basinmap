// 2026-12-25: /place?in=MX, every fish of a country, a state or a part of the world on one page: how many species of each
// group (killifishes, cichlids, catfishes ...) and all of them in one list. It adds up the lists of places that every map
// has (countries.json, states.json), with the rules of the country reports (placedoubt.ts) and the groups of the river
// pages (riverlife.ts). A river's fishes are on /river. The sums are pure helpers, unit-tested in tests/place.test.mts.
import { kindHtml } from "./fishkinds.ts";
import { MAX_COUNTRIES, combineCountries, parseCountryCodes, isStateCode, placeInSentence } from "./countrymulti.ts";
import { REGIONS, filteredUrl, regionCodes, regionInSentence } from "./groupplace.ts";
import { fold } from "./globalsearch.ts";
import { iucnHtml } from "./lifeview.ts";
import { drawMini, placeShapes, viewOf } from "./minimap.ts";
import { namedInHtml, readNamedAfter } from "./namedafter.ts";
import { doubtfulInPlace } from "./placedoubt.ts";
import { readJson } from "./riverdata.ts";
import { publicMaps } from "./publicmaps.ts";
import { GROUP_ABOUT, LIFE_SKIP, NOT_FISH_GROUPS, THREATENED, groupName, groupOf, liteOf } from "./riverlife.ts";
import { treeOf } from "./taxotree.ts";
import { mountTree } from "./treemap.ts";

export interface MapDoc { id: string; title: string; doc: any } // a map and its list of places
export interface PlaceFish { key: string; name: string; common: string; family: string; iucn: string; count: number; group: string; map: string; listed: boolean }
export interface PlaceMap { id: string; title: string; codes: string[]; species: number; records: number }
export interface PlaceGroup { id: string; name: string; species: number; records: number; threatened: number; maps: PlaceMap[] }
export interface PlaceLife { fishes: PlaceGroup[]; others: PlaceGroup[]; species: PlaceFish[]; sea: PlaceFish[]; doubtful: (PlaceFish & { why: string })[] }

export const isFish = (group: string) => !NOT_FISH_GROUPS.has(group);
const WATCH = "invasive-watch"; // it repeats other maps' species: used for those that no other map has

/** Every species of the places, once, from all maps together. Strays and fishes of the sea are listed apart, not counted. */
export function placeLife(maps: MapDoc[], codes: string[], lite: any): PlaceLife {
  const all = new Map<string, PlaceFish>();
  const wild = new Set<string>(); // no stray in at least one of the places
  const why = new Map<string, string>();
  const reach = new Map<string, string[]>();
  const found = [...maps].sort((a, b) => Number(a.id === WATCH) - Number(b.id === WATCH)).filter((m) => !LIFE_SKIP.has(m.id))
    .map((m) => ({ m, sum: combineCountries(m.doc, codes) }));
  // one list for each place, of all maps: a name that is another fish's is known by the other being listed too
  const lists = new Map<string, Map<string, any>>();
  for (const { m, sum } of found) {
    if (!sum) continue;
    reach.set(m.id, sum.codes);
    for (const s of sum.species) {
      if (all.has(s.key)) continue;
      const l = liteOf(lite, s.key);
      all.set(s.key, { key: s.key, name: s.name, common: l.common, family: s.family, iucn: s.iucn, count: s.count, group: groupOf(m.id === WATCH ? "" : m.id, s.family), map: m.id, listed: false });
      for (const [code, count] of Object.entries(s.by)) {
        if (!lists.has(code)) lists.set(code, new Map());
        lists.get(code)!.set(s.key, { key: s.key, name: s.name, count });
      }
    }
  }
  for (const [code, list] of lists) {
    const country = isStateCode(code) ? code.split("-")[0] : code;
    const doubt = doubtfulInPlace([...list.values()], country, lite);
    for (const key of list.keys()) {
      if (doubt.has(key)) why.set(key, doubt.get(key)!);
      else wild.add(key);
      if (codes.length === 1 && liteOf(lite, key).griis.some((g) => g.replace("!", "") === country || (g.startsWith(`${country}@`) && code === (g.endsWith("@8") ? "US-AK" : "US-HI")))) all.get(key)!.listed = true;
    }
  }
  const rows = [...all.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  const good = rows.filter((s) => wild.has(s.key));
  const sea = good.filter((s) => liteOf(lite, s.key).sea);
  const species = good.filter((s) => !liteOf(lite, s.key).sea);
  const groups = new Map<string, PlaceGroup>();
  for (const s of species) {
    let g = groups.get(s.group);
    if (!g) groups.set(s.group, (g = { id: s.group, name: groupName(s.group), species: 0, records: 0, threatened: 0, maps: [] }));
    g.species++;
    g.records += s.count;
    if (THREATENED.has(s.iucn)) g.threatened++;
    let m = g.maps.find((x) => x.id === s.map);
    if (!m) g.maps.push((m = { id: s.map, title: maps.find((x) => x.id === s.map)!.title, codes: reach.get(s.map)!, species: 0, records: 0 }));
    m.species++;
    m.records += s.count;
  }
  for (const g of groups.values()) g.maps.sort((a, b) => b.species - a.species);
  const list = [...groups.values()].sort((a, b) => b.species - a.species || b.records - a.records || a.name.localeCompare(b.name));
  return { fishes: list.filter((g) => isFish(g.id)), others: list.filter((g) => !isFish(g.id)), species, sea, doubtful: rows.filter((s) => !wild.has(s.key)).map((s) => ({ ...s, why: why.get(s.key) || "" })) };
}

/** What the address asks for: a part of the world by name ("west-africa"), or codes of countries and states. */
export function placesAsked(text: string | null): { region: (typeof REGIONS)[number] | null; codes: string[] } {
  const words = fold(text);
  const region = REGIONS.find((r) => fold(r.name) === words) || null;
  return { region, codes: region ? [] : parseCountryCodes(text).filter((c) => c !== "unknown") };
}

/** The species whose names hold every word typed, of one group or of all fishes; a name typed is looked for among the other animals too
 *  (2027-01-02: "platypus" found nothing on the page of Australia, which lists it further up). */
export function chosenFish(species: PlaceFish[], group: string, text: string): PlaceFish[] {
  const words = fold(text).split(" ").filter(Boolean);
  return species.filter((s) => (group ? s.group === group : words.length > 0 || isFish(s.group)) && words.every((w) => fold(`${s.common} ${s.name} ${s.family}`).includes(w)));
}

const cell = (v: any) => { const t = String(v ?? ""); return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
export function placeCsv(species: PlaceFish[]): string {
  return [["scientific_name", "common_name", "group", "family", "records", "iucn_red_list", "on_national_list_of_introduced_species", "map", "taxon_key"],
    ...species.map((s) => [s.name, s.common, groupName(s.group), s.family, s.count, s.iucn, s.listed ? "yes" : "", s.map, s.key])].map((r) => r.map(cell).join(",")).join("\n") + "\n";
}

// --- the page ------------------------------------------------------------------------------------------------------

const esc = (s: any) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" } as any)[c]);
const $ = (id: string): any => document.getElementById(id);
const num = (n: number) => n.toLocaleString("en-US");
const many = (n: number, one: string, more = `${one}s`) => `${num(n)} ${n === 1 ? one : more}`;
const FIRST = 40;
let words: any = null;
function countryName(code: string): string {
  try { return (words ??= new Intl.DisplayNames(["en"], { type: "region" })).of(code) || code; } catch (_err) { return code; }
}

/** A map with only these places' records; its plain address for more places than a link may hold. */
const mapUrl = (m: PlaceMap, taxon = "") => filteredUrl({ dataset: m.id, label: "", mapTitle: "", taxa: taxon ? [{ kind: "species", label: taxon }] : [] }, m.codes.length <= MAX_COUNTRIES ? m.codes : []);

function groupRow(g: PlaceGroup, most: number): string {
  return `<li class="pl-row"><button type="button" data-group="${esc(g.id)}" aria-pressed="false" title="${esc(GROUP_ABOUT[g.id] || "")}"><strong>${esc(g.name)}</strong>
      <span class="kn-bar" aria-hidden="true"><i style="width:${Math.max(1, Math.round((g.species / most) * 100))}%"></i></span>
      <span class="pl-n"><b>${num(g.species)}</b> species</span><span class="pl-n">${many(g.records, "record")}</span></button>
    <p class="pl-maps">${g.maps.map((m) => `<a href="${esc(mapUrl(m))}">Map: ${esc(m.title.replace(/ \([^)]*\)|:.*$/g, ""))}${g.maps.length > 1 ? ` (${num(m.species)})` : ""}</a>`).join(" ")}</p></li>`;
}

/** The small map; it opens the big one there, on the colours of all fishes. */
async function drawWhere(codes: string[], where: string): Promise<void> {
  const shapes = await placeShapes(codes);
  drawMini($("pl-mini"), shapes.length ? { shapes, label: `Small map: where ${where} lies. Open the map of all fishes there.`,
    href: `/?m=all_fishes&hide=records,approved&v=${viewOf(shapes, Math.min(900, window.innerWidth), Math.min(700, window.innerHeight))}` } : null);
}

async function start(): Promise<void> {
  const asked = placesAsked(new URLSearchParams(window.location.search).get("in"));
  const out = $("pl-out"), title = $("pl-title"), lead = $("pl-lead");
  if (!asked.region && !asked.codes.length) {
    title.textContent = "The fishes of a place";
    $("pl-mini").remove();
    lead.textContent = "Choose a country, or type “fish in Mexico” in the search box of the map.";
    out.innerHTML = `<p class="life-chips">${["MX", "BR", "CD", "IN", "US-CA", "US-TN"].map((c) => `<a class="life-chip" href="/place?in=${c}">${esc(c === "US-CA" ? "California" : c === "US-TN" ? "Tennessee" : countryName(c))}</a>`).join("")}</p>`;
    return;
  }
  const states = asked.codes.some(isStateCode);
  const known = asked.region ? regionInSentence(asked.region.name) : asked.codes.every((c) => !isStateCode(c)) ? asked.codes.map((c) => placeInSentence(countryName(c))).join(", ") : "";
  if (known) { title.textContent = `Fishes of ${known}`; document.title = `Fishes of ${known} · basinmap.org`; }
  if (!asked.region) void drawWhere(asked.codes, known || "this place");
  const conf = await readJson("/api/config").catch(() => null);
  const at = (path: string) => `${String(conf?.public_data_url || "").replace(/\/+$/, "")}${path}`;
  const catalog = await readJson(at("/releases/datasets.json"));
  const datasets: any[] = publicMaps(catalog);
  if (!datasets.length) throw new Error("no maps");
  let done = 0;
  const failed: string[] = [];
  const maps = await Promise.all(datasets.map(async (d): Promise<MapDoc> => {
    let doc: any = null;
    try {
      const layers = (await readJson(at(String(d.manifest_path || "/releases/manifest.json")), 20000))?.layers || {};
      const [countries, parts] = await Promise.all([layers.countries && !(states && asked.codes.every(isStateCode)) ? readJson(at(String(layers.countries.path)), 30000) : null,
        states && layers.states ? readJson(at(String(layers.states.path)), 40000) : null]);
      doc = { countries: [...((countries && countries.countries) || []), ...statesOnly(parts, asked.codes)] };
    } catch (_err) { failed.push(String(d.title || d.id)); }
    const p = $("pl-progress");
    if (p) p.textContent = `Reading the maps: ${++done} of ${datasets.length}`;
    return { id: String(d.id), title: String(d.title || d.id), doc };
  }));
  const lite = await readJson("/species-lite.json", 20000).catch(() => null);
  if (failed.length === maps.length) throw new Error("no lists");
  const codes = asked.region ? [...new Set(maps.flatMap((m) => regionCodes(asked.region!, m.doc)))] : asked.codes;
  const nameOf = (c: string) => { if (!isStateCode(c)) return placeInSentence(countryName(c)); const s = maps.flatMap((m) => m.doc?.countries || []).find((x: any) => x.code === c); return s ? `${s.name}, ${countryName(s.country)}` : c; };
  const where = asked.region ? regionInSentence(asked.region.name) : codes.map(nameOf).join("; ");
  title.textContent = `Fishes of ${where}`;
  document.title = `Fishes of ${where} · basinmap.org`;
  if (asked.region) void drawWhere(codes, where);
  draw(placeLife(maps, codes, lite), codes, where, failed);
}

/** The states asked for, of a map's states.json: its other states are left alone. */
export function statesOnly(doc: any, codes: string[]): any[] {
  return ((doc && doc.states) || []).filter((s: any) => codes.includes(String(s.code))).map((s: any) => ({ ...s, kind: "state",
    species: (s.species || []).map(([key, count]: [string, number]) => { const [name, family, iucn] = (doc.species || {})[key] || [key, "", ""]; return { key, name, family, iucn, count }; }) }));
}

function draw(life: PlaceLife, codes: string[], where: string, failed: string[]): void {
  const fish = life.species.filter((s) => isFish(s.group));
  const out = $("pl-out");
  if (!life.species.length) {
    $("pl-lead").textContent = `None of the maps has records of fishes in ${where}.${failed.length ? " Some maps could not be read: try again in a moment." : ""}`;
    out.innerHTML = `<p><a href="/river">Look up a river instead</a></p>`;
    return;
  }
  const listed = fish.filter((s) => s.listed).length;
  const threatened = fish.filter((s) => THREATENED.has(s.iucn)).length;
  $("pl-lead").innerHTML = `<strong>${many(fish.length, "species", "species")}</strong> of freshwater fishes in ${many(life.fishes.length, "group")}, from ${many(fish.reduce((n, s) => n + s.count, 0), "record")}.${
    threatened ? ` ${many(threatened, "species is", "species are")} threatened worldwide.` : ""}${listed ? ` ${many(listed, "is", "are")} on the national list of introduced species.` : ""}${life.others.length ? ` Also on our maps here: ${life.others.map((g) => `<a href="#pl-others">${esc(g.name.toLowerCase())}</a> (${num(g.species)})`).join(", ")}.` : ""}`;
  const most = life.fishes[0]?.species || 1;
  out.innerHTML = `${failed.length ? `<p class="banner">${many(failed.length, "map")} could not be read, so these numbers are too low: ${esc(failed.join(", "))}.</p>` : ""}
    ${fish.length ? `<section class="rv-sec" id="tree"><h2>Family tree</h2><p class="rv-sub">Only the fishes recorded in ${esc(where)}, with their records there. Open a genus to see its river basins, or choose up to four species or genera to compare.</p><div id="pl-tree"></div></section>` : ""}
    <section class="rv-sec"><h2>By group</h2><p class="rv-sub">Click a group to see its species below, or open its map with only the records from here.</p>
      <ul class="pl-groups">${life.fishes.map((g) => groupRow(g, most)).join("")}</ul>
      ${life.others.length ? `<h3 class="pl-also" id="pl-others">Also in and beside the water</h3><ul class="pl-groups">${life.others.map((g) => groupRow(g, Math.max(most, g.species))).join("")}</ul>` : ""}</section>
    <section class="rv-sec" id="pl-list-sec"><h2 id="pl-list-title" tabindex="-1">All fishes</h2>
      <div class="col-find"><input id="pl-q" type="search" autocomplete="off" spellcheck="false" placeholder="Find a species here" aria-label="Find a species recorded here" />
        <button type="button" class="btn btn-small" id="pl-csv">Download the list (CSV)</button></div>
      <p class="rv-said" id="pl-said" role="status"></p><ul class="tm-list" id="pl-list"></ul></section>
    <div id="pl-named"></div>
    ${apart(life.sea, "sea fish", "sea fishes", "They live in the sea and come at most into the mouths of rivers, so they are not counted here.")}
    ${life.doubtful.length ? `<details class="col-more pl-apart"><summary>${many(life.doubtful.length, "uncertain record", "uncertain records")}, not counted</summary><ul class="bag-places">${life.doubtful.map((s) => `<li><em>${esc(s.name)}</em> (${many(s.count, "record")}): ${esc(s.why)}</li>`).join("")}</ul></details>` : ""}
    <p class="rv-care">These are the species of basinmap.org’s maps with GBIF records here: not every fish that lives here has a record, and fishes of a few small families have no map. Native and introduced fishes are counted together. A record counts if it names a species.</p>
    <p class="rv-care">Looking for a smaller area? <a href="/river">Choose a river</a> to see everything recorded in it.</p>`;
  void readNamedAfter().then((doc) => { $("pl-named").innerHTML = namedInHtml(doc, codes, where, esc); }); // 2026-12-31
  const tree = $("pl-tree");
  if (tree) void readJson("/family-orders.json").catch(() => ({})).then((orders) => mountTree(tree, { families: treeOf(fish, orders), country: codes, where: `in ${where}` }));
  const ask = new URLSearchParams(window.location.search), here = [...life.fishes, ...life.others];
  let chosen = here.find((g) => g.id === ask.get("group"))?.id || "", all = false;
  $("pl-q").value = String(ask.get("q") || "").slice(0, 80);
  const mapOf = new Map([...life.fishes, ...life.others].flatMap((g) => g.maps.map((m) => [m.id, m] as [string, PlaceMap])));
  const list = () => {
    const q = String($("pl-q").value || "");
    const rows = chosenFish(life.species, chosen, q);
    $("pl-list-title").textContent = chosen ? groupName(chosen) : q.trim() ? "Fishes and other animals of that name" : "All fishes";
    $("pl-said").innerHTML = `${many(rows.length, "species", "species")}, most recorded first.${chosen ? ` <button type="button" class="link-btn" id="pl-all-groups">Show all groups</button>` : ""}`;
    $("pl-list").innerHTML = rows.slice(0, all ? rows.length : FIRST).map((s) => `<li class="life-row"><div class="life-names">${s.common ? `<strong>${esc(s.common)}</strong> ` : ""}<a href="${esc(mapUrl(mapOf.get(s.map)!, s.name))}" title="See its records here on the map"><em>${esc(s.name)}</em></a>${kindHtml(s, esc)}
        ${s.listed ? `<span class="life-badge is-maybe" title="On the national list of introduced species (GRIIS). It can still be native in part of the country.">Listed as introduced</span>` : ""} ${iucnHtml(s.iucn, esc, false, s.listed)}</div>
        <div class="life-nums">${num(s.count)} ${chosen ? "" : `<span class="sr-only">${s.count === 1 ? "record" : "records"}, </span>`}<small>${chosen ? (s.count === 1 ? "record" : "records") : esc(groupName(s.group))}</small></div></li>`).join("")
      + (rows.length > FIRST && !all ? `<li><button type="button" class="btn btn-small tm-all" id="pl-more">Show all ${num(rows.length)}</button></li>` : "");
    $("pl-more")?.addEventListener("click", () => { all = true; list(); });
    $("pl-all-groups")?.addEventListener("click", () => choose(""));
    out.querySelectorAll("[data-group]").forEach((b: any) => b.setAttribute("aria-pressed", String(b.dataset.group === chosen)));
  };
  const inAddress = (k: string, v: string) => { const u = new URL(window.location.href); if (v) u.searchParams.set(k, v); else u.searchParams.delete(k); window.history.replaceState(window.history.state, "", u); }; // 2027-01-01: a link and a reload show the same list
  const choose = (id: string) => { chosen = id; all = false; inAddress("group", id); list(); $("pl-list-title").focus({ preventScroll: true }); $("pl-list-sec").scrollIntoView({ block: "start", behavior: "smooth" }); };
  out.querySelectorAll("[data-group]").forEach((b: any) => b.addEventListener("click", () => choose(b.dataset.group)));
  $("pl-q").addEventListener("input", () => { all = false; inAddress("q", String($("pl-q").value || "").trim().slice(0, 80)); list(); });
  $("pl-csv").addEventListener("click", () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\ufeff", placeCsv(chosenFish(life.species, chosen, String($("pl-q").value || ""))), `# ${where}: records counted by country, read ${new Date().toISOString().slice(0, 10)} at ${window.location.href}${chosen ? `; group: ${groupName(chosen)}` : ""}${$("pl-q").value ? `; filter: ${String($("pl-q").value).replace(/\s+/g, " ")}` : ""}\n# Records: GBIF occurrence downloads; release and DOI of each map: ${window.location.origin}/?report=maps\n`], { type: "text/csv" }));
    a.download = `basinmap-fishes-${codes.length > 4 ? fold(where).replace(/ /g, "-") : codes.join("-")}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  });
  list();
}

const apart = (rows: PlaceFish[], one: string, more: string, why: string) => (rows.length ? `<details class="col-more pl-apart"><summary>${many(rows.length, one, more)}, not counted</summary><p class="rv-care">${esc(why)}</p><ul class="bag-places">${rows.map((s) => `<li>${s.common ? `${esc(s.common)} ` : ""}<em>${esc(s.name)}</em>${kindHtml(s, esc)} (${many(s.count, "record")})</li>`).join("")}</ul></details>` : "");

if (typeof document !== "undefined" && $("pl-out")) {
  start().catch(() => { $("pl-out").innerHTML = `<p class="banner">The maps could not be read. Check your connection and <a href="">try again</a>.</p>`; });
}
