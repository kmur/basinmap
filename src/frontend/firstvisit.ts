// 2026-12-22: plain words for a first visit: the welcome note, the label on a basin under the mouse, and a basin's
// name and size on its card. Pure functions, unit-tested in tests/firstvisit.test.mts.

/** The welcome note's first line, for the map that is open. */
export function welcomeLead(datasetId: string, title: string): string {
  if (!datasetId || datasetId === "default") return "Killifishes around the world.";
  const t = String(title || "").trim().replace(/\.+$/, "");
  return t ? `${t}.` : "Freshwater life around the world.";
}

export const WELCOME_TEXT = "The dots are published records: sightings and museum specimens. Click a river basin to see which species are recorded there.";

/** The welcome note's button for the map picker (left out when there is only one map). */
export function mapsButtonText(count: number): string {
  return `Choose from ${count} maps`;
}

/** A basin's name for people. Most basins have only a code for a name ("HydroBASINS 782913 · Gabon"): the card then
 *  says "River basin · Gabon" and gives the codes at its end. */
export function basinHeading(name: unknown): string {
  const n = String(name ?? "").trim();
  const m = /^HydroBASINS\s+\S+\s*(?:·\s*(.+))?$/.exec(n);
  if (m) return m[1] ? `River basin · ${m[1]}` : "River basin";
  return n || "River basin";
}

/** What size of basin this is, in words. */
export function basinSize(level: unknown): string {
  const n = Number(level);
  if (!Number.isFinite(n) || n <= 0) return "";
  return n <= 3 ? "Major river basin" : n <= 6 ? "Medium-sized river basin" : "Small catchment";
}

/** The second line of the label under the mouse. */
export function hoverHint(records: unknown): string {
  const n = Number(records) || 0;
  return n > 0 ? "Click for species and habitat" : "No records yet · click for habitat";
}
