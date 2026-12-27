// 2026-12-11: colour record dots by family or genus, and lighter dots, so dense maps stay readable.
// Families and genera come from the release's species index (the map's own taxonomy); tiles carry
// speciesKey, so colours are MapLibre expressions built here. Unit-tested in tests/dotcolor.test.mts.

export const DOT_MODES = ["one", "family", "genus", "species"]; // 2026-12-13: species
export const MAX_GROUP_COLOURS = 10;

/** Vivid, fully saturated colours with no earth tones (2026-12-11, user: muted olive, indigo and rose disappeared
 * into green and blue basin fills). Most common group first; the first four (pink, yellow, cyan, orange) stay
 * distinct with the common colour-vision deficiencies. Every dot also gets a dark outline (DOT_OUTLINE). */
export const GROUP_PALETTE = ["#ff1493", "#ffd400", "#00b7ff", "#ff6a00", "#8f00ff", "#e60026", "#c77dff", "#ff8fc8", "#2f5bff", "#ff00ff"];
export const OTHER_GROUP_COLOUR = "#d1d5db";
/** Thin dark ring around coloured dots, so they read on light and dark basin fills alike. */
export const DOT_OUTLINE = "#111827";
export const ONE_DOT_COLOUR = "#0284c7";

export interface DotGroup {
  label: string;
  keys: string[]; // species keys as strings
  total: number; // records in the whole release
  colour: string; // "" until coloured
  inView: number; // records in the current view (0 when not counted)
}

function genusOf(row: any): string {
  if (row && typeof row.genus === "string" && row.genus) return row.genus;
  const name = row && typeof row.name === "string" ? row.name.trim() : "";
  const first = name.split(/\s+/)[0] || "";
  return /^[A-Z][a-z]+$/.test(first) ? first : "";
}

/** Every family, genus or species in the species index, most recorded first (ties by name). */
export function speciesGroups(rows: any[], mode: string): DotGroup[] {
  const by = new Map<string, DotGroup>();
  for (const r of Array.isArray(rows) ? rows : []) {
    if (!r || r.key === undefined || r.key === null || r.key === "") continue;
    const label = mode === "family" ? (typeof r.family === "string" ? r.family : "") : mode === "genus" ? genusOf(r)
      : mode === "species" ? (typeof r.name === "string" ? r.name.trim() : "") : "";
    if (!label) continue;
    let g = by.get(label);
    if (!g) {
      g = { label, keys: [], total: 0, colour: "", inView: 0 };
      by.set(label, g);
    }
    g.keys.push(String(r.key));
    g.total += Number(r.occurrence_count) || 0;
  }
  return [...by.values()].sort((a, b) => b.total - a.total || a.label.localeCompare(b.label));
}

/** Family when the release spans several families, genus when one family has several genera, else one colour. */
export function defaultDotMode(rows: any[]): string {
  const withRecords = (Array.isArray(rows) ? rows : []).filter((r) => r && (Number(r.occurrence_count) || 0) > 0);
  // species whose family the release does not give (a map built from genera) have no colour by family: then by genus
  const all = withRecords.reduce((n, r) => n + Number(r.occurrence_count), 0);
  const families = speciesGroups(withRecords, "family");
  if (families.length > 1 && families.reduce((n, g) => n + g.total, 0) >= all / 2) return "family";
  if (speciesGroups(withRecords, "genus").length > 1) return "genus";
  return "one";
}

// 2026-12-27 (owner): the automatic view: families far out, then genera, then species, as the map is zoomed in.
/** From this zoom the dots are by genus, and from this one by species. */
export const AUTO_GENUS_ZOOM = 5;
export const AUTO_SPECIES_ZOOM = 7;
const AUTO_SLACK = 0.25; // a zoom resting on the border does not flip the colours back and forth

/** What the automatic view colours by at a zoom. `def` is the map's own colouring for the whole world (defaultDotMode): a map
 * of one family starts with genera, a map of one genus with one colour. `now` is the mode in use, or "". */
export function autoDotMode(zoom: number, def: string, severalSpecies: boolean, now = ""): string {
  const order = ["one", "family", "genus", "species"];
  const at = (z: number) => {
    const m = z >= AUTO_SPECIES_ZOOM && severalSpecies ? "species" : z >= AUTO_GENUS_ZOOM && def === "family" ? "genus" : def;
    return order.indexOf(m) < 0 ? "one" : m;
  };
  if (now && now !== at(zoom) && (now === at(zoom - AUTO_SLACK) || now === at(zoom + AUTO_SLACK))) return now;
  return at(zoom);
}

/** Species key -> group label. */
export function keyIndex(groups: DotGroup[]): Map<string, string> {
  const out = new Map<string, string>();
  for (const g of groups) for (const k of g.keys) out.set(k, g.label);
  return out;
}

/** Records per group among map features (each feature's ``count``, default 1). Overview features of
 * the ``group_bins`` layer carry the group itself in ``labelProp`` ("family" or "genus"). */
export function countFeatures(features: any[], index: Map<string, string>, labelProp?: string): Map<string, number> {
  const out = new Map<string, number>();
  for (const f of features || []) {
    const p = f && f.properties ? f.properties : null;
    if (!p) continue;
    const own = labelProp && typeof p[labelProp] === "string" && p[labelProp] ? String(p[labelProp]) : "";
    if (!own && (p.speciesKey === undefined || p.speciesKey === null)) continue;
    const label = own || index.get(String(p.speciesKey));
    if (!label) continue;
    out.set(label, (out.get(label) || 0) + (Number(p.count) || 1));
  }
  return out;
}

/**
 * Colour the groups. Families keep one colour each wherever you look (the 10 most recorded in the
 * release); genera are too many for that, so the 10 most recorded in the current view get colours.
 * Returns the groups seen in the view (all groups when nothing was counted), most recorded first.
 */
export function colourGroups(groups: DotGroup[], mode: string, counts: Map<string, number> | null): DotGroup[] {
  const seen: Map<string, number> = counts || new Map<string, number>();
  const counted = seen.size > 0;
  const fixedRank = new Map<string, number>(groups.map((g, i) => [g.label, i]));
  const out = groups.map((g) => ({ ...g, inView: counted ? seen.get(g.label) || 0 : 0, colour: "" }));
  const shown = counted ? out.filter((g) => g.inView > 0) : out;
  shown.sort((a, b) => (counted ? b.inView - a.inView : 0) || b.total - a.total || a.label.localeCompare(b.label));
  if (mode === "family") {
    for (const g of shown) {
      const i = fixedRank.get(g.label) ?? MAX_GROUP_COLOURS;
      g.colour = i < MAX_GROUP_COLOURS ? GROUP_PALETTE[i] : OTHER_GROUP_COLOUR;
    }
  } else {
    shown.forEach((g, i) => { g.colour = i < MAX_GROUP_COLOURS ? GROUP_PALETTE[i] : OTHER_GROUP_COLOUR; });
  }
  return shown;
}

/** A colour for each dot from its speciesKey; groups without a palette colour fall to grey. */
export function groupColourExpression(coloured: DotGroup[]): any {
  const branches: any[] = [];
  for (const g of coloured) {
    if (!g.keys.length || !g.colour || g.colour === OTHER_GROUP_COLOUR) continue;
    branches.push(g.keys, g.colour);
  }
  if (!branches.length) return OTHER_GROUP_COLOUR;
  return ["match", ["to-string", ["get", "speciesKey"]], ...branches, OTHER_GROUP_COLOUR];
}

/** The same colours for ``group_bins`` overview dots, which carry the family or genus name itself. */
export function labelColourExpression(coloured: DotGroup[], labelProp: string): any {
  const branches: any[] = [];
  for (const g of coloured) {
    if (!g.colour || g.colour === OTHER_GROUP_COLOUR) continue;
    branches.push(g.label, g.colour);
  }
  if (!branches.length) return OTHER_GROUP_COLOUR;
  return ["match", ["get", labelProp], ...branches, OTHER_GROUP_COLOUR];
}

/** "Show only" for ``group_bins`` overview dots. */
export function labelFilter(label: string, labelProp: string): any[] | null {
  return label ? ["==", ["get", labelProp], label] : null;
}

/** Only one group's dots (the key's "show only"). */
export function groupFilter(group: DotGroup | null | undefined): any[] | null {
  if (!group || !group.keys.length) return null;
  return ["in", ["to-string", ["get", "speciesKey"]], ["literal", group.keys]];
}

/** A short signature of the colouring, to repaint only when it changes. */
export function colourSignature(coloured: DotGroup[]): string {
  return coloured.filter((g) => g.colour && g.colour !== OTHER_GROUP_COLOUR).map((g) => `${g.label}=${g.colour}`).join("|");
}

// Dot sizes: small when zoomed out so dense regions do not merge into one sheet, larger as you zoom in.
export const BIN_RADIUS: any = ["interpolate", ["linear"], ["zoom"],
  1, ["interpolate", ["linear"], ["ln", ["+", 1, ["get", "count"]]], 0, 1.2, 10, 4],
  4, ["interpolate", ["linear"], ["ln", ["+", 1, ["get", "count"]]], 0, 1.8, 10, 6],
  8, ["interpolate", ["linear"], ["ln", ["+", 1, ["get", "count"]]], 0, 2.5, 10, 11]];
export const GROUP_BIN_RADIUS: any = ["interpolate", ["linear"], ["zoom"],
  1, ["interpolate", ["linear"], ["ln", ["+", 1, ["get", "count"]]], 0, 1.6, 8, 3.2],
  5, ["interpolate", ["linear"], ["ln", ["+", 1, ["get", "count"]]], 0, 2.4, 8, 5],
  8, ["interpolate", ["linear"], ["ln", ["+", 1, ["get", "count"]]], 0, 3, 8, 7]];
export const RECORD_RADIUS: any = ["interpolate", ["linear"], ["zoom"], 8, 2.5, 13, 5];

/** Smaller dots are drawn last (on top), so a rare group is not hidden under a common one. */
export const SMALL_ON_TOP: any = ["-", 0, ["to-number", ["get", "count"], 1]];

/** 2026-12-13: what a group is called in keys and captions. */
export function dotNoun(mode: string, plural: boolean): string {
  if (mode === "family") return plural ? "families" : "family";
  if (mode === "species") return "species";
  return plural ? "genera" : "genus";
}
