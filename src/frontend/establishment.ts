// Stage 14 part 1: what record publishers state about native or introduced status in a basin.
// Pure functions (unit-tested in tests/establishment.test.mts). Nothing here is inferred: a species
// with no statements in a basin is "not stated", which is not the same as native.

export const INTRODUCED_VALUES = ["introduced", "naturalised", "invasive", "managed"];

export interface StatusBadge {
  kind: string; // "introduced", "native", "mixed", "uncertain" or ""
  label: string; // short text for badges and tables
  title: string; // longer text for tooltips and reports
}

function count(est: any, key: string): number {
  const n = est ? Number(est[key]) : 0;
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

export function introducedRecords(est: any): number {
  return INTRODUCED_VALUES.reduce((a, k) => a + count(est, k), 0);
}

export function statusOf(est: any): string {
  const intro = introducedRecords(est);
  const native = count(est, "native");
  if (intro && native) return "mixed";
  if (intro) return "introduced";
  if (native) return "native";
  if (count(est, "uncertain")) return "uncertain";
  return "";
}

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

/** Badge for one species in one basin, or null when no record states anything. */
export function statusBadge(est: any): StatusBadge | null {
  const kind = statusOf(est);
  if (!kind) return null;
  const intro = introducedRecords(est);
  const native = count(est, "native");
  const parts = INTRODUCED_VALUES.filter((k) => count(est, k)).map((k) => `${count(est, k)} ${k}`);
  if (kind === "introduced") {
    return { kind, label: "Introduced (stated)", title: `${plural(intro, "record")} here stated as ${parts.join(", ")} by the publisher` };
  }
  if (kind === "native") {
    return { kind, label: "Native (stated)", title: `${plural(native, "record")} here stated as native by the publisher` };
  }
  if (kind === "mixed") {
    return { kind, label: "Mixed statements", title: `Publishers disagree here: ${plural(native, "record")} native, ${parts.join(", ")}` };
  }
  return { kind, label: "Status uncertain (stated)", title: `${plural(count(est, "uncertain"), "record")} here stated as uncertain` };
}

/** Badge HTML; `esc` is the caller's HTML escaper. */
export function statusBadgeHtml(est: any, esc: any): string {
  const b = statusBadge(est);
  if (!b) return "";
  return `<span class="est-badge est-${b.kind}" title="${esc(b.title)}">${esc(b.label)}</span>`;
}

/** Plain text for tables, CSV and reports ("" when nothing is stated). */
export function statusText(est: any): string {
  const b = statusBadge(est);
  return b ? `${b.label}: ${b.title}` : "";
}

/** Species in a basin's list with at least one introduced statement, most records first. */
export function introducedSpecies(species: any[]): any[] {
  return (species || []).filter((sp) => introducedRecords(sp && sp.est) > 0)
    .sort((a, b) => introducedRecords(b.est) - introducedRecords(a.est) || String(a.scientificName).localeCompare(String(b.scientificName)));
}

export const ESTABLISHMENT_SOURCE = "GBIF occurrence establishmentMeans, as stated by each record's publisher";
export const ESTABLISHMENT_ABOUT =
  "Counts only records whose publisher says the organism is introduced, naturalised, invasive or managed here. Most records state nothing, so a low or zero value does not mean a species is native, and a stated value is the publisher's claim, not a verified range assessment.";
