// Stage 14 part 2: GRIIS country checklists (Global Register of Introduced and Invasive Species).
// A GRIIS listing is a country-level flag only. It never says which basins, so the map never
// colours a basin from it. Pure functions (unit-tested in tests/griis.test.mts).

export interface GriisPlace {
  country: string; // ISO 3166-1 alpha-2
  invasive: boolean;
  em: string; // establishment means as the checklist states it (usually "introduced")
  names: string[]; // names the checklist used
}

export const GRIIS_SOURCE = "GRIIS country checklists (IUCN SSC Invasive Species Specialist Group) via GBIF, CC BY 4.0";
export const GRIIS_ABOUT =
  "A GRIIS listing means the species is recorded as introduced somewhere in that country. It does not say which basins: a species can be native in one basin and introduced in another within the same country.";

/** Countries whose GRIIS checklist lists this species, invasive ones first, then by code. */
export function griisPlaces(doc: any, key: any): GriisPlace[] {
  const entry = doc && doc.species ? doc.species[String(key)] : null;
  if (!entry || typeof entry !== "object") return [];
  const out: GriisPlace[] = [];
  for (const cc of Object.keys(entry)) {
    if (!/^[A-Z]{2}$/.test(cc)) continue;
    const e = entry[cc] || {};
    out.push({ country: cc, invasive: e.invasive === true, em: String(e.em || ""), names: Array.isArray(e.names) ? e.names.map(String) : [] });
  }
  return out.sort((a, b) => Number(b.invasive) - Number(a.invasive) || a.country.localeCompare(b.country));
}

/** GRIIS listings in the countries a basin's records come from (basin shard `countries`). */
export function griisForCountries(doc: any, key: any, countries: any): GriisPlace[] {
  const codes = new Set(Object.keys(countries || {}).map((c) => c.toUpperCase()));
  return griisPlaces(doc, key).filter((p) => codes.has(p.country));
}

/** Short badge for a basin or country list; `name` turns a code into a country name, `esc` escapes HTML. */
export function griisBadgeHtml(places: GriisPlace[], name: any, esc: any): string {
  if (!places.length) return "";
  const shown = places.slice(0, 2).map((p) => name(p.country)).join(", ") + (places.length > 2 ? ` +${places.length - 2}` : "");
  const invasive = places.some((p) => p.invasive);
  const title = `Listed in GRIIS as ${invasive ? "invasive / " : ""}introduced in ${places.map((p) => name(p.country) + (p.invasive ? " (invasive)" : "")).join(", ")}. Country-level listing, not a statement about this basin.`;
  return `<span class="est-badge est-griis" title="${esc(title)}">GRIIS: ${invasive ? "invasive" : "introduced"} in ${esc(shown)}</span>`;
}

/** One line for the species panel: every country whose GRIIS checklist lists the species. */
export function griisSummary(doc: any, key: any, name: any): string {
  const places = griisPlaces(doc, key);
  if (!places.length) return "";
  const list = places.map((p) => name(p.country) + (p.invasive ? " (invasive)" : "")).join(", ");
  return `Listed as introduced in ${places.length} ${places.length === 1 ? "country" : "countries"} by GRIIS: ${list}.`;
}

/** Plain text for reports and CSV. */
export function griisText(places: GriisPlace[], name: any): string {
  if (!places.length) return "";
  return `GRIIS (country-level): ${places.map((p) => name(p.country) + (p.invasive ? " (invasive)" : "")).join(", ")}`;
}
