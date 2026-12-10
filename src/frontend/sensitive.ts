// Stage 18 part 1: sensitive species (IUCN CR/EN/VU, CITES-listed or trade-targeted), from the release's
// sensitive.json. A badge with the reasons; public GBIF records stay mapped. Unit-tested in tests/sensitive.test.mts.

export const SENSITIVE_ABOUT =
  "Sensitive: threatened (IUCN CR, EN or VU), listed by CITES or targeted by collectors. Public GBIF records stay on the map; " +
  "basinmap.org shows only generalised positions for observations submitted here, and rounds coordinates by default when you export your own list.";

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
