// 2026-12-31: which species on our maps CITES lists, for a badge of its own. Trade law only: it is no measure of how threatened a
// species is (Red List), nor by itself a reason to hide where it lives (sensitive.ts), nor a country's own ban on catching it.
// Copied from the list that Australian law publishes of the CITES appendices, in force February 7, 2025, and compared with the
// U.S. Fish and Wildlife Service's bulletin of January 13, 2026 on the changes of March 5, 2026, which touch none of these.
// Check again when CITES meets next. Not here: freshwater mussels (some are listed; we have not read that part of a current list).
// Unit-tested in tests/cites.test.mts.
export const CITES_AS_OF = "March 5, 2026";
export const CITES_SOURCES = [
  { name: "List of CITES species, Australian Government, in force February 7, 2025", url: "https://www.legislation.gov.au/F2006B11595/2025-02-07/2025-02-07/text/original/epub/OEBPS/document_1/document_1.html" },
  { name: "Changes of March 5, 2026, U.S. Fish and Wildlife Service", url: "https://www.fws.gov/sites/default/files/documents/2026-01/ole-public-bulletin-cites-cop20-amendments-to-appendices-i-and-ii-pb-26-001-01_13_2026.pdf" },
];

export interface CitesEntry { appendix: "I" | "II" | "III"; by: string; note: string } // by: the countries that asked for a listing in Appendix III
type Row = [string, "I" | "II" | "III", string?, string?];

const SPECIES: Row[] = [
  ["Acipenser brevirostrum", "I"], ["Acipenser sturio", "I"], ["Chasmistes cujus", "I"], ["Probarbus jullieni", "I"], ["Scleropages formosus", "I"], ["Pangasianodon gigas", "I"], ["Totoaba macdonaldi", "I"],
  ["Anguilla anguilla", "II"], ["Caecobarbus geertsii", "II"], ["Arapaima gigas", "II"], ["Neoceratodus forsteri", "II"],
  ["Hypancistrus zebra", "II", "", "No wild-caught fish may be exported for trade (a zero quota)."],
  ...["albimaculata", "henlei", "jabuti", "leopoldi", "marquesi", "signata", "wallacei"].map((e): Row => [`Potamotrygon ${e}`, "II"]),
  ...["constellata", "magdalenae", "motoro", "orbignyi", "schroederi", "scobina", "yepezi"].map((e): Row => [`Potamotrygon ${e}`, "III", "Brazil and Colombia"]),
  ["Paratrygon aiereba", "III", "Colombia"],
  ...["Hyloxalus azureiventris", "Allobates femoralis", "Allobates hodli", "Allobates myersi", "Allobates zaparo", "Anomaloglossus rufulus"].map((n): Row => [n, "II"]),
  // crocodilians (2027-01-01): a species with populations in both appendices is given as I, and the note names those in II
  ...["Alligator sinensis", "Crocodylus intermedius", "Crocodylus mindorensis", "Crocodylus palustris", "Crocodylus rhombifer", "Crocodylus siamensis", "Mecistops cataphractus", "Osteolaemus tetraspis", "Osteolaemus osborni", "Tomistoma schlegelii", "Gavialis gangeticus"].map((n): Row => [n, "I"]),
  ["Mecistops leptorhynchus", "I", "", "The appendix names it under Mecistops cataphractus, from which it was split."],
  ["Crocodylus suchus", "I", "", "The appendix names it under the Nile crocodile, from which it was split."],
  ["Caiman latirostris", "I", "", "Populations of Argentina and Brazil are in Appendix II: trade needs a permit, and Brazil exports no wild ones commercially."],
  ["Melanosuchus niger", "I", "", "Populations of Brazil and Ecuador are in Appendix II: trade needs a permit."],
  ["Crocodylus acutus", "I", "", "Populations of Cuba, Mexico and a part of Córdoba in Colombia are in Appendix II: trade needs a permit."],
  ["Crocodylus moreletii", "I", "", "Populations of Belize and Mexico are in Appendix II: trade needs a permit."],
  ["Crocodylus niloticus", "I", "", "Populations of several countries of eastern and southern Africa, and of Egypt, are in Appendix II: trade needs a permit."],
  ["Crocodylus porosus", "I", "", "Populations of Australia, Indonesia, Malaysia, Papua New Guinea and the Palawan islands of the Philippines are in Appendix II: trade needs a permit."],
  ["Caiman crocodilus", "II", "", "One subspecies, apaporiensis of Colombia, is in Appendix I."],
  // freshwater mammals (2027-01-01). Otters without a line of their own in Appendix I are in II through the subfamily, dolphins through the order
  ...["Aonyx cinereus", "Lontra provocax", "Lutra lutra", "Lutrogale perspicillata", "Pteronura brasiliensis", "Platanista gangetica", "Platanista minor", "Sotalia fluviatilis", "Lipotes vexillifer", "Trichechus inunguis", "Trichechus senegalensis"].map((n): Row => [n, "I"]),
  ...["Lontra canadensis", "Lutra sumatrana", "Aonyx capensis", "Hydrictis maculicollis", "Hippopotamus amphibius", "Choeropsis liberiensis", "Inia geoffrensis"].map((n): Row => [n, "II"]),
  ["Lontra longicaudis", "I", "", "The appendix also names the otters of Central America and the Pacific side, counted here as the same species."],
  ["Aonyx congicus", "I", "", "Appendix I covers the otters of Cameroon and Nigeria; those of other countries are in Appendix II: trade needs a permit."],
];
const GENERA: Row[] = [["Potamotrygon", "III", "Brazil"], ["Hippocampus", "II"], ...["Crocodylus", "Mecistops", "Osteolaemus", "Alligator", "Caiman", "Melanosuchus", "Paleosuchus", "Gavialis", "Tomistoma"].map((n): Row => [n, "II"]),
  ...["Adelphobates", "Ameerega", "Andinobates", "Dendrobates", "Epipedobates", "Excidobates", "Minyobates", "Oophaga", "Phyllobates", "Ranitomeya"].map((n): Row => [n, "II"])];
const FAMILIES: Row[] = [["Acipenseridae", "II"], ["Polyodontidae", "II"], ["Pristidae", "I"], ["Carcharhinidae", "II"]];

const entry = (r: Row | undefined): CitesEntry | null => (r ? { appendix: r[1], by: r[2] || "", note: r[3] || "" } : null);

/** A species' CITES listing: its own, else its genus's, else its family's. `others`: names it had before. */
export function citesOf(name: string, family = "", others: string[] = []): CitesEntry | null {
  const two = (n: string) => String(n || "").trim().split(/\s+/).slice(0, 2).join(" ");
  const names = [name, ...others].map(two);
  return entry(SPECIES.find((r) => names.includes(r[0])) || GENERA.find((r) => r[0] === names[0].split(" ")[0]) || FAMILIES.find((r) => r[0] === family));
}

const WHAT = { I: "international trade in wild-caught ones is banned, with few exceptions", II: "international trade needs a permit", III: "" };
export function citesText(c: CitesEntry): string {
  return `CITES Appendix ${c.appendix}: ${c.appendix === "III" ? `listed at the request of ${c.by}; international trade needs papers` : WHAT[c.appendix]}.${c.note ? ` ${c.note}` : ""}`;
}
export const CITES_ABOUT = `CITES regulates trade between countries. It does not say how threatened a species is, and a country may have stricter rules of its own. Lists read as of ${CITES_AS_OF}; a species without this badge may still be protected.`;

export function citesBadgeHtml(c: CitesEntry | null, esc: (s: any) => string): string {
  return c ? `<span class="cites-badge" title="${esc(`${citesText(c)} ${CITES_ABOUT}`)}">CITES ${c.appendix}</span>` : "";
}
/** The line of a species report: the listing in words, with its source. */
export function citesLineHtml(c: CitesEntry | null, esc: (s: any) => string): string {
  return c ? `<div class="muted-note cites-line">${citesBadgeHtml(c, esc)} ${esc(citesText(c))} <a href="${esc(CITES_SOURCES[0].url)}" target="_blank" rel="noopener noreferrer">The list</a>, as of ${esc(CITES_AS_OF)}. It is about trade, not about how threatened the species is.</div>` : "";
}
