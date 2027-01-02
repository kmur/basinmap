// Stage 18 part 1: sensitive species (IUCN EW/CR/EN/VU, CITES-listed or trade-targeted), from the release's
// sensitive.json. A badge with the reasons; public GBIF records stay mapped. Unit-tested in tests/sensitive.test.mts.

export const SENSITIVE_ABOUT =
  "Sensitive: threatened or extinct in the wild (IUCN EW, CR, EN or VU), listed by CITES or targeted by collectors. Public GBIF records stay on the map as their publishers give them, except a few poached or very rare animals, whose places we round or leave out; " +
  "basinmap.org shows only generalized positions for observations submitted here, and rounds coordinates by default when you export your own list.";

/** 2026-12-31: one rule for what basinmap.org does by itself with a sensitive species. It never brings the map closer than a river
 *  basin (some 240 km across a phone's screen): not when the species is chosen, opened from a shared address, embedded, or drawn in
 *  a report's picture. Its own positions (submissions) are rounded by the server (src/worker/sensitive.ts), the habitat page stops
 *  at the basin, and basins with a similar climate are not listed. A reader may still zoom in: the dots are GBIF's public records,
 *  as their publishers give them (owner's decision, 2026-12-10). */
export const NEAREST = { any: 9, sensitive: 7 };
/** The closest zoom for a view that the page picks itself. `usual`: the limit for other species there. */
export function nearestZoom(doc: any, keys: Iterable<any>, usual = NEAREST.any): number {
  for (const k of keys || []) if (sensitiveInfo(doc, k)) return Math.min(usual, NEAREST.sensitive);
  return usual;
}
export const NEAREST_ABOUT = "The map opens at the scale of a river basin for this species. Its dots are public GBIF records, as exact or as rounded as their publishers give them, and you can zoom in closer. Some publishers leave exact places out. Our pages about collectors and type specimens leave out the places of threatened and traded species.";

/** 2027-01-01: poached or very rare animals whose public points are exact: the `blurred` list of data-pipeline/sensitive_taxa.json. The
 *  build rounds their places to 0.1 degree and drops record numbers. So no page may fetch their records or photos live either: each
 *  would lead to the exact place. Kept here too, because a page asks before sensitive.json is read. */
const BLURRED = new Set(["Choeropsis liberiensis", "Trichechus senegalensis", "Trichechus inunguis", "Lutra sumatrana", "Desmana moschata"]);
export const isBlurred = (name: unknown): boolean => BLURRED.has(String(name ?? "").split(" ").slice(0, 2).join(" "));
export const BLURRED_ABOUT = "Poachers look for this animal, or very few are left, so its dots are rounded here to a grid of 0.1 degree, about 11 km. We leave out its single records, their numbers and photos, because each leads to an exact place.";
/** What a page says of how closely the species is shown. */
export const placesAbout = (name: unknown): string => (isBlurred(name) ? BLURRED_ABOUT : NEAREST_ABOUT);

/** 2027-01-02: extinct in the wild. The releases' lists held CR, EN and VU only, so the one group whose last ponds and places for a
 *  return matter most was open to the climate tool. New builds have them (sensitive.py); this adds them to the lists built before.
 *  By Catalogue of Life key. Extinct species (EX) are left out on purpose: there is no living population to lead anyone to. */
export const EXTINCT_IN_WILD: Record<string, string> = {
  D559H: "Esmaeilius persicus", "33HKV": "Cyprinodon alvarezi", "33HMY": "Cyprinodon longidorsalis", "33HP8": "Cyprinodon veronicae", BZTV: "Allotoca goslinei", "6Z49J": "Skiffia francesae",
  "5CFP5": "Xiphophorus couchianus", "5CFPL": "Xiphophorus meyeri", "9C54": "Acipenser dabryanus", "74D6J": "Notropis amecae", "4V2SY": "Scardinius racovitzai", "49JF5": "Oncorhynchus kawamurae",
};
/** A release's sensitive.json with the species that are extinct in the wild. Any other file as it is. */
export function withExtinctInWild(url: string, doc: any): any {
  if (doc?.species && /\/releases\/[^?]*sensitive\.json(\?|$)/.test(url)) for (const [key, name] of Object.entries(EXTINCT_IN_WILD)) doc.species[key] ??= { name, reasons: ["IUCN EW"], iucn: "EW" };
  return doc;
}
/** Categories whose list of basins with a similar climate is kept back, whatever the list of sensitive species says or whether it loaded. */
export const KEPT_BACK = new Set(["EW", "CR", "EN", "VU"]);

/** The species' entry ({reasons, iucn, cites, trade}) or null. */
export function sensitiveInfo(doc: any, key: any): any {
  if (!doc || !doc.species || key === null || key === undefined) return null;
  return doc.species[String(key)] || null;
}

export function sensitiveText(info: any): string {
  return info && Array.isArray(info.reasons) && info.reasons.length ? `Sensitive: ${info.reasons.join(", ")}` : "";
}

export function sensitiveBadgeHtml(info: any, esc: any): string {
  if (!info) return "";
  return `<span class="sens-badge" title="${esc(sensitiveText(info) + ". " + SENSITIVE_ABOUT)}">Sensitive</span>`;
}

/** Keys of a selection's species that are sensitive. */
export function sensitiveKeys(doc: any, keys: any[]): any[] {
  return (keys || []).filter((k) => sensitiveInfo(doc, k));
}

/** The entry for a written name (genus and epithet, authorship ignored), or null. */
export function sensitiveByName(doc: any, name: string): any {
  if (!doc || !doc.species) return null;
  const want = String(name || "").trim().split(/\s+/).slice(0, 2).join(" ").toLowerCase();
  if (want.indexOf(" ") < 0) return null;
  for (const k of Object.keys(doc.species)) {
    const v = doc.species[k];
    if (String((v && v.name) || "").trim().split(/\s+/).slice(0, 2).join(" ").toLowerCase() === want) return v;
  }
  return null;
}
