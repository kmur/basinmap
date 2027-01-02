// 2026-12-12: species links that name no map (/?report=species&species=<key>, or the shorthand
// /?species=<key>), as the Fish Taxonomy Highlighter extension makes them. releases/species-maps.json
// (data-pipeline/species_maps.py) says which live maps have records of each species, most records first.
// Pure helpers, unit-tested in tests/specieslink.test.mts.

import { colUrl } from "./taxonlinks.ts";
import { familyOfGenus } from "./genusfamilies.ts";
import { LIFE_SKIP } from "./globalsearch.ts";

export interface SpeciesMapHit { id: string; title: string; records: number }

export interface SpeciesLinkPlan {
  key: string;                 // the species key asked for ("" when the address asks for no species)
  datasetId: string;           // map to open ("" = keep the usual choice)
  maps: SpeciesMapHit[];       // every live map with records of it, most records first
  missing: boolean;            // the index was read and no live map has it
  name: string;                // accepted name from the index, when known
  search: string;              // the address to use (the shorthand rewritten), or "" when unchanged
}

export interface MultiSpeciesLinkPlan {
  keys: string[];
  datasetId: string;
  maps: SpeciesMapHit[];
  name: string;
}

const KEY = /^[A-Za-z0-9]{1,24}$/;
export const MAX_LINK_SPECIES = 200; // 2026-12-13: was 40; longer lists can come after "#" (see hashSpeciesSearch)

/** Parse comma-separated CoL/species keys from a ?species= parameter, deduplicated and bounded. */
export function parseSpeciesKeys(raw: string | null | undefined): string[] {
  if (!raw) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const part of String(raw).split(",")) {
    const k = part.trim();
    if (!KEY.test(k) || seen.has(k)) continue;
    seen.add(k);
    out.push(k);
    if (out.length >= MAX_LINK_SPECIES) break;
  }
  return out;
}

/** 2026-12-31: the parts of a species list that are no species key ("UNKNOWN_TEST"), at most 60 characters each: a page says
 *  so instead of dropping them. A map before the key ("percidae:3BL2Q") is fine. */
export function badSpeciesKeys(raw: string | null | undefined): string[] {
  return [...new Set(String(raw || "").split(",").map((x) => x.trim()).filter((x) => x && !KEY.test(x.replace(/^[a-z0-9-]{1,60}:/, ""))))].map((x) => x.slice(0, 60)).slice(0, 20);
}

/** Choose the best live dataset for a multi-species link (?species=K1,K2,...) when no dataset is named. */
export function planMultiSpeciesLink(search: string, index: any, liveIds: string[]): MultiSpeciesLinkPlan {
  const p = new URLSearchParams(search || "");
  if (p.get("report")) return { keys: [], datasetId: "", maps: [], name: "" };
  const keys = parseSpeciesKeys(p.get("species"));
  if (keys.length < 2) return { keys: [], datasetId: "", maps: [], name: "" };
  if (p.get("dataset")) return { keys, datasetId: "", maps: [], name: "" };
  if (!index || !Array.isArray(index.maps) || !index.species || typeof index.species !== "object") {
    return { keys, datasetId: "", maps: [], name: "" };
  }
  const live = new Set(liveIds);
  const byMap = new Map<string, { id: string; title: string; count: number; records: number }>();
  for (const key of keys) {
    const entry = index.species[key];
    if (!Array.isArray(entry) || !Array.isArray(entry[1])) continue;
    const seenForKey = new Set<string>();
    for (const pair of entry[1]) {
      if (!Array.isArray(pair)) continue;
      const m = index.maps[Number(pair[0])];
      if (!m) continue;
      const id = String(m.id || "");
      if (!live.has(id) || seenForKey.has(id)) continue;
      seenForKey.add(id);
      const cur = byMap.get(id) || { id, title: String(m.title || id), count: 0, records: 0 };
      cur.count += 1;
      cur.records += Number(pair[1]) || 0;
      byMap.set(id, cur);
    }
  }
  const ranked = [...byMap.values()].sort(
    (a, b) => b.count - a.count || b.records - a.records || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  );
  return {
    keys,
    datasetId: ranked.length ? ranked[0].id : "",
    maps: ranked.map((m) => ({ id: m.id, title: m.title, records: m.records })),
    name: `${keys.length} species`,
  };
}

/** The species key a map-less species link asks for, and the address to use instead of the shorthand. */
export function speciesLinkKey(search: string): { key: string; search: string } {
  const p = new URLSearchParams(search || "");
  const report = p.get("report");
  const sp = p.get("species") || "";
  if (p.get("dataset")) { // a map was named: nothing to look up, but the shorthand still means the species' page
    if (report || !KEY.test(sp)) return { key: "", search: "" };
    p.set("report", "species");
    return { key: "", search: `?${p.toString()}` };
  }
  if (!KEY.test(sp)) return { key: "", search: "" };
  if (report === "species") return { key: sp, search: "" };
  if (!report) {
    p.set("report", "species");
    return { key: sp, search: `?${p.toString()}` };
  }
  return { key: "", search: "" };
}

/** 2026-12-31: a species link inside an embed: the map with the species chosen, not its report, which filled a narrow frame and
 *  was cut off at its edge. A link that itself says report=species keeps the report. "" when there is nothing to change. */
export function embedSpeciesSearch(search: string, index: any, liveIds: string[]): string {
  const p = new URLSearchParams(search || "");
  const key = p.get("species") || "";
  if (p.get("embed") !== "1" && p.get("embed") !== "true") return "";
  if (p.get("report") || !KEY.test(key)) return "";
  const entry = index && index.species ? index.species[key] : null;
  const name = Array.isArray(entry) ? String(entry[0] || "") : "";
  const maps = mapsForSpecies(index, key, liveIds);
  if (!name || !maps.length) return "";
  if (!p.get("dataset")) p.set("dataset", maps[0].id);
  p.delete("species");
  p.set("taxon", `species:${name}`);
  return `?${p.toString().replace(/%3A/g, ":").replace(/%2C/g, ",")}`;
}

/** 2026-12-31: the map a species' own pages (/habitat, /compare) read when a link gives its key alone: the killifish map where
 *  it has the species, as such links always did, else the map with most records of it. "" when no map has it. */
export function homeMapOf(index: any, key: string): string {
  const ids = (index && Array.isArray(index.maps) ? index.maps : []).map((m: any) => String(m.id)).filter((id: string) => !LIFE_SKIP.has(id));
  const maps = mapsForSpecies(index, key, ids);
  return maps.some((m) => m.id === "default") ? "default" : (maps.find((m) => m.id !== "invasive-watch") || maps[0])?.id || "";
}

/** Every live map (in the catalog) with records of a key, most records first. */
export function mapsForSpecies(index: any, key: string, liveIds: string[]): SpeciesMapHit[] {
  if (!index || !Array.isArray(index.maps) || !index.species || typeof index.species !== "object") return [];
  const entry = index.species[key];
  if (!Array.isArray(entry) || !Array.isArray(entry[1])) return [];
  const live = new Set(liveIds);
  const out: SpeciesMapHit[] = [];
  for (const pair of entry[1]) {
    if (!Array.isArray(pair)) continue;
    const m = index.maps[Number(pair[0])];
    if (!m || !live.has(String(m.id))) continue;
    out.push({ id: String(m.id), title: String(m.title || m.id), records: Number(pair[1]) || 0 });
  }
  return out.sort((a, b) => b.records - a.records || (a.id < b.id ? -1 : 1));
}

export function planSpeciesLink(search: string, index: any, liveIds: string[]): SpeciesLinkPlan {
  const { key, search: rewritten } = speciesLinkKey(search);
  const plan: SpeciesLinkPlan = { key, datasetId: "", maps: [], missing: false, name: "", search: rewritten };
  if (!key || !index) return plan; // no index: behave as before (the default map)
  const entry = index.species && index.species[key];
  plan.name = Array.isArray(entry) ? String(entry[0] || "") : "";
  plan.maps = mapsForSpecies(index, key, liveIds);
  if (plan.maps.length) plan.datasetId = plan.maps[0].id;
  else plan.missing = Array.isArray(index.maps);
  return plan;
}

/** "Also in" line for a species page: the other live maps with records of it. */
export function alsoInHtml(maps: SpeciesMapHit[], currentId: string, linkFor: (id: string) => string, esc: (s: any) => string): string {
  const others = maps.filter((m) => m.id !== currentId);
  if (!others.length) return "";
  return `<p class="muted-note also-in">Also in: ${others.map((m) =>
    `<a href="${esc(linkFor(m.id))}">${esc(m.title)}</a> <span class="muted">(${esc(m.records.toLocaleString("en-US"))} records)</span>`).join(", ")}</p>`;
}

/** 2026-12-31: what the site covers, for whoever looks for something it does not have. */
export const SCOPE_TEXT = "basinmap.org maps fishes of fresh water, and crayfish, freshwater mussels, shrimp of the family Atyidae, poison frogs, crocodilians and 33 freshwater mammals, one map per group. "
  + "Fishes of the sea, prawns, crabs, snails, salamanders, seals and other mammals have no map here, nor do some freshwater fishes without records on GBIF.";

/** The page shown when no live map has the species. */
export function notCoveredHtml(key: string, name: string, esc: (s: any) => string): string {
  const label = name ? `<em>${esc(name)}</em>` : key ? `Species <code>${esc(key)}</code>` : "This species";
  const q = encodeURIComponent(name || key);
  return `<p>${label} is not in any basinmap.org map yet.</p>
    <p class="muted-note">${esc(SCOPE_TEXT)} The map behind this note is the killifish map, where the site starts; it is not about this species.</p>
    <ul class="link-list">
      ${colUrl(key) ? `<li><a href="${esc(colUrl(key))}" target="_blank" rel="noopener noreferrer">Catalogue of Life</a></li>` : ""}
      <li><a href="https://www.gbif.org/species/search?q=${esc(q)}" target="_blank" rel="noopener noreferrer">GBIF</a></li>
      <li><a href="?report=maps">All basinmap.org maps</a></li>
    </ul>`;
}

// --- 2026-12-13: map-less genus and family links, and links to a place --------------------------------------

/**
 * For /?taxon=genus:<Genus> or /?taxon=family:<Family> without dataset=: the live map with the most species of
 * that genus or family (ties: most records). Genera are read from the accepted names in species-maps.json;
 * families from each species' "family" field, present in files published after 13 December 2026.
 */
export function planTaxonLink(search: string, index: any, liveIds: string[]): { datasetId: string; maps: SpeciesMapHit[] } {
  const none = { datasetId: "", maps: [] as SpeciesMapHit[] };
  const p = new URLSearchParams(search || "");
  if (p.get("dataset")) return none;
  const raw = p.get("taxon") || "";
  const i = raw.indexOf(":");
  if (i < 0) return none;
  const kind = raw.slice(0, i);
  const label = raw.slice(i + 1).trim().toLowerCase();
  if (!label || (kind !== "genus" && kind !== "family")) return none;
  if (!index || !Array.isArray(index.maps) || !index.species || typeof index.species !== "object") return none;
  const live = new Set(liveIds);
  const byMap = new Map<string, { id: string; title: string; count: number; records: number }>();
  for (const key of Object.keys(index.species)) {
    const e = index.species[key];
    if (!Array.isArray(e) || !Array.isArray(e[1])) continue;
    const name = String(e[0] || "");
    const match = kind === "genus" ? name.split(" ")[0].toLowerCase() === label
      : String((e[2] && e[2].family) || familyOfGenus(name.split(" ")[0])).toLowerCase() === label;
    if (!match) continue;
    const seen = new Set<string>();
    for (const pair of e[1]) {
      const m = Array.isArray(pair) ? index.maps[Number(pair[0])] : null;
      const id = m ? String(m.id || "") : "";
      if (!id || !live.has(id) || seen.has(id)) continue;
      seen.add(id);
      const cur = byMap.get(id) || { id, title: String(m.title || id), count: 0, records: 0 };
      cur.count += 1;
      cur.records += Number(pair[1]) || 0;
      byMap.set(id, cur);
    }
  }
  const ranked = [...byMap.values()].sort((a, b) => b.count - a.count || b.records - a.records || (a.id < b.id ? -1 : 1));
  return { datasetId: ranked.length ? ranked[0].id : "", maps: ranked.map((m) => ({ id: m.id, title: m.title, records: m.records })) };
}

/** /?lat=<lat>&lon=<lon>: a place to open (the basin there). null when absent or out of range. */
export function pointFromLink(search: string): { lat: number; lon: number } | null {
  const p = new URLSearchParams(search || "");
  const la = p.get("lat"), lo = p.get("lon") ?? p.get("lng");
  if (la === null || lo === null || la.trim() === "" || lo.trim() === "") return null;
  const lat = Number(la), lon = Number(lo);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
  return { lat, lon };
}

// --- 2026-12-13: multi-species links across maps -------------------------------------------------------------

/**
 * A species list after "#" (/#species=K1,K2,... or /?dataset=x#species=...), as long pages make them: the query
 * string to use instead (species moved into it, the rest kept), or "" when there is nothing to move (no list in
 * the hash, or the query already has one).
 */
export function hashSpeciesSearch(search: string, hash: string): { search: string; hash: string } | null {
  const h = String(hash || "").replace(/^#/, "");
  if (!h) return null;
  const hp = new URLSearchParams(h);
  const raw = hp.get("species");
  if (!raw) return null;
  const q = new URLSearchParams(search || "");
  if (q.get("species")) return null;
  const keys = parseSpeciesKeys(raw);
  if (!keys.length) return null;
  q.set("species", keys.join(","));
  hp.delete("species");
  const rest = hp.toString();
  return { search: `?${q.toString().replace(/%2C/g, ",")}`, hash: rest ? `#${rest}` : "" };
}

/** 2026-12-31: which of the linked species each map has: for maps laid over the open one by the same link (?ov=). */
export function linkedOn(index: any, keys: string[], mapId: string): string[] {
  return keys.filter((k) => mapsForSpecies(index, k, [mapId]).length > 0);
}

export interface ElsewhereMap { id: string; title: string; keys: string[] }

/**
 * The linked species this map does not have, grouped by the live map with most records of each (the current map
 * left out), most species first; plus those no live map has.
 */
export function speciesElsewhere(index: any, keys: string[], liveIds: string[], currentId: string): { maps: ElsewhereMap[]; none: string[] } {
  const out = new Map<string, ElsewhereMap>();
  const none: string[] = [];
  const live = new Set(liveIds);
  for (const key of keys) {
    const e = index && index.species ? index.species[key] : null;
    let placed = false;
    if (Array.isArray(e) && Array.isArray(e[1]) && Array.isArray(index.maps)) {
      for (const pair of e[1]) { // most records first
        const m = Array.isArray(pair) ? index.maps[Number(pair[0])] : null;
        const id = m ? String(m.id || "") : "";
        if (!id || !live.has(id) || id === currentId) continue;
        const cur = out.get(id) || { id, title: String(m.title || id), keys: [] };
        cur.keys.push(key);
        out.set(id, cur);
        placed = true;
        break;
      }
    }
    if (!placed) none.push(key);
  }
  return { maps: [...out.values()].sort((a, b) => b.keys.length - a.keys.length || a.title.localeCompare(b.title)), none };
}

/** Address of one map with a species list: in the query up to 40 species, after "#" beyond. */
export function speciesListLink(path: string, datasetId: string, keys: string[]): string {
  const q = `dataset=${encodeURIComponent(datasetId)}`;
  return keys.length <= 40 ? `${path}?${q}&species=${keys.join(",")}` : `${path}?${q}#species=${keys.join(",")}`;
}

// --- 2026-12-19: links by name alone (?taxon=Lucania goodei, or ?taxon=species:<name> without dataset=) --------

/** The species name of a link that names a species but no map (or names it with no kind), else "". Two words or more. */
export function nameOnlyLink(search: string): string {
  const p = new URLSearchParams(search || "");
  if (p.get("report") || p.get("species")) return "";
  const raw = String(p.get("taxon") || "").trim();
  if (!raw || raw.includes(",")) return "";
  const i = raw.indexOf(":");
  const kind = i >= 0 ? raw.slice(0, i) : "";
  const name = (i >= 0 ? raw.slice(i + 1) : raw).replace(/\s+/g, " ").trim();
  if (!name.includes(" ") || name.length > 200) return "";
  if (i >= 0 && (kind !== "species" || p.get("dataset"))) return "";
  return name;
}

/** 2027-01-02: the name in ?species=Cyprinus carpio, where a key belongs; "" for keys, lists and single words. */
export function speciesNameIn(search: string): string {
  const p = new URLSearchParams(search || ""), name = String(p.get("species") || "").replace(/\s+/g, " ").trim();
  return ["", "species"].includes(p.get("report") || "") && /^[A-Z][a-z]+(-[a-z]+)? [a-z][a-z-]+( [a-z][a-z-]+)?$/.test(name) ? name : "";
}

/** The address with the resolved map and accepted name: dataset=<id> (when given) and taxon=species:<name>. */
export function withResolvedName(search: string, datasetId: string, name: string): string {
  const p = new URLSearchParams(search || "");
  if (datasetId) p.set("dataset", datasetId);
  p.set("taxon", `species:${name}`);
  return `?${p.toString().replace(/%3A/g, ":").replace(/%2C/g, ",")}`;
}

/** 2026-12-19: ?taxon=<Genus> (one word, no kind, as [basinmap]Aphyosemion[/basinmap] sends it): the genus, else "". */
export function genusOnlyLink(search: string): string {
  const p = new URLSearchParams(search || "");
  if (p.get("report") || p.get("species")) return "";
  const raw = String(p.get("taxon") || "").trim();
  return /^[A-Z][a-z]+(-[a-z]+)?$/.test(raw) ? raw : "";
}
