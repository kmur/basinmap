// 2026-12-24: how much of a basin's fish life its records are likely to have found, over every map: telling a poor river
// from a poorly studied one. Pure; tested in tests/completeness.test.mts. Shown under "What lives here", on the river
// page, in the basin report and in the comparison of two basins.
//
// With S species from n records, f1 of them recorded once and f2 twice:
//   species likely there, at least (Chao1): S + (n-1)/n * f1^2 / (2 f2), or S + (n-1)/n * f1 (f1-1) / 2 when f2 = 0
//     (Chao 1984, Scandinavian Journal of Statistics 11: 265-270); its 95% interval on a log scale (Chao 1987, Biometrics
//     43: 783-791)
//   sample coverage, the chance that one more record is of a species already on the list: 1 - f1/n * (n-1) f1 / ((n-1) f1 + 2 f2)
//     (Chao and Jost 2012, Ecology 93: 2533-2547)
// These assume that records are independent finds. GBIF's are not: one survey gives many. So it is a guide, in round words,
// and nothing is said from very few records.
// The words follow the coverage, not Chao1: tried on real basins, Chao1 called the Potomac (10,064 records, 18 species
// from one record and 4 from two) less complete than the Nyong in Cameroon (1,224; 24 and 24), because it hangs on a
// handful of rare species. It is given as a range of what may be missing. The bands (99%, 95%) are ours.
import { counted } from "./count.ts"; // 2027-01-02

export const LEAST_RECORDS = 50;
export const LEAST_SPECIES = 5;

export interface Completeness {
  species: number;
  records: number; // records of those species
  once: number;
  twice: number;
  likely: number; // Chao1
  low: number; // 95% interval
  high: number;
  coverage: number;
}

/** From each species' number of records; null when there are too few to say anything. */
export function completeness(counts: number[]): Completeness | null {
  const c = counts.map((x) => Math.round(Number(x))).filter((x) => x > 0);
  const S = c.length, n = c.reduce((a, b) => a + b, 0);
  if (n < LEAST_RECORDS || S < LEAST_SPECIES) return null;
  const f1 = c.filter((x) => x === 1).length, f2 = c.filter((x) => x === 2).length;
  const k = (n - 1) / n;
  const unseen = f2 ? (k * f1 * f1) / (2 * f2) : (k * f1 * (f1 - 1)) / 2;
  const likely = S + unseen;
  let low = S, high = S;
  if (unseen > 0) {
    const r = f2 ? f1 / f2 : 0;
    const variance = f2 ? f2 * ((k / 2) * r ** 2 + k ** 2 * r ** 3 + (k ** 2 / 4) * r ** 4)
      : (k * f1 * (f1 - 1)) / 2 + (k ** 2 * f1 * (2 * f1 - 1) ** 2) / 4 - (k ** 2 * f1 ** 4) / (4 * likely);
    const spread = Math.exp(1.96 * Math.sqrt(Math.log(1 + Math.max(0, variance) / unseen ** 2)));
    low = S + unseen / spread;
    high = S + unseen * spread;
  }
  const coverage = f1 ? 1 - (f1 / n) * (((n - 1) * f1) / ((n - 1) * f1 + 2 * f2)) : 1;
  return { species: S, records: n, once: f1, twice: f2, likely, low, high, coverage };
}

const num = (n: number) => n.toLocaleString("en-US");
export const WELL = 0.99;
export const FAIRLY = 0.95;

/** Species not yet on the list that 100 more records would bring. */
export function newPerHundred(c: Completeness): string {
  const n = (1 - c.coverage) * 100;
  return n <= 0 ? "no" : n < 1 ? "fewer than 1" : `about ${num(Math.round(n))}`;
}

/** Two or three plain sentences. */
export function completenessText(c: Completeness | null): string {
  if (!c) return "Too few records to tell how much of the life here has been found. A short list may only mean few surveys.";
  const lead = c.coverage >= WELL ? "Well studied" : c.coverage >= FAIRLY ? "Fairly well studied" : "Little studied";
  const from = Math.max(0, Math.round(c.low) - c.species), to = Math.round(c.high) - c.species;
  const missing = to < 1 ? "" : from < 1 || from === to ? ` Up to ${num(to)} rare species may still be missing.` : ` An estimated ${num(from)} to ${num(to)} rare species may still be missing.`;
  const next = (1 - c.coverage) * 100;
  if (next < 1) return `${lead}: the next 100 records would probably show nothing new.${missing.replace(" An", " Over many more records, an").replace(" Up to", " Over many more records, up to").replace("may still be missing", "could still turn up")}`;
  return `${lead}: 100 more records would likely add ${newPerHundred(c)} new species.${missing}${c.coverage < FAIRLY ? " A short list here may only mean little searching." : ""}`;
}

/** For those who want to know how; "" when there is no estimate. */
export function completenessMethod(c: Completeness | null): string {
  if (!c) return "";
  return `Estimated from how many species have been recorded only once (${num(c.once)}) or twice (${num(c.twice)}) among ${counted(c.records, "record")}: many such species mean that more are still unseen. `
    + `Sample coverage ${c.coverage >= 1 ? "100" : Math.min(99.9, c.coverage * 100).toFixed(1)}% (Chao and Jost 2012); Chao1 estimate at least ${num(Math.round(c.likely))} species, 95% interval ${num(Math.round(c.low))} to ${num(Math.round(c.high))} (Chao 1984, 1987). `
    + "It treats every record as a separate find, but one survey can give many, and a wrong identification looks like a rare species. Read it as a guide. It covers only the groups on our maps, at any time since records began.";
}

export function completenessHtml(c: Completeness | null, esc: (s: any) => string, leftOut = ""): string {
  const how = [completenessMethod(c), c && leftOut].filter(Boolean).join(" ");
  return `<div class="complete"><p>${esc(completenessText(c))}</p>${how ? `<details><summary>How this is estimated</summary><p>${esc(how)}</p></details>` : ""}</div>`;
}
