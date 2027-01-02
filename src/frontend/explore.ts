// Stage 9: basemaps, dataset selector, family/genus/species/synonym search and the lettered species key.
// Pure helpers only (no DOM, no window access at import) so they can be unit-tested; app.ts does the DOM wiring.

import { counted } from "./count.ts"; // 2027-01-02
import { outside } from "./outside.ts";
import { catalogOfFishesUrl, colUrl, fishbaseUrl, gbifBackboneUrl, gbifTaxonUrl, iucnSearchUrl, pairOf, molluscaLinks } from "./taxonlinks.ts";
import { fillFamilies } from "./genusfamilies.ts";
import { codeHits, readCode } from "./fishcodes.ts";
import { TRADE_NAMES } from "./tradenames.ts";
import { MISPLACED_NAMES, USUAL_NAMES } from "./usualnames.ts";
import { nameCase, properNames } from "./namecase.ts";

export interface Basemap {
  id: string;
  label: string;
  tiles: string[];
  tileSize: number;
  maxzoom: number;
  attribution: string;
}

/** Raster basemaps. Kept in one table so URLs can change without touching map code (OSMF tile policy). */
export const BASEMAPS: Basemap[] = [
  {
    id: "terrain",
    label: "Terrain (light)",
    tiles: ["https://tiles.maps.eox.at/wmts/1.0.0/terrain-light_3857/default/g/{z}/{y}/{x}.jpg"],
    tileSize: 256,
    maxzoom: 16,
    attribution:
      'Terrain Light (Data &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors and others, Rendering &copy; <a href="https://maps.eox.at">EOX</a>)', // 2026-12-18: EOX's wording, in parentheses (braces read as a template slip)
  },
  {
    id: "streets",
    label: "Streets (OpenStreetMap)",
    tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
    tileSize: 256,
    maxzoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  },
  {
    id: "satellite",
    label: "Satellite (Sentinel-2 cloudless 2016)",
    tiles: ["https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg"],
    tileSize: 256,
    maxzoom: 15,
    attribution:
      '<a href="https://s2maps.eu">Sentinel-2 cloudless - https://s2maps.eu</a> by <a href="https://eox.at">EOX IT Services GmbH</a> (Contains modified Copernicus Sentinel data 2016 &amp; 2017), CC BY 4.0',
  },
];
export const DEFAULT_BASEMAP = "terrain";
// 2026-12-25: our own copy (fonts/, scripts/build_dist.py): it was read from MapLibre's demo server, and with that server away
// the dots went too, since a layer of text holds back its tile. MapLibre asks for {fontstack} in the address; there is one font.
export const GLYPHS_URL = `${typeof location === "undefined" ? "" : location.origin}/vendor/open-sans-semibold/{range}.pbf?font={fontstack}`;
export const LETTER_FONT = ["Open Sans Semibold"];

/** Okabe-Ito + Tableau-style palette: 13 colours distinguishable on light basemaps; letters disambiguate repeats. */
export const KEY_PALETTE = [
  "#d55e00", "#0072b2", "#009e73", "#cc79a7", "#e69f00", "#56b4e9", "#8c564b",
  "#7f3c8d", "#11a579", "#3969ac", "#e73f74", "#80ba5a", "#4b4b8f",
];
export const KEY_LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
export const MAX_KEY_SPECIES = 26;
/** Colour for selected species beyond the lettered key (shown, but not individually styled). */
export const OTHER_SPECIES_COLOR = "#8a8f98";

export function basemapSources(): Record<string, any> {
  const out: Record<string, any> = {};
  for (const b of BASEMAPS) {
    out[`basemap-${b.id}`] = { type: "raster", tiles: b.tiles, tileSize: b.tileSize, maxzoom: b.maxzoom, attribution: b.attribution };
  }
  return out;
}

export function basemapLayers(active: string): any[] {
  return BASEMAPS.map((b) => ({
    id: `basemap-${b.id}`,
    type: "raster",
    source: `basemap-${b.id}`,
    layout: { visibility: b.id === active ? "visible" : "none" },
    paint: { "raster-opacity": b.id === "satellite" ? 0.95 : 1 },
  }));
}

// ---------------------------------------------------------------------------------------------
// Dataset catalog (releases/datasets.json)
// ---------------------------------------------------------------------------------------------

export interface DatasetEntry {
  id: string;
  title: string;
  description: string;
  manifest_path: string;
  version: string;
  default: boolean;
  theme: string; // Stage 16: selector group ("Fishes", "Amphibians", "Invasive species"); "" = ungrouped
  visibility?: string; // "internal": a test copy (publicmaps.ts)
}

/** Stage 16: selector groups in a fixed order; anything else after them, by name. */
export const THEME_ORDER = ["Fishes", "Amphibians", "Reptiles", "Mammals", "Invertebrates", "Invasive species", "Regional", "Other"];

/**
 * Entries grouped by theme for the dataset selector: [[theme, entries], ...]. A catalog without themes
 * stays one plain list (""); once any map has a theme, maps without one go under "Other".
 */
export function groupDatasets(entries: DatasetEntry[]): Array<[string, DatasetEntry[]]> {
  const groups: Map<string, DatasetEntry[]> = new Map();
  const themed = entries.some((e) => Boolean(e.theme));
  for (const e of entries) {
    const t = e.theme || (themed ? "Other" : "");
    const list = groups.get(t);
    if (list) list.push(e);
    else groups.set(t, [e]);
  }
  const rank = (t: string) => (t === "" ? -1 : THEME_ORDER.indexOf(t) >= 0 ? THEME_ORDER.indexOf(t) : THEME_ORDER.length);
  return [...groups.entries()].sort((a, b) => rank(a[0]) - rank(b[0]) || a[0].localeCompare(b[0]));
}

/** Catalog entries with the default dataset always present and first. */
export function normalizeCatalog(catalog: any): DatasetEntry[] {
  const raw: any[] = catalog && Array.isArray(catalog.datasets) ? catalog.datasets : [];
  const out: DatasetEntry[] = [];
  const seen = new Set<string>();
  for (const e of raw) {
    if (!e || typeof e.id !== "string" || typeof e.manifest_path !== "string" || seen.has(e.id)) continue;
    if (!/^\/releases\/[A-Za-z0-9_./-]+\.json$/.test(e.manifest_path) || e.manifest_path.includes("..")) continue;
    seen.add(e.id);
    out.push({
      id: e.id,
      title: String(e.title || e.id),
      description: String(e.description || ""),
      manifest_path: e.manifest_path,
      version: String(e.version || ""),
      default: e.id === "default",
      ...(e.visibility ? { visibility: String(e.visibility) } : {}),
      theme: typeof e.theme === "string" ? e.theme.slice(0, 40) : "",
    });
  }
  if (!seen.has("default")) {
    out.unshift({ id: "default", title: "Main map", description: "", manifest_path: "/releases/manifest.json", version: "", default: true, theme: "" });
  }
  out.sort((a, b) => (a.default === b.default ? a.title.localeCompare(b.title) : a.default ? -1 : 1));
  return out;
}

export function pickDataset(entries: DatasetEntry[], requested: string | null): DatasetEntry {
  const hit = requested ? entries.find((e) => e.id === requested) : undefined;
  return hit || entries.find((e) => e.default) || entries[0];
}

// ---------------------------------------------------------------------------------------------
// Taxon search over species_index.json + taxonomy_aliases.json
// ---------------------------------------------------------------------------------------------

export interface SpeciesRow {
  key: any; // GBIF Backbone integer (Stages 7-10) or Catalogue of Life XR ID string (Stage 11)
  name: string;
  family: string;
  genus: string;
  iucn: string;
  occurrence_count: number;
  vernacular: string[];
  bbox?: number[];
}

export interface TaxonEntry {
  kind: string; // family | genus | species | synonym | common
  label: string;
  detail: string;
  speciesKeys: any[];
  norm: string;
  hint?: string; // set on fallback matches: reviewed spelling, Latin ending, spelling suggestion
  main?: boolean; // 2027-01-02: the species' first everyday name: "rainbow trout", not "banana trout"
  records?: number; // 2026-12-15: GBIF records of the species (species and their common names, synonyms): breaks ties in search
}

export function normalizeAlias(name: string): string {
  return String(name ?? "")
    .replace(/æ/g, "ae").replace(/Æ/g, "Ae").replace(/œ/g, "oe").replace(/Œ/g, "Oe").replace(/ß/g, "ss")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/×/g, "x")
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .join(" ");
}

function capitalize(s: string): string {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

const misplaced = (species: string, name: string): boolean => (MISPLACED_NAMES[species] || []).includes(normalizeAlias(name));

/** The common names of a species in the map's index, without those that belong to another fish. */
export const listedNames = (row: any): string[] => (Array.isArray(row && row.vernacular) ? row.vernacular : [])
  .filter((v: any) => typeof v === "string" && v.trim() && !misplaced(String(row.name), v)).map(properNames);

/** 2026-12-15: a species' common names. Indexes built with ranked names (vernacular_order "ranked") list the main
 * common name first; older ones list them alphabetically, so they have no main name. */
export function commonNames(row: any, ranked: boolean): { main: string; others: string[] } {
  const all = listedNames(row);
  const usual = row ? USUAL_NAMES[row.name] : "";
  if (usual) return { main: usual, others: all.filter((v) => normalizeAlias(v) !== normalizeAlias(usual)) };
  // 2027-01-02: "Symphysodon discus · discus" says one thing twice: the next name, where there is one
  const own = new Set([...normalizeAlias(row?.name).split(" "), normalizeAlias(row?.name)]);
  // the same day: "Sand goby" is the usual name of one fish and stood for three others that have a better one
  const fits = (v: string) => !own.has(normalizeAlias(v)), free = all.findIndex((v) => fits(v) && !USUAL_OWNER.has(normalizeAlias(v)));
  const i = free >= 0 ? free : Math.max(0, all.findIndex(fits));
  return ranked && all.length ? { main: nameCase(all[i]), others: all.filter((_, j) => j !== i) } : { main: "", others: all };
}

/** Everyday name -> the one species usually called so. */
const USUAL_OWNER = new Map(Object.entries(USUAL_NAMES).map(([species, name]) => [normalizeAlias(name), species] as [string, string]));

/** 2027-01-02: what to type on this map, from its own species: the everyday name of the best recorded one that has a short one,
 *  and the family with the most species. "" when the index has neither. */
export function searchExample(index: any): string {
  const rows: any[] = Array.isArray(index?.species) ? index.species : [], families = new Map<string, number>();
  const ranked = index?.vernacular_order === "ranked";
  for (const r of rows) if (r?.family) families.set(r.family, (families.get(r.family) || 0) + 1);
  const family = [...families].sort((a, b) => b[1] - a[1])[0]?.[0] || "";
  const names = [...rows].sort((a, b) => (b?.occurrence_count || 0) - (a?.occurrence_count || 0)).slice(0, 40).map((r) => commonNames(r, ranked).main);
  const name = names.find((n) => n && n.length <= 22) || "";
  return [name, family].filter(Boolean).join(", ");
}

export function buildTaxonEntries(index: any, aliases: any): TaxonEntry[] {
  const ranked = Boolean(index && index.vernacular_order === "ranked");
  fillFamilies(index);
  const rows: SpeciesRow[] = (index && Array.isArray(index.species) ? index.species : []).filter(
    // Backbone releases use integer keys, Catalogue of Life XR releases (Stage 11) alphanumeric IDs.
    (r: any) => r && (typeof r.key === "number" || (typeof r.key === "string" && r.key !== "")) && typeof r.name === "string"
  );
  const byKey = new Map<any, SpeciesRow>();
  const families = new Map<string, any[]>();
  const genera = new Map<string, any[]>();
  for (const r of rows) {
    byKey.set(r.key, r);
    if (r.family) families.set(r.family, [...(families.get(r.family) || []), r.key]);
    if (r.genus) genera.set(r.genus, [...(genera.get(r.genus) || []), r.key]);
  }
  const entries: TaxonEntry[] = [];
  families.forEach((keys, fam) =>
    entries.push({ kind: "family", label: fam, detail: `${keys.length} species`, speciesKeys: keys, norm: normalizeAlias(fam) })
  );
  genera.forEach((keys, gen) => {
    const fam = byKey.get(keys[0])?.family || "";
    entries.push({ kind: "genus", label: gen, detail: `${fam} · ${keys.length} species`, speciesKeys: keys, norm: normalizeAlias(gen) });
  });
  const accepted = new Set<string>();
  for (const r of rows) {
    accepted.add(normalizeAlias(r.name));
    const recs = r.occurrence_count ? `${counted(r.occurrence_count, "record")}` : "no records";
    entries.push({
      kind: "species",
      label: r.name,
      detail: [commonNames(r, ranked).main, r.family, r.iucn ? `IUCN ${r.iucn}` : "", recs].filter(Boolean).join(" · "),
      speciesKeys: [r.key],
      norm: normalizeAlias(r.name),
      ...(r.occurrence_count ? { records: Number(r.occurrence_count) } : {}),
    });
  }
  const vernacular = new Set<string>();
  for (const r of rows) for (const v of r.vernacular || []) vernacular.add(normalizeAlias(v));
  const map = aliases && aliases.aliases && typeof aliases.aliases === "object" ? aliases.aliases : {};
  // 2026-12-24: aquarium and angling names (tradenames.ts), for the species or genera of this map they stand for
  const byName = new Map(rows.map((r) => [r.name, r] as [string, SpeciesRow]));
  const trade = new Set<string>();
  for (const [label, names] of TRADE_NAMES) {
    const norm = normalizeAlias(label);
    const here = names.filter((n) => byName.has(n) || genera.has(n));
    if (!here.length || accepted.has(norm)) continue;
    const meant = here.flatMap((n) => (byName.has(n) ? [byName.get(n)!] : (genera.get(n) || []).map((k) => byKey.get(k)!)));
    trade.add(norm);
    entries.push({ kind: "common", label, norm, speciesKeys: meant.map((r) => r.key), detail: `trade/common name → ${here.join(", ")}`,
      records: meant.reduce((n, r) => n + (Number(r.occurrence_count) || 0), 0) });
  }
  for (const norm of Object.keys(map)) {
    const key = map[norm];
    const target = byKey.get(key);
    if (!target || accepted.has(norm) || misplaced(target.name, norm)) continue;
    const isCommon = vernacular.has(norm);
    // a name listed for this species but usually meaning another one ("lake trout" for the brown trout) would mislead
    if (isCommon && (trade.has(norm) || (USUAL_OWNER.has(norm) && USUAL_OWNER.get(norm) !== target.name))) continue;
    entries.push({
      kind: isCommon ? "common" : "synonym",
      label: isCommon ? norm : capitalize(norm),
      detail: `${isCommon ? "common name" : "synonym"} of ${target.name}`,
      speciesKeys: [key],
      norm,
      ...(isCommon && normalizeAlias(commonNames(target, ranked).main) === norm ? { main: true } : {}),
      ...(target.occurrence_count ? { records: Number(target.occurrence_count) } : {}),
    });
  }
  // 2026-12-24: a name that several species carry is in no alias list, so "lake trout" found none of them: it stands for
  // the species usually called so, else for all of them
  const owners = new Map<string, SpeciesRow[]>();
  for (const r of rows) for (const n of new Set([...listedNames(r), USUAL_NAMES[r.name] || ""].map(normalizeAlias))) {
    if (n.length > 2 && !map[n] && !accepted.has(n) && !trade.has(n)) owners.set(n, [...(owners.get(n) || []), r]);
  }
  owners.forEach((own, norm) => {
    const usual = own.filter((r) => normalizeAlias(USUAL_NAMES[r.name] || "") === norm);
    const meant = usual.length ? usual : own;
    entries.push({ kind: "common", label: norm, norm, speciesKeys: meant.map((r) => r.key),
      detail: `common name of ${meant.length > 3 ? `${meant.length} species` : meant.map((r) => r.name).join(", ")}`,
      records: meant.reduce((n, r) => n + (Number(r.occurrence_count) || 0), 0) });
  });
  return entries;
}

const KIND_RANK: Record<string, number> = { family: 0, genus: 1, species: 2, synonym: 3, common: 4 };

// ---- Name matching ported from the owner's Fish Taxonomy Highlighter (MIT, v1.0.5 Quick Lookup) ----

/**
 * Reader-verified historical spellings and literature-confirmed combinations (from the extension's
 * spelling-variants.mjs). Each maps a written name to the name it should be looked up as; none is a
 * new taxonomic assertion, and a target missing from this release simply matches nothing.
 */
export const REVIEWED_NAMES: Record<string, string> = {
  "aphyosemion spurelli": "Aphyosemion spurrelli",
  "fundulopanchax spurelli": "Fundulopanchax spurrelli",
  "aphyosemion multicolour": "Aphyosemion multicolor",
  "fundulopanchax multicolour": "Fundulopanchax multicolor",
  "chromaphyosemion volcanum": "Aphyosemion volcanum",
  "chromaphyosemion bitaeniatum": "Aphyosemion bitaeniatum",
  "chromaphyosemion bivittatum": "Aphyosemion bivittatum",
  "chromaphyosemion loennbergii": "Aphyosemion loennbergii",
  "chromaphyosemion poliaki": "Aphyosemion poliaki",
  "gambusia bimaculata": "Pseudoxiphophorus bimaculatus",
};

/** Typo tolerance by word length: none under 5 letters, 1 edit under 8, else 2. */
export function fuzzyLimit(word: string): number {
  return word.length < 5 ? 0 : word.length < 8 ? 1 : 2;
}

/** Bounded optimal-string-alignment Damerau-Levenshtein distance (a neighbouring swap is one edit). */
export function spellingDistance(a: string, b: string, limit: number): number {
  if (Math.abs(a.length - b.length) > limit || (a.length >= 8 && a[0] !== b[0])) return limit + 1;
  let older: number[] = [];
  let prev: number[] = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row: number[] = new Array(b.length + 1).fill(limit + 1);
    row[0] = i;
    let min = row[0];
    for (let j = Math.max(1, i - limit); j <= Math.min(b.length, i + limit); j++) {
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], older[j - 2] + 1);
      min = Math.min(min, row[j]);
    }
    if (min > limit) return limit + 1;
    older = prev;
    prev = row;
  }
  return prev[b.length];
}

/** Latin gender-ending alternatives for an epithet (-us/-um/-a, -is/-e, -ii/-i); suggestions only. */
export function latinEndingForms(word: string): string[] {
  const m = word.match(/(?:us|um|a|is|e|ii|i)$/);
  if (!m || word.length - m[0].length < 4) return [];
  const group = [["us", "um", "a"], ["is", "e"], ["ii", "i"]].find((g) => g.includes(m[0])) || [];
  return group.filter((e) => e !== m[0]).map((e) => word.slice(0, -m[0].length) + e);
}

/** Query forms: folded, and with expanded umlauts written as ae/oe/ue collapsed (mueller -> muller). */
function queryForms(q: string, raw: string): string[] {
  const out = [q];
  // Literature writes umlauts either way: günther -> guenther as well as gunther.
  const expanded = normalizeAlias(String(raw || "").replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue"));
  if (expanded !== q) out.push(expanded);
  const compact = q.replace(/([aou])e/g, "$1");
  if (compact !== q) out.push(compact);
  // "Genus (Subgenus) epithet" and "(Genus epithet)" are looked up under both written genera.
  const sub = q.match(/^([a-z-]+)\.?\s*\(\s*([a-z-]+)\s*\)\s+([a-z-]+)$/);
  if (sub) out.push(`${sub[1]} ${sub[3]}`, `${sub[2]} ${sub[3]}`);
  const outer = q.match(/^\(\s*([a-z-]+ [a-z-]+)\s*\)$/);
  if (outer) out.push(outer[1]);
  const repeat = q.match(/^([a-z-]+) ([a-z-]+) \2$/); // repeated nominotypical subspecies epithet
  if (repeat) out.push(`${repeat[1]} ${repeat[2]}`);
  const reviewed = REVIEWED_NAMES[q];
  if (reviewed) out.push(normalizeAlias(reviewed));
  return Array.from(new Set(out.map((x) => x.replace(/[()]/g, " ").replace(/\s+/g, " ").trim()).filter(Boolean)));
}

function matchScore(e: TaxonEntry, q: string): number {
  if (!e.norm.includes(q)) return -1; // 2026-12-25: every rule below needs it; most names of most maps end here
  if (e.norm === q) return 0;
  if (e.kind === "species" && e.norm.startsWith(`${q} `) && !e.norm.includes(" x ")) return 0.5; // 2026-12-24: "Salmo" means Salmo salar before Salmostoma
  if (e.norm.startsWith(q)) return 1;
  // 2026-12-15: in a common name the last word says what kind of fish it is: "snakehead" finds the northern
  // snakehead as readily as the snakehead betta (a betta)
  if (e.kind === "common" && (e.norm.endsWith(` ${q}`) || e.norm.endsWith(` ${q}s`))) return 1;
  if (e.norm.split(" ").some((w) => w.startsWith(q))) return 2;
  return 3;
}

/**
 * Family/genus/species/synonym/common-name search. Exact and prefix matches first; when nothing
 * matches, Latin-ending variants, then bounded spelling suggestions (labelled via ``hint``).
 */
export function searchTaxa(entries: TaxonEntry[], query: string, limit: number): TaxonEntry[] {
  const q = normalizeAlias(query);
  if (q.length < 2) return [];
  if (readCode(query)) return codeHits(entries, query, limit); // 2026-12-26: "L46", "CW010": aquarium numbers of catfishes
  const forms = queryForms(q, query);
  const reviewedTarget = REVIEWED_NAMES[q] ? normalizeAlias(REVIEWED_NAMES[q]) : "";
  const best = new Map<TaxonEntry, number>();
  for (const e of entries) {
    for (const f of forms) {
      const sc = matchScore(e, f);
      if (sc < 0) continue;
      const total = sc * 10 + (KIND_RANK[e.kind] ?? 5);
      if (!best.has(e) || total < (best.get(e) as number)) best.set(e, total);
    }
  }
  const finish = (pairs: any[], hint: string) => {
    pairs.sort((a, b) => a[0] - b[0] || (b[1].records || 0) - (a[1].records || 0) || Number(Boolean(b[1].main)) - Number(Boolean(a[1].main)) || a[1].label.localeCompare(b[1].label));
    const seen = new Set<string>();
    const out: TaxonEntry[] = [];
    for (const [, e] of pairs) {
      const id = `${e.kind}|${e.label}`;
      // 2027-01-01: one everyday name for a species: "capybara" gave it again as "greater capybara". Scientific names all stay.
      const one = e.kind === "common" && e.speciesKeys.length === 1 ? `one|${e.speciesKeys[0]}` : "";
      if (seen.has(id) || seen.has(one)) continue;
      seen.add(id);
      if (one) seen.add(one);
      const h = hint || (reviewedTarget && e.norm === reviewedTarget ? "reviewed spelling" : "");
      out.push(h ? { ...e, hint: h } : e);
      if (out.length >= limit) break;
    }
    return out;
  };
  if (best.size) return finish(Array.from(best.entries()).map(([e, sc]) => [sc, e]), "");

  // Latin gender endings on the last word (binomials only), e.g. "aplocheilus lineata" finds "Aplocheilus lineatus".
  const words = q.split(" ");
  if (words.length <= 2) {
    const last = words[words.length - 1];
    const variants = latinEndingForms(last);
    const pairs: any[] = [];
    for (const e of entries) {
      if (e.kind !== "species" && e.kind !== "synonym") continue;
      const t = e.norm.split(" ");
      if (t.length !== 2 || !variants.includes(t[1])) continue;
      if (words.length === 2 && !t[0].startsWith(words[0])) continue;
      pairs.push([KIND_RANK[e.kind] ?? 5, e]);
    }
    if (pairs.length) return finish(pairs, "Latin ending variant");

    if (outside(query)) return []; // 2026-12-31: a name of its own, not a misspelling ("Redfish" is no Reedfish)
    // Spelling suggestions: one mistyped word at a time, the other word must match.
    const fuzzy: any[] = [];
    for (let target = 0; target < words.length; target++) {
      const word = words[target];
      const cap = fuzzyLimit(word);
      if (!cap) continue;
      for (const e of entries) {
        if (words.length === 1 && e.norm.includes(" ")) continue;
        const t = e.norm.split(" ");
        if (t.length !== words.length) continue;
        if (words.length === 2 && !t[1 - target].startsWith(words[1 - target])) continue;
        const d = spellingDistance(word, t[target], cap);
        if (d > 0 && d <= cap) fuzzy.push([d * 10 + (KIND_RANK[e.kind] ?? 5), e]);
      }
    }
    if (fuzzy.length) return finish(fuzzy, "spelling suggestion");
  }
  return [];
}

// ---- Reference links and environment labels (Stage 11) ----

export const FISH_ROOTS = ["Actinopterygii", "Chondrichthyes", "Dipnoi", "Actinistia", "Myxini", "Petromyzonti"];

/**
 * External reference links for one species row. Catalogue of Life releases link by COL ID; Backbone
 * releases by GBIF key. FishBase only for fishes, AmphibiaWeb only for amphibians and the Reptile Database only for reptiles, by name.
 */
export function speciesLinks(row: any, keyType: string, group: string): any[] {
  if (!row) return [];
  const enc = encodeURIComponent;
  const links: any[] = [];
  const key = String(row.key ?? "");
  if (keyType === "col" && colUrl(key)) {
    links.push({ label: "Catalogue of Life", url: colUrl(key) });
    links.push({ label: "GBIF", url: gbifTaxonUrl(key) });
  } else if (keyType !== "col" && gbifBackboneUrl(key)) {
    links.push({ label: "GBIF", url: gbifBackboneUrl(key) });
  }
  const pair = pairOf(String(row.fishbase_name || row.name || ""));
  const binomial = pair && ["", ...pair];
  if (binomial) {
    if (FISH_ROOTS.includes(group)) {
      links.push({ label: "FishBase", url: fishbaseUrl(`${binomial[1]} ${binomial[2]}`) });
    } else if (group === "Amphibia") {
      links.push({ label: "AmphibiaWeb", url: `https://amphibiaweb.org/cgi/amphib_query?where-genus=${enc(binomial[1])}&where-species=${enc(binomial[2])}` });
    } else if (group === "Reptilia") {
      links.push({ label: "Reptile Database", url: `https://reptile-database.reptarium.cz/species?genus=${enc(binomial[1])}&species=${enc(binomial[2])}` });
    }
  }
  links.push(...molluscaLinks(row.aphia));
  if (row.inat_taxon_id && /^[1-9][0-9]*$/.test(String(row.inat_taxon_id))) {
    links.push({ label: "iNaturalist", url: `https://www.inaturalist.org/taxa/${enc(String(row.inat_taxon_id))}` });
  }
  if (row.iucn && row.iucn !== "NE" && row.name) {
    links.push({ label: "IUCN Red List", url: iucnSearchUrl(row.name) });
  }
  if (binomial && FISH_ROOTS.includes(group)) links.push({ label: `Catalog of Fishes: ${binomial[1]}`, url: catalogOfFishesUrl(binomial[1]) });
  // 2026-12-14: the Biodiversity Heritage Library's page for the name: books and articles that mention it (last, so
  // the short link lists in tables keep their order)
  const bhl = bhlNameUrl(String(row.name || ""));
  if (bhl) links.push({ label: "BHL", url: bhl });
  return links;
}

export { catalogOfFishesUrl };

/**
 * 2026-12-14: BHL's bibliography page for a scientific name (https://www.biodiversitylibrary.org/name/Genus_species):
 * genus, binomial or trinomial; authors, "sp." and "cf." names give "".
 */
export function bhlNameUrl(name: string): string {
  const n = String(name || "").trim().replace(/\s+/g, " ");
  const m = n.match(/^([A-Z][a-z-]+)(?: ([a-z-]+))?(?: ([a-z-]+))?$/);
  if (!m || [m[2], m[3]].some((w) => w && ["sp", "spp", "cf", "aff", "var", "subsp"].includes(w))) return "";
  return `https://www.biodiversitylibrary.org/name/${encodeURIComponent(n.replace(/ /g, "_"))}`;
}

const ENV_LABELS: Record<string, string> = { freshwater: "Freshwater", brackish: "Brackish", marine: "Marine", terrestrial: "Terrestrial" };

export function environmentLabels(env: any): string[] {
  return (Array.isArray(env) ? env : []).map((e: string) => ENV_LABELS[e] || e).filter(Boolean);
}

/** Dataset group from the species index (Stage 11 builds record it; older killifish releases are fish). */
export function indexGroup(index: any): string {
  if (index && typeof index.group === "string" && index.group) return index.group;
  const name = index && index.taxon ? String(index.taxon.name || "") : "";
  if (/\bLutra lutra\b/.test(name)) return "Mammalia";
  return name === "Cyprinodontiformes" ? "Actinopterygii" : /\bCrocodylus\b/.test(name) ? "Reptilia" : ""; // the taxonomy pack names no branch for reptiles
}

// ---------------------------------------------------------------------------------------------
// Species key and MapLibre expressions
// ---------------------------------------------------------------------------------------------

export interface KeyEntry {
  key: any;
  name: string;
  letter: string;
  color: string;
  count: number;
  names: string[]; // accepted name + synonyms, for releases whose tiles lack speciesKey
  hybrid?: boolean; // 2026-12-25: a cross of two species: listed apart, never lettered or counted as a species
  genus?: string; // 2026-12-13: set when the key colours by genus (a large family): the colour is the genus's
}

/** 2026-12-13: a family with more species than this, in more than one genus, is coloured by genus. */
export const GENUS_KEY_ABOVE = 10;
export const MAX_KEY_GENERA = 10;

function genusOf(r: any): string {
  return String(r.genus || String(r.name || "").split(" ")[0] || "");
}

/** True when a family selection should be coloured by genus rather than by species. */
export function useGenusKey(kind: string, rows: SpeciesRow[]): boolean {
  return kind === "family" && rows.length > GENUS_KEY_ABOVE && severalGenera(rows);
}

/** 2026-12-26: whether these species can be told apart by genus at all. */
export function severalGenera(rows: SpeciesRow[]): boolean {
  return new Set(rows.map(genusOf)).size > 1;
}

/** 2026-12-26: how a selection's dots are coloured: as asked in "Colour dots by" where that is possible, else by
 * size (a large family by genus). A family searched for had stayed by genus whatever the menu said. */
export function keyColouring(kind: string, rows: SpeciesRow[], asked: string): "genus" | "species" {
  if (asked === "species") return "species";
  if (asked === "genus" && severalGenera(rows)) return "genus";
  return useGenusKey(kind, rows) ? "genus" : "species";
}

/** 2026-12-26: a species key whose letters and colours go to the species most recorded here (records per species key
 * in a place or on screen); the others stay in the key, grey and unlettered, for the map's filter. */
export function assignSpeciesKeyHere(rows: SpeciesRow[], here: Map<string, number>, synonymsByKey: Map<any, string[]>): KeyEntry[] {
  const n = (r: SpeciesRow) => here.get(String(r.key)) || 0;
  const inPlace = rows.filter((r) => n(r) > 0);
  if (!inPlace.length) return assignSpeciesKey(rows, synonymsByKey);
  const total = new Map(rows.map((r) => [String(r.key), r.occurrence_count || 0]));
  const lettered = assignSpeciesKey(inPlace.map((r) => ({ ...r, occurrence_count: n(r) })), synonymsByKey)
    .map((e) => ({ ...e, count: total.get(String(e.key)) || 0 }));
  const rest = assignSpeciesKey(rows.filter((r) => n(r) <= 0), synonymsByKey).map((e) => ({ ...e, letter: "", color: OTHER_SPECIES_COLOR }));
  return [...lettered, ...rest];
}

/**
 * Colours by genus: the MAX_KEY_GENERA most recorded genera get palette colours, the rest grey; every species
 * keeps its own entry (for hiding and the list) with its genus's colour and no letter.
 */
/** 2026-12-25: "Salmo trutta × Salvelinus fontinalis" is a cross, not a species. */
export const isHybrid = (r: { name: string }): boolean => / [×x] /.test(String(r.name));

/** Species first by `assign`; crosses after them, grey and without a letter. A selection of crosses alone is a key like any other. */
function crossesApart(rows: SpeciesRow[], synonymsByKey: Map<any, string[]>, assign: (rows: SpeciesRow[]) => KeyEntry[]): KeyEntry[] {
  const crosses = rows.filter(isHybrid);
  if (!crosses.length || crosses.length === rows.length) return assign(rows);
  return [...assign(rows.filter((r) => !isHybrid(r))), ...crosses.map((r) => ({ key: r.key, name: r.name, letter: "", color: OTHER_SPECIES_COLOR,
    count: r.occurrence_count || 0, names: [r.name, ...(synonymsByKey.get(r.key) || [])], hybrid: true }))];
}

export function assignGenusKey(all: SpeciesRow[], synonymsByKey: Map<any, string[]>): KeyEntry[] {
  return crossesApart(all, synonymsByKey, (rows) => genusKey(rows, synonymsByKey));
}

function genusKey(rows: SpeciesRow[], synonymsByKey: Map<any, string[]>): KeyEntry[] {
  const totals = new Map<string, number>();
  for (const r of rows) totals.set(genusOf(r), (totals.get(genusOf(r)) || 0) + (r.occurrence_count || 0));
  const order = [...totals.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([g]) => g);
  const colourOf = new Map<string, string>(order.map((g, i) => [g, i < MAX_KEY_GENERA ? KEY_PALETTE[i % KEY_PALETTE.length] : OTHER_SPECIES_COLOR]));
  const sorted = [...rows].sort((a, b) => order.indexOf(genusOf(a)) - order.indexOf(genusOf(b))
    || (b.occurrence_count || 0) - (a.occurrence_count || 0) || a.name.localeCompare(b.name));
  return sorted.map((r) => ({
    key: r.key, name: r.name, letter: "", color: colourOf.get(genusOf(r)) || OTHER_SPECIES_COLOR, count: r.occurrence_count || 0,
    names: [r.name, ...(synonymsByKey.get(r.key) || [])], genus: genusOf(r),
  }));
}

/** Genera of a genus-coloured key, most recorded first: [{genus, colour, count, keys}]. */
export function keyGenera(entries: KeyEntry[]): { genus: string; color: string; count: number; keys: any[] }[] {
  const out = new Map<string, { genus: string; color: string; count: number; keys: any[] }>();
  for (const e of entries) {
    if (e.hybrid) continue;
    const g = e.genus || genusOf(e);
    const cur = out.get(g) || { genus: g, color: e.color, count: 0, keys: [] };
    cur.count += e.count || 0;
    cur.keys.push(e.key);
    out.set(g, cur);
  }
  return [...out.values()].sort((a, b) => b.count - a.count || a.genus.localeCompare(b.genus));
}

/**
 * Deterministic letters/colours: most-recorded species first, ties by name. Every selected
 * species gets an entry (so the map filter keeps all of them); only the first MAX_KEY_SPECIES
 * get a letter and palette colour, the rest share OTHER_SPECIES_COLOR and no letter.
 */
export function assignSpeciesKey(all: SpeciesRow[], synonymsByKey: Map<any, string[]>): KeyEntry[] {
  return crossesApart(all, synonymsByKey, (rows) => speciesKey(rows, synonymsByKey));
}

function speciesKey(rows: SpeciesRow[], synonymsByKey: Map<any, string[]>): KeyEntry[] {
  const sorted = [...rows].sort((a, b) => (b.occurrence_count || 0) - (a.occurrence_count || 0) || a.name.localeCompare(b.name));
  return sorted.map((r, i) => ({
    key: r.key,
    name: r.name,
    letter: i < MAX_KEY_SPECIES ? KEY_LETTERS[i] : "",
    color: i < MAX_KEY_SPECIES ? KEY_PALETTE[i % KEY_PALETTE.length] : OTHER_SPECIES_COLOR,
    count: r.occurrence_count || 0,
    names: [r.name, ...(synonymsByKey.get(r.key) || [])],
  }));
}

export function synonymsByKey(aliases: any, index: any): Map<any, string[]> {
  const out = new Map<any, string[]>();
  const skip = new Set<string>(); // vernacular names and accepted names are not synonyms
  for (const r of (index && index.species) || []) {
    skip.add(normalizeAlias(r.name || ""));
    for (const v of r.vernacular || []) skip.add(normalizeAlias(v));
  }
  const map = aliases && aliases.aliases ? aliases.aliases : {};
  for (const norm of Object.keys(map)) {
    if (skip.has(norm)) continue;
    const key = map[norm];
    out.set(key, [...(out.get(key) || []), capitalize(norm)]);
  }
  return out;
}

/** True when the point matches one species: by speciesKey when tiles carry it, else by name prefix. */
function speciesMatch(entry: KeyEntry, useSpeciesKey: boolean): any[] {
  if (useSpeciesKey) return ["==", ["get", "speciesKey"], entry.key];
  // GBIF scientificName includes authorship ("Gambusia affinis (Baird & Girard, 1853)"): match the prefix.
  const tests = entry.names.map((n) => ["==", ["index-of", `${n} `, ["concat", ["get", "scientificName"], " "]], 0]);
  return tests.length === 1 ? tests[0] : ["any", ...tests];
}

export function selectionFilter(entries: KeyEntry[], hidden: Set<any>, useSpeciesKey: boolean): any[] | null {
  const shown = entries.filter((e) => !hidden.has(e.key));
  if (!entries.length) return null;
  if (!shown.length) return ["==", 1, 0];
  if (useSpeciesKey && shown.length > 1) {
    // Compare as strings: Backbone releases carry integer keys, COL XR releases alphanumeric IDs.
    return ["in", ["to-string", ["get", "speciesKey"]], ["literal", shown.map((e) => String(e.key))]];
  }
  return ["any", ...shown.map((e) => speciesMatch(e, useSpeciesKey))];
}

export function colorExpression(entries: KeyEntry[], useSpeciesKey: boolean, fallback: string): any {
  if (!entries.length) return fallback;
  // lettered species, or (genus key) every species of a coloured genus
  const lettered = entries.filter((e) => e.letter || (e.genus && e.color !== OTHER_SPECIES_COLOR));
  const expr: any[] = ["case"];
  for (const e of lettered) expr.push(speciesMatch(e, useSpeciesKey), e.color);
  expr.push(lettered.length < entries.length ? OTHER_SPECIES_COLOR : fallback);
  return lettered.length ? expr : (lettered.length < entries.length ? OTHER_SPECIES_COLOR : fallback);
}

export function letterExpression(entries: KeyEntry[], useSpeciesKey: boolean): any {
  if (!entries.some((e) => e.letter)) return ""; // 2026-12-13: a genus-coloured key has no letters
  const expr: any[] = ["case"];
  for (const e of entries.filter((x) => x.letter)) expr.push(speciesMatch(e, useSpeciesKey), e.letter);
  expr.push("");
  return expr;
}

/** Union of species bboxes (from species_index.json) for fit-to-results. */
export function selectionBounds(rows: SpeciesRow[]): number[] | null {
  const boxes: any[] = rows.map((r) => r.bbox).filter((b) => Array.isArray(b) && b.length === 4);
  if (!boxes.length) return null;
  return [
    Math.min(...boxes.map((b) => b[0])), Math.min(...boxes.map((b) => b[1])),
    Math.max(...boxes.map((b) => b[2])), Math.max(...boxes.map((b) => b[3])),
  ];
}

/**
 * 2026-12-19: the records box to fit a view to beside a host's points: the boxes of the species that hold at least
 * `share` of the records (all species when none does). A species with a handful of records, one of them far away and
 * not flagged (a Callopanchax with 3 records, one in Europe), no longer pulls the view from West Africa to Europe.
 */
export function mainRecordsBounds(rows: SpeciesRow[], share = 0.05): number[] | null {
  const withBox = rows.filter((r) => Array.isArray(r.bbox) && r.bbox.length === 4);
  if (withBox.length < 2) return selectionBounds(withBox);
  const total = withBox.reduce((n, r) => n + (Number(r.occurrence_count) || 0), 0);
  const main = total > 0 ? withBox.filter((r) => (Number(r.occurrence_count) || 0) >= share * total) : withBox;
  return selectionBounds(main.length ? main : withBox);
}

/**
 * 2026-12-19: keep a fit on the selection's home region. With countries.json (records per species per country, each
 * country's continent and box): when one region holds at least `share` of the selection's records, the records box is
 * clipped to the box of that region's countries with records, so introduced or stray records on other continents
 * (Fundulus heteroclitus in Iberia, a Callopanchax record in Europe) do not widen the view. The Americas count as one
 * region (Rivulus and its relatives span Central and South America). No clip without the file, or when records are
 * spread over regions.
 */
export function regionFitBounds(keys: Iterable<string>, countriesDoc: any, box: number[] | null, share = 0.85, stray: (key: string, country: string) => boolean = () => false): number[] | null {
  const want = new Set([...keys].map(String));
  const list = countriesDoc && Array.isArray(countriesDoc.countries) ? countriesDoc.countries : null;
  if (!list || !want.size) return box;
  const region = (c: string) => (c === "NA" || c === "SA" ? "AM" : c || "");
  const byRegion = new Map<string, { n: number; boxes: number[][] }>();
  let total = 0, apart = 0; // apart: records where the species is a stray (recordquality.ts)
  for (const c of list) {
    if (!c || !Array.isArray(c.species)) continue;
    let n = 0;
    for (const sp of c.species) if (sp && want.has(String(sp.key))) { if (stray(String(sp.key), String(c.code))) apart += Number(sp.count) || 0; else n += Number(sp.count) || 0; }
    if (!n) continue;
    total += n;
    const r = region(String(c.continent || ""));
    const cur = byRegion.get(r) || { n: 0, boxes: [] };
    cur.n += n;
    if (Array.isArray(c.bbox) && c.bbox.length === 4 && c.bbox.every(Number.isFinite)) cur.boxes.push(c.bbox);
    byRegion.set(r, cur);
  }
  if (!total || (byRegion.size < 2 && !apart)) return box;
  const [name, main] = [...byRegion.entries()].sort((a, b) => b[1].n - a[1].n)[0];
  if (!name || main.n < share * total || !main.boxes.length) return box;
  const ext = [Math.min(...main.boxes.map((b) => b[0])), Math.min(...main.boxes.map((b) => b[1])),
    Math.max(...main.boxes.map((b) => b[2])), Math.max(...main.boxes.map((b) => b[3]))];
  if (!box) return ext;
  const cut = [Math.max(box[0], ext[0]), Math.max(box[1], ext[1]), Math.min(box[2], ext[2]), Math.min(box[3], ext[3])];
  return cut[0] <= cut[2] && cut[1] <= cut[3] ? cut : ext;
}

/** Group features under the pointer by species for the hover tooltip. */
export function groupBySpecies(features: any[], entries: KeyEntry[]): any[] {
  const groups = new Map<string, any>();
  for (const f of features) {
    const p = (f && f.properties) || {};
    const sk = p.speciesKey ? String(p.speciesKey) : "";
    const sci = String(p.scientificName || "Unidentified");
    const entry = entries.find((e) => (sk && String(e.key) === sk) || e.names.some((n) => sci === n || sci.startsWith(`${n} `)));
    const label = entry ? entry.name : sci;
    const g = groups.get(label) || { label, color: entry ? entry.color : "#0284c7", letter: entry ? entry.letter : "", count: 0 };
    g.count += Number(p.count || 1);
    groups.set(label, g);
  }
  return Array.from(groups.values()).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

/** 2027-01-02: a synonym that is another of the species' names with two letters changed about ("nigrofascaitus"): a slip of the
 *  pen in a source, shown as such, not as a name of its own. */
export function misspelled(name: string, others: string[]): string {
  const ep = name.split(" ").pop() || "", sorted = (w: string) => [...w].sort().join("");
  return ep.length < 6 ? "" : others.map((n) => n.split(" ").pop() || "").find((w) => w !== ep && w.length === ep.length && sorted(w) === sorted(ep)) || "";
}

/** 2026-12-25: a species' other names, the telling ones first: its older genera ("Tilapia nilotica"), then other names, then
 *  subspecies; misspellings of the present name ("Oreochromis nilotics") last. */
export function bestSynonyms(list: string[], name: string): string[] {
  const stem = (e: string) => e.replace(/(?:us|um|is|a|e|i)$/, "");
  const [genus, ep = ""] = name.split(" ");
  const rank = (n: string): number => {
    const w = n.split(" ");
    if (w.length !== 2) return 2;
    const same = stem(w[1]) === stem(ep);
    if (w[0] === genus && w[1] !== ep && ep.length > 4 && w[1].slice(0, 4) === ep.slice(0, 4)) return 3;
    return same && w[0] !== genus ? 0 : 1;
  };
  // 2027-01-02: "Endlers guppy (aquarium trade)" stands in the Catalogue among the synonyms and is no scientific name
  return list.filter((n) => !/[()"]/.test(n)).sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
}
