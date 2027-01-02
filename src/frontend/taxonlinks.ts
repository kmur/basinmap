// 2027-01-01: every address outside the site that names a taxon is made here. An identifier is used only in the list it belongs to:
// - Catalogue of Life keys ("33HLW") are our own species keys, those of the extended release. Since GBIF took that release as its
//   taxonomy its pages are /taxon/<the same key>; /species/<number> is the old backbone's (data-blog.gbif.org, "catalogue-of-life-
//   taxonomic-backbone", gives https://www.gbif.org/taxon/Q2M4 as an example).
// - FishBase opens a species by its name. Where FishBase has another name than ours, its own is used (`fishbase_name`).
// - Eschmeyer's Catalog by genus: its own number of a name is not in our data.
// - The IUCN Red List by a search for the name: we hold its category, not its assessment numbers.
// No page is made up: what does not look like an identifier of that list gives "".

const enc = encodeURIComponent;
export const isColKey = (key: unknown): boolean => /^(?=.*[A-Z])[1-9A-Z][0-9A-Z]{0,7}$/.test(String(key ?? "")) || /^[1-9][0-9]{2,4}$/.test(String(key ?? ""));
export const colUrl = (key: unknown): string => (isColKey(key) ? `https://www.catalogueoflife.org/data/taxon/${enc(String(key))}` : "");
export const gbifTaxonUrl = (key: unknown): string => (isColKey(key) ? `https://www.gbif.org/taxon/${enc(String(key))}` : "");
/** A key of GBIF's old backbone taxonomy: a number. */
export const gbifBackboneUrl = (key: unknown): string => (/^[1-9][0-9]*$/.test(String(key ?? "")) ? `https://www.gbif.org/species/${enc(String(key))}` : "");
/** Where no identifier is known: a search by the scientific name, never a made-up page. */
export const gbifSearchUrl = (name: string): string => `https://www.gbif.org/species/search?q=${enc(name)}`;
export const iucnSearchUrl = (name: string): string => `https://www.iucnredlist.org/search?query=${enc(name)}&searchType=species`;

const NOT_NAMED = new Set(["sp", "spp", "cf", "aff"]);
export const pairOf = (name: string): [string, string] | null => { const m = /^([A-Z][a-z-]+) ([a-z-]+)$/.exec(String(name || "")); return m && !NOT_NAMED.has(m[2]) ? [m[1], m[2]] : null; };
export const fishbaseUrl = (name: string): string => { const p = pairOf(name); return p ? `https://www.fishbase.se/summary/${enc(p[0])}-${enc(p[1])}.html` : ""; };
/** 2026-12-31: Eschmeyer's Catalog of Fishes: its list of the names described in a genus. By genus, never by species: the Catalog can
 *  hold a species under another genus than the Catalogue of Life, and its own number of a name is not in our data. */
export const catalogOfFishesUrl = (genus: string): string => `https://researcharchive.calacademy.org/research/ichthyology/catalog/fishcatget.asp?tbl=species&genus=${enc(genus)}`;

/** 2027-01-02: a mussel's own page at MolluscaBase, and the same at WoRMS, by its AphiaID (mollusca-ids.json); nothing without one. */
export const molluscaLinks = (id: unknown): { label: string; url: string }[] => (/^[1-9][0-9]{2,8}$/.test(String(id ?? ""))
  ? [["MolluscaBase", "https://www.molluscabase.org"], ["WoRMS", "https://www.marinespecies.org"]].map(([label, at]) => ({ label, url: `${at}/aphia.php?p=taxdetails&id=${id}` })) : []);

/** A few links out for a species in a list that someone opened: the same everywhere, by the kind of animal. */
export function referencesHtml(s: { key: string; name: string; iucn?: string }, fish: boolean, esc: (x: any) => string): string {
  const p = pairOf(s.name), out: [string, string][] = [["Catalogue of Life", colUrl(s.key)], ["GBIF", gbifTaxonUrl(s.key)]];
  if (fish && p) out.push(["FishBase", fishbaseUrl(s.name)], [`Catalog of Fishes: ${p[0]}`, catalogOfFishesUrl(p[0])]);
  if (s.iucn && s.iucn !== "NE") out.push(["IUCN Red List, search", iucnSearchUrl(s.name)]);
  const links = out.filter(([, u]) => u).map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(n)}</a>`);
  return links.length ? `<p class="rv-care">Look it up: ${links.join(" · ")}</p>` : "";
}
