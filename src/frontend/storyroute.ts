// 2026-12-14: expedition stories: a route through numbered stops, drawn on the map while the story plays
// (storydata.ts StoryRoute; app.ts draws it). A stop's place can be rounded (roundKm) so a story never shows an
// unpublished site more exactly than its author chooses; stops from public GBIF records need no rounding.
// Pure functions.

export interface RouteStop { at: [number, number]; label: string; date?: string; mark?: string } // 2026-12-25: mark: what the point shows in place of its number, such as a collector's own site number
export interface StoryRoute { stops: RouteStop[]; roundKm?: number; loose?: boolean } // 2026-12-25: loose: places, not a journey: no line

/** A position rounded to a grid of about km kilometres (0 or none: as given). */
export function roundStop(lon: number, lat: number, km?: number): [number, number] {
  if (!km || km <= 0) return [lon, lat];
  const dLat = km / 111.32;
  const rlat = Math.round(lat / dLat) * dLat; // the longitude step follows the rounded latitude, so a cell is one point
  const dLon = km / (111.32 * Math.max(0.05, Math.cos((rlat * Math.PI) / 180)));
  return [Number((Math.round(lon / dLon) * dLon).toFixed(5)), Number(rlat.toFixed(5))];
}

/** The route as GeoJSON: one line through the stops in order, and a numbered point for each (n from 1). */
export function routeGeoJSON(route: StoryRoute): any {
  const pts = route.stops.map((s) => roundStop(s.at[0], s.at[1], route.roundKm));
  const features: any[] = [];
  if (pts.length > 1 && !route.loose) features.push({ type: "Feature", properties: { kind: "line" }, geometry: { type: "LineString", coordinates: pts } });
  route.stops.forEach((s, i) => features.push({ type: "Feature", properties: { kind: "stop", n: i + 1, mark: s.mark || String(i + 1), label: s.label, date: s.date || "" },
    geometry: { type: "Point", coordinates: pts[i] } }));
  return { type: "FeatureCollection", features };
}

/** A paint value that marks the step's own stops (active) and dims the others. */
export function activeStopsExpr(active: number[] | undefined, on: any, off: any): any {
  if (!active || !active.length) return on;
  return ["match", ["get", "n"], active, on, off];
}
