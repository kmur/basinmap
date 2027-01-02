// 2027-01-02: one place that counts in words: "1 record", "2 records", "1,204 records". Use it in place of `${n} records`.
// Tested in tests/namecase.test.mts.
export const counted = (n: number | string, one: string, more = `${one}s`): string => `${Number(n || 0).toLocaleString("en-US")} ${Number(n) === 1 ? one : more}`;

/** 2027-01-02: a line of the map's key. "30 other species" stood under "51 species with records" and made 56: five had no record
 *  on the map, and a genus counted its hybrids as species. rows: [records, hybrid]. */
export function speciesSaid(rows: [number, boolean][], other = ""): string {
  const crosses = rows.filter((r) => r[1]).length, none = rows.filter((r) => !r[1] && !(r[0] > 0)).length, seen = rows.length - crosses - none;
  return [seen || !(crosses || none) ? `${seen.toLocaleString("en-US")} ${other}species` : "", none ? `${none.toLocaleString("en-US")} ${seen ? "" : other ? `${other}species ` : "species "}without mapped records` : "", crosses ? counted(crosses, "hybrid") : ""].filter(Boolean).join(", ");
}
