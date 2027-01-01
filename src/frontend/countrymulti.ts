// 2026-12-12: several countries at once. Combines entries of a release's countries.json
// (schema basinmap-countries/1: per country its species with record counts, years and bbox) into one
// list with a record count per country, and summarises other maps for the same countries. Pure helpers,
// unit-tested in tests/countrymulti.test.mts; app.ts draws the selection, report and links.
// 2026-12-12 stage 2: states and provinces (states.json, schema basinmap-states/1) join the same lists as
// "places": a state entry looks like a country entry plus kind "state", name, type and country.

export const MAX_COUNTRIES = 60; // 2026-12-25: was 30; Africa has 58 (groupplace.ts REGIONS)
const THREATENED = ["CR", "EN", "VU"];
export const COUNTRY_MODES = ["any", "all", "only"];

const STATE_CODE = /^[A-Z0-9]{2,3}-[A-Z0-9]{1,6}$/;

/** A state or province code: ISO 3166-2 ("US-TX") or Natural Earth's own id where ISO has none ("BEN-1"). */
export function isStateCode(code: any): boolean {
  return STATE_CODE.test(String(code || ""));
}

/** Place codes from a link or list: "pa, CR,us-tx" -> ["PA", "CR", "US-TX"]; unknown text dropped, no repeats. */
export function parseCountryCodes(text: any): string[] {
  const out: string[] = [];
  for (const raw of String(text || "").split(",")) {
    const t = raw.trim();
    const code = t.toLowerCase() === "unknown" ? "unknown" : t.toUpperCase();
    if (code !== "unknown" && !/^[A-Z]{2}$/.test(code) && !STATE_CODE.test(code)) continue;
    if (!out.includes(code)) out.push(code);
    if (out.length >= MAX_COUNTRIES) break;
  }
  return out;
}

export interface CombinedSpecies {
  key: string;
  name: string;
  family: string;
  iucn: string;
  count: number; // records in all the chosen countries together
  by: Record<string, number>; // records per country code
  countries: number; // how many of the chosen countries have it
}

export interface CombinedCountries {
  codes: string[]; // the chosen codes found in this release, in the order chosen
  missing: string[]; // chosen codes this release has no records for
  occurrence_count: number;
  species: CombinedSpecies[];
  threatened_species: number;
  min_year: number | null;
  max_year: number | null;
  bbox: number[] | null;
  continents: string[];
}

/** One species list for several countries; null when none of them is in this release. */
export function combineCountries(doc: any, codes: string[]): CombinedCountries | null {
  const all: any[] = (doc && doc.countries) || [];
  const found: any[] = [];
  const missing: string[] = [];
  for (const code of codes || []) {
    const c = all.find((x: any) => x && x.code === code);
    if (c) found.push(c);
    else missing.push(code);
  }
  if (!found.length) return null;
  const byKey = new Map<string, CombinedSpecies>();
  let records = 0;
  let minYear: number | null = null;
  let maxYear: number | null = null;
  let bbox: number[] | null = null;
  const continents: string[] = [];
  for (const c of found) {
    records += Number(c.occurrence_count) || 0;
    if (c.min_year && (minYear === null || c.min_year < minYear)) minYear = Number(c.min_year);
    if (c.max_year && (maxYear === null || c.max_year > maxYear)) maxYear = Number(c.max_year);
    if (Array.isArray(c.bbox) && c.bbox.length === 4) {
      bbox = bbox ? [Math.min(bbox[0], c.bbox[0]), Math.min(bbox[1], c.bbox[1]), Math.max(bbox[2], c.bbox[2]), Math.max(bbox[3], c.bbox[3])]
        : c.bbox.map((v: any) => Number(v));
    }
    if (c.continent && !continents.includes(c.continent)) continents.push(c.continent);
    for (const sp of c.species || []) {
      const key = String(sp.key);
      const n = Number(sp.count) || 0;
      let row = byKey.get(key);
      if (!row) {
        row = { key, name: String(sp.name || key), family: String(sp.family || ""), iucn: String(sp.iucn || ""), count: 0, by: {}, countries: 0 };
        byKey.set(key, row);
      }
      if (!row.iucn && sp.iucn) row.iucn = String(sp.iucn);
      row.by[c.code] = (row.by[c.code] || 0) + n;
      row.count += n;
    }
  }
  const species = [...byKey.values()];
  for (const s of species) s.countries = Object.keys(s.by).length;
  species.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  return {
    codes: found.map((c: any) => String(c.code)), missing, occurrence_count: records, species,
    threatened_species: species.filter((s) => THREATENED.includes(s.iucn)).length,
    min_year: minYear, max_year: maxYear, bbox, continents,
  };
}

/** 2027-01-01: a place's list (or the combined one of several) with only these species, for a report while a genus, family or
 *  species is chosen on the map. Its numbers are those of the species left; the years are known for the whole list only. */
export function onlySpecies<T extends { species?: any[] }>(place: T, keys: Set<string>): T & { narrowed: true } {
  const species = (place.species || []).filter((s) => keys.has(String(s.key)));
  return { ...place, species, narrowed: true, occurrence_count: species.reduce((n, s) => n + (Number(s.count) || 0), 0), species_count: species.length,
    threatened_species: species.filter((s) => THREATENED.includes(s.iucn)).length, min_year: null, max_year: null };
}

/** "any": every species; "all": found in every chosen country; "only": found in just one of them. */
export function filterByMode(species: CombinedSpecies[], mode: string, countryCount: number): CombinedSpecies[] {
  if (mode === "all") return species.filter((s) => s.countries >= countryCount);
  if (mode === "only") return species.filter((s) => s.countries === 1);
  return species;
}

function cell(v: any): string {
  const s = String(v ?? "");
  const q = String.fromCharCode(34);
  return /[,\n\r]/.test(s) || s.indexOf(q) >= 0 ? q + s.split(q).join(q + q) + q : s;
}

/** CSV with one column of records per country. */
export function combinedCsv(species: CombinedSpecies[], codes: string[], meta: any): string {
  const lines = [
    `# ${meta.title || "basinmap.org countries"}; release ${meta.version || ""}; GBIF occurrence download https://doi.org/${meta.doi || ""}`,
    ["scientificName", "taxonKey", "family", "iucnRedListCategory", "records", "countries", ...codes.map((c) => `records_${c}`)].map(cell).join(","),
  ];
  for (const s of species) {
    lines.push([s.name, s.key, s.family, s.iucn, s.count, s.countries, ...codes.map((c) => s.by[c] || 0)].map(cell).join(","));
  }
  return lines.join("\n") + "\n";
}

/** "Panama", "Panama and Costa Rica", "Panama, Costa Rica and Colombia", "Panama, Costa Rica and 3 more". */
export function countriesTitle(names: string[], maxNamed: number): string {
  const n = names.length;
  if (!n) return "";
  if (n === 1) return names[0];
  if (n <= maxNamed) return `${names.slice(0, -1).join(", ")} and ${names[n - 1]}`;
  return `${names.slice(0, maxNamed - 1).join(", ")} and ${n - maxNamed + 1} more`;
}

const WITH_THE = /^(United (States|Kingdom|Arab Emirates)|Netherlands|Caribbean Netherlands|Philippines|Bahamas|Gambia|Maldives|Comoros|Seychelles|Dominican Republic|Central African Republic|Vatican City|District of Columbia|Northern Territory|Federal District|.* (Islands|Territories|Republic of the Congo))\b/;

/** 2026-12-24: a place's English name as it stands after "in": "the United States", but "Panama". */
export function placeInSentence(name: string): string {
  return WITH_THE.test(name) ? `the ${name}` : name;
}

/** What another map has in these countries: species, records and its most-recorded species. `doubtful`: a species that is
 *  only a stray in one of them (placedoubt.ts); one that is so in every place it is in is left out. */
export function otherMapSummary(doc: any, codes: string[], top: number, doubtful?: (key: string, code: string) => boolean): { species: number; records: number; top: string[]; codes: string[] } | null {
  const c = combineCountries(doc, codes);
  if (!c || !c.species.length) return null;
  const kept = doubtful ? c.species.filter((s: any) => !Object.keys(s.by).every((code) => doubtful(String(s.key), code))) : c.species;
  if (!kept.length) return null;
  return { species: kept.length, records: c.occurrence_count, top: kept.slice(0, top).map((s) => s.name), codes: c.codes };
}

// --- 2026-12-12 stage 2: states and provinces ------------------------------------------------------

/** Divisions that Natural Earth 5.1.2 files under the name of the larger region they lie in: VN-53, the province Bắc Kạn, came as
 *  "Northeast Vietnam", so a search for Vietnam gave the country twice (2027-01-01). Told by ISO code; admin1.py has the same list. */
export const STATE_NAMES: Record<string, [name: string, type?: string]> = {
  "US-DC": ["Washington, D.C."], "VN-39": ["Đồng Nai", "Province"], "VN-53": ["Bắc Kạn", "Province"], "VN-66": ["Hưng Yên", "Province"], "IT-GE": ["Genoa"],
};

/** states.json entries in the shape of countries.json entries (species expanded from the shared table). */
export function statesAsPlaces(statesDoc: any, countriesDoc: any): any[] {
  const table: any = (statesDoc && statesDoc.species) || {};
  const continentOf = new Map<string, string>();
  for (const c of (countriesDoc && countriesDoc.countries) || []) continentOf.set(String(c.code), String(c.continent || ""));
  const out: any[] = [];
  for (const st of (statesDoc && statesDoc.states) || []) {
    if (!st || !isStateCode(st.code)) continue;
    const species = (st.species || []).map((pair: any) => {
      const key = String(pair[0]);
      const info = table[key] || [];
      return { key: pair[0], name: String(info[0] || key), family: String(info[1] || ""), count: Number(pair[1]) || 0,
        ...(info[2] ? { iucn: String(info[2]) } : {}) };
    });
    out.push({
      code: String(st.code), kind: "state", name: STATE_NAMES[st.code]?.[0] || String(st.name || st.code), type: STATE_NAMES[st.code]?.[1] || String(st.type || ""),
      iso: String(st.iso || ""), country: String(st.country || ""), continent: continentOf.get(String(st.country)) || "",
      occurrence_count: Number(st.occurrence_count) || 0, species_count: Number(st.species_count) || species.length,
      threatened_species: Number(st.threatened_species) || 0, records_without_species: Number(st.records_without_species) || 0,
      bbox: st.bbox || null, min_year: st.min_year || 0, max_year: st.max_year || 0, species,
    });
  }
  return out;
}

/** countries.json with the states added to its list (so combineCountries and friends take both). */
export function mergePlaces(countriesDoc: any, statesDoc: any): any {
  if (!countriesDoc) return countriesDoc;
  if (!statesDoc || !Array.isArray(statesDoc.states)) return countriesDoc;
  return { ...countriesDoc, countries: [...(countriesDoc.countries || []), ...statesAsPlaces(statesDoc, countriesDoc)],
    no_state: statesDoc.no_state || {}, states_note: statesDoc.note || "" };
}

/** The states of one country, most species first. */
export function statesOf(doc: any, country: string): any[] {
  return ((doc && doc.countries) || [])
    .filter((c: any) => c && c.kind === "state" && c.country === country)
    .sort((a: any, b: any) => (b.species_count || 0) - (a.species_count || 0) || (b.occurrence_count || 0) - (a.occurrence_count || 0)
      || String(a.name).localeCompare(String(b.name)));
}

/** A state whose country is also chosen would be counted twice: drop it (the country already holds it). */
export function resolveOverlap(codes: string[], doc: any): { codes: string[]; covered: string[] } {
  const all: any[] = (doc && doc.countries) || [];
  const chosen = new Set(codes);
  const kept: string[] = [];
  const covered: string[] = [];
  for (const code of codes) {
    const e = all.find((x: any) => x && x.code === code);
    if (e && e.kind === "state" && chosen.has(e.country)) covered.push(code);
    else kept.push(code);
  }
  return { codes: kept, covered };
}

/** Countries (and, once the query has 2 letters, states) of a continent matching a query; most species first. */
export function browsePlaces(doc: any, continent: string, query: string, nameOf: (code: string) => string): any[] {
  const norm = (v: any) => String(v || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  const q = norm(query);
  const rows: any[] = [];
  for (const c of (doc && doc.countries) || []) {
    if (!c) continue;
    if (continent && (c.continent || "unknown") !== continent) continue;
    if (c.kind === "state") {
      if (q.length < 2) continue;
      if (!norm(c.name).includes(q) && norm(c.code) !== q && norm(c.iso) !== q) continue;
      rows.push({ ...c, countryName: nameOf(c.country) });
    } else {
      const name = nameOf(c.code);
      if (q && !norm(name).includes(q) && norm(c.code) !== q) continue;
      rows.push({ ...c, name });
    }
  }
  rows.sort((a: any, b: any) => (b.species_count || 0) - (a.species_count || 0) || String(a.name).localeCompare(String(b.name)));
  return rows;
}

// --- 2026-12-12: showing one place's records on the map ---------------------------------------------

/**
 * MapLibre filter expression matching records (and overview bins) in any of these places: countries by the
 * tiles' `cc`, states by `adm1`, "unknown" by a missing country. null when there is nothing to match.
 */
export function placeExpression(codes: string[]): any[] | null {
  const countries = (codes || []).filter((c) => /^[A-Z]{2}$/.test(c));
  const states = (codes || []).filter((c) => isStateCode(c));
  const parts: any[] = [];
  if (countries.length) parts.push(["in", ["coalesce", ["get", "cc"], ""], ["literal", countries]]);
  if (states.length) parts.push(["in", ["coalesce", ["get", "adm1"], ""], ["literal", states]]);
  if ((codes || []).includes("unknown")) parts.push(["==", ["coalesce", ["get", "cc"], ""], ""]);
  if (!parts.length) return null;
  return parts.length === 1 ? parts[0] : ["any", ...parts];
}

/** The zoom from which overview dots know their place (states need the higher one); 0 for record zooms only. */
export function placeMinZoom(codes: string[], binZooms: any): number {
  const z = binZooms || {};
  const needsState = (codes || []).some((c) => isStateCode(c));
  return Number(needsState ? z.state : z.country) || 0;
}

/** The states and provinces where one species was recorded, grouped by country: most records first. */
export function speciesStates(doc: any, key: any): { country: string; records: number; states: { code: string; name: string; type: string; count: number }[] }[] {
  const want = String(key);
  const by = new Map<string, { country: string; records: number; states: any[] }>();
  for (const e of (doc && doc.countries) || []) {
    if (!e || e.kind !== "state") continue;
    const sp = (e.species || []).find((s: any) => String(s.key) === want);
    if (!sp) continue;
    const n = Number(sp.count) || 0;
    let g = by.get(e.country);
    if (!g) {
      g = { country: String(e.country), records: 0, states: [] };
      by.set(e.country, g);
    }
    g.records += n;
    g.states.push({ code: String(e.code), name: String(e.name), type: String(e.type || ""), count: n });
  }
  const out = [...by.values()];
  for (const g of out) g.states.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  return out.sort((a, b) => b.records - a.records || a.country.localeCompare(b.country));
}
