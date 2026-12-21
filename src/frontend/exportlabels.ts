// 2026-12-21: short labels for exported pictures and the details card. Pure functions, unit-tested in
// tests/exportlabels.test.mts.

export type ReferenceLayersShown = { rivers: boolean; riverTemperature: boolean; lakes: boolean; springs: boolean; huc8: boolean };

/** The reference layers drawn on the map, named by their sources, for an exported picture's subtitle. */
export function referenceLayerNames(shown: Partial<ReferenceLayersShown>): string[] {
  const out: string[] = [];
  if (shown.rivers) out.push(shown.riverTemperature ? "HydroRIVERS rivers by modelled water temperature" : "HydroRIVERS rivers");
  if (shown.lakes) out.push("HydroLAKES lakes");
  if (shown.springs) out.push("springs");
  if (shown.huc8) out.push("HUC-8 watersheds");
  return out;
}

/** The details card's title for what it shows last, a basin or a record: a host page may have its own "Details" for
 *  its points. */
export function detailsHeading(kind: unknown): string {
  return kind === "basin" ? "Basin details" : kind === "record" ? "Record details" : "Details";
}
