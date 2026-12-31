// 2026-12-31: the words of the trade in plain ones: "What the words mean", a fold that opens by mouse, finger, keyboard and screen
// reader alike (details/summary), on the opening page, in the map's layers and at the foot of the river, habitat, compare and genus
// pages. Unit-tested in tests/glossary.test.mts.
export interface Term { name: string; text: string; url: string }
export const TERMS: Record<string, Term> = {
  gbif: { name: "GBIF", text: "The Global Biodiversity Information Facility: a free worldwide collection of records from museums, surveys and people with a camera. Every dot here is one of its records.", url: "https://www.gbif.org" },
  basin: { name: "River basin", text: "All the land whose rain ends up in one stretch of river.", url: "" },
  hydrobasins: { name: "HydroBASINS", text: "A world map that divides the land into river basins, in finer and finer steps. Our outlines come from it.", url: "https://www.hydrosheds.org/products/hydrobasins" },
  basinatlas: { name: "BasinATLAS", text: "Figures for each of those basins: rain, temperature, forest, farmland, dams and more. They describe the whole basin, not the stream where a fish was found.", url: "https://www.hydrosheds.org/hydroatlas" },
  col: { name: "Catalogue of Life", text: "The list of the world's species whose names we follow, old names included.", url: "https://www.catalogueoflife.org" },
  iucn: { name: "Red List", text: "How likely a species is to die out, judged worldwide by the IUCN: CR, EN and VU are threatened; DD means too little is known.", url: "https://www.iucnredlist.org" },
  doi: { name: "DOI", text: "A lasting address for a set of data, so that anyone can cite and find exactly what was used.", url: "https://www.doi.org" },
};
export const ALL_TERMS = Object.keys(TERMS);

export function glossHtml(ids: string[] = ALL_TERMS): string {
  return `<details class="gloss"><summary>What the words mean</summary><dl>${ids.filter((i) => TERMS[i]).map((i) => { const t = TERMS[i]; return `<dt>${t.name}</dt><dd>${t.text}${t.url ? ` <a href="${t.url}" target="_blank" rel="noopener noreferrer">${t.name}'s own site ↗</a>` : ""}</dd>`; }).join("")}</dl></details>`;
}

if (typeof document !== "undefined") {
  document.querySelectorAll("[data-gloss]").forEach((el) => { const ids = (el.getAttribute("data-gloss") || "").split(",").filter(Boolean); el.innerHTML = glossHtml(ids.length ? ids : ALL_TERMS); });
}
