// Stage 14 part 2: GRIIS country checklists (Global Register of Introduced and Invasive Species).
// A GRIIS listing is a country-level flag only. It never says which basins, so the map never
// colours a basin from it. Pure functions (unit-tested in tests/griis.test.mts).

export interface GriisPlace {
  country: string; // ISO 3166-1 alpha-2
  invasive: boolean;
  em: string; // establishment means as the checklist states it (usually "introduced")
  names: string[]; // names the checklist used
  also?: "native" | "uncertain"; // 2027-01-02: the checklist calls it native there too, or says its origin is uncertain
  only?: string[]; // listed for these islands or states only, not for the whole country ("Hawaii")
}

export const GRIIS_SOURCE = "GRIIS country checklists (IUCN SSC Invasive Species Specialist Group) via GBIF, CC BY 4.0";
export const GRIIS_ABOUT =
  "A GRIIS listing means the species is recorded as introduced somewhere in that country. It does not say which basins: a species can be native in one basin and introduced in another within the same country.";

/** 2027-01-02: published releases read a checklist's "native|introduced" and "cryptogenic|uncertain" as plain "introduced", and
 *  a list of Hawaii as one of the United States. data/griis-scope.json (griis_scope.py) holds what the checklists say; this puts
 *  it into a release's own file. Releases built later have it already. */
export function withScope(doc: any, scope: any): any {
  if (!doc?.species || !scope) return doc;
  for (const [key, by] of Object.entries<any>(scope.means || {})) for (const [cc, em] of Object.entries(by)) { const e = doc.species[key]?.[cc]; if (e && !e.em) e.em = em; }
  for (const [key, by] of Object.entries<any>(scope.only || {})) for (const [cc, places] of Object.entries(by)) { const e = doc.species[key]?.[cc]; if (e && !e.only) e.only = places; }
  return doc;
}

const whereOf = (p: GriisPlace, name: any) => (p.only?.length ? p.only.join(" and ") : name(p.country));
const noteOf = (p: GriisPlace, invasive = "invasive") => [p.invasive ? invasive : "", p.also === "native" ? "native there too" : p.also ? "origin uncertain" : ""].filter(Boolean).join(", ");
const listOf = (places: GriisPlace[], name: any, invasive = "invasive") => places.map((p) => { const n = noteOf(p, invasive); return [Number(p.invasive), whereOf(p, name) + (n ? ` (${n})` : "")] as const; })
  .sort((a, b) => b[0] - a[0] || a[1].localeCompare(b[1])).map((x) => x[1]).join(", ");

/** Countries whose GRIIS checklist lists this species, invasive ones first, then by code. */
export function griisPlaces(doc: any, key: any): GriisPlace[] {
  const entry = doc && doc.species ? doc.species[String(key)] : null;
  if (!entry || typeof entry !== "object") return [];
  const out: GriisPlace[] = [];
  for (const cc of Object.keys(entry)) {
    if (!/^[A-Z]{2}$/.test(cc)) continue;
    const e = entry[cc] || {};
    const em = String(e.em || "");
    if (em === "native") continue; // on the list only to say that it belongs there
    out.push({ country: cc, invasive: e.invasive === true, em, names: Array.isArray(e.names) ? e.names.map(String) : [],
      ...(em === "native and introduced" ? { also: "native" as const } : em === "uncertain" ? { also: "uncertain" as const } : {}), ...(Array.isArray(e.only) && e.only.length ? { only: e.only.map(String) } : {}) });
  }
  return out.sort((a, b) => Number(b.invasive) - Number(a.invasive) || a.country.localeCompare(b.country));
}

/** GRIIS listings in the countries a basin's records come from (basin shard `countries`). */
export function griisForCountries(doc: any, key: any, countries: any): GriisPlace[] {
  const codes = new Set(Object.keys(countries || {}).map((c) => c.toUpperCase()));
  return griisPlaces(doc, key).filter((p) => codes.has(p.country));
}

/** Short badge for a basin or country list; `name` turns a code into a country name, `esc` escapes HTML. */
export function griisBadgeHtml(places: GriisPlace[], name: any, esc: any, native = false): string {
  if (!places.length) return "";
  const shown = places.slice(0, 2).map((p) => whereOf(p, name)).join(", ") + (places.length > 2 ? ` +${places.length - 2}` : "");
  const invasive = places.some((p) => p.invasive);
  const moved = places.every((p) => p.also === "native"), unsure = places.every((p) => p.also === "uncertain");
  if (moved || unsure) {
    const said = moved ? `GRIIS lists it as both native and introduced in ${listOf(places.map((p) => ({ ...p, also: undefined })), name)}: native to parts of the country, and brought to other waters there.` : `GRIIS lists it in ${listOf(places.map((p) => ({ ...p, also: undefined })), name)} with an uncertain origin: native or introduced is not settled.`;
    return `<span class="est-badge est-griis griis-native" title="${esc(`${said} Country-level listing, not a statement about this basin.`)}">GRIIS: ${moved ? "native and introduced in" : "origin uncertain in"} ${esc(shown)}</span>`;
  }
  if (native) { // 2026-12-25: "introduced in Germany" beside a fish that is at home in this German river read as a contradiction
    const all = listOf(places, name, "invasive there"), islands = places.every((p) => p.only);
    return `<span class="est-badge est-griis griis-native" title="${esc(`Native in this river, as far as we know. GRIIS lists it as introduced in ${all}${islands ? "" : ": people have moved it to other waters of the country"}. Country-level listing, not a statement about this basin.`)}">GRIIS: ${islands ? "introduced in" : "introduced or moved in parts of"} ${esc(shown)}</span>`;
  }
  const title = `Listed in GRIIS as ${invasive ? "invasive / " : ""}introduced in ${listOf(places, name)}. Country-level listing, not a statement about this basin.`;
  return `<span class="est-badge est-griis" title="${esc(title)}">GRIIS: ${invasive ? "invasive" : "introduced"} in ${esc(shown)}</span>`;
}

/** One line for the species panel: every country whose GRIIS checklist lists the species. */
export function griisSummary(doc: any, key: any, name: any): string {
  const places = griisPlaces(doc, key);
  if (!places.length) return "";
  const list = listOf(places, name);
  return `Listed as introduced in ${places.length} ${places.length === 1 ? "country" : "countries"} by GRIIS: ${list}. A country can be on this list and still have native populations: the species was then moved to other waters there.`;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" } as Record<string, string>)[c]);
/** 2027-01-02: the same as HTML. A long list (the guppy: 81 countries) is folded, with the number before it. */
export function griisSummaryHtml(doc: any, key: any, name: any): string {
  const places = griisPlaces(doc, key), said = griisSummary(doc, key, name);
  if (!said) return "";
  const end = `<span class="muted">Country-level only.</span>`;
  if (places.length <= 12) return `${esc(said)} ${end}`;
  const [, list, rest] = /^[^:]+: (.*?)\. (A country can .*)$/.exec(said) || [];
  return list ? `<details><summary>Listed as introduced in ${places.length} countries by GRIIS</summary><p>${esc(list)}.</p></details>${esc(rest)} ${end}` : `${esc(said)} ${end}`;
}

/** Plain text for reports and CSV. */
export function griisText(places: GriisPlace[], name: any, native = false): string {
  if (!places.length) return "";
  if (native) return `GRIIS: introduced or moved in parts of ${listOf(places, name, "invasive there")}; native or presumed native in this basin`;
  return `GRIIS (country-level): ${listOf(places, name)}`;
}

// 2026-12-13: a species GRIIS does not list for this basin's country but lists as introduced elsewhere on the same
// continent (the guppy in Gabon: introduced in many African countries, not on Gabon's checklist). Said as a hint
// about the region, never as a statement about this country. Continents as data-pipeline/countries.py.
const BY_CONTINENT: Record<string, string> = {
  AF: "AO BF BI BJ BW CD CF CG CI CM CV DJ DZ EG EH ER ET GA GH GM GN GQ GW IO KE KM LR LS LY MA MG ML MR MU MW MZ NA NE NG RE RW SC SD SH SL SN SO SS ST SZ TD TF TG TN TZ UG YT ZA ZM ZW",
  AN: "AQ BV GS HM",
  AS: "AE AF AM AZ BD BH BN BT CC CN CX CY GE HK ID IL IN IQ IR JO JP KG KH KP KR KW KZ LA LB LK MM MN MO MV MY NP OM PH PK PS QA SA SG SY TH TJ TL TM TR TW UZ VN YE",
  EU: "AD AL AT AX BA BE BG BY CH CZ DE DK EE ES FI FO FR GB GG GI GR HR HU IE IM IS IT JE LI LT LU LV MC MD ME MK MT NL NO PL PT RO RS RU SE SI SJ SK SM UA VA XK",
  NA: "AG AI AW BB BL BM BQ BS BZ CA CR CU CW DM DO GD GL GP GT HN HT JM KN KY LC MF MQ MS MX NI PA PM PR SV SX TC TT US VC VG VI",
  OC: "AS AU CK FJ FM GU KI MH MP NC NF NR NU NZ PF PG PN PW SB TK TO TV UM VU WF WS",
  SA: "AR BO BR CL CO EC FK GF GY PE PY SR UY VE",
};
export const CONTINENT_NAME: Record<string, string> = { AF: "Africa", AN: "Antarctica", AS: "Asia", EU: "Europe", NA: "North America", OC: "Oceania", SA: "South America" };
const CONTINENT_OF: Record<string, string> = {};
for (const [k, codes] of Object.entries(BY_CONTINENT)) for (const cc of codes.split(" ")) CONTINENT_OF[cc] = k;

export function continentOf(cc: string): string {
  return CONTINENT_OF[String(cc || "").toUpperCase()] || "";
}

/** GRIIS listings on the continents of ``countries`` but outside those countries, by continent; empty when the
 * species is listed for one of the countries themselves (that is the country-level tag's job). */
export function griisSameContinent(doc: any, key: any, countries: any): { continent: string; places: GriisPlace[] }[] {
  const codes = new Set(Object.keys(countries || {}).map((c) => c.toUpperCase()));
  const all = griisPlaces(doc, key);
  if (!all.length || all.some((p) => codes.has(p.country))) return [];
  const conts = [...new Set([...codes].map(continentOf).filter(Boolean))];
  return conts.map((k) => ({ continent: k, places: all.filter((p) => p.also !== "uncertain" && continentOf(p.country) === k) })).filter((g) => g.places.length);
}

export function griisElsewhereText(groups: { continent: string; places: GriisPlace[] }[], name: any): string {
  return groups.map((g) => `Introduced elsewhere in ${CONTINENT_NAME[g.continent] || g.continent} (GRIIS): ${g.places.slice(0, 3).map((p) => whereOf(p, name)).join(", ")}${g.places.length > 3 ? ` +${g.places.length - 3}` : ""}`).join("; ");
}

export function griisElsewhereBadgeHtml(groups: { continent: string; places: GriisPlace[] }[], name: any, esc: any): string {
  if (!groups.length) return "";
  const g = groups[0];
  const title = `Not on this country's GRIIS checklist, but listed as introduced in ${g.places.map((p) => whereOf(p, name)).join(", ")}. A hint about the region, not a statement about this basin.`;
  return `<span class="est-badge est-griis griis-elsewhere" title="${esc(title)}">Introduced elsewhere in ${esc(CONTINENT_NAME[g.continent] || g.continent)}</span>`;
}
