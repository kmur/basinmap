/** Transient point overlays supplied by the page hosting an embed. */
import { validRequestId } from "./viewsnapshot.ts";
const SOURCE = "embed-host-points";
/** 2026-12-21: each map's point layers and the points they draw now (pointLayerHit tests against these). */
const shownPoints = new WeakMap<object, Map<string, () => any[]>>();
const hostSpreadForMap = new WeakMap<object, () => (() => void)>();
const pointEditMaps = new WeakSet<object>();
export const hostPointEditActive = (map: object) => pointEditMaps.has(map);

/** Pause visual displacement during PNG capture. Restoring never overwrites a newer interaction. */
export function suspendHostPointSpread(map: object): () => void {
  return hostSpreadForMap.get(map)?.() || (() => {});
}
export const HOST_LAYER = SOURCE;
const ICON = "embed-host-diamond";
const UNMATCHED = "#7f377b";

// 2026-12-21: host point styles (colour, shape, a short letter label) and a host-selected point. Documented in
// embed.html#host-points; announced to the host in basinmap:ready and basinmap:overlayReady as `overlay`.
export const POINT_SHAPES = ["circle", "square", "diamond", "triangle", "triangle-down", "star"] as const;
export type PointShape = typeof POINT_SHAPES[number];
export const LABEL_MAX = 2;
/** What this map supports, for a host to check before sending styles or selections (absent: an older map). */
export const OVERLAY_CAPABILITIES: Record<string, any> = { version: 2, style: { color: "#rrggbb", shapes: [...POINT_SHAPES], labelMax: LABEL_MAX }, select: true, clickPrecedence: true, spread: true, pointEdit: { schema: 1, move: "click" } };

/** 2026-12-21: host commands with a request id (basinmap:getViewState, basinmap:restoreViewState, ...): each answer goes
 * back with the same requestId, only to the host's origin. A handler gives the answer's fields, or null to send none. */
export type HostCommand = (data: any) => Promise<Record<string, any> | null> | Record<string, any> | null;
export interface HostCommandSpec { reply: string; run: HostCommand; cancelsFit?: boolean }

export interface PointStyle { color?: string; shape?: PointShape; label?: string }

/** A point's style: each field kept only when valid (a strict #rrggbb colour, a known shape, 1–2 letters or digits);
 * anything else is dropped and the point keeps its usual look. */
export function parsePointStyle(value: unknown): PointStyle {
  const v: any = value && typeof value === "object" && !Array.isArray(value) ? value : {};
  const out: PointStyle = {};
  if (typeof v.color === "string" && /^#[0-9a-fA-F]{6}$/.test(v.color)) out.color = v.color.toLowerCase();
  if (typeof v.shape === "string" && (POINT_SHAPES as readonly string[]).includes(v.shape)) out.shape = v.shape as PointShape;
  if (typeof v.label === "string") {
    const label = v.label.trim();
    if (label && [...label].length <= LABEL_MAX && /^[\p{L}\p{N}]+$/u.test(label)) out.label = label;
  }
  return out;
}

/** Dark text on light markers, white on dark ones (WCAG relative luminance). */
export function labelColourFor(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((o) => parseInt(hex.slice(o, o + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.4 ? "#111827" : "#ffffff";
}

const STYLED_SIZE = 44; // drawn at twice the size, shown at 22 px (pixelRatio 2)

function shapePolygon(shape: PointShape, r: number): number[][] | null {
  if (shape === "square") { const a = r * 0.84; return [[-a, -a], [a, -a], [a, a], [-a, a]]; }
  if (shape === "diamond") return [[0, -r], [r, 0], [0, r], [-r, 0]];
  if (shape === "triangle") return [[0, -r], [r * 0.95, r * 0.72], [-r * 0.95, r * 0.72]];
  if (shape === "triangle-down") return [[0, r], [r * 0.95, -r * 0.72], [-r * 0.95, -r * 0.72]];
  if (shape === "star") return Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.6 : r; // a plump star: room for a letter
    return [rr * Math.cos(a), rr * Math.sin(a)];
  });
  return null; // circle
}

function inside(poly: number[][] | null, x: number, y: number, r: number): boolean {
  if (!poly) return x * x + y * y <= r * r;
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

/** A filled marker with a white rim, smoothed (4 samples a pixel). */
export function styledMarker(shape: PointShape, colour: string): ImageData {
  const size = STYLED_SIZE;
  const rgb = [1, 3, 5].map((o) => parseInt(colour.slice(o, o + 2), 16));
  const outerR = size / 2 - 1.5;
  const rim = 3.2;
  const outer = shapePolygon(shape, outerR);
  const inner = shapePolygon(shape, shape === "star" || shape.startsWith("triangle") ? outerR - rim * 1.7 : outerR - rim);
  const innerR = outerR - rim;
  const image = new ImageData(size, size);
  const offs = [0.25, 0.75];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let a = 0, rs = 0, gs = 0, bs = 0;
      for (const oy of offs) for (const ox of offs) {
        const px = x + ox - size / 2, py = y + oy - size / 2;
        if (!inside(outer, px, py, outerR)) continue;
        a += 1;
        const c = inside(inner, px, py, innerR) ? rgb : [255, 255, 255];
        rs += c[0]; gs += c[1]; bs += c[2];
      }
      if (!a) continue;
      image.data.set([Math.round(rs / a), Math.round(gs / a), Math.round(bs / a), Math.round((255 * a) / 4)], (y * size + x) * 4);
    }
  }
  return image;
}

export interface HostOverlayTaxon {
  key: string;
  name: string;
}

type TaxonColour = (taxon: HostOverlayTaxon) => string | null;

function parsePointTaxa(value: unknown): HostOverlayTaxon[] {
  if (!Array.isArray(value) || value.length > 16) return [];
  const taxa: HostOverlayTaxon[] = [];
  for (const taxon of value) {
    const key = typeof taxon?.key === "string" && /^[A-Za-z0-9]{1,12}$/.test(taxon.key) ? taxon.key.toUpperCase() : "";
    const name = typeof taxon?.name === "string" && /^[\p{L} .'’\-]{1,80}$/u.test(taxon.name)
      ? taxon.name.trim().replace(/ +/g, " ").toLowerCase() : "";
    if (!key && !name) return [];
    taxa.push({ key, name });
  }
  return taxa;
}

export function hostDiamondColour(taxa: HostOverlayTaxon[], colourOf: TaxonColour): string {
  let shared: string | undefined;
  for (const taxon of taxa) {
    const colour = colourOf(taxon)?.toLowerCase();
    if (!colour || !/^#[0-9a-f]{6}$/.test(colour) || (shared && shared !== colour)) return UNMATCHED;
    shared = colour;
  }
  return shared || UNMATCHED;
}

export function overlayParentOrigin(value: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.origin === value ? url.origin : null;
  } catch (_) {
    return null;
  }
}

const FIT_MODES = ["initial", "always", "never"];
/** Hosts repeat their points while a frame starts; a repeat within this time does not move a map the visitor has moved. */
export const FIT_REPEAT_MS = 10000;

export function parseHostOverlay(data: any): any {
  if (!data || data.type !== "basinmap:setOverlay" || data.version !== 1 ||
      typeof data.visible !== "boolean" || typeof data.fit !== "boolean" ||
      data.points?.type !== "FeatureCollection" ||
      !Array.isArray(data.points.features) || data.points.features.length > 500) return null;

  const features = [];
  const ids = new Set();
  for (const feature of data.points.features) {
    const coords = feature?.geometry?.coordinates;
    const id = feature?.id;
    if (feature?.type !== "Feature" || feature?.geometry?.type !== "Point" ||
        typeof id !== "string" || !/^[A-Za-z0-9_-]{1,48}$/.test(id) || ids.has(id) ||
        !Array.isArray(coords) || coords.length !== 2 || !coords.every(Number.isFinite) ||
        Math.abs(coords[0]) > 180 || Math.abs(coords[1]) > 85) return null;
    ids.add(id);
    const style = parsePointStyle(feature.properties?.style); // 2026-12-21
    features.push({ type: "Feature", id, geometry: { type: "Point", coordinates: [coords[0], coords[1]] },
      properties: { point_id: id, taxa: parsePointTaxa(feature.properties?.taxa), ...(Object.keys(style).length ? { style } : {}) } });
  }
  // 2026-12-24: optional fitMode ("initial" once, "always" with every message, "never") says it exactly; without it, fit
  const mode = FIT_MODES.includes(data.fitMode) ? data.fitMode : undefined;
  return { visible: data.visible, fit: mode ? mode !== "never" : data.fit, ...(mode ? { fitMode: mode } : {}), ...(data.spread === true ? {spread: true} : {}), points: { type: "FeatureCollection", features } };
}

/** 2026-12-21: the selection rings' layer ids (an image export leaves them out). */
export function selectionLayerIds(layerId: string): string[] {
  return [`${layerId}-sel-outer`, `${layerId}-sel-inner`];
}

/** basinmap:selectOverlayPoint: { id } of a point (or null to clear); null when the message is not one. */
export function parseSelectPoint(data: any): { id: string | null } | null {
  if (!data || data.type !== "basinmap:selectOverlayPoint" || data.version !== 1) return null;
  if (data.id === null) return { id: null };
  return typeof data.id === "string" && /^[A-Za-z0-9_-]{1,48}$/.test(data.id) ? { id: data.id } : null;
}

/** The host point nearest a click (within `grace` px), on a visible point layer; null when none. Used by the layer's
 * own click and by every basin and dot click handler, so a click on a host point is never also a basin click,
 * whichever listener MapLibre calls first. */
export function pointLayerHit(map: any, layerId: string, point: { x: number; y: number }, grace: number): any {
  if (!map || !map.getLayer || !map.getLayer(layerId) || map.getLayoutProperty(layerId, "visibility") === "none") return null;
  // 2026-12-21: the layer's own points as drawn (fanned-out positions included), projected: MapLibre's rendered-symbol
  // search was sometimes empty for a moment (seen on touch taps, and right after a fan-out's setData), so a tap on a
  // marker fell through to the basin under it. A marker is about 22 px, so a hit is within grace + 11 px either way.
  const drawn = shownPoints.get(map)?.get(layerId);
  const hits = drawn ? drawn().filter((f: any) => {
    const c = f.geometry && f.geometry.coordinates;
    if (!Array.isArray(c)) return false;
    const p = map.project(c);
    return Math.abs(p.x - point.x) <= grace + 11 && Math.abs(p.y - point.y) <= grace + 11;
  }) : map.queryRenderedFeatures([[point.x - grace, point.y - grace], [point.x + grace, point.y + grace]], { layers: [layerId] }) || [];
  let best: any = null;
  let bestD = Infinity;
  for (const f of hits) {
    const c = f && f.geometry && f.geometry.coordinates;
    if (!Array.isArray(c) || typeof f.properties?.point_id !== "string") continue;
    const p = map.project(c);
    const d = (p.x - point.x) ** 2 + (p.y - point.y) ** 2;
    if (d < bestD) { best = f; bestD = d; } // the first of equally near (coincident) points: one stable visible id
  }
  return best;
}

type ScreenPoint = { x: number; y: number };

/** Find host records that would overlap the clicked marker, using original coordinates. */
export function overlappingHostPoints(features: any[], clickedId: string, project: (coordinates: number[]) => ScreenPoint): any[] {
  const clicked = features.find(f => f.properties.point_id === clickedId);
  if (!clicked) return [];
  const centre = project(clicked.geometry.coordinates);
  return features.filter(f => {
    const at = project(f.geometry.coordinates);
    return Math.hypot(at.x - centre.x, at.y - centre.y) <= 24;
  });
}

/**
 * 2026-12-22: piles of host points for the count badges: each pile's busiest point, its true position and how many
 * points a click there would spread (or list), counted as the click counts them. Every point belongs to one pile.
 */
export function hostStacks(features: any[], project: (coordinates: number[]) => ScreenPoint, reach = 24): {coordinates: number[]; count: number}[] {
  const at = features.map((f) => project(f.geometry.coordinates));
  const near = at.map((p) => at.reduce((list: number[], q, j) => { if (Math.hypot(p.x - q.x, p.y - q.y) <= reach) list.push(j); return list; }, []));
  const order = near.map((_, i) => i).filter((i) => near[i].length > 1).sort((a, b) => near[b].length - near[a].length || a - b);
  const used = new Set<number>();
  const out: {coordinates: number[]; count: number}[] = [];
  for (const i of order) {
    if (used.has(i)) continue;
    near[i].forEach((j) => used.add(j));
    out.push({ coordinates: features[i].geometry.coordinates, count: near[i].length });
  }
  return out;
}

/** 2026-12-21: room the map's own controls take along each edge (credits and scale bar at the bottom), in px. */
export type EdgeInsets = { top: number; right: number; bottom: number; left: number };
const NO_INSETS: EdgeInsets = { top: 0, right: 0, bottom: 0, left: 0 };

export function mapEdgeInsets(map: any): EdgeInsets {
  const box = typeof map?.getContainer === "function" ? map.getContainer() : null;
  if (!box || typeof box.querySelector !== "function") return NO_INSETS;
  const height = (selector: string) => {
    const el = box.querySelector(selector);
    const h = el && typeof el.getBoundingClientRect === "function" ? el.getBoundingClientRect().height : 0;
    return Number.isFinite(h) ? Math.max(0, Math.ceil(h)) : 0;
  };
  return { top: 0, right: 0, left: 0, bottom: Math.max(height(".maplibregl-ctrl-bottom-left"), height(".maplibregl-ctrl-bottom-right")) };
}

/** 2026-12-21: fit padding that leaves room for a group to spread near the edge and keeps clear of the controls;
 *  never more than a quarter of the frame on a side, so a small frame still fits. */
export function hostFitPadding(viewport: {clientWidth: number; clientHeight: number} | null, insets: EdgeInsets = NO_INSETS): EdgeInsets {
  const base = 56;
  const w = viewport?.clientWidth || 0, h = viewport?.clientHeight || 0;
  const cap = (value: number, size: number) => size ? Math.max(8, Math.min(Math.round(value), Math.floor(size / 4))) : Math.round(value);
  return { top: cap(base + insets.top, h), bottom: cap(base + insets.bottom, h), left: cap(base + insets.left, w), right: cap(base + insets.right, w) };
}

export function hostSpreadPositions(centre: ScreenPoint, count: number, viewport?: {clientWidth: number; clientHeight: number}, insets: EdgeInsets = NO_INSETS): ScreenPoint[] {
  const radius = Math.max(36, count * 5);
  const margin = radius + 16; // a marker's half size and its white edge, with a little air
  // 2026-12-21: keep the whole ring inside the frame and above the credits and scale bar; where the frame is too
  // small for the ring, centre it in the room there is
  const keepInView = (value: number, size: number | undefined, low: number, high: number) => {
    if (!size) return value;
    const min = low + margin, max = size - high - margin;
    return min <= max ? Math.max(min, Math.min(value, max)) : (low + size - high) / 2;
  };
  const x = keepInView(centre.x, viewport?.clientWidth, insets.left, insets.right);
  const y = keepInView(centre.y, viewport?.clientHeight, insets.top, insets.bottom);
  return Array.from({length: count}, (_, index) => {
    const angle = -Math.PI / 2 + index * (2 * Math.PI / count);
    return {x: x + Math.cos(angle) * radius, y: y + Math.sin(angle) * radius};
  });
}

/**
 * 2026-12-18: the view for a host's fit request: its points together with the records of the taxon the embed shows
 * (`records`, [west, south, east, north] or null), so records outside the host's points (Lucania goodei: Texas and
 * California beyond the Florida localities) are in view. Host longitudes are unwrapped around the first point.
 */
export function hostFitBounds(coordinates: number[][], records: number[] | null): [[number, number], [number, number]] | null {
  if (!coordinates.length) return null;
  const anchor = coordinates[0][0];
  const longitudes = coordinates.map((c) => c[0] + 360 * Math.round((anchor - c[0]) / 360));
  const latitudes = coordinates.map((c) => c[1]);
  let w = Math.min(...longitudes), s = Math.min(...latitudes), e = Math.max(...longitudes), n = Math.max(...latitudes);
  if (Array.isArray(records) && records.length === 4 && records.every(Number.isFinite) && records[0] <= records[2] && records[1] <= records[3]) {
    w = Math.min(w, records[0]); s = Math.min(s, records[1]); e = Math.max(e, records[2]); n = Math.max(n, records[3]);
  }
  if (w === e && s === n) { w -= 0.5; e += 0.5; s -= 0.5; n += 0.5; }
  return [[w, s], [e, n]];
}

function diamond(colour: string): ImageData {
  const rgb = [1, 3, 5].map(offset => parseInt(colour.slice(offset, offset + 2), 16));
  const size = 18;
  const image = new ImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const distance = Math.abs(x - 8.5) + Math.abs(y - 8.5);
      if (distance > 9) continue;
      image.data.set(distance >= 7 ? [255, 255, 255, 255] : [...rgb, 255], (y * size + x) * 4);
    }
  }
  return image;
}

/** 2026-12-19: one layer of diamonds (the host's points, or a points file named in the address). */
export interface PointLayer {
  set(overlay: any): void;
  setVisible(visible: boolean): void;
  refresh(): void;
  select(id: string | null): void; // 2026-12-21
  selected(): string | null;
  canEdit(id?: string): boolean;
  collapseSpread(): void;
  attach(): void; // 2026-12-24: the map is there: show points that came before it
  openingFit(records: number[] | null, box: any): { bounds: any; padding: EdgeInsets } | null; // where those points want the map to open
  opened(): void; // the map was made there: no fit to do
  cancelFit(): void; // 2026-12-21: drop a fit still waiting (a restored camera comes after it)
}

interface PointLayerHooks {
  ready?: (count: number) => void;
  click?: (properties: any, lngLat: any) => void;
  attribution?: string;
  labelFont?: string[]; // 2026-12-21: the style's font for letter labels
  group?: (ids: string[]) => void;
  grace?: () => number; // px around a marker that still counts as a click on it
  nearest?: () => number; // the closest zoom of its own fit (sensitive.ts)
}

export function createPointLayer(id: string, readMap: any, readRecordBounds: () => number[] | null,
  readTaxonColour: TaxonColour, hooks: PointLayerHooks = {}): PointLayer {
  let active: any = null;
  let early: any = null; // 2026-12-24: points that came before the map
  let shownPrint = "";
  let firstSet = 0;
  let fitted = false;
  let fittedAt: number[] | null = null;
  let attached: any = null;
  let lastSource: any = null;
  let lastIcons = "";
  let lastPoints: any = null;
  let waitingForSize = false;
  let selected: string | null = null; // 2026-12-21: the host-selected point's id
  let offsets = new Map<string, number[]>();
  const leadId = id + "-spread-lines";
  const stackId = id + "-stacks"; // 2026-12-22: count badges on piles of points
  let badgesOff = false; // while a PNG is made
  let badgesDrawn = false;
  let renderedOffsets = offsets;
  let spreadRevision = 0;
  let spreadCamera: number[] | null = null;
  let wanted: string | null = null; // a selection asked for before its points arrived
  const ringIds = [`${id}-sel-outer`, `${id}-sel-inner`];
  const hasPoint = (pid: string | null) => Boolean(pid && active && active.points.features.some((f: any) => f.properties.point_id === pid));
  const applySelection = (map: any) => {
    const filter: any = ["==", ["get", "point_id"], selected || ""];
    for (const rid of ringIds) if (map.getLayer(rid)) {
      map.setFilter(rid, filter);
      map.setLayoutProperty(rid, "visibility", active && active.visible && selected ? "visible" : "none");
    }
  };

  const updatePoints = (map: any) => {
    const source = map.getSource(id);
    const looks: { icon: string; colour: string }[] = active.points.features.map((feature: any) => {
      const st: PointStyle = feature.properties.style || {};
      // the host's own colour first; else the dot key's colour for its taxa, or purple
      const colour = st.color || hostDiamondColour(feature.properties.taxa, readTaxonColour);
      if (!st.color && !st.shape && !st.label) { // unstyled: the diamond as before
        const icon = ICON + colour;
        if (!map.hasImage(icon)) map.addImage(icon, diamond(colour));
        return { icon, colour };
      }
      const shape: PointShape = st.shape || "diamond";
      const icon = `embed-host-${shape}-${colour}`;
      if (!map.hasImage(icon)) map.addImage(icon, styledMarker(shape, colour), { pixelRatio: 2 });
      return { icon, colour };
    });
    const signature = looks.map((l) => l.icon).join(",");
    if (source && source === lastSource && active.points === lastPoints && signature === lastIcons && offsets === renderedOffsets) return;
    const points = { type: "FeatureCollection", features: active.points.features.map((feature: any, i: number) => {
      const st: PointStyle = feature.properties.style || {};
      const offset = offsets.get(feature.properties.point_id);
      return { ...feature, ...(offset ? {geometry: {type: "Point", coordinates: offset}} : {}), properties: { point_id: feature.properties.point_id, icon: looks[i].icon,
        shape: st.shape || (st.color || st.label ? "diamond" : ""),
        ...(st.label ? { label: st.label, label_color: labelColourFor(looks[i].colour), label_halo: labelColourFor(looks[i].colour) === "#ffffff" ? "rgba(17,24,39,0.55)" : "rgba(255,255,255,0.6)" } : {}),
        ...(typeof feature.properties.name === "string" ? { name: feature.properties.name } : {}) } };
    }) };
    if (source) source.setData(points);
    else map.addSource(id, { type: "geojson", data: points, ...(hooks.attribution ? { attribution: hooks.attribution } : {}) });
    lastSource = map.getSource(id);
    lastPoints = active.points;
    lastIcons = signature;
    renderedOffsets = offsets;
    const leads = active.spread ? map.getSource(leadId) : null;
    if (leads) leads.setData({type: "FeatureCollection", features: active.points.features.flatMap((feature: any) => {
      const offset = offsets.get(feature.properties.point_id);
      return offset ? [{type: "Feature", geometry: {type: "LineString", coordinates: [feature.geometry.coordinates, offset]}, properties: {}}] : [];
    })});
    updateStacks(map);
  };

  /** The count badges: only where a click spreads (spread: true), not while a pile is spread or a PNG is made. */
  const updateStacks = (map: any) => {
    if (!active || (!active.spread && !badgesDrawn)) return;
    const source = map.getSource(stackId);
    if (!source) return;
    badgesDrawn = true;
    const on = active && active.visible && active.spread && !offsets.size && !badgesOff && typeof map.project === "function";
    source.setData({ type: "FeatureCollection", features: (on ? hostStacks(active.points.features, (c) => map.project(c)) : [])
      .map((st) => ({ type: "Feature", geometry: { type: "Point", coordinates: st.coordinates }, properties: { count: String(st.count) } })) });
  };

  const render = () => {
    const map = readMap();
    if (!map || !active || !styleUsable(map)) return;
    if (active.spread && !map.getSource(leadId)) map.addSource(leadId, { type: "geojson", data: {type: "FeatureCollection", features: []} });
    if (active.spread && !map.getLayer(leadId)) map.addLayer({
      id: leadId, type: "line", source: leadId,
      paint: {"line-color": "#344957", "line-width": 1.5, "line-opacity": 0.9}
    }, map.getLayer(ringIds[0]) ? ringIds[0] : undefined);
    updatePoints(map);
    // 2026-12-21: the selection's halo (dark outer ring, yellow inner ring) under the markers; added again after a style change
    if (!map.getLayer(ringIds[0])) map.addLayer({ id: ringIds[0], type: "circle", source: id,
      paint: { "circle-radius": 16, "circle-color": "rgba(0,0,0,0)", "circle-stroke-color": "#0f172a", "circle-stroke-width": 2.5 } });
    if (!map.getLayer(ringIds[1])) map.addLayer({ id: ringIds[1], type: "circle", source: id,
      paint: { "circle-radius": 13.5, "circle-color": "rgba(250,204,21,0.25)", "circle-stroke-color": "#facc15", "circle-stroke-width": 3 } });
    if (!map.getLayer(id)) map.addLayer({
      id, type: "symbol", source: id,
      layout: { "icon-image": ["get", "icon"], "icon-allow-overlap": true, "icon-ignore-placement": true,
        // letters on the marker; colour chosen against the marker's own fill, so they read on any background
        "text-field": ["coalesce", ["get", "label"], ""], "text-font": hooks.labelFont || ["Noto Sans Regular"], "text-size": ["match", ["get", "shape"], ["triangle", "triangle-down", "star"], 9, 11],
        "text-allow-overlap": true, "text-ignore-placement": true,
        "text-offset": ["case", ["==", ["get", "shape"], "triangle"], ["literal", [0, 0.2]], ["==", ["get", "shape"], "triangle-down"], ["literal", [0, -0.25]], ["literal", [0, 0.05]]] },
      paint: { "text-color": ["coalesce", ["get", "label_color"], "#111827"], "text-halo-color": ["coalesce", ["get", "label_halo"], "rgba(255,255,255,0)"], "text-halo-width": 0.8 }
    });
    if (active.spread) {
      if (!map.getSource(stackId)) map.addSource(stackId, { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      if (!map.getLayer(stackId)) map.addLayer({ id: stackId, type: "circle", source: stackId,
        paint: { "circle-radius": 8, "circle-translate": [11, -11], "circle-color": "#0b2538", "circle-stroke-color": "#ffffff", "circle-stroke-width": 1.5 } });
      if (!map.getLayer(stackId + "-n")) map.addLayer({ id: stackId + "-n", type: "symbol", source: stackId,
        layout: { "text-field": ["get", "count"], "text-font": hooks.labelFont || ["Noto Sans Regular"], "text-size": 10, "text-allow-overlap": true, "text-ignore-placement": true },
        paint: { "text-color": "#ffffff", "text-translate": [11, -11] } });
    }
    map.setLayoutProperty(id, "visibility", active.visible ? "visible" : "none");
    updateStacks(map);
    applySelection(map);
    fitNow(map);
    if (active.fit) return; // waiting for the frame's size
    hooks.ready?.(active.points.features.length);
  };

  /** Fit to the points (and the taxon's records) once; a frame without a size yet waits for it. */
  const fitNow = (map: any) => {
    if (active.fit && active.points.features.length) {
      // 2026-12-19: a frame in a hidden tab has no size yet; a fit then lands at world zoom. Fit once it has one.
      const box = typeof map.getContainer === "function" ? map.getContainer() : null;
      if (box && (!box.clientWidth || !box.clientHeight)) {
        if (!waitingForSize) { waitingForSize = true; map.once("resize", () => { waitingForSize = false; render(); }); }
        return;
      }
      active.fit = false;
      const bounds = hostFitBounds(active.points.features.map((f: any) => f.geometry.coordinates), readRecordBounds());
      if (bounds) map.fitBounds(bounds, { padding: hostFitPadding(box, mapEdgeInsets(map)), maxZoom: hooks.nearest?.() ?? 9, duration: 0 }); // 2026-12-21: room to spread, clear of the credits
      fitted = true;
      fittedAt = typeof map.getCenter === "function" ? cameraPosition(map) : null;
    }
    active.fit = false;
  };

  /** 2026-12-24: the same message again. A fit is repeated only when it would do something the host asked for: never
   *  while the map still stands where the last one put it, and not over the visitor's own move while hosts retry. */
  const repeatFit = (overlay: any, map: any): boolean => {
    if (!overlay.fit || overlay.fitMode === "initial" && fitted) return false;
    if (fittedAt && cameraPosition(map).every((v, i) => Math.abs(v - fittedAt![i]) < 1e-6)) return false;
    return overlay.fitMode === "always" || Date.now() - firstSet > FIT_REPEAT_MS;
  };

  function cameraPosition(map: any): number[] {
    const centre = map.getCenter();
    return [centre.lng, centre.lat, map.getZoom(), map.getBearing(), map.getPitch()];
  }

  function collapse(map: any) {
    spreadRevision++;
    spreadCamera = null;
    if (!offsets.size) return;
    offsets = new Map();
    if (active && map.getSource(id)) updatePoints(map);
  }

  function collapseOnCameraChange(map: any) {
    if (!spreadCamera) return;
    const camera = cameraPosition(map);
    if (spreadCamera.some((value, index) => Math.abs(value - camera[index]) > 1e-8)) collapse(map);
  }

  function handlePointClick(map: any, event: any) {
    const feature = event?.point ? pointLayerHit(map, id, event.point, hooks.grace ? hooks.grace() : 6) : null;
    // Mark the gesture before anything changes the source: a fan-out's setData empties the rendered features until the
    // next frame, and a basin or dot handler running after this one then found no marker and opened the basin under it
    // (staging check: the first click on a stack opened a basin). app.ts onHostPoint reads this mark first.
    if (feature && event?.originalEvent) event.originalEvent.bmHostPoint = true;
    if (hostPointEditActive(map) || event?.originalEvent?.bmPointEditing) return;
    if (!feature) { collapse(map); return; }
    if (active.spread && !offsets.size) {
      const nearby = overlappingHostPoints(active.points.features, feature.properties.point_id, c => map.project(c));
      if (nearby.length > 16 && hooks.group) {
        hooks.group(nearby.map(f => f.properties.point_id));
        return;
      }
      if (nearby.length > 1 && nearby.length <= 16) {
        const centre = map.project(feature.geometry.coordinates);
        const positions = hostSpreadPositions(centre, nearby.length, map.getContainer?.(), mapEdgeInsets(map));
        spreadRevision++;
        spreadCamera = cameraPosition(map);
        offsets = new Map(nearby.map((point, index) => {
          const at = positions[index];
          const location = map.unproject([at.x, at.y]);
          return [point.properties.point_id, [location.lng, location.lat]];
        }));
        updatePoints(map);
        return;
      }
    }
    hooks.click?.(feature.properties || {}, event.lngLat);
  }

  return {
    set(overlay: any) {
      const map = readMap();
      if (!overlay) return;
      if (!map) { early = overlay; return; } // 2026-12-24: kept until the map is made (was dropped, and the host sent it again)
      if (!firstSet) firstSet = Date.now();
      const print = JSON.stringify([overlay.visible, overlay.spread === true, overlay.points.features]);
      if (active && attached === map && print === shownPrint && map.getSource(id)) { // the same again: answer, rebuild nothing
        if (repeatFit(overlay, map)) { active.fit = true; fitNow(map); }
        hooks.ready?.(active.points.features.length);
        return;
      }
      shownPrint = print;
      collapse(map);
      active = overlay;
      if (active.fitMode === "initial" && fitted) active.fit = false;
      // a selection stays while its point is still there; a pending one applies once its point arrives
      if (!hasPoint(selected)) selected = null;
      if (!selected && hasPoint(wanted)) selected = wanted;
      wanted = null;
      if (attached !== map) {
        attached = map;
        if (!shownPoints.has(map)) shownPoints.set(map, new Map());
        shownPoints.get(map)!.set(id, () => (active && active.visible ? active.points.features.map((f: any) => {
          const o = offsets.get(f.properties.point_id);
          return o ? { ...f, geometry: { type: "Point", coordinates: o } } : f;
        }) : []));
        map.on("style.load", render);
        if (id === SOURCE) hostSpreadForMap.set(map, () => {
          badgesOff = true; // the picture has the points, not the "click me" counts
          updateStacks(map);
          const badges = () => { badgesOff = false; updateStacks(map); };
          if (!offsets.size) return badges;
          const previous = offsets;
          // Keep the fan-out's camera while temporarily drawing the real positions for export.
          // A resize fires move events even though the camera can remain unchanged.
          offsets = new Map();
          updatePoints(map);
          const revision = spreadRevision;
          return () => {
            badges();
            if (spreadRevision !== revision || offsets.size || !active?.visible || !map.getSource(id)) return;
            offsets = previous;
            updatePoints(map);
          };
        });
        // one click handler on the whole map with the same hit test the basin handlers use (pointLayerHit), so a
        // click near a marker reaches the host once, with the nearest visible point
        map.on("click", (event: any) => handlePointClick(map, event));
        map.on("move", () => collapseOnCameraChange(map));
        map.on("moveend", () => updateStacks(map)); // points pile up or part as the zoom changes
        map.getContainer?.()?.addEventListener?.("keydown", (event: KeyboardEvent) => {
          if (event.key === "Escape") collapse(map);
        });
      }
      if (styleUsable(map)) render();
      else { map.once("styledata", render); map.once("idle", render); }
    },
    setVisible(visible: boolean) {
      if (!active) return;
      active.visible = visible;
      const map = readMap();
      if (map && !visible) collapse(map);
      if (map && map.getLayer && map.getLayer(id)) map.setLayoutProperty(id, "visibility", visible ? "visible" : "none");
      if (map && map.getLayer) applySelection(map);
    },
    select(pid: string | null) {
      if (pid === null) { selected = null; wanted = null; }
      else if (hasPoint(pid)) selected = pid;
      else if (!active) wanted = pid; // before the first points: keep it for them
      else return; // not among the points shown: ignored
      const map = readMap();
      // not isStyleLoaded(): it is false while tiles load, and the selection was then lost (fixture test)
      if (map && map.getLayer && map.getLayer(ringIds[0])) applySelection(map);
    },
    selected: () => selected,
    collapseSpread() { const map = readMap(); if (map) collapse(map); },
    canEdit: (pid?: string) => Boolean(active?.visible && (pid === undefined || hasPoint(pid))),
    attach() {
      if (!early || !readMap()) return;
      const overlay = early;
      early = null;
      this.set(overlay);
    },
    openingFit(records, box) {
      if (!early || !early.fit || !early.visible || !early.points.features.length || (box && (!box.clientWidth || !box.clientHeight))) return null;
      const bounds = hostFitBounds(early.points.features.map((f: any) => f.geometry.coordinates), records);
      return bounds ? { bounds, padding: hostFitPadding(box, { top: 0, left: 0, right: 0, bottom: 40 }) } : null; // 40: the folded credits
    },
    opened() { if (early) { early.fit = false; fitted = true; } },
    cancelFit() { if (active) active.fit = false; if (early) early.fit = false; },
    refresh() {
      const map = readMap();
      if (map && active && styleUsable(map) && map.getSource(id)) updatePoints(map);
    },
  };
}

/** 2026-12-24: sources and layers can be added once the style is read. isStyleLoaded() is false until every tile on
 *  screen has come, background imagery too, so a host's points waited for all of it. */
export function styleUsable(map: any): boolean {
  return Boolean(map && ((map.style && map.style._loaded) || map.isStyleLoaded()));
}

export type HostOverlay = (() => void) & Pick<PointLayer, "attach" | "openingFit" | "opened">;

export function bindHostOverlay(parentOrigin: string, readMap: any, readRecordBounds: () => number[] | null = () => null,
  readTaxonColour: TaxonColour = () => null,
  options: { labelFont?: string[]; grace?: () => number; nearest?: () => number; commands?: Record<string, HostCommandSpec>; capabilities?: Record<string, any>; instanceId?: string } = {}): HostOverlay {
  const capabilities = { ...OVERLAY_CAPABILITIES, ...(options.capabilities || {}) };
  const send = (type: string, fields: any) => {
    // 2026-12-21: a command's answer may hand over binary data (an exported PNG): listed in __transfer, moved, not copied
    const { __transfer, ...rest } = fields || {};
    window.parent.postMessage({ type, version: 1, ...rest }, parentOrigin, Array.isArray(__transfer) ? __transfer : []);
  };
  const layer = createPointLayer(SOURCE, readMap, readRecordBounds, readTaxonColour, {
    ready: (count) => send("basinmap:overlayReady", { count, overlay: capabilities, ...(options.instanceId ? { instanceId: options.instanceId } : {}) }), // 2026-12-21: capabilities added
    click: (properties) => {
      const id = properties.point_id;
      if (typeof id === "string") send("basinmap:overlayClick", { id });
    },
    group: (ids) => send("basinmap:overlayGroup", {ids}),
    labelFont: options.labelFont,
    grace: options.grace,
    nearest: options.nearest,
  });
  let edit: { map: any; requestId: string | number; mode: "add" | "move"; id?: string; priorCursor: string } | null = null;
  const editMaps = new WeakSet<object>();

  function finishEdit() {
    const current = edit;
    if (!current) return null;
    edit = null;
    pointEditMaps.delete(current.map);
    const canvas = current.map.getCanvas?.();
    if (canvas) canvas.style.cursor = current.priorCursor;
    return current;
  }

  function cancelEdit(reason: string) {
    const current = finishEdit();
    if (current) send("basinmap:pointEditCancelled", {requestId: current.requestId, reason});
  }

  function propose(map: any, event: any) {
    if (edit?.map !== map) return;
    if (event.originalEvent) event.originalEvent.bmPointEditing = true;
    const lng = event.lngLat?.lng, lat = event.lngLat?.lat;
    if (typeof lng !== "number" || typeof lat !== "number" || !Number.isFinite(lng) ||
        !Number.isFinite(lat) || Math.abs(lat) > 85) {
      cancelEdit("invalid_coordinate");
      return;
    }
    const current = finishEdit();
    if (!current) return;
    send("basinmap:pointEditProposed", {
      requestId: current.requestId, mode: current.mode, ...(current.id ? {id: current.id} : {}),
      longitude: ((lng + 180) % 360 + 360) % 360 - 180, latitude: lat,
    });
  }

  function setPointEdit(data: any) {
    const {version, requestId, mode, id} = data;
    if (version !== 1 || !validRequestId(requestId)) return;
    const reply = (fields: any) => send("basinmap:pointEditModeSet", {requestId, ...fields});
    if (mode === "off") {
      cancelEdit("host");
      reply({ok: true, mode});
      return;
    }
    if (mode !== "add" && mode !== "move") { reply({ok: false, error: "invalid_mode"}); return; }
    if (mode === "move" && (typeof id !== "string" || !/^[A-Za-z0-9_-]{1,48}$/.test(id))) {
      reply({ok: false, error: "invalid_point"});
      return;
    }
    const map = readMap();
    if (!map || !layer.canEdit(mode === "move" ? id : undefined)) {
      reply({ok: false, error: "overlay_unavailable"});
      return;
    }
    cancelEdit("replaced");
    layer.collapseSpread(); // The proposed destination is on the map itself.
    if (!editMaps.has(map)) {
      editMaps.add(map);
      map.on("click", (event: any) => propose(map, event));
      map.getContainer?.()?.addEventListener?.("keydown", (event: KeyboardEvent) => {
        if (event.key === "Escape" && edit?.map === map) {
          event.preventDefault();
          cancelEdit("escape");
        }
      });
    }
    const canvas = map.getCanvas?.();
    edit = {map, requestId, mode, ...(mode === "move" ? {id} : {}), priorCursor: canvas?.style.cursor || ""};
    pointEditMaps.add(map);
    if (canvas) { canvas.style.cursor = "crosshair"; canvas.focus?.(); }
    reply({ok: true, mode});
  }

  window.addEventListener("message", (event: MessageEvent) => {
    if (event.origin !== parentOrigin || event.source !== window.parent || window.parent === window) return;
    if (event.data?.type === "basinmap:setPointEditMode") { setPointEdit(event.data); return; }
    const sel = parseSelectPoint(event.data);
    if (sel) { layer.select(sel.id); return; }
    const cmd = event.data && typeof event.data.type === "string" && options.commands ? options.commands[event.data.type] : undefined;
    if (cmd) { // 2026-12-21: version 1 and a request id, or the command is ignored (no answer can be matched to it)
      const requestId = event.data.requestId;
      if (event.data.version !== 1 || !validRequestId(requestId)) return;
      if (cmd.cancelsFit) layer.cancelFit(); // a saved camera wins over a host fit still waiting for the frame's size
      Promise.resolve().then(() => cmd.run(event.data))
        .then((fields) => { if (fields) send(cmd.reply, { requestId, ...fields }); })
        .catch(() => send(cmd.reply, { requestId, ok: false, error: { code: "failed", message: "the map could not do this" } }));
      return;
    }
    const overlay = parseHostOverlay(event.data);
    if (overlay) {
      layer.set(overlay);
      if (edit && !layer.canEdit(edit.mode === "move" ? edit.id : undefined)) cancelEdit("point_unavailable");
    }
  });
  return Object.assign(() => layer.refresh(), { attach: () => layer.attach(), openingFit: layer.openingFit, opened: layer.opened });
}

// --- 2026-12-19: points= : a club's own points from a GeoJSON file, with no script on its page --------------------

export const POINTS_FILE_MAX = 2000;
export const POINTS_LAYER = "embed-file-points";

const plain = (value: unknown, max: number) => typeof value === "string"
  ? value.replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : "";

/**
 * A GeoJSON FeatureCollection of points from a club's file: points outside the map's range or not points are
 * skipped, at most `max` kept. Each point's name (properties name, title or locality) is kept as plain text; its
 * species (properties taxa as in basinmap:setOverlay, or species / speciesKey) colour its diamond as the dots do.
 */
export function parsePointsFile(doc: any, max = POINTS_FILE_MAX): { points: any; count: number; skipped: number; capped: number } | null {
  if (!doc || doc.type !== "FeatureCollection" || !Array.isArray(doc.features)) return null;
  const features: any[] = [];
  const ids = new Set<string>();
  let skipped = 0;
  let capped = 0;
  doc.features.forEach((feature: any, i: number) => {
    const coords = feature?.geometry?.coordinates;
    if (feature?.type !== "Feature" || feature?.geometry?.type !== "Point" || !Array.isArray(coords) || coords.length < 2 ||
        !Number.isFinite(coords[0]) || !Number.isFinite(coords[1]) || Math.abs(coords[0]) > 180 || Math.abs(coords[1]) > 85) {
      skipped += 1;
      return;
    }
    if (features.length >= max) { capped += 1; return; }
    let id = typeof feature.id === "string" || typeof feature.id === "number" ? String(feature.id).replace(/[^A-Za-z0-9_-]/g, "").slice(0, 48) : "";
    if (!id || ids.has(id)) id = `p${i}`;
    ids.add(id);
    const pr = feature.properties && typeof feature.properties === "object" ? feature.properties : {};
    let taxa = parsePointTaxa(pr.taxa);
    if (!taxa.length) {
      const names = (Array.isArray(pr.species) ? pr.species : [pr.species]).filter((x: unknown) => typeof x === "string").slice(0, 16);
      const key = typeof pr.speciesKey === "string" || typeof pr.speciesKey === "number" ? String(pr.speciesKey) : "";
      taxa = parsePointTaxa(names.length ? names.map((name: string, j: number) => ({ name, ...(j === 0 && key ? { key } : {}) }))
        : key ? [{ key }] : []);
    }
    const name = plain(pr.name, 120) || plain(pr.title, 120) || plain(pr.locality, 120);
    const style = parsePointStyle(pr.style); // 2026-12-21: a file may style its points as a host does
    features.push({ type: "Feature", id, geometry: { type: "Point", coordinates: [coords[0], coords[1]] },
      properties: { point_id: id, taxa, ...(name ? { name } : {}), ...(Object.keys(style).length ? { style } : {}) } });
  });
  return { points: { type: "FeatureCollection", features }, count: features.length, skipped, capped };
}

/** The site a points file comes from, as shown beside the points ("from example.org"). */
export function pointsFileHost(url: string): string {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch (_) { return ""; }
}
