// 2026-12-26: one species read for a page without a map: its row in its map, every river basin judged (native, introduced,
// uncertain), and the ranges of climate and land on the basins that count. Taken out of habitat.ts for /compare. Also the
// box that finds a species by name on every map, and polite questions to GBIF.
import { nameCase } from "./namecase.ts";
import { homeMapOf } from "./specieslink.ts";
import { askTaxa } from "./asktaxa.ts";
import { nameOfBasin, parseBasinNames, type BasinNames } from "./basinnames.ts";
import { buildTaxonEntries, searchTaxa } from "./explore.ts";
import { afterDrawing } from "./globalsearch.ts";
import { dataAt, lite, names, nativity } from "./pagedata.ts";
import { profileRows, type ProfileRow } from "./profile.ts";
import { basinsOfSet, defaultSet, judgeBasins, profileFrom, type BasinUse, type ProfileSet } from "./profilesets.ts";
import { envValue, METRICS } from "./report.ts";
import { guessedPlaces, mapsWithout, rowsWithout } from "./guessedplaces.ts";
import { readJson, readSpeciesBasins } from "./riverdata.ts";
import { LIFE_SKIP } from "./riverlife.ts";
import { sensitiveInfo } from "./sensitive.ts";

const esc = (s: any) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" } as any)[c]);

let regionNames: any = null;
export function countryName(code: string): string {
  try { return (regionNames ??= new Intl.DisplayNames(["en"], { type: "region" })).of(code) || code; } catch (_err) { return code; }
}

// --- finding a species --------------------------------------------------------------------------------------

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

/** The box `<id>-q` with its list `<id>-list` and its note `<id>-note`; `pick` gets the map and the key of the species chosen. */
export function bindSpeciesSearch(id: string, pick: (dataset: string, key: string) => void): void {
  const el = (part: string): any => document.getElementById(`${id}-${part}`);
  const input = el("q"), list = el("list"), note = el("note");
  let hits: { label: string; detail: string; dataset: string; key: string }[] = [], at = 0, seq = 0, waiting = false;
  const draw = () => {
    list.hidden = !hits.length;
    input.setAttribute("aria-expanded", String(hits.length > 0));
    if (hits.length) input.setAttribute("aria-activedescendant", `${id}-o${at}`); else input.removeAttribute("aria-activedescendant");
    list.innerHTML = hits.map((h, i) => `<div role="option" id="${id}-o${i}" class="ask-hit${i === at ? " on" : ""}" aria-selected="${i === at}" data-i="${i}"><div class="ask-what"><strong>${esc(h.label)}</strong><span>${esc(h.detail)}</span></div></div>`).join("");
  };
  const go = (i: number) => { const h = hits[i]; if (!h) return; seq++; hits = []; draw(); pick(h.dataset, h.key); };
  const look = async () => {
    const mine = ++seq, q = String(input.value).trim();
    if (q.length < 3) { hits = []; note.textContent = ""; draw(); return; }
    note.textContent = "Reading the names…";
    const all = await indexes().catch(() => null);
    if (mine !== seq) return;
    // its address on the map names the species; a genus or a country has none
    hits = !all ? [] : askTaxa(q, { indexes: all, search: searchTaxa, country: (c: string) => c } as any, 14).map((h) => {
      const p = new URLSearchParams(String(h.act?.url || "").split("?")[1] || "");
      return { label: h.label, detail: h.detail, dataset: p.get("dataset") || "default", key: p.get("species") || "" };
    }).filter((h) => h.key).slice(0, 8);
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

/** A species' key and its map, as an address may name them. */
export const goodKey = (key: string) => /^[A-Za-z0-9]{1,20}$/.test(key);
export const goodMap = (id: string) => /^[a-z0-9-]{1,60}$/.test(id);

let mapsOfSpecies: Promise<any> | null = null;
/** species-maps.json: which maps have each species. */
const speciesIndex = () => (mapsOfSpecies ??= dataAt().then(async (at) => mapsWithout(await readJson(at("/releases/species-maps.json"), 25000), await guessedPlaces())).catch(() => { mapsOfSpecies = null; return null; }));

/** 2026-12-31: the map of a species that a link names by its key alone; the killifish map when the list cannot be read. "" when no map has it. */
export async function mapOfKey(key: string): Promise<string> {
  const index = await speciesIndex();
  return index?.species ? homeMapOf(index, key) : "default";
}

/** What a species that no map has is called: from the index, else from the list of all fishes; its key when neither knows it. */
export async function nameOfKey(key: string): Promise<string> {
  const known = (await speciesIndex())?.species?.[key]?.[0] || (await readJson("/fish-names.json", 25000).catch(() => null))?.species?.[key]?.[0];
  return known ? String(known) : key;
}

// --- the species ------------------------------------------------------------------------------------------

export interface Home {
  dataset: string; key: string; keyType: string; row: any; common: string; sensitive: boolean; manifest: any;
  uses: BasinUse[]; used: BasinUse[]; set: ProfileSet; env: Map<string, any[]>; columns: string[]; rows: ProfileRow[]; n: number; months: any; names: BasinNames;
}

/** Map files are known by their place: only the first map stands at the root. */
const manifestOf = (dataset: string) => (dataset === "default" ? "/releases/manifest.json" : `/releases/datasets/${encodeURIComponent(dataset)}/manifest.json`);
const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** The same species on another choice of its basins. */
export function withSet(h: Home, set: ProfileSet): Home {
  const used = basinsOfSet(h.uses, set), p = profileFrom(used, h.env, h.columns);
  const defs = METRICS.filter((m) => m.envKey && !m.classField && (m.kind === "value" || m.kind === "bands")).map((m) => ({ key: m.envKey, label: m.label, unit: m.unit }));
  return { ...h, set, used, rows: profileRows({ species: { [h.key]: p } }, h.key, defs, (k: string, v: any) => envValue(null, k, v)), n: p.n, months: p.m || null };
}

/** null: no such species on that map. */
export async function readHome(dataset: string, key: string): Promise<Home | null> {
  const at = await dataAt(), man = await readJson(at(manifestOf(dataset))), l = man?.layers;
  if (!l?.species_index || !l.species_basins) return null;
  const [index, doc, sensitive, small] = await Promise.all([readJson(at(l.species_index), 25000), readSpeciesBasins(at(l.species_basins.path), dataset, String(man.current_version), 25000), l.sensitive ? readJson(at(l.sensitive.path)) : null, lite()]);
  const row = rowsWithout((index?.species || []).filter((s: any) => String(s.key) === key), dataset, String(man.current_version), await guessedPlaces())[0];
  if (!row) return null;
  const mine: any[] = doc?.species?.[key] || [];
  const regions = [...new Set(mine.map((r) => String(r[0])[0]))].filter((r) => /^[1-9]$/.test(r));
  const [envs, lists, known] = await Promise.all([Promise.all(regions.map((r) => readJson(`/basin-env-${r}.json`, 20000).catch(() => null))), Promise.all(regions.map((r) => nativity(r).catch(() => null))),
    Promise.all(regions.map((r) => names(r).catch(() => parseBasinNames(null))))]);
  const env = new Map<string, any[]>(mine.map((r) => [String(r[0]), envs[regions.indexOf(String(r[0])[0])]?.basins?.[String(r[0])]] as [string, any[]]).filter(([, v]) => v));
  const uses = judgeBasins({ key, name: String(row.name), family: String(row.family || ""), map: dataset, bbox: row.bbox }, mine, doc?.basin_info || {}, env, small, Object.fromEntries(regions.map((r, i) => [r, lists[i]])))
    .sort((a, b) => b.records - a.records);
  const all = parseBasinNames(null);
  for (const n of known) for (const part of ["byId", "byPfaf", "huc", "world", "worldByPfaf"] as const) n[part].forEach((v: any, k: string) => (all[part] as Map<string, any>).set(k, v));
  const said = small?.species?.[key]?.[0] || nameCase((row.vernacular || [])[0] || "");
  return withSet({ dataset, key, keyType: String(index.key_type || ""), row, common: said ? upper(String(said)) : "", sensitive: Boolean(sensitiveInfo(sensitive, key)), manifest: man, uses, used: [], set: "all", env,
    columns: envs.find(Boolean)?.columns || [], rows: [], n: 0, months: null, names: all }, defaultSet(uses));
}

export const basinName = (h: Home, id: string): { name: string; context: string } => nameOfBasin(h.names, { hybas_id: id, pfaf_id: h.env.get(id)?.[0] || h.names.world.get(id)?.pfaf || "" }) || { name: `River basin ${id}`, context: "" };

const asked: Record<string, Promise<any> | undefined> = {};
const queue: (() => void)[] = [];
let running = 0;
/** GBIF turns callers away for a moment when they ask much at once: two questions at a time, and a refused one is asked
 *  again a little later, three times. */
export const gbif = (url: string): Promise<any> => (asked[url] ??= (async () => {
  if (running >= 2) await new Promise<void>((go) => queue.push(go));
  running++;
  try {
    for (let go = 0; ; go++) {
      try { return await readJson(url, 20000); } catch (e) { if (go === 3) { asked[url] = undefined; throw e; } await new Promise((r) => setTimeout(r, 2000 * (go + 1))); }
    }
  } finally { running--; queue.shift()?.(); }
})());
