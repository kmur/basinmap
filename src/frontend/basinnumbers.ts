// 2027-01-02: what the "basins" of a map count, in "About the data" (Ken's third round). Three numbers used to go under
// one word: the basins a map draws, those with any record, and those with a record named to species. A fourth, the map
// squares (tiles) its files are cut into, counts nothing on the ground.
// The numbers come from the map's manifest (since 2027-01-02) or, for earlier releases, from map-views.json, made by
// data-pipeline/basin_maps.py; without either, a map that draws only its own basins has a record in each of them.
// Tested in tests/basinnumbers.test.mts.

export const WHOLE_WORLD = 10_000; // a map that draws more basins than this draws those without records too

export interface BasinNumbers { drawn: number; records: number | null; named: number | null }

/** listed: [release, basins with a record, basins with a record named to species]. */
export function basinNumbers(manifest: any, listed?: [string, number, number] | null): BasinNumbers {
  const c = manifest?.counts || {}, drawn = Number(c.basins) || 0;
  if (c.basins_with_records !== undefined) return { drawn, records: Number(c.basins_with_records), named: c.basins_with_species === undefined ? null : Number(c.basins_with_species) };
  if (listed && listed[0] === manifest?.current_version) return { drawn, records: listed[1], named: listed[2] };
  return { drawn, records: drawn < WHOLE_WORLD ? drawn : null, named: null };
}

export function basinNumbersHtml(manifest: any, listed?: [string, number, number] | null): string {
  const { drawn, records, named } = basinNumbers(manifest, listed), n = (v: number) => v.toLocaleString("en-US");
  if (!drawn) return "";
  const out: string[] = [];
  if (records !== null) out.push(`<strong>Basins with records:</strong> ${n(records)}${named !== null && named < records ? `, ${n(named)} of them with a record named to species` : ""}`);
  if (records === null || drawn > records) out.push(`<strong>Basins drawn:</strong> ${n(drawn)}, also where there are no records`);
  return `${out.join("<br/>")} <span class="muted">(HydroBASINS level 6)</span><br/>`;
}

