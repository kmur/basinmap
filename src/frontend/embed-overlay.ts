/** Transient point overlays supplied by the page hosting an embed. */
const SOURCE = "embed-host-points";
const LAYER = SOURCE;
const ICON = "embed-host-diamond";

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
    features.push({ type: "Feature", id, geometry: { type: "Point", coordinates: [coords[0], coords[1]] }, properties: { point_id: id } });
  }
  return { visible: data.visible, fit: data.fit, points: { type: "FeatureCollection", features } };
}

function diamond(): ImageData {
  const size = 18;
  const image = new ImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const distance = Math.abs(x - 8.5) + Math.abs(y - 8.5);
      if (distance > 9) continue;
      image.data.set(distance >= 7 ? [255, 255, 255, 255] : [127, 55, 123, 255], (y * size + x) * 4);
    }
  }
  return image;
}

export function bindHostOverlay(parentOrigin: string, readMap: any): void {
  let active: any = null;
  let attached: any = null;
  const send = (type: string, fields: any) => window.parent.postMessage({ type, version: 1, ...fields }, parentOrigin);

  const render = () => {
    const map = readMap();
    if (!map || !active || !map.isStyleLoaded()) return;
    const source = map.getSource(SOURCE);
    if (source) source.setData(active.points);
    else map.addSource(SOURCE, { type: "geojson", data: active.points });
    if (!map.hasImage(ICON)) map.addImage(ICON, diamond());
    if (!map.getLayer(LAYER)) map.addLayer({
      id: LAYER, type: "symbol", source: SOURCE,
      layout: { "icon-image": ICON, "icon-allow-overlap": true }
    });
    map.setLayoutProperty(LAYER, "visibility", active.visible ? "visible" : "none");
    if (active.fit && active.points.features.length) {
      active.fit = false;
      const coordinates = active.points.features.map((f: any) => f.geometry.coordinates);
      const anchor = coordinates[0][0];
      const longitudes = coordinates.map((c: any) => c[0] + 360 * Math.round((anchor - c[0]) / 360));
      const latitudes = coordinates.map((c: any) => c[1]);
      map.fitBounds([[Math.min(...longitudes), Math.min(...latitudes)], [Math.max(...longitudes), Math.max(...latitudes)]],
        { padding: 45, maxZoom: 9, duration: 0 });
    }
    send("basinmap:overlayReady", { count: active.points.features.length });
  };

  window.addEventListener("message", (event: MessageEvent) => {
    if (event.origin !== parentOrigin || event.source !== window.parent || window.parent === window) return;
    const overlay = parseHostOverlay(event.data);
    const map = readMap();
    if (!overlay || !map) return;
    active = overlay;
    if (attached !== map) {
      attached = map;
      map.on("style.load", render);
      map.on("click", LAYER, (e: any) => {
        const id = e.features?.[0]?.properties?.point_id;
        if (typeof id === "string") send("basinmap:overlayClick", { id });
      });
    }
    if (map.isStyleLoaded()) render();
    else map.once("idle", render);
  });
}
