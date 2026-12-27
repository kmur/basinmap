// 2026-12-27: "Browse by country" and the places in the search while all fishes are shown together: how many species of
// fish each country and state has over every map, where the open map's own lists (the killifish) used to stand in. The
// numbers are those of /place, made with its rules by data-pipeline/place_counts.mts. Pure; tests/allplaces.test.mts.

type CountryRow = [code: string, continent: string, species: number, records: number];
type StateRow = [code: string, name: string, type: string, iso: string, species: number, records: number];
export interface PlaceCounts { schema: string; maps: [string, string][]; continents: [string, number][]; countries: CountryRow[]; states: StateRow[] }

export const PLACE_COUNTS = "basinmap-place-counts/1";

/** The file in the shape of a map's own list of places (countrymulti.ts browsePlaces); null when it is something else. */
export function parsePlaceCounts(doc: any): { continents: { code: string; species_count: number }[]; countries: any[] } | null {
  if (!doc || doc.schema !== PLACE_COUNTS || !Array.isArray(doc.countries) || !doc.countries.length) return null;
  const file = doc as PlaceCounts;
  const continentOf = new Map(file.countries.map((c) => [c[0], c[1]]));
  return {
    continents: file.continents.map(([code, species_count]) => ({ code, species_count })),
    countries: [
      ...file.countries.map(([code, continent, species_count, occurrence_count]) => ({ code, continent, species_count, occurrence_count })),
      ...(file.states || []).map(([code, name, type, iso, species_count, occurrence_count]) => {
        const country = code.split("-")[0];
        return { code, kind: "state", name, type, iso, country, continent: continentOf.get(country) || "", species_count, occurrence_count };
      }),
    ],
  };
}

/** The page of every fish of these countries and states. */
export const placeUrl = (codes: string[]): string => `/place?in=${codes.map(encodeURIComponent).join(",")}`;
