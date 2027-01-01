// 2026-12-13: "Records on GBIF" for a species page: reported type specimens, collectors, records by decade and a
// paged table of records (with or without coordinates), read live from GBIF's public occurrence API when the
// section is opened. It is GBIF today, not the map's release (fixed at its download, with its own DOI): the page
// says so. Built independently for basinmap.org. Pure helpers here (URLs, parsing, decades), unit-tested in
// tests/gbifrecords.test.mts; app.ts fetches and draws.

import { photoLicence } from "./photos.ts";
import { GUESSED_FROM } from "./guessedplaces.ts";
import { noPoint, withoutPoint, type NoPoint } from "./unmapped.ts";

export const GBIF_API = "https://api.gbif.org/v1/occurrence/search";
/** GBIF's checklist key for the Catalogue of Life eXtended Release (maps whose species keys are COL IDs). */
export const COL_XR_CHECKLIST = "7ddf754f-d193-4cc9-b351-99906754a03b";
export const PAGE_SIZE = 20;
export const TYPES_NOTE = "Type status as reported by each publisher through GBIF. Some labels describe associated material rather than a name-bearing type, and GBIF may not hold every type.";

/** Query parameters that select one species: its GBIF Backbone key, or its Catalogue of Life ID with the COL checklist. */
export function taxonParams(key: any, keyType: string): [string, string][] {
  const k = String(key ?? "").trim();
  if (!k) return [];
  return keyType === "col" ? [["checklistKey", COL_XR_CHECKLIST], ["taxonKey", k]] : [["taxonKey", k]];
}

export function searchUrl(params: [string, string][]): string {
  return `${GBIF_API}?${params.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join("&")}`;
}

/** The same search on gbif.org (for "All records on GBIF"). */
export function gbifSearchPage(key: any, keyType: string): string {
  const k = encodeURIComponent(String(key ?? ""));
  return keyType === "col" ? `https://www.gbif.org/occurrence/search?checklist_key=${COL_XR_CHECKLIST}&taxon_key=${k}` : `https://www.gbif.org/occurrence/search?taxon_key=${k}`;
}

export interface RecordFilter { kind: "all" | "specimens" | "types"; collector: string; types: string[] }

/** The records table's query: filters, then paging. ``types`` are the type statuses GBIF reported for the species. */
export function recordsParams(base: [string, string][], f: RecordFilter, page: number): [string, string][] {
  const out: [string, string][] = [...base];
  if (f.kind === "specimens") out.push(["basisOfRecord", "PRESERVED_SPECIMEN"]);
  if (f.kind === "types") for (const t of f.types.length ? f.types : ["HOLOTYPE"]) out.push(["typeStatus", t]);
  if (f.collector) out.push(["recordedBy", f.collector]);
  out.push(["limit", String(PAGE_SIZE)], ["offset", String(Math.max(0, page) * PAGE_SIZE)]);
  return out;
}

/** A facet-only query (no records): e.g. facet "recordedBy", "year" or "typeStatus". */
export function facetParams(base: [string, string][], facet: string, limit: number): [string, string][] {
  return [...base, ["limit", "0"], ["facet", facet], ["facetLimit", String(limit)]];
}

export function facetCounts(json: any, field: string): { name: string; count: number }[] {
  const facets = json && Array.isArray(json.facets) ? json.facets : [];
  const f = facets.find((x: any) => String(x.field || "").toLowerCase().replace(/_/g, "") === field.toLowerCase().replace(/_/g, ""));
  return f && Array.isArray(f.counts) ? f.counts.map((c: any) => ({ name: String(c.name), count: Number(c.count) || 0 })) : [];
}

const TYPE_WORDS: Record<string, string> = { HOLOTYPE: "Holotype", PARATYPE: "Paratype", SYNTYPE: "Syntype", LECTOTYPE: "Lectotype",
  PARALECTOTYPE: "Paralectotype", NEOTYPE: "Neotype", ALLOTYPE: "Allotype", TYPE: "Type", TOPOTYPE: "Topotype", HAPANTOTYPE: "Hapantotype" };

export function typeLabel(v: any): string {
  const s = String(v || "").toUpperCase().replace(/[^A-Z_]/g, "");
  return TYPE_WORDS[s] || (s ? s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, " ") : "");
}

const BASIS: Record<string, string> = { PRESERVED_SPECIMEN: "Preserved specimen", HUMAN_OBSERVATION: "Observation", MATERIAL_SAMPLE: "Material sample",
  MACHINE_OBSERVATION: "Machine observation", OCCURRENCE: "Occurrence", LIVING_SPECIMEN: "Living specimen", FOSSIL_SPECIMEN: "Fossil specimen",
  MATERIAL_CITATION: "Material citation", OBSERVATION: "Observation" };

export interface GbifRecord {
  key: string;
  date: string; // "2000-06-16", "1984" or "" (undated)
  collector: string;
  identifier: string;
  identified: number; // the year, 0 when not said
  code: string; // the country as two letters
  year: number;
  locality: string;
  country: string;
  institution: string;
  specimen: string; // institution / collection / catalogue number
  basis: string;
  types: string[];
  licence: string;
  name: string; // the name as written on the record
  issues: number;
  lon: number | null;
  lat: number | null;
  publisher: string;
  place?: NoPoint; // 2027-01-01: of a record without usable coordinates, what it says of its place (unmapped.ts)
}

/** One GBIF occurrence as a table row (missing fields stay ""). */
export function recordRow(r: any): GbifRecord {
  const s = (v: any) => (v === undefined || v === null ? "" : String(v).trim());
  const date = s(r.eventDate).slice(0, 10) || (r.year ? String(r.year) : "");
  const types = (Array.isArray(r.typeStatus) ? r.typeStatus : r.typeStatus ? [r.typeStatus] : []).map(typeLabel).filter(Boolean);
  const specimen = [s(r.institutionCode), s(r.collectionCode), s(r.catalogNumber)].filter(Boolean).join(" / ");
  const lat = Number(r.decimalLatitude), lon = Number(r.decimalLongitude);
  const lic = photoLicence(r.license);
  return {
    key: s(r.key || r.gbifID), date, collector: s(r.recordedBy), identifier: s(r.identifiedBy), identified: Number(s(r.dateIdentified).slice(0, 4)) || 0, code: s(r.countryCode), year: Number(r.year) || 0, country: s(r.country),
    locality: [s(r.locality), s(r.stateProvince), s(r.country)].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(" · "),
    institution: s(r.institutionCode), specimen, basis: BASIS[s(r.basisOfRecord)] || s(r.basisOfRecord).toLowerCase().replace(/_/g, " "),
    types, licence: lic.code === "unknown" ? "" : lic.name, name: s(r.scientificName || r.verbatimScientificName),
    issues: Array.isArray(r.issues) ? r.issues.length : 0,
    lon: Number.isFinite(lon) && r.decimalLongitude !== undefined && r.decimalLongitude !== null ? lon : null,
    lat: Number.isFinite(lat) && r.decimalLatitude !== undefined && r.decimalLatitude !== null ? lat : null,
    publisher: s(r.datasetName || r.publisher || ""),
    ...(withoutPoint(r, GUESSED_FROM) ? { place: noPoint(r) } : {}),
  };
}

/** Records per decade from a "year" facet, plus the undated ones (total minus dated), oldest first. */
export function decades(yearCounts: { name: string; count: number }[], total: number): { label: string; count: number }[] {
  const by = new Map<number, number>();
  let dated = 0;
  for (const c of yearCounts) {
    const y = Number(c.name);
    if (!Number.isFinite(y) || y < 1000 || y > 3000) continue;
    const d = Math.floor(y / 10) * 10;
    by.set(d, (by.get(d) || 0) + c.count);
    dated += c.count;
  }
  const out = [...by.entries()].sort((a, b) => a[0] - b[0]).map(([d, n]) => ({ label: `${d}s`, count: n }));
  const undated = Math.max(0, Number(total) - dated);
  if (undated) out.push({ label: "Undated", count: undated });
  return out;
}
