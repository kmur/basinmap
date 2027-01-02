// 2027-01-02: two databases write a placeholder where the date is missing: the Tasmanian Natural Values Atlas 1599-12-31 (46,616
// records) and a Japanese museum collection 1598-12-31 (26, a rainbow trout among them, three centuries before the first came to
// Japan). The platypus's timeline began in 1599. New builds leave those years out (PLACEHOLDER_DATES in ingest_gbif_download.py);
// this puts the files of releases built before right as they are read, with the next year GBIF has (data-pipeline/false_years.py).
// Only those two dates: Spain's survey of 1575, the fishery off Newfoundland and other real early records stay. The record itself
// keeps the date its source gives.

/** 2027-01-02: said under a species' years when they begin before Linnaeus's names of animals (1758). Pike 1604: the Atlas of Danish
 *  Fishes, which gives old observations by map square and year. Pike and perch 1650: a survey database of Lancashire that says January 1,
 *  1650, perhaps for a longer time. Neither can be shown to be a mistake, so the years stay as published. */
export const beforeNames = (year: number): string => (year > 0 && year < 1758
  ? `The earliest record is dated ${year}, before animals had scientific names. Such a record rests on an old observation that the publisher named and dated later, and the year can stand for a longer time. We show it as published.` : "");

const FALSE = new Set([1598, 1599]);
const BASINS: Record<string, Record<string, number>> = {"5060077790": {"68ZXN": 1940, "7R7B8": 1937, "7TJ29": 1979, "7TJ2H": 1983, "7TJ2T": 1992, "74WBV": 1800, "3F2VQ": 1976, "3F2W3": 1934, "3F2XG": 1976, "3F2XJ": 1885, "3F2XY": 1964, "6V3PB": 1905, "79CZL": 1904, "4N7H9": 1885, "45ML9": 1905}, "5060077660": {"7TJ22": 1981}, "4060041320": {"TM3G": 1985, "49JFF": 1967, "6XG35": 1954}};
const WORLD: Record<string, number> = {"68ZXN": 1840, "7R7B8": 1937, "7TJ22": 1981, "7TJ29": 1979, "7TJ2H": 1983, "7TJ2T": 1992, "74WBV": 1800, "3F2VQ": 1976, "3F2W3": 1934, "3F2XG": 1976, "3F2XJ": 1864, "3F2XY": 1936, "TM3G": 1870, "6V3PB": 1650, "49JFF": 1800, "6XG35": 1853, "4N7H9": 1855, "45ML9": 1857};
const COUNTRIES: Record<string, Record<string, number>> = {"AU": {"cyprinidae": 1862, "crayfish": 1850, "freshwater-mammals": 1800, "galaxiidae": 1826, "percidae": 1868, "salmonidae": 1864, "retropinnidae": 1855, "percichthyidae": 1849}, "JP": {"gouramis-snakeheads": 1900, "invasive-watch": 1863, "salmonidae": 1879}};

const MAPS: Record<string, number> = { crayfish: 1835, galaxiidae: 1800, "gouramis-snakeheads": 1809, retropinnidae: 1800, percichthyidae: 1849 };

const is = (y: unknown) => FALSE.has(Number(y));
// the first year of each map's records in those basins, and in the states that lie in them
const FIRST: Record<string, Record<string, number>> = {"5060077790": {"cyprinidae": 1940, "crayfish": 1889, "freshwater-mammals": 1800, "galaxiidae": 1885, "percidae": 1905, "salmonidae": 1904, "retropinnidae": 1885, "percichthyidae": 1905}, "5060077660": {"crayfish": 1964}, "4060041320": {"gouramis-snakeheads": 1966, "invasive-watch": 1929, "salmonidae": 1907}};
const STATES: Record<string, string> = { "AU-TAS": "5060077790", "JP-28": "4060041320" };
/** The first year of a basin's records on a map, for the numbers that come with the map's own tiles. */
export const trueFirst = (hybas: unknown, map: string, y: any): any => (is(y) ? FIRST[String(hybas)]?.[map] || y : y);

/** A release's file with those years put right; any other file as it is. */
export function trueYears(url: string, doc: any): any {
  const at = url.match(/\/releases\/(?:datasets\/)?(?:v[\d.]+-)?([a-z-]+)?[^/]*\/(.+?)(?:\?.*)?$/);
  if (!at || !doc || typeof doc !== "object") return doc;
  const map = at[1] || "";
  if (doc.temporal_coverage && is(doc.temporal_coverage.min_year)) doc.temporal_coverage.min_year = MAPS[map] || doc.temporal_coverage.min_year;
  if (Array.isArray(doc.species) && doc.basin) { // one basin of a map
    const own = BASINS[String(doc.basin.hybas_id)] || {};
    const drop = is(doc.basin.min_year);
    for (const s of doc.species) if (is(s.firstYear)) s.firstYear = own[String(s.taxonKey)] || 0; // a smaller basin: undated, its own next year is not known
    if (doc.temporal_histogram && drop) for (const y of FALSE) delete doc.temporal_histogram[y];
    if (drop) doc.basin.min_year = Math.min(...Object.keys(doc.temporal_histogram || {}).map(Number).filter((y) => y > 0), Number(doc.basin.max_year) || 9999);
  } else if (Array.isArray(doc.species)) {
    for (const s of doc.species) if (is(s.first_year) && WORLD[s.key]) s.first_year = WORLD[s.key];
  } else if (doc.species && doc.basin_info) {
    for (const [hybas, own] of Object.entries(BASINS)) for (const [key, y] of Object.entries(own)) for (const r of doc.species[key] || []) if (String(r[0]) === hybas && is(r[1])) r[1] = y;
  }
  for (const c of [...(Array.isArray(doc.countries) ? doc.countries : []), ...(Array.isArray(doc.states) ? doc.states : [])]) if (is(c?.min_year)) {
    const code = String(c.code || "");
    c.min_year = code.includes("-") ? FIRST[STATES[code]]?.[map] || 0 : COUNTRIES[code]?.[map] || 0;
  }
  return doc;
}
