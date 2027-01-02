// 2026-12-15: the header search on pages without a map (the Stories page, the embed resources page): map stories
// first, then species, genera and families in every map (each opens the map with it selected) and the maps
// themselves; since 2026-12-28 rivers and countries too, on their own pages (over all fishes). Record localities belong to one
// map's data and stay in the map's own search. What bears the very name typed comes first (markBest), as on the map page. The same
// ranking as there (globalsearch.ts); the box and its styles are added to the page's own <header>.
import { counted } from "./count.ts";
import { publicMaps } from "./publicmaps.ts";
import { buildTaxonEntries, searchTaxa } from "./explore.ts";
import { PER_MAP, otherHits, otherLink, rankHits, searchOfGroup, withGuesses } from "./crosssearch.ts";
import { GROUP_TITLES, ONLY_SIGNS, onlySigns, afterDrawing, onLeaving, arrange, fold, mapHits, markBest, meantBy, placeItems, safeUrl, speciesItems, storyHits, wantsWatersheds, watershedItems, withGenusPages, withoutMentions } from "./globalsearch.ts";
import { genusNames, type GenusNames } from "./genuslinks.ts";
import type { GsItem } from "./globalsearch.ts";
import { codeNote } from "./fishcodes.ts"; // 2026-12-26: "L46"
import { groupItems } from "./groupwords.ts"; // 2027-01-01: "piraña" is a group
import { findFiltered, groupTaxa, mayBeFiltered, placesReader, riverAndWhere, type Found } from "./groupplace.ts"; // 2026-12-25: "cichlids in Mexico"
import { parsePlaceCounts, placeUrl } from "./allplaces.ts";
import { basinsInUnit, hucEntries, searchUnits } from "./huc8.ts";
import { addHucNames, addSmallRivers, addWorldNames, basinItems, parseBasinNames, type BasinNames } from "./basinnames.ts";
import { browsePlaces } from "./countrymulti.ts";
import { countryName } from "./report.ts";
import { nothingFound, offMap, rankHitsOf, reachesNamed, riverAtTown, riversThere, sameRow } from "./searchhelp.ts";
import { namedRivers, pageOfHit } from "./riverask.ts";
import { speciesInMaps } from "./mappicker.ts";
import { pageHits } from "./sitepages.ts";
import { STORY_GROUPS, storyById, storyPage } from "./storydata.ts";

const CSS = `
.psearch { position: relative; margin-left: auto; flex: 0 1 22rem; min-width: 9rem; }
.psearch input { width: 100%; box-sizing: border-box; padding: 0.38rem 0.65rem; border-radius: 6px; font: inherit; font-size: 0.88rem;
  color: #f8fafc; background: rgba(255, 255, 255, 0.1); border: 1px solid rgba(157, 192, 216, 0.45); }
.psearch input::placeholder { color: #9dc0d8; }
.psearch input:focus { outline: 2px solid #fbbf24; outline-offset: 1px; }
.psearch input::-webkit-search-cancel-button { -webkit-appearance: none; appearance: none; width: 0.7rem; height: 0.7rem; cursor: pointer;
  background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10'%3E%3Cpath d='M1 1l8 8M9 1L1 9' stroke='%23e2e8f0' stroke-width='1.6' stroke-linecap='round'/%3E%3C/svg%3E") center / contain no-repeat; }
.psearch-results { position: absolute; top: calc(100% + 6px); right: 0; z-index: 90; width: min(32rem, 92vw); max-height: 72vh; overflow-y: auto;
  padding: 0.35rem 0; background: #fff; color: #0f172a; border: 1px solid #cbd5e1; border-radius: 8px; box-shadow: 0 14px 32px rgba(15, 23, 42, 0.28);
  font-size: 0.9rem; line-height: 1.35; }
.psearch-results[hidden] { display: none; }
.ps-group + .ps-group { border-top: 1px solid #e2e8f0; margin-top: 0.25rem; padding-top: 0.25rem; }
.ps-title { padding: 0.3rem 0.85rem 0.15rem; font-size: 0.7rem; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: #64748b; }
.ps-item { display: flex; flex-direction: column; align-items: flex-start; width: 100%; padding: 0.4rem 0.85rem; border: 0; background: none;
  text-align: left; font: inherit; color: inherit; cursor: pointer; }
.ps-stale .ps-item { opacity: 0.55; cursor: progress; }
.ps-item:hover, .ps-item.active { background: #eff6ff; }
.ps-label { font-weight: 600; }
.ps-detail { font-size: 0.78rem; color: #64748b; }
.ps-note { margin: 0.3rem 0.85rem; font-size: 0.8rem; color: #64748b; }
@media (max-width: 700px) { .site-top .psearch { flex: 1 1 100%; order: 9; margin-left: 0; }
  .psearch input { font-size: 16px; } .psearch-results { left: 0; right: 0; width: auto; } }
`;

const inWords = (cc: string) => countryName(cc, navigator.language || "en");
const PAGE_ORDER = ["best", "filtered", "stories", "pages", "species", "places", "basins", "watersheds", "maps"]; // stories lead on these pages, after a map asked for by group and place
const NO_MAP = "\u0000"; // these pages have no current map

function esc(v: any): string {
  return String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" } as any)[c]);
}

const WAIT_MS = 20000; // for one file
const ENOUGH_MS = 5000; // then the maps that have answered are searched, and the others join them
async function getJson(url: string): Promise<any> {
  // 2027-01-02: one file that never came held back every answer ("Looking in every map…" for good)
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), WAIT_MS);
  try {
    const r = await fetch(url, { signal: stop.signal });
    if (!r.ok) throw new Error(String(r.status));
    return await r.json();
  } finally { clearTimeout(timer); }
}

/** The maps of the catalog that the search may open: 2026-12-26, not the test copy of the catfish map, which came first. */
export function offeredMaps(doc: any): any[] {
  return publicMaps(doc);
}

/** The names of rivers, the rivers with a page for all their basins, and how many fishes each country has. */
export interface PageLand { names: BasinNames | null; rivers: any; places: any; orders?: Record<string, string>; units?: any; crosswalk?: any } // units, crosswalk: US watersheds (huc8.ts)

/** 2027-01-02: US watersheds on a page without a map: each opens the river page of the basin that lies most in it. Before, "Lower San Antonio" found nothing here. */
function shedItems(land: PageLand | null, q: string, limit: number): GsItem[] {
  if (!land?.units || !land.crosswalk || !wantsWatersheds(q, true)) return [];
  return watershedItems(searchUnits(land.units, q, limit), limit).flatMap((it) => {
    const top = basinsInUnit(land.crosswalk, it.act.hit.code)[0];
    return top ? [{ ...it, act: { type: "url", url: pageOfHit({ id: top[0], label: it.label, detail: "" }) } }] : [];
  });
}

/** The groups in this page's order. "panama tetra" is a fish of that very name before it is the tetras of Panama; a person or
 *  page found only by a word of its description comes after the fishes. */
function inOrder(items: GsItem[]): GsItem[] {
  const has = (test: (i: GsItem) => boolean) => items.some(test);
  let order = PAGE_ORDER;
  if (!has((i) => Boolean(i.lead))) order = [...order.filter((g) => g !== "pages" && g !== "maps"), "pages", "maps"];
  if (has((i) => i.group === "species" && i.best !== undefined)) order = ["best", "species", ...order.filter((g) => g !== "best" && g !== "species")];
  return arrange(items).sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key)).flatMap((g) => g.items);
}

/** The page's results for a query: what bears that name, then stories, collectors, species in any map, places, rivers and maps. */
export function pageResults(q: string, datasets: any[], groups: any[] | null, onStoriesPage: boolean, origin: string, land: PageLand | null = null, genera: GenusNames | null = null): GsItem[] {
  const qt = String(q || "").trim();
  if (qt.length < 2) return [];
  const taxa = groupTaxa(qt, datasets); // 2027-01-02: "darter", "platy": the group's own species first
  const hits = groups && qt.length >= 3 ? withGuesses(rankHits(otherHits(groups, searchOfGroup(searchTaxa, taxa), qt, PER_MAP, 1200), qt), groups, qt) : [];
  const stories = storyHits(STORY_GROUPS, (id: string) => storyById(id)?.title || "", qt, 5, (id) => storyById(id)?.view || "", [...meantBy(qt, hits), ...taxa.map((t) => t.label)])
    .map((it) => (onStoriesPage ? { ...it, act: { type: "story", id: decodeURIComponent(String(it.act.url).split("#")[1] || "") } } : it));
  const linkOf = (id: string, kind: string, label: string) => otherLink({ datasetId: id, datasetTitle: "", kind, label, detail: "" }, `${origin}/`);
  const species = withGenusPages(speciesItems(speciesInMaps(hits, 6), NO_MAP, linkOf, 6), qt, genera, true);
  const maps = mapHits(datasets, qt, NO_MAP, 4).map((m) => ({ ...m, act: { type: "url", url: m.act.id === "default" ? "/" : `/?dataset=${encodeURIComponent(m.act.id)}` } }));
  const places = land?.places ? placeItems(browsePlaces(land.places, "", qt, inWords), 4, (code) => placeUrl([code])) : [];
  const river = land ? namedRivers(land.names, qt, inWords, land.rivers, false) : [];
  const page = (h: GsItem): GsItem => ({ ...h, act: { type: "url", url: pageOfHit({ id: String(h.act.id), label: h.label, detail: h.detail, small: h.small }) } });
  const town = land ? riverAtTown(land.names, qt, inWords).map((h) => ({ ...page(h), best: 1 })) : [];
  const there = land ? riversThere(land.names, riverAndWhere(qt, inWords), inWords).map(page) : []; // "Guadalupe River Texas"
  const named = [...town, ...there, ...(river.length || !land ? river : reachesNamed(land.names, qt, inWords, hits.filter((h) => h.kind === "common").map((h) => h.label)).map(page))];
  const ranks = groups ? rankHitsOf(qt, land?.orders || {}, groups) : [];
  const parts = (land ? basinItems(land.names, qt, "06", 4, inWords).map((h) => ({ ...h, act: { type: "url", url: pageOfHit({ id: String(h.act.id), label: h.label, detail: h.detail, small: h.small }) } })) : []).filter((h) => !named.some((n) => sameRow(n, h)));
  return inOrder(markBest([...stories, ...pageHits(qt, 4), ...groupItems(qt, datasets), ...ranks, ...species, ...places, ...named, ...parts.filter((h) => !there.length || h.small === undefined), ...shedItems(land, there.length ? riverAndWhere(qt, inWords)!.river : qt, 4), ...maps], qt));
}

/** Add the search box to the page's <header> and wire it. */
export function initPageSearch(opts: { storiesPage?: boolean } = {}): void {
  const header = document.getElementById("site-top");
  if (!header || document.getElementById("psearch")) return;
  const style = document.createElement("style");
  style.textContent = CSS;
  document.head.appendChild(style);
  const wrap = document.createElement("div");
  wrap.className = "psearch";
  wrap.id = "psearch";
  wrap.setAttribute("role", "search");
  wrap.innerHTML = `<input id="psearch-q" type="search" role="combobox" autocomplete="off" spellcheck="false" placeholder="River, species or country…"
      aria-label="Search basinmap.org: rivers, species, maps, countries and stories" aria-autocomplete="list" aria-expanded="false" aria-controls="psearch-results"
      title="Search (press / to jump here)" />
    <div id="psearch-results" class="psearch-results" role="listbox" aria-label="Search results" hidden></div>`;
  header.insertBefore(wrap, document.getElementById("st-you"));
  const input = wrap.querySelector("input") as HTMLInputElement;
  const box = wrap.querySelector(".psearch-results") as HTMLElement;
  let datasets: any[] = [];
  let groups: any[] | null = null;
  let loading: Promise<any> | null = null;
  let items: GsItem[] = [];
  let active = -1;
  let seq = 0;
  let filtered: { q: string; found: Found | null } = { q: "", found: null };
  let looking = "";
  let picked = ""; // the row chosen with the arrow keys
  let enterFor = ""; // Enter pressed before the maps had answered
  let again = false; // a new line: maps that did not answer may be asked once more
  let partial = false, silent = 0; // some maps are still being read; how many did not answer
  // The map list now (small); every map's species list once a name is typed (about 2 MB for all maps).
  let baseRead: Promise<string> | null = null;
  const base = () => (baseRead ??= getJson("/api/config").then((cfg: any) => String((cfg && cfg.public_data_url) || "/api/r2").replace(/\/+$/, ""))
    .catch(() => "/api/r2"));
  const join = (b: string, p: string) => `${b}${p.startsWith("/") ? p : `/${p}`}`;
  // 2026-12-28: with every page's header the box came to pages where it is seldom used: nothing is read before it is
  let asked = false, failed = false;
  const loadMaps = () => {
    if (asked) return;
    asked = true;
    void base().then((b) => getJson(join(b, "/releases/datasets.json"))).then((doc: any) => {
      datasets = offeredMaps(doc);
      if (input.value.trim()) update();
    }).catch(() => { asked = false; failed = true; if (input.value.trim()) update(); });
  };
  const places = placesReader(async (id) => { const d = datasets.find((x: any) => x.id === id); return d ? getJson(join(await base(), String(d.manifest_path || "/releases/manifest.json"))) : null; },
    async (path) => getJson(join(await base(), path)));
  const loadSpecies = (): Promise<any> => {
    if (loading) return loading;
    failed = false;
    const have: any[] = [];
    silent = 0;
    const early = setTimeout(() => { if (!groups && have.length) { groups = [...have]; partial = true; } arrived(); }, ENOUGH_MS);
    loading = base().then((b) => Promise.all(datasets.map(async (d: any) => {
      try {
        const man = await getJson(join(b, String(d.manifest_path || "/releases/manifest.json")));
        const layers = (man && man.layers) || {};
        if (!layers.species_index) return null;
        const [index, aliases] = await Promise.all([getJson(join(b, layers.species_index)),
          layers.taxonomy_aliases ? getJson(join(b, layers.taxonomy_aliases)).catch(() => null) : null]);
        have.push({ id: String(d.id), title: String(d.title || d.id), entries: buildTaxonEntries(index, aliases) });
      } catch (_err) { silent += 1; }
    }))).then(() => {
      clearTimeout(early);
      const order = new Map(datasets.map((d: any, i: number) => [String(d.id), i] as [string, number]));
      groups = have.sort((a, b) => order.get(a.id)! - order.get(b.id)!);
      partial = false;
      if (silent) loading = null; // asked again at the next search
    });
    return loading;
  };
  let genera: GenusNames | null = null;
  let land: PageLand | null = null;
  let landRead: Promise<any> | null = null;
  const loadLand = (): Promise<any> => (landRead ??= Promise.all(["/basin-names.json", "/basin-names-world.json", "/whole-rivers.json", "/place-counts.json", "/family-orders.json", "/small-rivers.json"].map((f) => getJson(f).catch(() => null)).concat(["l06.json", "units.json"].map((f) => base().then((b) => getJson(join(b, `/releases/huc8/${f}`))).catch(() => null))))
    .then(([own, world, rivers, counts, orders, small, crosswalk, units]) => {
      const names = parseBasinNames(own);
      addWorldNames(names, world);
      addSmallRivers(names, small);
      if (crosswalk && units) addHucNames(names, "06", Object.keys(crosswalk.basins || {}), (id) => hucEntries(crosswalk, units, id));
      land = { names, rivers, places: parsePlaceCounts(counts), orders: orders || {}, units, crosswalk };
    }));
  const close = () => { box.hidden = true; box.innerHTML = ""; input.setAttribute("aria-expanded", "false"); active = -1; };
  let off: { q: string; name: string | null } = { q: "", name: null }; // 2026-12-31: a fish that no map has (fish-names.json)
  let fishNames: Promise<any> | null = null;
  const lookOff = (q: string, mine: number) => {
    if (off.q === q || items.some((i) => !i.guess)) return;
    void (fishNames ??= getJson("/fish-names.json").catch(() => { fishNames = null; return null; })).then((doc) => { off = { q, name: offMap(q, doc) }; if (mine === seq) { items = off.name ? items.filter((i) => !i.guess) : items; render(false); } });
  };
  const render = (pending: boolean) => {
    box.classList.remove("ps-stale");
    const q = input.value.trim();
    if (!q) { close(); return; }
    let i = 0;
    // the rows are in order already (pageResults): a title stands wherever a new group begins
    const grouped: { title: string; items: GsItem[] }[] = [];
    for (const it of items) {
      const title = GROUP_TITLES[it.best !== undefined ? "best" : it.group];
      if (grouped[grouped.length - 1]?.title !== title) grouped.push({ title, items: [] });
      grouped[grouped.length - 1].items.push(it);
    }
    const html = grouped.map((g) => `<div class="ps-group"><div class="ps-title">${esc(g.title)}</div>${g.items.map((it) => {
      const n = i++;
      return `<button type="button" role="option" class="ps-item${n === active ? " active" : ""}" data-pi="${n}" aria-selected="${n === active}">
        <span class="ps-label">${it.italic ? `<em>${esc(it.label)}</em>` : esc(it.label)}</span><span class="ps-detail">${esc(it.detail)}</span></button>`;
    }).join("")}</div>`).join("");
    const said = filtered.q === input.value ? filtered.found?.note || "" : groups && !items.some((i) => i.group === "species") ? codeNote(q) : "";
    box.innerHTML = (said ? `<p class="ps-note" role="status">${esc(said)}</p>` : "") + html + (looking && !pending ? `<p class="ps-note">Counting the records there…</p>` : pending ? `<p class="ps-note">Looking in every map…</p>` : partial ? `<p class="ps-note">Some maps are still being read. Better matches may follow.</p>` : silent ? `<p class="ps-note" role="status">${esc(counted(silent, "map"))} did not answer and ${silent === 1 ? "is" : "are"} left out. Type again to ask once more.</p>` : html || said || q.length < 3 ? "" : failed ? `<p class="ps-note" role="status">The list of maps could not be read. Check your connection and type again.</p>` : off.q !== q ? `<p class="ps-note" role="status">Looking further…</p>` : `<p class="ps-note" role="status">${esc(nothingFound(q, off.q === q ? off.name : null))}</p>`);
    box.hidden = false;
    input.setAttribute("aria-expanded", "true");
    box.querySelectorAll("[data-pi]").forEach((el: any) => el.addEventListener("mousedown", (ev: any) => { ev.preventDefault(); choose(Number(el.getAttribute("data-pi"))); }));
  };
  const update = () => {
    const q = input.value;
    const mine = ++seq;
    if (onlySigns(q)) {
      items = [];
      box.classList.remove("ps-stale");
      box.innerHTML = `<p class="ps-note" role="status">${ONLY_SIGNS}</p>`;
      box.hidden = false;
      return;
    }
    items = pageResults(q, datasets, groups, Boolean(opts.storiesPage), location.origin, land, genera);
    const river = items.some((i) => i.group === "basins" && fold(i.label) === fold(q)); // "Mekong at Pakse" is a place on a river, not a group of fishes in a place
    if (filtered.q === q && filtered.found && river) filtered.found = null;
    if (filtered.q === q && filtered.found) {
      items = inOrder([...filtered.found.items, ...items]);
    }
    const kept = picked ? items.findIndex((i) => `${i.group} ${i.label}` === picked) : -1; // the row the arrow keys chose stays chosen
    if (kept >= 0) active = kept;
    else if (active >= items.length || active < 0) active = items.length ? 0 : -1;
    if (off.q === q.trim() && off.name) items = items.filter((i) => !i.guess); // a chance likeness is no answer for a fish known by name
    // 2027-01-02: while the list of maps itself is on its way nothing is known yet either: the box said "Nothing here is called ..." for a moment
    const want = q.trim().length >= 3 && (!groups || !land) && !failed;
    if (want) items = withoutMentions(items);
    render(want);
    if (datasets.length && (want || (silent && !loading && again && q.trim().length >= 3))) read(); // arrived() looks again
    again = false;
    if (want) return;
    if (groups && filtered.q !== q && looking !== q && mayBeFiltered(q, inWords)) {
      looking = q;
      render(false);
      setTimeout(() => {
        if (input.value !== q) return;
        void findFiltered(q, { datasets, indexes: groups!, places, country: inWords, search: searchTaxa,
          rivers: (place, dataset) => (dataset ? [] : [{ id: "", label: `rivers called “${place}”`, detail: "look it up on the river page", url: `/river?find=${encodeURIComponent(place)}` }]) }).catch(() => null).then((found) => {
          if (input.value !== q) return;
          looking = "";
          filtered = { q, found };
          active = -1;
          update();
          if (enterFor === q && items.length && !items[0].guess) choose(active);
          enterFor = "";
        });
      }, 180);
    } else if (looking && looking !== q) looking = "";
    if (!want && groups && !looking && q.trim().length >= 3) lookOff(q.trim(), mine);
  };
  // 2027-01-02: each part is used as it comes; one that is late or fails holds back no other
  const arrived = () => {
    if (!input.value.trim() || document.activeElement !== input && box.hidden) return;
    update();
    if (enterFor === input.value && groups && land && !partial && !looking) { if (items.length && !items[0].guess) choose(active); enterFor = ""; }
  };
  let reading = false;
  const read = () => {
    if (reading) return;
    reading = true;
    void Promise.allSettled([loadSpecies().then(arrived), loadLand().then(arrived), genusNames().then((n) => { genera = n; })]).then(() => { reading = false; arrived(); });
  };
  const choose = (n: number) => {
    const it = items[n];
    if (!it || box.classList.contains("ps-stale")) return; // a row of the line before this one
    close();
    input.blur();
    const a = it.act || {};
    if (a.type === "story") {
      // 2026-12-25: a story on this page opens (stories.ts listens for the address); one on the other page is there
      if (document.getElementById(String(a.id))) location.hash = String(a.id);
      else location.assign(`${storyPage(String(a.id))}#${encodeURIComponent(String(a.id))}`);
      return;
    }
    const url = safeUrl(String(a.url || ""), location.origin);
    if (url) location.assign(url);
  };
  const typed = afterDrawing();
  input.addEventListener("input", () => { loadMaps(); picked = enterFor = ""; again = true; box.classList.add("ps-stale"); typed.ask(update); });
  input.addEventListener("keydown", (ev: any) => {
    if (ev.key === "Enter") typed.now(); // pressed before the last letter was looked up
    const n = items.length;
    if (ev.key === "ArrowDown" && n) { active = (active + 1) % n; picked = `${items[active].group} ${items[active].label}`; render(false); ev.preventDefault(); }
    else if (ev.key === "ArrowUp" && n) { active = (active - 1 + n) % n; picked = `${items[active].group} ${items[active].label}`; render(false); ev.preventDefault(); }
    else if (ev.key === "Enter" && active >= 0) { choose(active); ev.preventDefault(); }
    else if (ev.key === "Enter" && input.value.trim().length >= 3 && (!groups || !land || looking === input.value)) { enterFor = input.value; ev.preventDefault(); }
    else if (ev.key === "Escape") { close(); input.blur(); }
  });
  input.addEventListener("focus", () => { loadMaps(); if (input.value.trim()) update(); });
  input.addEventListener("blur", () => setTimeout(close, 150));
  onLeaving(() => { seq++; input.value = ""; picked = enterFor = ""; close(); });
  document.addEventListener("keydown", (ev: any) => {
    if (ev.key !== "/" || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const t: any = ev.target;
    if (t && (t.isContentEditable || /^(input|textarea|select)$/i.test(String(t.tagName || "")))) return;
    ev.preventDefault();
    input.focus();
  });
}
