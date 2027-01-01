// 2027-01-01: the lakes with a page of their own, for search: number, name and other names, as in data-pipeline/lake_registry.json
// (tests/lakepage.test.mts keeps them the same). Kept small: the opening page reads it.
import { fold } from "./globalsearch.ts";

export const LAKE_PAGES: [string, string, string[]][] = [
  ["bl-0001", "Lake Tanganyika", ["Tanganyika", "Tanganjikasee", "Lac Tanganyika"]],
  ["bl-0002", "Lake Malawi", ["Malawi", "Lake Nyasa", "Nyasa", "Lago Niassa", "Niassa", "Nyassa"]],
  ["bl-0003", "Lake Victoria", ["Victoria", "Victoria Nyanza", "Nyanza", "Nam Lolwe", "Nalubaale"]],
  ["bl-0004", "Lake Bermin", ["Bermin", "Beme", "Lake Beme"]],
  ["bl-0005", "Barombi Mbo", ["Lake Barombi Mbo", "Barombi", "Barombi-ma-Mbu", "Elefantensee"]],
  ["bl-0006", "Lake Erie", ["Erie", "Lac Érié"]],
  ["bl-0007", "Lake Baikal", ["Baikal", "Baykal", "Baikalsee"]],
  ["bl-0008", "Inle Lake", ["Inle", "Inlay", "Inlay Lake", "Innlay"]],
];

/** "Lake Malawi", "Lac Tanganyika", "Inle": the name without the word lake. */
export const bareLake = (t: string) => fold(t).replace(/^(lake|lac|lago di|lago de|lago|laguna|lough|loch) (of |the )?/, "").replace(/ (lake|see|reservoir|sea)$/, "").trim();

export interface LakeHit { id: string; label: string; detail: string; url: string; asked: boolean } // asked: with the word lake

/** Lakes whose name is typed, in full or its beginning. */
export function lakePageHits(query: string): LakeHit[] {
  const q = fold(query.trim()), want = bareLake(query);
  if (want.length < 3) return [];
  return LAKE_PAGES.filter(([, name, also]) => [name, ...also].some((n) => bareLake(n).startsWith(want) || fold(n).startsWith(q)))
    .map(([id, label]) => ({ id, label, detail: "The lake itself: its species, shores and facts", url: `/lake?id=${id}`, asked: want !== q }));
}
