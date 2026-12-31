// 2026-12-24: country, state and basin checklists set apart the species that are only strays there, by the same rules as the
// river pages (riverlife.ts, data-pipeline/species_lite.py): one jar of the Chinese paddlefish mapped to Brazil does not
// make it a Brazilian fish. They stay listed, with the reason, and out of the counts until asked for.
// Unit-tested in tests/placedoubt.test.mts.
import { regionsOfCountry } from "./countryregions.ts";
import { OLD_NAMES } from "./oldnames.ts";
import { recordedAgain } from "./recordquality.ts";
import { SAME_FISH } from "./samefish.ts";
import { FOSSIL_WHY, LIFE_SKIP, THREATENED, isFossil, liteOf, standingOf, type RawSpecies } from "./riverlife.ts";

export { regionsOfCountry };

export const HYBRID_WHY = "A hybrid of two species, not a species of its own.";
export const DOUBT_WHY = "Nearly all its records are from another part of the world. Here it may be an aquarium or museum specimen, a released pet or a mistake.";
export const OLD_NAME_WHY = "An old name that only a few museum records from before 1960 carry. Today's species lists do not hold it as a species of its own.";
const SETTLED = 100; // records: too many to be a mistake (standingOf uses the same number)

export interface PlaceSpecies { key: string; name?: string; count: number; iucn?: string }

/** A country's or state's species that are only strays there: key -> why. `saidIntroduced`: the share (0 to 1) of a
 *  species' records in the country whose publisher says it was introduced: those are a statement, not a mistake. */
export function doubtfulInPlace(species: PlaceSpecies[], country: string, lite: any, saidIntroduced: (key: string) => number = () => 0, regionsOf?: (key: string) => string[], again?: (key: string) => boolean): Map<string, string> {
  const out = new Map<string, string>();
  // names that are no species of their own: a jar's old name, or a fish that is in the list under its other name too
  const listed = new Set((species || []).map((s) => String(s.key)));
  for (const s of species || []) {
    const same = SAME_FISH[String(s.key)];
    if (isFossil(s.name)) out.set(String(s.key), FOSSIL_WHY);
    else if (/ [×x] /.test(String(s.name))) out.set(String(s.key), HYBRID_WHY);
    else if (OLD_NAMES[String(s.key)]) out.set(String(s.key), OLD_NAME_WHY);
    else if (same && listed.has(same[1])) out.set(String(s.key), `Another name of ${same[2]}, which is in the list and counted there.`);
  }
  const regions = regionsOfCountry(country);
  if (!regions || !lite) return out;
  for (const s of species || []) {
    const { away, griis } = liteOf(lite, String(s.key));
    if (out.has(String(s.key)) || !away || Number(s.count) >= SETTLED || griis.includes(country) || griis.includes(`${country}!`)) continue;
    const from = away.split(" ").map((a) => a[0]);
    // the parts of the world this country reaches into, or, where known, those in which the species has its records there:
    // an arapaima in Washington is a stray although the United States reach into the Arctic part too
    const here = regionsOf?.(String(s.key));
    if ((here?.length ? here : [...regions]).every((r) => from.includes(r)) && saidIntroduced(String(s.key)) < 0.5 && !again?.(String(s.key))) out.set(String(s.key), DOUBT_WHY);
  }
  return out;
}

/** The parts of the world in which a species has its records in one country (species_basins.json). */
export function regionsHere(doc: any, country: string): (key: string) => string[] {
  return (key) => [...new Set(((doc && doc.species && doc.species[key]) || []).filter((r: any) => ((doc.basin_info || {})[String(r[0])] || [])[1] === country).map((r: any) => String(r[0])[0]))] as string[];
}

/** Is a species recorded again and again in one basin of a country, all of it in recent years (recordquality.ts)? */
export function againIn(doc: any, country: string): (key: string) => boolean {
  return (key) => ((doc && doc.species && doc.species[key]) || []).some((r: any) => ((doc.basin_info || {})[String(r[0])] || [])[1] === country && recordedAgain(r[2], r[1]));
}

/** The share of a species' records in one country that are stated as introduced (species_basins.json: rows
 *  [basin, first year, records, records stated as introduced]; basin_info: basin -> [name, country]). */
export function introducedShare(doc: any, country: string): (key: string) => number {
  return (key) => {
    let all = 0, said = 0;
    for (const r of (doc && doc.species && doc.species[key]) || []) {
      if (((doc.basin_info || {})[String(r[0])] || [])[1] !== country) continue;
      all += Number(r[2]) || 0;
      said += Number(r[3]) || 0;
    }
    return all ? said / all : 0;
  };
}

/** A basin's species that are doubtful there, or fishes of the sea: key -> why. `species`: rows of the basin's file, with the maps they are on. */
export function doubtfulInBasin(species: (RawSpecies & { maps?: { id: string }[] })[], hybasId: string, pfaf: string, countries: Record<string, number>, map: string, lite: any): Map<string, string> {
  const out = new Map<string, string>();
  if (!lite) return out;
  const all = Object.values(countries || {}).reduce((a, b) => a + (Number(b) || 0), 0);
  const here = Object.keys(countries || {}).filter((c) => Number(countries[c]) >= all * 0.05); // as mergeLife
  for (const s of species || []) {
    const { away, griis, sea } = liteOf(lite, String(s.taxonKey));
    const on = (s.maps || []).find((m) => m.id !== "invasive-watch" && !LIFE_SKIP.has(m.id)); // as on the river page
    const st = standingOf({ ...s, map: on ? on.id : map }, hybasId, here, griis, away, pfaf, sea);
    if ((st.standing === "doubtful" && st.by !== "far") || st.standing === "sea") out.set(String(s.taxonKey), st.why);
  }
  return out;
}

/** What is left of a list, with its counts; the rest is what was set apart. */
export function setApart<T extends { iucn?: string; iucnRedListCategory?: string }>(species: T[], keyOf: (s: T) => string, doubt: Map<string, string>): { kept: T[]; apart: T[]; threatened: number } {
  const kept = species.filter((s) => !doubt.has(keyOf(s)));
  return { kept, apart: species.filter((s) => doubt.has(keyOf(s))), threatened: kept.filter((s) => THREATENED.has(String(s.iucnRedListCategory || s.iucn || ""))).length };
}

/** The switch above a list, and what is behind it. "" when nothing was set apart. */
export function apartHtml(rows: { name: string; count: number; why: string }[], shown: boolean, esc: (s: any) => string, sea = false): string {
  if (!rows.length) return "";
  const n = rows.length;
  return `<details class="apart-box"><summary>${n} ${sea ? "species set apart as uncertain records or as fishes of the sea," : "species known only from uncertain records"} ${shown ? "included in" : "left out of"} the species counts and the list</summary>
    <ul>${rows.map((r) => `<li><em>${esc(r.name)}</em> <span class="muted">(${esc(r.count.toLocaleString("en-US"))} record${r.count === 1 ? "" : "s"})</span>: ${esc(r.why)}</li>`).join("")}</ul>
    <button type="button" class="btn btn-small btn-ghost" id="report-apart" aria-pressed="${shown}">${shown ? "Leave them out" : "Include them"}</button></details>`;
}
