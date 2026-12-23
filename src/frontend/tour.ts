// Stage 19 part 4: a guided tour for first-time visitors and GBIF Ebbe Nielsen Challenge judges.
// Pure parts here (tests/tour.test.mts): the steps, which of them apply, and where the popover goes.
// app.ts draws it: a ring around each part of the page and a popover with Back / Next / Close; Esc closes,
// the arrow keys step. Offered (not started) on a first visit; started by ?tour=1 or the "Tour" button.

export interface TourStep {
  id: string;
  target: string; // CSS selector; the step is skipped when nothing visible matches
  title: string;
  text: string;
}

export const TOUR_STEPS: TourStep[] = [
  { id: "map", target: ".map-viewport", title: "Species by river basin",
    text: "The outlines are river basins from HydroBASINS; the dots are GBIF records. Colour basins by (Map layers) shades them by records, species or climate. Click a basin to see its species." },
  { id: "search", target: "#taxon-search-row", title: "Find a species, genus or family",
    text: "Type a scientific or common name, or an old synonym: the map shows only that group. Any species name you see opens its own species page, with photos and the basins it lives in." },
  { id: "locality", target: "#loc-search-row", title: "Find a locality",
    text: "Search the place names that collectors and museums wrote on the records, such as a pool, a village or a collection code, and go straight there." },
  { id: "featured", target: "#featured-card", title: "Featured views",
    text: "One click to a map worth seeing: invasive snakeheads and tilapias, Lake Malawi cichlids, annual killifishes and more." },
  { id: "dataset", target: "#dataset-row", title: "Several maps",
    text: "Killifishes, cichlids, rainbowfishes, poison dart frogs and an invasive-species watch list. Each is built from its own GBIF download, cited by DOI." },
  { id: "dots", target: "#dot-mode", title: "Colour the records",
    text: "Colour the record dots by family or by genus (the ten most recorded in view), and click a name in the key to show only that group." },
  { id: "metric", target: "#select-metric", title: "Colour the basins",
    text: "By records, species or threatened species, records stated as introduced, or the basin's climate, forest, lakes and human footprint." },
  { id: "details", target: ".inspector", title: "Basin and record details",
    text: "A clicked basin shows its species, climate and a printable report. A clicked record shows its photos and a confidence label with the reasons." },
  { id: "panels", target: ".panel-tab-right", title: "Make room for the map",
    text: "Drag the edge of a panel to resize it, or use these tabs to hide and show the side panels. The details panel opens by itself when you click a basin or a record." },
  { id: "localities", target: "#btn-localities", title: "Your localities",
    text: "Paste or open your own list of places: they are placed in basins and checked against the names, all in your browser. Places without coordinates can be matched to GBIF localities." },
  { id: "share", target: "#btn-share-view", title: "Share or embed",
    text: "A link that opens exactly this view, or a map for any website: plain HTML, a WordPress plugin, Wix or Google Sites." },
  { id: "export", target: "#btn-export", title: "Export a map",
    text: "A PNG or PDF with legend, scale, the GBIF download DOI and data credits, ready for a talk or a paper." },
  { id: "contribute", target: "#auth-area", title: "Contribute records",
    text: "Sign in with ORCID to submit an observation. A reviewer checks it before it is published, with your ORCID iD as the recorder; places of sensitive species are generalised." },
  { id: "doi", target: "#badge-doi", title: "Citable data",
    text: "Every map is a versioned release of a GBIF download with its own DOI. Cite it, and the records' publishers get the credit." },
];

export const TOUR_SEEN_KEY = "bm.tourSeen";

export interface Rect { left: number; top: number; width: number; height: number }
export interface Placement { left: number; top: number; side: string }

/**
 * Where the popover goes: beside the target if it fits (right, then left), else below, else above, else over the
 * target's top; always kept inside the viewport with an 8 px margin. On narrow screens (< 560 px) it sits at the
 * bottom of the screen.
 */
export function placePopover(target: Rect, pop: { width: number; height: number }, view: { width: number; height: number }, gap = 12): Placement {
  const m = 8;
  const clampX = (x: number) => Math.max(m, Math.min(x, view.width - pop.width - m));
  const clampY = (y: number) => Math.max(m, Math.min(y, view.height - pop.height - m));
  if (view.width < 560) return { left: clampX((view.width - pop.width) / 2), top: Math.max(m, view.height - pop.height - m), side: "sheet" };
  const right = target.left + target.width + gap;
  const midY = target.top + target.height / 2 - pop.height / 2;
  if (right + pop.width + m <= view.width) return { left: right, top: clampY(midY), side: "right" };
  const left = target.left - gap - pop.width;
  if (left >= m) return { left, top: clampY(midY), side: "left" };
  const midX = target.left + target.width / 2 - pop.width / 2;
  const below = target.top + target.height + gap;
  if (below + pop.height + m <= view.height) return { left: clampX(midX), top: below, side: "below" };
  const above = target.top - gap - pop.height;
  if (above >= m) return { left: clampX(midX), top: above, side: "above" };
  return { left: clampX(midX), top: clampY(target.top + m), side: "over" };
}

/** Steps whose target is on the page and visible (isVisible decides; app.ts passes a DOM check). */
export function activeSteps(steps: TourStep[], isVisible: any): TourStep[] {
  return steps.filter((s) => isVisible(s.target));
}

/** Whether to offer the tour: not in an embedded map, not once seen, not when the address opens a shared view. */
export function shouldOfferTour(search: string, seen: boolean, ownAddress = ""): boolean {
  const p = new URLSearchParams(search);
  if (p.get("embed") === "1" || seen) return false;
  if (ownAddress && search === ownAddress) return true; // 2026-12-23: reloaded with the note still open
  for (const k of ["v", "taxon", "report", "pin", "tr"]) if (p.has(k)) return false;
  return true;
}
