// 2026-12-13: an autoplay demo for embeds and the site (demo=1, or demo=genus:Apistogramma / family:… / species:…).
// The map shows, step by step with a caption, what a visitor can do: colour the basins by climate, pick a group,
// zoom in to single records, open a basin's species list and change the background. Any click, scroll or key press
// by the viewer stops it. The steps and their captions are here (tested in tests/demo.test.mts); app.ts plays them.

export interface DemoTaxon { kind: string; label: string }

export type DemoStepId = "intro" | "layer" | "play" | "rain" | "rainmonth" | "taxon" | "isolate" | "overlays" | "records" | "basin" | "back" | "end";

export interface DemoStep {
  id: DemoStepId;
  caption: string;
  ms: number; // how long the step stays before the next one
}

const KINDS = ["genus", "family", "species"];

/** The demo a link asks for: null when none; a group when it names one (demo=genus:Apistogramma). */
export function parseDemo(search: string): { taxon: DemoTaxon | null } | null {
  const raw = new URLSearchParams(search || "").get("demo");
  if (raw === null) return null;
  const v = String(raw).trim();
  if (v === "0" || v === "off" || v === "false") return null; // the tour button switched off
  if (v === "" || v === "1" || v === "true") return { taxon: null };
  const at = v.indexOf(":");
  const kind = at > 0 ? v.slice(0, at).toLowerCase() : "";
  const label = at > 0 ? v.slice(at + 1).replace(/\s+/g, " ").trim().slice(0, 80) : "";
  return { taxon: KINDS.includes(kind) && /^[A-Za-z][A-Za-z .-]*$/.test(label) ? { kind, label } : null };
}

/** Whether an embed's owner switched the ▶ Tour button off (demo=0). */
export function demoButtonOff(search: string): boolean {
  const v = new URLSearchParams(search || "").get("demo");
  return v === "0" || v === "off" || v === "false";
}

/**
 * An address with its tour setting: "" (the button, the default: no parameter), "0" (no button), or "1" / "kind:name"
 * (plays by itself). Other parameters and the "#" part are untouched.
 */
export function withDemo(viewUrl: string, value: string): string {
  const hashAt = viewUrl.indexOf("#");
  const hash = hashAt >= 0 ? viewUrl.slice(hashAt) : "";
  const rest = hashAt >= 0 ? viewUrl.slice(0, hashAt) : viewUrl;
  const q = rest.indexOf("?");
  const base = q >= 0 ? rest.slice(0, q) : rest;
  const params = q >= 0 ? rest.slice(q + 1).split("&").filter((x) => x && x.split("=")[0] !== "demo") : [];
  if (value) params.push(`demo=${encodeURIComponent(value).replace(/%3A/gi, ":")}`);
  return `${base}${params.length ? `?${params.join("&")}` : ""}${hash}`;
}

/** The genus with most records among species rows (the demo's group when the link names none). */
export function busiestGenus(rows: any[]): string {
  const by = new Map<string, number>();
  for (const r of rows || []) {
    const g = String((r && (r.genus || String(r.name || "").split(" ")[0])) || "");
    if (g) by.set(g, (by.get(g) || 0) + Number(r.occurrence_count || 0));
  }
  let best = "";
  let n = -1;
  for (const [g, c] of by) if (c > n || (c === n && g < best)) { best = g; n = c; }
  return best;
}

/** 2026-12-14: a dot the tour may zoom to: its records, the colouring's value in its basin, and whether it fits the story. */
export interface TourDot { count: number; basinValue: number; fits: boolean; }

/**
 * 2026-12-14: which dot the tour zooms to. The busiest dot alone can tell the wrong story (an introduced guppy on an
 * island under a threatened-killifish colouring), so dots that fit the map's story come first (threatened species under
 * the threatened colouring, native records elsewhere), then the basin the colouring marks highest, then most records.
 */
export function pickTourDot(dots: TourDot[]): number {
  let best = -1;
  for (let i = 0; i < dots.length; i++) {
    if (best < 0) { best = i; continue; }
    const a = dots[i], b = dots[best];
    if (a.fits !== b.fits) { if (a.fits) best = i; continue; }
    if (a.basinValue !== b.basinValue) { if (a.basinValue > b.basinValue) best = i; continue; }
    if (a.count > b.count) best = i;
  }
  return best;
}

/** Whether a record fits the story of a colouring: threatened species for the threatened layer; not introduced elsewhere. */
export function dotFitsStory(layerId: string, iucn: string, introduced: boolean, threatenedInMap = false): boolean {
  if (layerId === "threatened_count") return ["CR", "EN", "VU"].includes(String(iucn || ""));
  // 2026-12-14: a map that shows a threatened species beside others (desert pupfish with introduced mollies) is its story
  if (threatenedInMap && !["introduced_species", "introduced_count", "risk", "spread"].includes(layerId)) return ["CR", "EN", "VU"].includes(String(iucn || ""));
  if (layerId === "introduced_species" || layerId === "introduced_count" || layerId === "risk" || layerId === "spread") return true;
  return !introduced;
}

export interface DemoOptions {
  mapTitle: string;
  caption: string; // the embed's caption, if any
  layerLabel: string; // the colouring already on the map ("" when outlines)
  layerMonthly: boolean; // that colouring is a monthly one (the tour presses Play)
  layerSeason?: boolean; // 2026-12-14: a rainy- or dry-season count (the tour shows the rainfall month by month)
  layerId?: string; // its id, for a note on how to read it (LAYER_NOTES)
  monthName: string; // its month
  rainfall: "monthly" | "annual" | "none"; // what the tour can show when the map has no colouring
  taxonLabel: string; // the map's group, or the one the tour picks ("" when none)
  taxonKind: string;
  taxonFromMap: boolean; // the group came with the map (the tour does not change it)
  firstGenus: string; // a genus from the key to show alone for a moment ("" to skip)
  overlays: string[]; // names of the maps overlaid
  placeNote?: string; // 2026-12-14: tt=: what the tour says at the place the link names (tb=)
}

/** 2026-12-13: how to read a colouring, for conservation and science maps: the caveat that matters. */
export const LAYER_NOTES: Record<string, string> = {
  threatened_count: "These are records of species listed as threatened (IUCN CR, EN, VU). The dots are records GBIF already publishes; basinmap.org rounds only positions it publishes itself.",
  introduced_species: "Introduced as stated by each record's publisher; many records do not say, so a pale basin is not proof that the fishes there are native.",
  introduced_count: "Introduced as stated by each record's publisher; many records do not say, so a pale basin is not proof that the fishes there are native.",
  sparse_records: "Basins with few or no records are survey gaps: an empty basin means not sampled, not that the fish is absent.",
  species_count: "Counts depend on how much each basin was sampled: compare with the records layer before calling a basin a hotspot.",
  spread: "Early years show where it was first recorded, recent ones where it has been found since; gaps can be gaps in sampling.",
  risk: "The trace follows the rivers downstream from the records: the basins it could reach next by water.",
};

/**
 * 2026-12-13: a tour of this map as it is: it keeps the map's view, colouring and group, shows them off (Play for a
 * monthly colouring, one genus alone from the key, the overlaid maps), zooms in to records and a basin nearby, and
 * comes back. Maps with no colouring are shown rainfall, then rainfall by month with Play.
 */
export function demoSteps(o: DemoOptions): DemoStep[] {
  const steps: DemoStep[] = [];
  const what = o.caption ? `${o.caption}: ` : "";
  steps.push({ id: "intro", ms: 5000, caption: `${what}${what ? "every" : "Every"} dot is a GBIF record on the ${o.mapTitle} map; the lines are river basins.` });
  if (o.layerLabel) {
    const note = o.layerId ? LAYER_NOTES[o.layerId] : "";
    steps.push({ id: "layer", ms: note ? 8000 : 5000, caption: `The basins are coloured by ${o.layerLabel.charAt(0).toLowerCase()}${o.layerLabel.slice(1)}. `
      + (note || "The legend reads the colours; Layers has rainfall, forest, elevation and more.") });
    if (o.layerMonthly) steps.push({ id: "play", ms: 13000, caption: `Play steps through the year, a month a second, from ${o.monthName || "January"}: watch where the colours change with the seasons.` });
    // 2026-12-14: a season count comes from the months: show them, switched to rainfall by month with Play
    if (o.layerSeason && o.rainfall === "monthly") steps.push({ id: "rainmonth", ms: 15500, caption: "The months behind those colours: rainfall by month from January, with Play stepping through the year. Watch the rains arrive and leave: where they leave for months, pools dry out." });
  } else if (o.rainfall !== "none") {
    steps.push({ id: "rain", ms: 5000, caption: "Colour the basins by a layer: here annual rainfall. Layers has temperature, forest, elevation and more." });
    if (o.rainfall === "monthly") steps.push({ id: "rainmonth", ms: 13000, caption: "Or by month: rainfall in January, then Play steps through the year to show the wet and dry seasons." });
  }
  if (o.taxonLabel) {
    const name = o.taxonKind === "species" || o.taxonKind === "group" ? o.taxonLabel : `${o.taxonLabel} (${o.taxonKind})`;
    steps.push({ id: "taxon", ms: 5500, caption: o.taxonFromMap
      ? `The dots are ${name}; the key names each colour.`
      : `Pick a species, genus or family: here ${name}. The key names each colour.` });
    if (o.firstGenus) steps.push({ id: "isolate", ms: 5000, caption: `Click a name in the key to show it alone: here ${o.firstGenus}. Click again to bring the others back.` });
  }
  if (o.overlays.length) {
    steps.push({ id: "overlays", ms: 5500, caption: `Rings are records from other maps laid over this one: ${o.overlays.join(", ")}.` });
  }
  if (o.placeNote) {
    // 2026-12-14: the link names a place and says why it matters
    steps.push({ id: "records", ms: 9000, caption: `${o.placeNote} Click a dot for who recorded it, when, and its GBIF page.` });
    steps.push({ id: "basin", ms: 7000, caption: "Its river basin: the species recorded there, the climate, and a printable report." });
  } else {
    steps.push({ id: "records", ms: 7000, caption: "Zoom in to see single records, and click one for who recorded it, when, and its GBIF page." });
    steps.push({ id: "basin", ms: 7000, caption: "Click a river basin for its species list, climate and a printable report." });
  }
  steps.push({ id: "back", ms: 3000, caption: "Back to where we started." });
  steps.push({ id: "end", ms: 0, caption: "Your turn: zoom, click dots and basins, and try the Layers button." });
  return steps;
}

/** 2026-12-14: a basin the tour may open: the map's records counted inside it near the chosen record, and its area. */
export interface TourBasin { id: string; records: number; areaKm2: number; lakePc?: number; }

/**
 * Which basin the tour opens: the one holding most of the map's records near the chosen record, leaving out slivers
 * (under 25 km², such as a shoreline scrap of a lake basin) and basins that are mostly lake, when another basin has records too.
 */
export function pickTourBasin(basins: TourBasin[]): string {
  const real = basins.filter((b) => b.records > 0);
  // not a sliver, and not a basin that is mostly lake (the Salton Sea itself)
  const big = real.filter((b) => !(b.areaKm2 > 0 && b.areaKm2 < 25) && !((b.lakePc || 0) >= 50));
  const pool = big.length ? big : real;
  let best: TourBasin | null = null;
  for (const b of pool) if (!best || b.records > best.records) best = b;
  return best ? best.id : "";
}
