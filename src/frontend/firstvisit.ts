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

/** A basin's name for people. Most basins have only a code for a name ("HydroBASINS 742679"): the card then says
 *  "River basin", with the countries its records come from once they are known, and gives the codes at its end. */
export function basinHeading(name: unknown, places: string[] = []): string {
  const n = String(name ?? "").trim();
  if (n && !/^HydroBASINS\s+\S+$/.test(n)) return n;
  if (!places.length) return "River basin";
  return `River basin · ${places.length > 3 ? `${places.slice(0, 2).join(", ")} and ${places.length - 2} more` : places.join(", ")}`;
}

/** The countries a basin's records come from, most records first. A country with under 5% of them is left out: that
 *  is usually a wrong country code or a point just over a border, not part of the basin. */
export function recordCountries(counts: any): string[] {
  const rows = Object.entries(counts && typeof counts === "object" ? counts : {})
    .map(([code, n]) => [code, Number(n) || 0] as [string, number])
    .filter(([code, n]) => /^[A-Z]{2}$/.test(code) && code !== "ZZ" && n > 0)
    .sort((a, b) => b[1] - a[1]);
  const all = rows.reduce((sum, [, n]) => sum + n, 0);
  return rows.filter(([, n]) => n >= all * 0.05).map(([code]) => code);
}

/** The basin in a sentence or two, above the figures. */
export function basinSummary(b: { records?: unknown; species?: unknown; threatened?: unknown; introduced?: unknown; minYear?: unknown; maxYear?: unknown }): string {
  const n = (v: unknown) => { const x = Number(v); return Number.isFinite(x) && x > 0 ? Math.round(x) : 0; };
  const [records, species, threatened, introduced, from, to] = [b.records, b.species, b.threatened, b.introduced, b.minYear, b.maxYear].map(n);
  if (!records) return "No records on this map here. That often means nobody has surveyed or published here, not that these species are absent.";
  const f = (x: number) => x.toLocaleString("en-US");
  const years = !from || !to ? "" : from === to ? `, from ${to}` : `, ${from} to ${to}`;
  const out = [`${f(records)} record${records === 1 ? "" : "s"}${species ? ` of ${f(species)} species` : ", not named to species"}${years}.`];
  if (threatened) out.push(threatened === 1 ? "1 record is of a threatened species." : `${f(threatened)} records are of threatened species.`);
  if (introduced) out.push(`${f(introduced)} species ${introduced === 1 ? "is" : "are"} stated as introduced.`);
  return out.join(" ");
}

/** A position to about 10 km, for the map's middle: the address holds that, and may be shared. */
export function roughPlace(lon: number, lat: number): [number, number] {
  return [Math.round(lon * 10) / 10, Math.round(lat * 10) / 10];
}

/** What size of basin this is, in words. */
export function basinSize(level: unknown): string {
  const n = Number(level);
  if (!Number.isFinite(n) || n <= 0) return "";
  return n <= 3 ? "Major river basin" : n <= 6 ? "Medium-sized river basin" : "Small catchment";
}

/** Pixels around a dot that still count as a click on it. Zoomed out, dots lie so close that a wide margin leaves no
 *  basin to click; zoomed in, single small dots need it. Fingers always do. */
export function dotMargin(zoom: number, touch: boolean): number {
  return touch ? 14 : zoom < 7 ? 3 : 8;
}

/** The second line of the label under the mouse. */
export function hoverHint(records: unknown): string {
  const n = Number(records) || 0;
  return n > 0 ? "Click for species and habitat" : "No records yet · click for habitat";
}
