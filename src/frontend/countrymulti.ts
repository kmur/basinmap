// 2026-12-12: several countries at once. Combines entries of a release's countries.json
// (schema basinmap-countries/1: per country its species with record counts, years and bbox) into one
// list with a record count per country, and summarises other maps for the same countries. Pure helpers,
// unit-tested in tests/countrymulti.test.mts; app.ts draws the selection, report and links.

export const MAX_COUNTRIES = 30;
const THREATENED = ["CR", "EN", "VU"];
export const COUNTRY_MODES = ["any", "all", "only"];

/** Country codes from a link or list: "pa, CR,co" -> ["PA", "CR", "CO"]; unknown text dropped, no repeats. */
export function parseCountryCodes(text: any): string[] {
  const out: string[] = [];
  for (const raw of String(text || "").split(",")) {
    const t = raw.trim();
    const code = t.toLowerCase() === "unknown" ? "unknown" : t.toUpperCase();
    if (code !== "unknown" && !/^[A-Z]{2}$/.test(code)) continue;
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

/** What another map has in these countries: species, records and its most-recorded species. */
export function otherMapSummary(doc: any, codes: string[], top: number): { species: number; records: number; top: string[]; codes: string[] } | null {
  const c = combineCountries(doc, codes);
  if (!c || !c.species.length) return null;
  return { species: c.species.length, records: c.occurrence_count, top: c.species.slice(0, top).map((s) => s.name), codes: c.codes };
}
