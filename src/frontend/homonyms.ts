// 2027-01-02: seven names of our maps are in the Catalogue of Life twice, as two species described by different authors (Cyprinus
// acutidorsalis of Chen & Huang, 1977 and of Wang, 1979). They looked like one species repeated, once with records and once without.
// They are two entries of the catalogue, so they are not merged: their author tells them apart. tests/round2.test.mts.
export const AUTHOR_OF_SAME_NAME: Record<string, string> = {
  KTXZW: "Li & Chen, 2003", D9ZR: "(Chang, 1944)", KV7D7: "Chen & Huang, 1977", "33HPK": "Wang, 1979", KV9MW: "(Matte & Reichelt, 1908)", "3BHWS": "Ahl, 1923", KVSB6: "Berg, 1907", "4VDBD": "Herzenstein, 1889",
  KV3TF: "de Buen, 1940", "5Y5SW": "Jordan, 1880", WK4M: "Karaman, 1928", KV6DN: "Erk'akan, Atalay-Ekmekçi & Nalbant, 1998",
};
export const SAME_NAME_ABOUT = "The Catalogue of Life has this name twice, by different authors, as two species. Records are kept under the one GBIF puts them under.";
/** The author beside a name that two species share, as small text; "" for all others. */
export const sameNameHtml = (key: unknown, esc: (s: any) => string): string => (AUTHOR_OF_SAME_NAME[String(key)] ? ` <span class="tx-n" title="${esc(SAME_NAME_ABOUT)}">${esc(AUTHOR_OF_SAME_NAME[String(key)])}</span>` : "");
