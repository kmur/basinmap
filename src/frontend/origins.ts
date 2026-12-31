/** At the foot of a person's page: which kind of fact comes from whom. A link to somebody's site is not a source, so Bionomia's line says what we do and do not have from there. */
export type PageKind = "collector" | "ichthyologist" | "illustrator";
const out = (url: string, text: string) => `<a href="${url}" target="_blank" rel="noopener noreferrer">${text}</a>`;

const SPECIMENS: [string, string] = ["Specimens, dates, places and labels", `the museums’ own catalogs, through ${out("https://www.gbif.org", "GBIF")}. Who collected, gave or identified a specimen is what the museum wrote; the numbers on this page are counted from these records.`];
const PLACES: [string, string][] = [
  ["Today’s names of places", "our own reading, each with its source, under a label whose place has another name now or lies in another country than the museum gives. The label and the museum’s country are not changed."],
  ["Places kept back", "a choice of this site: for a threatened or traded species this page has no place, number or link. GBIF and the museums publish under rules of their own, and our maps show the points that GBIF publishes, no closer than a river basin at first."]];
const NAMES: [string, string] = ["Species names, authors and years", `${out("https://www.catalogueoflife.org", "Catalogue of Life")} and the GBIF Backbone Taxonomy.`];
const DRAWINGS: [string, string] = ["Drawings and their labels", "the museum or library named beside each drawing."];
const ALL: [string, string][] = [
  ["The biography", "written for this site from the sources named under it: obituaries, museum pages, old books and journals, encyclopedias."],
  ["Who the person is", `the ${out("https://www.wikidata.org", "Wikidata")} number, where the page has one. It only tells people of the same name apart.`],
  ["Connections with other people", "worked out by basinmap from the records and names above, then accepted by the editor; some come from the sources of the biography."],
  ["Bionomia", `the button “Specimens on Bionomia” is only a link: Bionomia has not checked this page, and our numbers do not come from there. The one exception is marked “according to Bionomia”: who collected a species’ first specimen, taken from its ${out("https://doi.org/10.5281/zenodo.24706004", "public files")} of December 1, 2026, and earlier (CC0), read by record number and accepted one by one.`],
];

export function origins(kind: PageKind): string {
  const rows = [...(kind === "illustrator" ? [DRAWINGS] : [SPECIMENS, ...PLACES]), NAMES, ...ALL];
  return `<details class="col-more"><summary>Where each kind of fact on this page comes from</summary><ul>${rows.map(([what, from]) => `<li><strong>${what}:</strong> ${from}</li>`).join("")}</ul></details>`;
}
