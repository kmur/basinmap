// 2027-01-01: the detailed map of a lake (Ken: the drawn ones were "minimally detailed", and the basins of the rivers in and out
// "should be highlighted, perhaps in different colors"). The same land, rivers and lakes as on the main map, with what only a
// lake's page knows on top: its shaded shores, shoals, records, and the basins that run in and lead out. lakepage.ts shows its
// drawn map first and keeps it where this one cannot be made. The sums are pure, unit-tested in tests/lakemap.test.mts.
import { BASEMAPS } from "./explore.ts";
import { lakeOfTile, lakeUrl, type Lake, type LakePages } from "./lakedata.ts";
import { LAKES_ATTRIBUTION, lakePopupHtml, lakesTilesPath } from "./lakes.ts";
import { basinShapes, decodeShape, type Ring } from "./minimap.ts";
import { readJson } from "./riverdata.ts";
import { RIVER_BLUE, RIVER_WIDTH, riverPopupHtml, RIVERS_ATTRIBUTION, riversTilesPath } from "./rivers.ts";
import { addTileSources } from "./tilesource.ts";

export interface Flow { in?: string | null; out: string; way: [number, string][] }
export const IN_COLOR = "#0d9488", OUT_COLOR = "#d97706";

const closed = (r: Ring): Ring => (r.length && (r[0][0] !== r[r.length - 1][0] || r[0][1] !== r[r.length - 1][1]) ? [...r, r[0]] : r);
const feature = (geometry: any, properties: any = {}) => ({ type: "Feature", properties, geometry });
export const collection = (features: any[]) => ({ type: "FeatureCollection", features });
const inside = ([x, y]: [number, number], r: Ring) => r.reduce((on, [ax, ay], i) => { const [bx, by] = r[(i || r.length) - 1]; return (ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !on : on; }, false);

/** A lake's outline as an area: a ring that lies in an earlier one is an island. */
export function lakeArea(outline: string): any {
  const polygons: Ring[][] = [];
  for (const r of decodeShape(outline).map(closed).sort((a, b) => b.length - a.length)) { const home = polygons.find((p) => inside(r[0], p[0])); if (home) home.push(r); else polygons.push([r]); }
  return feature({ type: "MultiPolygon", coordinates: polygons });
}
const areas = (text: string, properties: any) => feature({ type: "MultiPolygon", coordinates: decodeShape(text).map((r) => [closed(r)]) }, properties);

/** The land whose rivers run in, and the basins the water leaves by. */
export const flowFeatures = (f?: Flow) => collection(f ? [...(f.in ? [areas(f.in, { way: "in" })] : []), areas(f.out, { way: "out" })] : []);

/** What a basin is to the lake. */
export const wayOf = (id: string, f?: Flow): "in" | "out" => (f?.way.some(([h]) => String(h) === id) ? "out" : "in");

/** The species recorded at each place, by the place's number. */
export function speciesAt(species: { p?: number[] }[]): Map<number, number[]> {
  const out = new Map<number, number[]>();
  species.forEach((s, i) => s.p?.forEach((p) => { const had = out.get(p); if (had) had.push(i); else out.set(p, [i]); }));
  return out;
}

/** Where the main map opens: the lake in its middle, with room around it, its rivers and lakes shown. */
export function mainMapUrl(l: Lake, map: string, species = ""): string {
  const [w, s, e, n] = l.box, across = Math.max((e - w) / 360, (mercator(n) - mercator(s)) / (2 * Math.PI));
  const zoom = Math.max(2, Math.min(12, Math.log2(0.9 / across) - 0.25)), y = (mercator(n) + mercator(s)) / 2;
  const at = `${((w + e) / 2).toFixed(3)},${((Math.atan(Math.sinh(y)) * 180) / Math.PI).toFixed(3)},${zoom.toFixed(1)}`;
  return `/?dataset=${encodeURIComponent(map)}${species ? `&taxon=species:${encodeURIComponent(species)}` : ""}&show=rivers,lakes&lake=${l.id}&v=${at}`;
}
const mercator = (lat: number) => Math.asinh(Math.tan((lat * Math.PI) / 180));

/** The layers of the two kinds of basins, and the lake's edge: the same on the lake's page and on the main map. */
export function flowLayers(): any[] {
  const color = ["match", ["get", "way"], "in", IN_COLOR, OUT_COLOR];
  return [{ id: "lake-flow", type: "fill", source: "lake-flow", paint: { "fill-color": color, "fill-opacity": 0.2 } },
    { id: "lake-flow-edge", type: "line", source: "lake-flow", paint: { "line-color": color, "line-width": 2 } }];
}

let loading: Promise<any> | null = null;
/** MapLibre and the reader of tile archives: fetched when a map comes into view, not with the page. */
function libraries(): Promise<any> {
  const script = (src: string) => new Promise<void>((ok, no) => { const s = document.createElement("script"); s.src = src; s.onload = () => ok(); s.onerror = () => no(new Error(src)); document.head.appendChild(s); });
  loading ??= (async () => {
    const css = document.createElement("link"); css.rel = "stylesheet"; css.href = "/vendor/maplibre-gl-4.7.1.css"; document.head.insertBefore(css, document.head.firstChild);
    await Promise.all([script("/vendor/maplibre-gl-4.7.1.js"), script("/vendor/pmtiles-3.2.1.js")]);
    const w = window as any;
    return { lib: w.maplibregl, pm: w.pmtiles };
  })();
  loading.catch(() => { loading = null; });
  return loading;
}

export interface LiveOptions {
  lake: Lake; pages: LakePages; outline: string; flow?: Flow; basins: [number, string][]; at: (path: string) => string;
  nameOf: (id: string, pfaf: string) => string; esc: (s: any) => string;
  tell: (kind: "stretch" | "shoal" | "place", i: number) => string; // what a click says; "" where the page says it itself
}
export interface LiveMap { draw: (d: { shore: any; shoals: any; dots: any }) => void; show: (layer: string, on: boolean) => void; land: (id: string) => void; whole: (wide: boolean) => void }

/** The map in `el`, or an error where the browser or the network cannot make it. */
export async function liveMap(el: HTMLElement, o: LiveOptions): Promise<LiveMap> {
  const { lib, pm } = await libraries(), catalog = await readJson(o.at("/releases/datasets.json")).catch(() => null) as any;
  const rivers = riversTilesPath(catalog?.shared?.rivers), lakes = lakesTilesPath(catalog?.shared?.lakes), [w, s, e, n] = o.lake.box;
  const absolute = (path: string) => new URL(o.at(path), location.origin).href;
  const raster = (b: any) => ({ type: "raster", tiles: b.tiles, tileSize: 256, maxzoom: b.maxzoom, attribution: b.attribution });
  const empty = () => ({ type: "geojson", data: collection([]) });
  const sources: any = { terrain: raster(BASEMAPS[0]), satellite: raster(BASEMAPS[2]), names: { type: "raster", tiles: ["https://tiles.maps.eox.at/wmts/1.0.0/overlay_base_bright_3857/default/g/{z}/{y}/{x}.png"], tileSize: 256, maxzoom: 14 },
    ...(rivers ? { rivers: { type: "vector", url: `pmtiles://${absolute(rivers)}`, attribution: RIVERS_ATTRIBUTION } } : {}), ...(lakes ? { lakes: { type: "vector", url: `pmtiles://${absolute(lakes)}`, attribution: LAKES_ATTRIBUTION } } : {}),
    lake: { type: "geojson", data: lakeArea(o.outline) }, "lake-flow": { type: "geojson", data: flowFeatures(o.flow) }, basins: empty(), shore: empty(), shoals: empty(), dots: empty() };
  const protocol = new pm.Protocol();
  lib.addProtocol("pmtiles", protocol.tile);
  addTileSources(protocol, pm, sources);
  const map = new lib.Map({ container: el, bounds: [[w, s], [e, n]], fitBoundsOptions: { padding: 34 }, maxZoom: 15, cooperativeGestures: true, dragRotate: false, attributionControl: { compact: true }, style: { version: 8, sources, layers: [
    { id: "sea", type: "background", paint: { "background-color": "#dfe9f0" } }, { id: "terrain", type: "raster", source: "terrain" }, { id: "satellite", type: "raster", source: "satellite", layout: { visibility: "none" } },
    ...flowLayers(), { id: "basins", type: "line", source: "basins", paint: { "line-color": ["match", ["get", "way"], "in", "#115e59", "#92400e"], "line-width": 1, "line-opacity": 0.6, "line-dasharray": [3, 2] } },
    { id: "basins-hit", type: "fill", source: "basins", paint: { "fill-opacity": 0 } },
    ...(lakes ? [{ id: "lakes", type: "fill", source: "lakes", "source-layer": "lakes", paint: { "fill-color": "#7cb3e6", "fill-opacity": 0.55, "fill-outline-color": "#1e40af" } }] : []),
    ...(rivers ? [{ id: "rivers", type: "line", source: "rivers", "source-layer": "rivers", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": RIVER_BLUE, "line-opacity": 0.65, "line-width": RIVER_WIDTH } }] : []),
    { id: "lake", type: "fill", source: "lake", paint: { "fill-color": "#b9d7f0", "fill-opacity": 0.85 } }, { id: "lake-edge", type: "line", source: "lake", paint: { "line-color": "#475569", "line-width": 1 } },
    { id: "names", type: "raster", source: "names" },
    { id: "shoals", type: "fill", source: "shoals", filter: ["==", ["geometry-type"], "Polygon"], paint: { "fill-color": "#8a5a00", "fill-opacity": 0.45, "fill-outline-color": "#5c3d00" } },
    { id: "shore", type: "line", source: "shore", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": ["get", "c"], "line-width": ["interpolate", ["linear"], ["zoom"], 5, 5, 10, 9] } },
    { id: "shore-picked", type: "line", source: "shore", filter: ["==", ["get", "i"], -1], layout: { "line-cap": "round" }, paint: { "line-color": "#c2410c", "line-width": 9 } },
    { id: "dots", type: "circle", source: "dots", paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 5, 3, 9, 5, 13, 8], "circle-color": "#c2410c", "circle-stroke-color": "#fff", "circle-stroke-width": 1.2 } },
    { id: "rings", type: "circle", source: "shoals", filter: ["==", ["geometry-type"], "Point"], maxzoom: 10, paint: { "circle-radius": 13, "circle-color": "#8a5a00", "circle-opacity": 0.1, "circle-stroke-color": "#8a5a00", "circle-stroke-width": 2 } },
  ] } });
  map.addControl(new lib.NavigationControl({ showCompass: false }));
  map.addControl(new lib.FullscreenControl());
  map.addControl(new lib.ScaleControl({ maxWidth: 110 }));
  map.touchZoomRotate.disableRotation();
  (el as any).map = map;
  await new Promise<void>((ok, no) => { map.once("load", () => ok()); setTimeout(() => no(new Error("slow")), 25000); });

  el.querySelector(".maplibregl-ctrl-attrib")?.classList.remove("maplibregl-compact-show"); // the credits open on a click: on a phone they cover half the lake
  const around: [string, string][] = [...o.basins, ...(o.flow?.way || []).slice(0, 12)].filter(([id], i, all) => all.findIndex((x) => x[0] === id) === i).map(([id, pfaf]) => [pfaf, String(id)]);
  void Promise.all(around.map(async ([pfaf, id]) => { const [rings] = await basinShapes([[pfaf, id]]); return rings ? feature({ type: "MultiPolygon", coordinates: rings.map((r) => [closed(r)]) }, { id, pfaf, way: wayOf(id, o.flow) }) : null; }))
    .then((f) => map.getSource("basins").setData(collection(f.filter(Boolean))));

  const order = ["rings", "dots", "shore", "shoals", "rivers", "lake", "lakes", "basins-hit"].filter((l) => map.getLayer(l));
  const under = (point: any) => { const near = [[point.x - 4, point.y - 4], [point.x + 4, point.y + 4]], found = map.queryRenderedFeatures(near, { layers: order }); for (const l of order) { const f = found.find((x: any) => x.layer.id === l); if (f) return f; } return null; };
  map.on("mousemove", (ev: any) => { const f = under(ev.point); map.getCanvas().style.cursor = f && f.layer.id !== "lake" ? "pointer" : ""; });
  map.on("click", (ev: any) => {
    const f = under(ev.point), l = f?.layer.id, p = f?.properties || {};
    map.setFilter("shore-picked", ["==", ["get", "i"], l === "shore" ? p.i : -1]);
    const way = map.getLayer("lake-flow") && map.queryRenderedFeatures(ev.point, { layers: ["lake-flow"] })[0]?.properties.way;
    let html = "";
    if (l === "shore") html = o.tell("stretch", p.i);
    else if (l === "shoals" || l === "rings") html = o.tell("shoal", p.i);
    else if (l === "dots") html = o.tell("place", p.i);
    else if (l === "rivers") html = riverPopupHtml(p, o.esc);
    else if (l === "lakes") { const own = lakeOfTile(o.pages, p, [ev.lngLat.lng, ev.lngLat.lat]); html = lakePopupHtml(p, o.esc, own?.name, own && own.id !== o.lake.id ? `<p><a href="${lakeUrl(own)}">What lives in ${o.esc(own.name)}</a></p>` : ""); }
    else if (l === "basins-hit") html = `<strong>${o.esc(o.nameOf(p.id, p.pfaf) || "River basin")}</strong><br>${way ? (way === "in" ? "Rivers here run into the lake" : "The lake’s water leaves through here") + "<br>" : ""}<a href="/river?basin=${o.esc(p.id)}">What lives in this basin</a>`;
    if (html) new lib.Popup({ maxWidth: "290px" }).setLngLat(ev.lngLat).setHTML(html).addTo(map);
  });
  const groups: Record<string, string[]> = { rivers: ["rivers"], lakes: ["lakes"], basins: ["lake-flow", "lake-flow-edge", "basins", "basins-hit"], names: ["names"] };
  const seen = (id: string, on: boolean) => { if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", on ? "visible" : "none"); };
  return {
    draw: (d) => { for (const k of ["shore", "shoals", "dots"] as const) map.getSource(k).setData(d[k]); map.setFilter("shore-picked", ["==", ["get", "i"], -1]); },
    show: (layer, on) => groups[layer]?.forEach((id) => seen(id, on)),
    land: (id) => { seen("terrain", id === "terrain"); seen("satellite", id === "satellite"); map.setPaintProperty("lake", "fill-opacity", id === "satellite" ? 0 : 0.85); },
    whole: (wide) => {
      const rings = wide && o.flow ? [...decodeShape(o.flow.in || ""), ...(o.flow.in ? [] : decodeShape(o.flow.out))].flat() : [], xs = rings.map((p) => p[0]), ys = rings.map((p) => p[1]);
      map.fitBounds(rings.length ? [[Math.min(...xs, w), Math.min(...ys, s)], [Math.max(...xs, e), Math.max(...ys, n)]] : [[w, s], [e, n]], { padding: 34, duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 700 });
    },
  };
}
