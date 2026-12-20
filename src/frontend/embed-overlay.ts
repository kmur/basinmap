/** Transient point overlays supplied by the page hosting an embed. */
const SOURCE = "embed-host-points";
const LAYER = SOURCE;
const ICON = "embed-host-diamond";
const UNMATCHED = "#7f377b";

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
    features.push({ type: "Feature", id, geometry: { type: "Point", coordinates: [coords[0], coords[1]] }, properties: { point_id: id, taxa: parsePointTaxa(feature.properties?.taxa) } });
  }
  return { visible: data.visible, fit: data.fit, points: { type: "FeatureCollection", features } };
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
}

interface PointLayerHooks {
  ready?: (count: number) => void;
  click?: (properties: any, lngLat: any) => void;
  attribution?: string;
}

export function createPointLayer(id: string, readMap: any, readRecordBounds: () => number[] | null,
  readTaxonColour: TaxonColour, hooks: PointLayerHooks = {}): PointLayer {
  let active: any = null;
  let attached: any = null;
  let lastSource: any = null;
  let lastIcons = "";
  let lastPoints: any = null;
  let waitingForSize = false;

  const updatePoints = (map: any) => {
    const source = map.getSource(id);
    const icons: string[] = active.points.features.map((feature: any) => {
      const colour = hostDiamondColour(feature.properties.taxa, readTaxonColour);
      const icon = ICON + colour;
      if (!map.hasImage(icon)) map.addImage(icon, diamond(colour));
      return icon;
    });
    const signature = icons.join(",");
    if (source && source === lastSource && active.points === lastPoints && signature === lastIcons) return;
    const points = { type: "FeatureCollection", features: active.points.features.map((feature: any, i: number) => ({
      ...feature, properties: { point_id: feature.properties.point_id, icon: icons[i],
        ...(typeof feature.properties.name === "string" ? { name: feature.properties.name } : {}) }
    })) };
    if (source) source.setData(points);
    else map.addSource(id, { type: "geojson", data: points, ...(hooks.attribution ? { attribution: hooks.attribution } : {}) });
    lastSource = map.getSource(id);
    lastPoints = active.points;
    lastIcons = signature;
  };

  const render = () => {
    const map = readMap();
    if (!map || !active || !map.isStyleLoaded()) return;
    updatePoints(map);
    if (!map.getLayer(id)) map.addLayer({
      id, type: "symbol", source: id,
      layout: { "icon-image": ["get", "icon"], "icon-allow-overlap": true }
    });
    map.setLayoutProperty(id, "visibility", active.visible ? "visible" : "none");
    if (active.fit && active.points.features.length) {
      // 2026-12-19: a frame in a hidden tab has no size yet; a fit then lands at world zoom. Fit once it has one.
      const box = typeof map.getContainer === "function" ? map.getContainer() : null;
      if (box && (!box.clientWidth || !box.clientHeight)) {
        if (!waitingForSize) { waitingForSize = true; map.once("resize", () => { waitingForSize = false; render(); }); }
        return;
      }
      active.fit = false;
      const bounds = hostFitBounds(active.points.features.map((f: any) => f.geometry.coordinates), readRecordBounds());
      if (bounds) map.fitBounds(bounds, { padding: 45, maxZoom: 9, duration: 0 });
    }
    hooks.ready?.(active.points.features.length);
  };

  return {
    set(overlay: any) {
      const map = readMap();
      if (!overlay || !map) return;
      active = overlay;
      if (attached !== map) {
        attached = map;
        map.on("style.load", render);
        map.on("click", id, (e: any) => {
          const f = e.features?.[0];
          if (f && hooks.click) hooks.click(f.properties || {}, e.lngLat);
        });
      }
      if (map.isStyleLoaded()) render();
      else map.once("idle", render);
    },
    setVisible(visible: boolean) {
      if (!active) return;
      active.visible = visible;
      const map = readMap();
      if (map && map.getLayer && map.getLayer(id)) map.setLayoutProperty(id, "visibility", visible ? "visible" : "none");
    },
    refresh() {
      const map = readMap();
      if (map && active && map.isStyleLoaded() && map.getSource(id)) updatePoints(map);
    },
  };
}

export function bindHostOverlay(parentOrigin: string, readMap: any, readRecordBounds: () => number[] | null = () => null,
  readTaxonColour: TaxonColour = () => null): () => void {
  const send = (type: string, fields: any) => window.parent.postMessage({ type, version: 1, ...fields }, parentOrigin);
  const layer = createPointLayer(SOURCE, readMap, readRecordBounds, readTaxonColour, {
    ready: (count) => send("basinmap:overlayReady", { count }),
    click: (properties) => {
      const id = properties.point_id;
      if (typeof id === "string") send("basinmap:overlayClick", { id });
    },
  });
  window.addEventListener("message", (event: MessageEvent) => {
    if (event.origin !== parentOrigin || event.source !== window.parent || window.parent === window) return;
    layer.set(parseHostOverlay(event.data));
  });
  return () => layer.refresh();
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
    features.push({ type: "Feature", id, geometry: { type: "Point", coordinates: [coords[0], coords[1]] },
      properties: { point_id: id, taxa, ...(name ? { name } : {}) } });
  });
  return { points: { type: "FeatureCollection", features }, count: features.length, skipped, capped };
}

/** The site a points file comes from, as shown beside the points ("from example.org"). */
export function pointsFileHost(url: string): string {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch (_) { return ""; }
}
