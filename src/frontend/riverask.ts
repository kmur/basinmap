// 2026-12-24: "What lives in your river?": one search box, the visitor's own place, and a few rivers to start with. On
// the front of the site (app.ts) and on the river page when it is opened without a river (river.ts).
import { basinItems, nameOfBasin, namesRiver, nearNames, riverWords, stemOf, type BasinNames } from "./basinnames.ts";
import { ONLY_SIGNS, onlySigns, afterDrawing, fold, type GsItem } from "./globalsearch.ts";
import { lakePageHits } from "./lakenames.ts"; // 2027-01-01
import { bearsRiver, fishWord, riverAtTown, riversThere } from "./searchhelp.ts";
import { SCOPE_TEXT } from "./specieslink.ts";
import type { Found } from "./groupplace.ts"; // the type alone: this file is in the page's first few

export interface AskOptions {
  names: () => Promise<BasinNames | null>; // loaded at the first key press
  towns?: () => Promise<any>; // river-towns.json: the basin of each larger town
  rivers?: () => Promise<any>; // whole-rivers.json: rivers with a page for all their basins together
  lakes?: () => Promise<any>; // lakes.json
  open: (hit: AskHit) => void;
  onMap?: (hit: AskHit) => void; // the second way into a river: its place on the map
  nearMe?: () => void;
  country: (code: string) => string;
  filtered?: (q: string) => Promise<Found | null>; // 2026-12-25: "cichlids in Mexico" (groupplace.ts): maps, before the rivers
  line?: (q: string) => { said: boolean } | null; // is it such a line? (groupplace.ts mayBeFiltered)
  openMap?: (act: any) => void;
  taxa?: (q: string) => Promise<AskHit[]>; // 2026-12-26: countries, and the species, genera and families of every map (asktaxa.ts)
  split?: (q: string) => { river: string; code: string } | null; // 2027-01-02: "Guadalupe River Texas" (groupplace.ts riverAndWhere)
  about?: (q: string) => string; // 2026-12-26: "L46", when no map has the fish of that number (fishcodes.ts)
}

/** Well recorded rivers of five continents. */
export const EXAMPLE_RIVERS: { id: string; name: string; why: string; whole?: boolean; first?: boolean }[] = [
  { id: "7060041400", name: "Potomac", why: "Washington's river: darters, sunfishes and the northern snakehead", whole: true },
  { id: "7060610850", name: "Tennessee", why: "One of the richest temperate rivers for fishes and mussels", whole: true },
  { id: "2060053790", name: "Thames", why: "London's river" },
  { id: "2060023010", name: "Rhine", why: "Among the best recorded rivers anywhere", whole: true },
  { id: "6060218070", name: "Rio Negro", why: "Tetras, cichlids and catfishes of the Amazon's black water", first: true },
  { id: "1061251800", name: "Congo", why: "The rapids below Kinshasa" },
  { id: "4061100360", name: "Mekong", why: "Catfishes, carps and loaches" },
  { id: "5060603240", name: "Murray", why: "Native perches and introduced trout" },
];

const esc = (s: any) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" } as any)[c]);

/** `front`: on the opening page, where the box answers for the whole site and the lead stands above (front.ts). */
export function askHtml(heading = "h1", nearMe = true, front = false): string {
  return `<${heading} class="ask-q" id="ask-q">What lives in your river?</${heading}>
    <p class="ask-lead">${front ? "Type a river, a lake or a town to see what lives there. Or a fish, a country, or a line such as “cichlids in Mexico”."
      : "Type a river, a lake or a town to see its fishes, crayfish and mussels: what is native, what people brought in, and how that changed through time. Or ask for a map, such as “cichlids in Mexico”."}</p>
    <div class="ask-box" role="search"><input id="ask-input" type="search" autocomplete="off" spellcheck="false" placeholder="${front ? "Rio Negro, cardinal tetra, Kenya…" : "Danube, Potomac, Rio Negro…"}" aria-labelledby="ask-q" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="ask-list" />
      ${nearMe ? `<button type="button" id="ask-near" class="ask-near" title="Your browser asks first; basinmap.org does not store your location">Use my location</button>` : ""}</div>
    <div id="ask-list" class="ask-list" role="listbox" aria-label="Rivers, species and places" hidden></div>
    <p class="ask-note" id="ask-note" role="status"></p>
    <div class="ask-examples"><span>Or start with</span> ${EXAMPLE_RIVERS.map((r) => `<button type="button" class="life-chip" data-ask-id="${esc(r.id)}"${r.whole ? ` data-whole="1"` : ""} title="${esc(r.why)}">${esc(r.name)}</button>`).join("")}</div>`;
}

export interface AskHit { id: string; label: string; detail: string; whole?: boolean; lake?: string; act?: any; sure?: boolean; small?: string; page?: string } // page: a lake with a page of its own; sure: a species or group named as typed; act: a map, not a river

/** The river page of a hit. */
export const pageOfHit = (h: AskHit) => h.page || `/river?basin=${encodeURIComponent(h.id)}${h.whole ? "&whole=1" : ""}${h.lake ? `&lake=${encodeURIComponent(h.lake)}` : ""}${h.small ? `&small=${encodeURIComponent(h.small)}` : ""}`;

type Lake = [string[], ...[number, string, string][]]; // lakes.json (data-pipeline/lakes.py): names, then [basin, town, country] of each shore
const lakesOf = (doc: any): Lake[] => (doc && doc.schema === "basinmap-lakes/1" ? doc.lakes : []);

/** A lake, which the basins divide among the rivers that enter it: a page for each shore, by its town. `asked`: with the
 *  word lake ("Lac Léman", "Victoria lake"); without it Victoria is first of all a town. */
export function lakeHits(q: string, lakes: any, country: (cc: string) => string = (c) => c): { asked: boolean; hits: AskHit[] } {
  const bare = (t: string) => fold(t).replace(/^(lake|lac|lago di|lago de|lago|laguna|lough|loch) (of |the )?/, "").replace(/ (lake|see|reservoir|sea)$/, "").trim();
  const want = bare(q);
  const lake = want.length < 3 ? undefined : lakesOf(lakes).find((l) => l[0].some((n) => bare(n) === want));
  return { asked: want !== fold(q.trim()), hits: !lake ? [] : (lake.slice(1) as [number, string, string][]).map(([id, town, cc]) => ({ id: String(id), lake: lake[0][0],
    label: town ? `${lake[0][0]} at ${town}` : lake[0][0], detail: town ? `The shore and the streams around ${town}, ${country(cc)}` : "The lake and the streams that enter it" })) };
}

/** 2027-01-01: the page of a lake before its shores; after a country or town of that name unless the word lake is typed too. */
export function withLakePages(q: string, hits: AskHit[]): AskHit[] {
  const pages = lakePageHits(q).slice(0, 2).map((l) => ({ id: "", label: l.label, detail: l.detail, page: l.url, asked: l.asked }));
  const first = pages.some((l) => l.asked) || !hits.length || !fold(hits[0].label).startsWith(fold(q.trim()));
  const rows: AskHit[] = pages.map(({ asked: _asked, ...h }) => h);
  return first ? [...rows, ...hits] : [hits[0], ...rows, ...hits.slice(1)];
}

/** The lakes a basin has a shore on, with its town there. */
export const lakesAt = (lakes: any, id: string): { name: string; town: string }[] => lakesOf(lakes).flatMap((l) => (l.slice(1) as [number, string, string][]).filter((r) => String(r[0]) === id).map((r) => ({ name: l[0][0], town: r[1] })));

/** Great rivers as one basin (level 3), for search. */
export function wholeBasins(names: BasinNames | null, q: string, country: (cc: string) => string, limit = 2): any[] {
  const begins = (name: string) => `${fold(name)} `.startsWith(`${fold(q.trim())} `); // "Rhine and Meuse, with nearby coast" for the Rhine
  const one = (id: string) => { const b = names?.world.get(id); return b ? namesRiver(b) : true; };
  return basinItems(names, q, "03", limit, country).filter((h) => one(String(h.act.id)) || begins(h.label))
    .map((h) => ({ ...h, label: one(String(h.act.id)) ? `${h.label}: the whole basin` : `${h.label}: all together`, detail: String(h.detail).split(" · ")[0] })); // it is in many countries
}

/** Towns of that name, the largest first, and towns that begin like it; each opens the basin it stands in. */
export function townHits(names: BasinNames | null, q: string, towns: any, country: (cc: string) => string): Record<"exact" | "begin", { id: string; label: string; detail: string }[]> {
  const out: Record<"exact" | "begin", { id: string; label: string; detail: string }[]> = { exact: [], begin: [] };
  const want = fold(q.trim());
  if (!towns || towns.schema !== "basinmap-river-towns/1" || want.length < 3) return out;
  for (const [name, others, cc, basin, people] of towns.towns as [string, string, string, number, number][]) {
    const own = fold(name);
    const same = own === want || (others && others.split("|").some((o) => fold(o) === want));
    const kind = same ? "exact" : own.startsWith(want) ? "begin" : "";
    if (!kind || out[kind].length >= 3) continue;
    const id = String(basin);
    const river = names ? nameOfBasin(names, { hybas_id: id, pfaf_id: names.world.get(id)?.pfaf || "" }) : null;
    void people;
    out[kind].push({ id, label: own === want || !same ? name : `${name} (${q.trim()})`, detail: [river ? `River basin: ${river.name}` : "", country(cc)].filter(Boolean).join(" · ") });
    if (out.exact.length >= 3 && out.begin.length >= 3) break;
  }
  return out;
}

/** Rivers of that very name with all their basins together, the largest first. */
export function riverHits(q: string, rivers: any): AskHit[] {
  const want = fold(q.trim().replace(/^(river|rio|río) /i, "").replace(/ river$/i, ""));
  if (!want || !rivers || rivers.schema !== "basinmap-whole-rivers/1") return [];
  return (rivers.rivers as [string, number, number, number, string][]).filter((r) => fold(r[0]) === want).slice(0, 2)
    .map(([name, id, n, , context]) => ({ id: String(id), whole: true, label: `${name}: the whole river`, detail: [context, `${n} basins together`].filter(Boolean).join(" · ") }));
}

const WHOLE = /: (the whole (basin|river)|all together)$/;

/** Does a river or great basin bear the name typed? "Mississippi and Missouri: the whole basin" bears both. */
export function bearsName(label: string, q: string): boolean {
  const want = riverWords(q);
  const name = String(label).replace(WHOLE, "");
  return want.includes(fold(name)) || (WHOLE.test(label) && !/[:,]/.test(name) && name.split(" and ").some((part) => want.includes(fold(part))));
}

/** 2026-12-28: the great river of the very name typed, for the site's search boxes: its large basin, or else the river with all
 *  its basins together. `onMap`: a large basin opens on the map; without it, on its river page. Marked to stand first. */
export function namedRivers(names: BasinNames | null, q: string, country: (cc: string) => string, all: any, onMap: boolean): GsItem[] {
  const whole = wholeBasins(names, q, country).filter((h) => bearsName(h.label, q));
  const exact = whole.filter((h) => riverWords(q).includes(fold(String(h.label).replace(WHOLE, ""))));
  // 2026-12-31: for "Parana" the small Paranã stood before the Paraná: one that differs from the great river's name only by its accents steps back
  const great = whole.flatMap((h) => String(h.label).replace(WHOLE, "").split(" and ")), other = (h: AskHit) => { const n = h.label.replace(WHOLE, ""); return great.some((g) => fold(g) === fold(n) && g.toLowerCase() !== n.toLowerCase()); };
  const river = exact.length ? [] : riverWords(q).map((w) => riverHits(w, all).filter((h) => !other(h))).find((h) => h.length) || [];
  const page = (h: AskHit): GsItem => ({ group: "basins", label: h.label, detail: h.detail, act: { type: "url", url: pageOfHit(h) } });
  const found: GsItem[] = river.length ? river.map(page)
    : (exact.length ? exact : whole).slice(0, 1).map((h) => (onMap ? h : page({ id: String(h.act.id), label: h.label, detail: h.detail })));
  return found.map((h) => ({ ...h, best: 1 }));
}

/** Rivers for what was typed: a great river as a whole first, then its parts. */
export function askHits(names: BasinNames | null, q: string, country: (cc: string) => string, towns: any = null, all: any = null, lakes: any = null): AskHit[] {
  const whole: AskHit[] = wholeBasins(names, q, country).map((h) => ({ id: String(h.act.id), label: h.label, detail: h.detail }));
  const rivers = [...whole, ...basinItems(names, q, "06", 8, country).map((h) => {
    // a US basin under its watershed's name, found by its river: "Mississippi at Natchez (Buffalo and Bayou Cocodrie)"
    const [river, ...rest] = String(h.detail).split(" · ");
    const byRiver = names?.huc.has(String(h.act.id)) && rest.length && fold(river).includes(fold(q.trim())) && !fold(h.label).includes(fold(q.trim()));
    return { id: String(h.act.id), label: byRiver ? `${river} (${h.label})` : h.label, detail: byRiver ? rest.join(" · ") : h.detail, ...(h.small ? { small: h.small } : {}) };
  })];
  const { exact, begin } = townHits(names, q, towns, country);
  // a river of that very name first, then the town, then what only resembles it: "Lyon" is not Lyons in Australia
  const named = (h: { id: string; label: string }) => fold(stemOf(String(h.label).replace(/^(Lower|Middle|Upper) /, "").replace(/: the whole basin$/, "")).replace(/(, part |, \d+ km | (at|near|between|below|above) ).*$/, "")) === fold(q.trim());
  // "Murray and Darling: the whole basin" before the Murray's parts; a stretch of coast after the river's own basins
  // a region named for its great rivers ("Atlantic Iberia: Tagus, Douro ...") after a river that bears the name itself
  const region = (h: { label: string }) => /: .*: the whole basin$/.test(h.label) && !fold(h.label).includes(fold(q.trim()));
  const wide = (h: { label: string }) => fold(h.label).startsWith(`${fold(q.trim())} and `) ? (h.label.endsWith("whole basin") ? 0 : 2) : 1;
  const small = rivers.filter((h) => h.small && named(h)); // after the town of that name: Vienna is no creek
  const first = rivers.filter((h) => !h.small && (named(h) || wide(h) !== 1)).sort((a, b) => wide(a) - wide(b));
  if (first.length > 4 && wide(first[first.length - 1]) === 2) first.splice(3, 0, first.pop()!);
  const lake = lakeHits(q, lakes, country);
  const seen = new Set<string>(lake.asked ? lake.hits.map((h) => `/river?basin=${h.id}`) : []); // the same shore, found by its basin's name
  const together = first.some((h) => h.label.endsWith(": the whole basin")) ? [] : riverHits(q, all);
  // 2026-12-26: "Rio Negro" is first of all the Amazon's, not the Argentine river that bears just that name
  const same = names ? EXAMPLE_RIVERS.find((r) => fold(r.name) === fold(q.trim())) : undefined, example = same && (same.first || (!whole.length && !together.length)) ? same : undefined;
  const known: AskHit[] = example && basinItems(names, q, "06", 1, country).length ? [{ id: example.id, label: example.name, detail: example.why }] : [];
  return [...(lake.asked ? lake.hits : []), ...known, ...together, ...first, ...exact, ...lake.hits, ...small, ...rivers.filter((h) => !first.includes(h) && !small.includes(h)).sort((a, b) => Number(region(a)) - Number(region(b))), ...begin].filter((h: AskHit) => { const k = pageOfHit(h); return !seen.has(k) && Boolean(seen.add(k)); }).slice(0, 10);
}

export function bindAsk(root: any, o: AskOptions): void {
  const input: any = root.querySelector("#ask-input");
  const list: any = root.querySelector("#ask-list");
  const note: any = root.querySelector("#ask-note");
  let hits: AskHit[] = [];
  let at = 0;
  let seq = 0;
  let picked = ""; // the row chosen with the arrow keys stays chosen when more answers come
  const first = () => Math.max(0, picked ? hits.findIndex((h) => h.label === picked) : 0);
  let hitsFor = ""; // the line that the list answers
  const draw = () => {
    list.hidden = !hits.length;
    input.setAttribute("aria-expanded", String(Boolean(hits.length)));
    if (hits.length) input.setAttribute("aria-activedescendant", `ask-o${at}`);
    else input.removeAttribute("aria-activedescendant");
    list.innerHTML = hits.map((h, i) => `<div role="option" id="ask-o${i}" class="ask-hit${i === at ? " on" : ""}" aria-selected="${i === at}" data-i="${i}"><div class="ask-what"><strong>${esc(h.label)}</strong><span>${esc(h.detail)}</span></div>${o.onMap && !h.act && !h.whole && !h.lake && !h.page ? `<button type="button" tabindex="-1" class="link-btn ask-to-map" data-map="${i}" title="Its place on the map">On the map</button>` : ""}</div>`).join("");
  };
  const search = async () => {
    const mine = ++seq;
    const q = String(input.value || "").trim();
    if (onlySigns(q) || (q.length < 3 && !/^(ob|po|об|обь)$/i.test(q))) { hits = []; note.textContent = onlySigns(q) ? ONLY_SIGNS : ""; draw(); return; }
    const slow = setTimeout(() => { if (mine === seq) note.textContent = "Loading the river names…"; }, 250);
    const [names, towns, rivers, lakes] = await Promise.all([o.names().catch(() => null), o.towns ? o.towns().catch(() => null) : null, o.rivers ? o.rivers().catch(() => null) : null, o.lakes ? o.lakes().catch(() => null) : null]);
    clearTimeout(slow);
    if (mine !== seq) return;
    hitsFor = q;
    hits = askHits(names, q, o.country, towns, rivers, lakes);
    let asMaps: AskHit[] = []; // "panama tetra": a fish first, then the tetras of Panama
    const atTown = riverAtTown(names, q, o.country).map((h): AskHit => ({ id: String(h.act.id), label: h.label, detail: h.detail })); // 2026-12-31: "Mekong at Pakse" is no Mekongina
    const there = o.split ? riversThere(names, o.split(q), o.country).map((h): AskHit => ({ id: String(h.act.id), label: h.label, detail: h.detail })) : [];
    atTown.push(...there.filter((t) => !atTown.some((a) => a.id === t.id)));
    if (atTown.length) hits = [...atTown, ...hits.filter((h) => !atTown.some((t) => t.id === h.id))];
    hits = withLakePages(q, hits);
    const line = o.filtered && o.line && !atTown.length ? o.line(q) : null;
    if (line) { // counted map by map: a second or two the first time
      if (line.said) { hits = []; draw(); }
      note.textContent = "Counting the records there…";
      const found = await o.filtered!(q).catch(() => null);
      if (mine !== seq) return;
      const maps: AskHit[] = (found?.items || []).map((i) => ({ id: "", label: i.label, detail: i.detail, act: i.act }));
      if (line.said || !o.taxa) hits = line.said ? maps : [...hits.slice(0, 5), ...maps];
      else asMaps = maps;
      if ((line.said || !o.taxa) && (hits.length || found?.note)) { at = first(); note.textContent = hits.length ? "" : found!.note; draw(); if (waiting === q && hits.length) go(hits[0]); waiting = ""; return; }
    }
    let looked = false;
    if (o.taxa && !line?.said && !atTown.length) { // 2026-12-26: a fish typed here was "no river"; the rivers show while the maps are read
      const rivers_ = hits;
      if (hits.length) { at = first(); draw(); }
      note.textContent = "Looking for species of that name…";
      const taxa = await o.taxa(q).catch(() => null);
      if (mine !== seq) return;
      looked = Boolean(taxa);
      const fish = fishWord(q, (taxa || []).filter((h) => h.detail.startsWith("Everyday name")).map((h) => h.label)); // "sturgeon" is a fish first, "Suwannee" a river
      const exact = (h: AskHit) => Boolean(h.page) || bearsName(h.label, q) || (!fish && bearsRiver(h, q));
      const sure = (taxa || []).filter((h) => h.sure), rest = (taxa || []).filter((h) => !h.sure);
      hits = [...rivers_.filter(exact), ...sure, ...asMaps, ...rivers_.filter((h) => !exact(h)), ...(rivers_.length || asMaps.length ? [] : rest)].slice(0, 12);
    }
    const about = hits.length ? "" : o.about?.(q) || "";
    const near = hits.length || line?.said || about ? "" : nearNames(names, q, 1)[0] || ""; // "colombia river"
    if (near) hits = askHits(names, near, o.country, towns, rivers, lakes);
    at = first();
    note.textContent = !names ? "The river names could not be loaded. Check your connection and try again."
      : near ? `Nothing is called “${q}”. Showing ${near}.` : hits.length ? "" : about ? about : looked ? `No river, lake, town, country or species called “${q}” found. For a river, try the larger one it flows into, or the nearest larger town. ${SCOPE_TEXT}` : `No river called “${q}” found. Try the larger river it flows into, or the nearest larger town. For a lake, try a town on its shore.`;
    draw();
    if (waiting === q && hits.length) go(hits[0]);
    waiting = "";
  };
  const go = (h: AskHit) => { if (h.act) o.openMap?.(h.act); else o.open(h); };
  let waiting = ""; // Enter pressed while the records were being counted
  const typed = afterDrawing();
  input.addEventListener("input", () => { waiting = picked = ""; seq++; typed.ask(() => { void search(); }); });
  input.addEventListener("keydown", (e: any) => {
    if (e.key === "Enter") { // pressed before the last letter was looked up: the answer opens when it is there
      typed.now();
      if (hitsFor !== String(input.value || "").trim()) { e.preventDefault(); waiting = String(input.value || "").trim(); return; }
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { if (!hits.length) return; e.preventDefault(); at = (at + (e.key === "ArrowDown" ? 1 : hits.length - 1)) % hits.length; picked = hits[at].label; draw(); }
    else if (e.key === "Enter" && hits[at]) { e.preventDefault(); go(hits[at]); }
    else if (e.key === "Enter") waiting = String(input.value || "").trim();
    else if (e.key === "Escape" && hits.length) { e.stopPropagation(); hits = []; draw(); }
  });
  list.addEventListener("mousedown", (e: any) => { const map = e.target.closest("[data-map]"); if (map && o.onMap) { e.preventDefault(); o.onMap(hits[Number(map.dataset.map)]); return; } const el = e.target.closest("[data-i]"); if (el) { e.preventDefault(); go(hits[Number(el.dataset.i)]); } });
  root.querySelectorAll("[data-ask-id]").forEach((b: any) => b.addEventListener("click", () => o.open({ id: String(b.dataset.askId), label: "", detail: "", whole: b.dataset.whole === "1" })));
  root.querySelector("#ask-near")?.addEventListener("click", () => o.nearMe?.());
}
