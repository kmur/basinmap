// 2026-12-15: iNaturalist and Wikipedia links on species cards and pages. The site asks iNaturalist's public API
// for the species the reader opened (one request per name, kept for the visit) and links its taxon page, its
// observations and the Wikipedia article iNaturalist gives. Only an exact match on the scientific name of an
// active species counts; otherwise the link goes to iNaturalist's search for the name, never to a guessed species.
// Pure helpers (unit-tested in tests/inatlink.test.mts); app.ts does the request.

export interface InatTaxon {
  id: number;
  name: string;
  observations: number;
  wikipedia: string; // https URL on a wikipedia.org domain, or ""
}

const API = "https://api.inaturalist.org/v1/taxa";

/** The API request for a name (species and subspecies; active taxa only). */
export function inatQueryUrl(name: string): string {
  return `${API}?q=${encodeURIComponent(String(name || "").trim())}&is_active=true&per_page=10`;
}

/** The API request for a known iNaturalist taxon ID. */
export function inatTaxonUrl(id: any): string {
  return /^[1-9][0-9]*$/.test(String(id)) ? `${API}/${String(id)}` : "";
}

function cleanWikipedia(url: any): string {
  const s = String(url || "").trim();
  if (!s) return "";
  try {
    const u = new URL(s.replace(/^http:\/\//, "https://"));
    return u.protocol === "https:" && /(^|\.)wikipedia\.org$/.test(u.hostname) ? u.toString() : "";
  } catch (_err) {
    return "";
  }
}

/** The result whose scientific name is exactly `name` (case and spacing ignored), active, at species rank or
 * below; with `id` given, the result with that ID. Null when there is none. */
export function pickInatTaxon(doc: any, name: string, id: any = null): InatTaxon | null {
  const want = String(name || "").trim().replace(/\s+/g, " ").toLowerCase();
  const results: any[] = doc && Array.isArray(doc.results) ? doc.results : [];
  for (const r of results) {
    if (!r || typeof r.id !== "number" || r.is_active === false) continue;
    if (id !== null && id !== undefined && String(r.id) !== String(id)) continue;
    const n = String(r.name || "").trim().replace(/\s+/g, " ").toLowerCase();
    const lowRank = typeof r.rank_level === "number" ? r.rank_level <= 10 : /^(species|subspecies|variety|form|hybrid)$/.test(String(r.rank || ""));
    if ((id === null || id === undefined) && (n !== want || !lowRank)) continue;
    return { id: r.id, name: String(r.name || name), observations: Number(r.observations_count) || 0, wikipedia: cleanWikipedia(r.wikipedia_url) };
  }
  return null;
}

/** Links for the card: the taxon page and its observations, Wikipedia when known; with no match, iNaturalist's
 * search for the name. */
export function inatLinks(t: InatTaxon | null, name: string): { label: string; url: string; title: string }[] {
  const n = String(name || "").trim();
  if (!t) {
    return n ? [{ label: "iNaturalist", url: `https://www.inaturalist.org/taxa/search?q=${encodeURIComponent(n)}`, title: `Search iNaturalist for ${n}` }] : [];
  }
  const slug = t.name.replace(/[^A-Za-z0-9-]+/g, "-").replace(/^-+|-+$/g, "");
  const out = [
    { label: "iNaturalist", url: `https://www.inaturalist.org/taxa/${t.id}${slug ? `-${slug}` : ""}`, title: `${t.name} on iNaturalist` },
    { label: t.observations ? `iNaturalist observations (${t.observations.toLocaleString("en-US")})` : "iNaturalist observations",
      url: `https://www.inaturalist.org/observations?taxon_id=${t.id}`, title: `Observations of ${t.name} on iNaturalist` },
  ];
  if (t.wikipedia) out.push({ label: "Wikipedia", url: t.wikipedia, title: `${t.name} on Wikipedia (as linked by iNaturalist)` });
  return out;
}
