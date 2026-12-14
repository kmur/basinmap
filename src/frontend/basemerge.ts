// 2026-12-14: maps built on the shared base (docs/shared-base-design.md, stage 1 step 3). The map's tiles hold only
// basins with records; the base's tiles hold every basin. Each level draws the base underneath, leaving out the
// basins the map has (so no basin is drawn twice), and the map's own polygons on top. A basin without records is
// opened from the base's files. Maps without a base are drawn as before. Pure functions; app.ts wires them in.
import type { BaseLayerRef, ReleaseManifest } from "./types.ts";

/** The base a manifest names, if any. */
export function manifestBase(manifest: ReleaseManifest | null | undefined): BaseLayerRef | null {
  const b: any = manifest && manifest.layers ? (manifest.layers as any).base : null;
  return b && b.id && b.levels ? (b as BaseLayerRef) : null;
}

/** The base's tile files for one level ([] when the base has no such level). */
export function baseLevelParts(base: BaseLayerRef, levelKey: string): any[] {
  const lvl = base.levels[levelKey];
  return lvl && Array.isArray(lvl.pmtiles) ? lvl.pmtiles : [];
}

/** A MapLibre filter that leaves the map's own basins out of the base's drawing; null when the map has none at
 * that level. A match expression: a lookup, not a scan, however many basins the map has. */
export function excludeMapBasins(ids: string[] | null | undefined): any {
  if (!ids || !ids.length) return null;
  return ["match", ["to-string", ["get", "hybas_id"]], [...new Set(ids.map(String))], false, true];
}

/** Draws nothing: the base waits for the map's list of basins, so no basin is ever drawn twice. */
export const HIDE_ALL: any = ["==", ["literal", 1], ["literal", 0]];

/** Whether a clicked basin comes from the base: on a map with a base, every basin the map has holds records. */
export function isBaseBasin(manifest: ReleaseManifest | null | undefined, props: any): boolean {
  return Boolean(manifestBase(manifest)) && !(Number(props && props.occurrence_count) > 0);
}

/** The file that describes a basin from the base (its shard_path is relative to the base's folder). */
export function baseShardPath(base: BaseLayerRef, shardPath: string): string {
  const rel = String(shardPath || "").replace(/^\/+/, "");
  return `/base/${base.id}/${rel}`;
}
