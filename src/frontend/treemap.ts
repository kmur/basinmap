// 2026-12-27: the family tree with its map (taxotree.ts has the tree): river basins with records of what is chosen, drawn with
// MapLibre over the light terrain. Outlines are the static files of the small maps, records each map's species_basins.json, read
// only when something of that map is shown. Used by the species report, /genus, /place and /tree. With `dots` it draws the places
// of one collector's records instead (collectortree.ts), on /collector and /tree?collector=.
import { nameOfBasin } from "./basinnames.ts";
import { BASEMAPS } from "./explore.ts";
import type { Dots } from "./collectortree.ts";
import { fillAbout, type Rank } from "./descriptions.ts";
import { lakeOf, lakeShape, lakeUnits, polygons, type LakeShore } from "./lakeshore.ts";
import { lakesOf } from "./lakefish.ts";
import { basinShapes, placeShapes, viewOf, type Ring } from "./minimap.ts";
import { drawStill } from "./stillmap.ts";
import { dataAt, lite, names } from "./pagedata.ts";
import { fillCoverage } from "./coverage.ts";
import { readJson, readSpeciesBasins } from "./riverdata.ts";
import { liteOf } from "./riverlife.ts";
import { BOTH_COLOR, LETTERS, familyId, orderId, PICK_COLORS, drawnBasins, isStray, genusId, keyHtml, linksHtml, speciesId, speciesOf, togglePick, treeHtml, type Drawn, type Pick, type TreeFamily, type TreeSpecies, type TreeState } from "./taxotree.ts";

const esc = (s: any) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const num = (n: number) => n.toLocaleString("en-US");
const BASE = "#0f766e";

const kept = new Map<string, Promise<any>>();
const once = (key: string, read: () => Promise<any>): Promise<any> => {
  if (!kept.has(key)) { const p = read(); kept.set(key, p); p.catch(() => kept.delete(key)); }
  return kept.get(key)!;
};

const manifestOf = (map: string) => (map === "default" ? "/releases/manifest.json" : `/releases/datasets/${encodeURIComponent(map)}/manifest.json`);
interface OfMap { rows: (key: string) => any[]; strays: (key: string) => string[] }
/** A species' basins on a map: [basin, first year, records, stated introduced]; those with strays only are given apart. */
const basinsOfMap = (map: string): Promise<OfMap> => once(`map:${map}`, async () => {
  const at = await dataAt(), man = await readJson(at(manifestOf(map))), [doc, small] = await Promise.all([readSpeciesBasins(at(String(man.layers.species_basins.path)), map, String(man.current_version)), lite()]);
  const part = (key: string, stray: boolean) => (doc.species?.[key] || []).filter((r: any[]) => isStray(r, liteOf(small, key).away) === stray);
  return { rows: (key: string) => part(key, false), strays: (key: string) => part(key, true).map((r: any[]) => String(r[0])) };
});
const genusFile = (name: string) => once(`genus:${name.slice(0, 2).toLowerCase()}`, () => readJson(`/genera/${name.slice(0, 2).toLowerCase()}.json`));
export const readGenus = async (name: string): Promise<any> => (await genusFile(name))?.genera?.[name];

/** The family of a genus with its other genera; null for a genus we have no family of. */
export async function familyOf(genus: string): Promise<TreeFamily | null> {
  const g = await readGenus(genus), name = g?.f?.[0];
  if (!name) return null;
  const f = (await once(`family:${name.slice(0, 2)}`, () => readJson(`/families/${name.slice(0, 2).toLowerCase()}.json`)))?.[name];
  if (!f) return null;
  return { name, order: f.order, genera: f.genera.map(([n, on, off]: [string, number, number]) => ({ name: n, on, off, rows: n === genus ? speciesOf(g) : undefined })) };
}

/** Every species of a family by genus, for the whole family on the map. */
const readFamily = (name: string): Promise<any> => once(`species:${name}`, () => readJson(`/family-species/${encodeURIComponent(name)}.json`));

/** Outlines of basins by their ID; those without one (islands that the basins leave out) are missing. */
async function outlines(ids: string[]): Promise<Map<string, Ring[]>> {
  const file = await once("where", async () => { const doc = await readJson("/basin-shapes/where.json"), m = new Map<string, string>(); for (const [part, list] of Object.entries(doc) as [string, number[]][]) for (const id of list) m.set(String(id), part); return m; });
  const out = new Map<string, Ring[]>();
  await Promise.all(ids.filter((id) => file.has(id)).map(async (id) => { const [r] = await once(`shape:${id}`, () => basinShapes([[file.get(id), id]])); if (r) out.set(id, r); }));
  return out;
}

export interface TreeOptions {
  families: TreeFamily[]; open?: string[]; current?: string; picks?: Pick[]; home?: string; newTab?: boolean;
  country?: string[]; where?: string; // the place whose outline is drawn and stays in view
  dots?: Dots;
  told?: boolean; // the page already says what the taxon it opens at is: nothing in the tree until another one is chosen
  changed?: (picks: Pick[]) => void;
}

/** Puts tree and map in the box. */
export function mountTree(outer: HTMLElement, o: TreeOptions): void {
  const st: TreeState = { families: new Set(o.families.filter((f) => f.genera.some((g) => o.open?.includes(g.name))).map((f) => f.name)), genera: new Set(o.open || []), every: new Set(), picks: [], current: o.current || "", home: o.home || "", where: o.where, orders: Boolean(o.country || o.dots) };
  let flat = false; // 2027-01-02: no WebGL: a still map (stillmap.ts)
  let picks: (Pick | null)[] = [...(o.picks || [])].slice(0, PICK_COLORS.length), base = o.open?.[0] || "" /* the genus, family or order opened last */, drawn: Drawn = new Map(), map: any = null, ready = false, seq = 0, features: any[] = [], lakes = new Map<string, LakeShore>(), marks: any[] = [], view = "", popup: any = null, spotted: any[] = [];
  const inPlace = o.country?.length ? placeShapes(o.country) : Promise.resolve([] as Ring[][]);
  outer.classList.add("tx-box");
  outer.dataset.noGenus = "1"; // the genera here are buttons and names of what is drawn, not links to /genus
  outer.innerHTML = `<div class="tx"></div>`;
  const box = outer.firstElementChild as HTMLElement;
  box.innerHTML = `<div class="tx-tree"></div><div class="tx-side"><div class="tx-about" aria-live="polite"></div><div class="tx-cover"></div><div class="tx-map" role="region" aria-label="${o.dots ? "Map of the places where the fishes were collected" : "Map of the river basins with records of what is chosen in the tree"}"></div><p class="tx-said" role="status"></p><div class="tx-below"></div></div>`;
  const $ = (c: string) => box.querySelector(c) as HTMLElement;
  const genus = (name: string) => { for (const f of o.families) { const g = f.genera.find((x) => x.name === name); if (g) return g; } return null; };
  const family = (name: string) => o.families.find((f) => f.name === name);
  const inOrder = (name: string) => (name ? o.families.filter((f) => f.order === name) : []);
  const baseRows = (): TreeSpecies[] => (genus(base)?.rows || [...(family(base) ? [family(base)!] : inOrder(base))].flatMap((f) => f.genera).flatMap((g) => g.rows || [])).filter((s) => s.n);
  const say = (text: string) => { $(".tx-said").textContent = text; };
  const newTabs = () => { if (o.newTab) box.querySelectorAll("a").forEach((a: any) => { a.target = "_blank"; a.rel = "noopener"; }); };

  /** 2026-12-27: what the branch is that was opened or chosen last: description, photograph and, below, the map (descriptions.ts). */
  let about = "";
  const tellOf = (rank: Rank, name: string, key = "") => {
    if (about === `${rank}:${name}`) return;
    about = `${rank}:${name}`;
    const f = rank === "family" ? family(name) : rank === "order" ? null : o.families.find((x) => x.genera.some((g) => g.name === name.split(" ")[0]));
    void fillAbout($(".tx-about"), rank, name, { family: f?.name, key, photo: true, embed: o.newTab });
    void fillCoverage($(".tx-cover"), rank, name); // 2026-12-31: how well its records cover it
  };

  const drawTree = () => {
    const at = document.activeElement && box.contains(document.activeElement) ? [...(document.activeElement as HTMLElement).attributes].find((a) => a.name.startsWith("data-")) : null;
    const top = $(".tx-tree").scrollTop;
    $(".tx-tree").innerHTML = treeHtml(o.families, st, picks, esc);
    $(".tx-tree").scrollTop = top;
    if (at) (box.querySelector(`[${at.name}="${CSS.escape(at.value)}"]`) as HTMLElement | null)?.focus({ preventScroll: true });
    newTabs();
  };
  const load = async (name: string): Promise<TreeSpecies[]> => {
    const g = genus(name);
    if (g && !g.rows) g.rows = speciesOf(await readGenus(name));
    return g?.rows || [];
  };

  const loadFamily = async (name: string): Promise<TreeSpecies[]> => {
    const f = family(name), open = f?.genera.filter((g) => !g.rows) || [];
    if (open.length) { say("Reading the species…"); const doc = await readFamily(name); for (const g of open) g.rows = speciesOf(doc[g.name]); say(""); }
    return (f?.genera.flatMap((g) => g.rows || []) || []).filter((s) => s.n);
  };

  const paintDots = (dots: Dots) => {
    const chosen = picks.filter(Boolean) as Pick[], others = baseRows(), keys = (chosen.length ? chosen.flatMap((p) => p.refs) : others).map((s) => s.key), rows = (s: TreeSpecies) => dots.rows(s.key);
    drawn = drawnBasins(picks, others, (s) => rows(s).map((r) => r[0]));
    const any = drawn.size > 0;
    spotted = dots.spots.map((d, i) => {
      const at = drawn.get(String(i)), on = at?.top || [];
      return { type: "Feature", properties: { i, on: on.length ? 2 : at ? 1 : 0, n: d.records.length, c: on.length > 1 ? BOTH_COLOR : on.length ? PICK_COLORS[on[0]] : at || !any ? BASE : "#64748b", o: on.length ? 0.9 : at ? (chosen.length ? 0.45 : 0.85) : any ? 0.25 : 0.75 }, geometry: { type: "Point", coordinates: [d.lon, d.lat] } };
    });
    const total = (p: Pick) => p.refs.reduce((n, s) => n + rows(s).reduce((m, r) => m + r[2], 0), 0);
    const best = picks.map((p, i) => ({ i, r: p && p.refs.flatMap(rows).sort((a, b) => b[2] - a[2])[0] })).filter((x) => x.r).map(({ i, r }) => ({ i, at: [dots.spots[Number(r![0])].lon, dots.spots[Number(r![0])].lat] as [number, number] }));
    const focus = [...drawn].filter(([, d]) => !chosen.length || d.at.length).map(([id]) => Number(id));
    place(dots, focus.length ? focus : dots.spots.map((_, i) => i), best);
    $(".tx-below").innerHTML = `${keyHtml(picks, drawn, others.length ? base : "", total, esc, ["place", "place"])}<div class="btn-row">${dots.list && chosen.length ? `<button type="button" class="btn btn-small btn-ghost" data-list="1">See these records in the list</button>` : ""}${linksHtml(picks, st.home, esc, "Everyone’s records on the big map")}</div><p class="tx-note">${dots.note(keys)}</p>`;
    newTabs();
    say(chosen.length || others.length || !dots.spots.length ? "" : "Every place with coordinates. Open a family or genus, or choose any with the boxes, to pick theirs out.");
  };
  const place = (dots: Dots, focus: number[], tops: { i: number; at: [number, number] }[]) => {
    if (!dots.spots.length) { $(".tx-map").innerHTML = `<p class="rv-loading">None of the records can be placed on a map.</p>`; return; }
    const el = $(".tx-map"), v = dots.view(focus, Math.max(200, el.clientWidth), Math.max(200, el.clientHeight));
    if (!map && !flat) start([], [], v);
    if (flat) {
      drawStill(el, { what: "Map of the places where these fishes were caught", maxZoom: 7, focus: focus.map((i) => [[[dots.spots[i].lon, dots.spots[i].lat]]]), letters: tops.map(({ i, at }) => ({ at, text: LETTERS[i], color: PICK_COLORS[i] })),
        dots: [...spotted].sort((a: any, b: any) => a.properties.on - b.properties.on).map(({ properties: p, geometry }: any) => ({ id: String(p.i), at: geometry.coordinates, r: 5 + Math.min(6, (p.n * 6) / 40), color: p.c, opacity: p.o, title: `${num(p.n)} record${p.n === 1 ? "" : "s"}` })) },
        (id) => { const keys = picks.some(Boolean) ? picks.flatMap((p) => p?.refs || []) : baseRows(); tellFlat(o.dots!.tell(Number(id), keys.map((s) => s.key), esc)); });
      return;
    }
    if (!map || !ready) return;
    (map.getSource("spots") as any).setData({ type: "FeatureCollection", features: spotted });
    letters(tops);
    if (v !== view) goTo(v, 7);
  };

  const paint = async () => {
    if (o.dots) { paintDots(o.dots); return; }
    const mine = ++seq, chosen = picks.filter(Boolean) as Pick[], others = baseRows();
    if (!chosen.length && !others.length) { drawn = new Map(); show([], []); $(".tx-below").innerHTML = ""; say("Open a family or genus, or choose any with the boxes, to see where they are recorded."); return; }
    say("Reading the records…");
    try {
      const need = [...new Set([...chosen.flatMap((p) => p.refs), ...others].map((s) => s.map))], docs = new Map(await Promise.all(need.map(async (m) => [m, await basinsOfMap(m)] as [string, OfMap])));
      const rows = (s: TreeSpecies) => docs.get(s.map)?.rows(s.key) || [];
      const homes = await lakesOf([...chosen.flatMap((p) => p.refs), ...others].map((s) => s.key), o.newTab), byId = new Map([...homes.values()].map((l) => [l.id, l]));
      const units = (s: TreeSpecies): [string, number][] => (homes.has(s.key) ? lakeUnits(s.key, rows(s), homes.get(s.key)!).units : rows(s).map((r) => [String(r[0]), r[2]]));
      const next = drawnBasins(picks, others, (s) => units(s).map((r) => r[0]));
      const shapes = await outlines([...next.keys()].filter((id) => !lakeOf(id)));
      for (const id of next.keys()) if (lakeOf(id)) shapes.set(id, lakeShape(byId.get(lakeOf(id))!, id).rings);
      if (mine !== seq) return;
      lakes = homes;
      drawn = next;
      const strays = new Set((chosen.length ? chosen.flatMap((p) => p.refs) : others).flatMap((s) => (docs.get(s.map)?.strays(s.key) || []).map((id) => `${s.key} ${id}`))).size;
      const left = new Set((chosen.length ? chosen.flatMap((p) => p.refs) : others).filter((s) => homes.has(s.key)).flatMap((s) => { const shown = new Set(units(s).map((u) => u[0])), at = new Set((homes.get(s.key)!.basins || []).map(String)); return rows(s).map((r) => String(r[0])).filter((id) => !shown.has(id) && !at.has(id)); })).size;
      const missing = [...drawn.keys()].filter((id) => !shapes.has(id)).length;
      const best = picks.map((p) => p && [...p.refs.flatMap(units)].filter((r) => shapes.has(r[0])).sort((a, b) => b[1] - a[1])[0]);
      show([...drawn].filter(([id]) => shapes.has(id)).map(([id, d]) => ({ id, d, rings: shapes.get(id)! })), best.map((r, i) => (r ? { i, rings: shapes.get(String(r[0]))! } : null)).filter(Boolean) as any[]);
      const total = (p: Pick) => p.refs.reduce((n, s) => n + rows(s).reduce((m, r) => m + r[2], 0), 0);
      $(".tx-below").innerHTML = `${keyHtml(picks, drawn, others.length ? base : "", total, esc, undefined, (id) => byId.get(id)?.name || id)}<div class="btn-row">${linksHtml(picks, st.home, esc)}</div>
        <p class="tx-note">${[...drawn.keys()].some((id) => !lakeOf(id)) ? "River basins with records on GBIF, native or not. " : ""}A basin or shore without color can simply lack records.${byId.size ? " Species that live only in a lake are drawn along its shore, where their records are, and not on the land around it. A lake colored as a whole has species of open or deep water." : ""}${left ? ` Left out: a few records of them in ${num(left)} other ${left === 1 ? "basin" : "basins"}, such as released fish and wrong coordinates.` : ""}${o.country ? " The numbers count all river basins of these species, also outside the outline." : ""}${strays ? ` Left out: ${num(strays)} ${strays === 1 ? "basin" : "basins"} in a part of the world where ${chosen.length === 1 && chosen[0].kind === "species" ? "it is" : "a species is"} known only from strays, such as released, mislabeled or museum specimens.` : ""}${missing ? ` ${num(missing)} ${missing === 1 ? "basin has" : "basins have"} no outline to draw (small islands).` : ""}</p>`;
      newTabs();
      say("");
    } catch (_err) { if (mine === seq) say("The records could not be read just now. Choose again in a moment."); }
  };

  const middleOf = (rings: Ring[]): [number, number] => { const pts = rings.reduce((a, b) => (b.length > a.length ? b : a)), mid = (k: 0 | 1) => { const v = pts.map((p) => p[k]); return (Math.min(...v) + Math.max(...v)) / 2; }; return [mid(0), mid(1)]; };
  const tellFlat = (html: string) => { const el = $(".tx-map"); let p = el.querySelector(".still-tell"); if (!p) { p = document.createElement("div"); p.className = "still-tell"; p.setAttribute("role", "status"); el.appendChild(p); } p.innerHTML = html; };

  const show = (cells: { id: string; d: { at: number[]; top: number[]; base: boolean }; rings: Ring[] }[], tops: { i: number; rings: Ring[] }[]) => {
    const some = picks.some(Boolean);
    features = cells.map(({ id, d, rings }) => ({ type: "Feature", properties: { id, kind: lakeOf(id) ? (/ (open|edge)$/.exec(id)?.[1] || "shore") : "basin", on: d.at.length ? 1 : 0, c: d.top.length > 1 ? BOTH_COLOR : d.top.length ? PICK_COLORS[d.top[0]] : BASE, o: d.at.length ? 0.62 : some ? 0.18 : 0.5 }, geometry: lakeOf(id) ? (/ open$/.test(id) ? { type: "MultiPolygon", coordinates: polygons(rings) } : { type: "MultiLineString", coordinates: rings }) : { type: "MultiPolygon", coordinates: rings.map((r) => [r]) } }));
    const close = cells.every((c) => lakeOf(c.id)) ? 9 : 6; // a small lake would be a speck
    void (async () => {
      const outline = await inPlace, focus = outline.length ? outline : cells.filter((c) => !some || c.d.at.length).map((c) => c.rings);
      if (!map && !flat) start(outline, focus, "", close);
      if (flat) {
        drawStill($(".tx-map"), { what: "Map of the river basins and lakes with records", maxZoom: close, focus, outline, letters: tops.map(({ i, rings }) => ({ at: middleOf(rings), text: LETTERS[i], color: PICK_COLORS[i] })),
          cells: [...cells].sort((a, b) => a.d.at.length - b.d.at.length).map((c) => { const p = (features.find((f: any) => f.properties.id === c.id) as any).properties; return { id: c.id, rings: c.rings, color: p.c, opacity: p.o, line: p.kind === "shore" }; }) }, (id) => void tell(id, null));
        return;
      }
      if (!map || !ready) return;
      (map.getSource("cells") as any).setData({ type: "FeatureCollection", features });
      letters(tops.map(({ i, rings }) => {
        return { i, at: middleOf(rings) };
      }));
      if (focus.length) { const v = whereTo(focus); if (v !== view) goTo(v, close); }
    })();
  };
  const goTo = (v: string, most: number) => { view = v; const [lng, lat, z] = v.split(",").map(Number); map.easeTo({ center: [lng, lat], zoom: Math.min(z, most), duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 500 }); };
  const letters = (tops: { i: number; at: [number, number] }[]) => { // a letter where most records are: the colours have names
    marks.forEach((m) => m.remove());
    popup?.remove();
    const lib = (window as any).maplibregl;
    marks = tops.map(({ i, at }) => {
      const el = document.createElement("span");
      el.className = "tx-dot is-on tx-mark"; el.style.setProperty("--c", PICK_COLORS[i]); el.textContent = LETTERS[i]; el.setAttribute("aria-hidden", "true");
      return new lib.Marker({ element: el }).setLngLat(at).addTo(map);
    });
  };
  const whereTo = (shapes: Ring[][]) => { const el = $(".tx-map"); return viewOf(shapes, Math.max(200, el.clientWidth), Math.max(200, el.clientHeight)); };

  const start = (outline: Ring[][], focus: Ring[][], at = "", most = 6) => {
    const lib = (window as any).maplibregl, el = $(".tx-map"), land: any = BASEMAPS[0];
    if (!lib) { el.innerHTML = `<p class="rv-loading">The map could not be loaded. The numbers are below.</p>`; return; }
    view = at || (focus.length ? whereTo(focus) : "10,10,0.5");
    const [lng, lat, z] = view.split(",").map(Number), empty = { type: "FeatureCollection", features: [] };
    try {
      map = new lib.Map({ container: el, center: [lng, lat], zoom: Math.min(z, at ? 7 : most), maxZoom: 10, cooperativeGestures: true, dragRotate: false, attributionControl: { compact: true },
        style: { version: 8, sources: { land: { type: "raster", tiles: land.tiles, tileSize: 256, maxzoom: land.maxzoom, attribution: land.attribution }, names: { type: "raster", tiles: ["https://tiles.maps.eox.at/wmts/1.0.0/overlay_base_bright_3857/default/g/{z}/{y}/{x}.png"], tileSize: 256, maxzoom: 14 },
          cells: { type: "geojson", data: empty }, spots: { type: "geojson", data: empty }, place: { type: "geojson", data: { type: "Feature", properties: {}, geometry: { type: "MultiPolygon", coordinates: outline.flat().map((r) => [r]) } } } },
          layers: [{ id: "sea", type: "background", paint: { "background-color": "#dfe9f0" } }, { id: "land", type: "raster", source: "land" },
            { id: "cells", type: "fill", source: "cells", filter: ["==", ["geometry-type"], "Polygon"], layout: { "fill-sort-key": ["get", "on"] }, paint: { "fill-color": ["get", "c"], "fill-opacity": ["get", "o"] } },
            { id: "edges", type: "line", source: "cells", filter: ["any", ["==", ["geometry-type"], "Polygon"], ["==", ["get", "kind"], "edge"]], paint: { "line-color": ["get", "c"], "line-width": 0.8, "line-opacity": ["+", 0.2, ["get", "o"]] } },
            { id: "shore-hit", type: "line", source: "cells", filter: ["==", ["geometry-type"], "LineString"], paint: { "line-color": "#000", "line-width": 16, "line-opacity": 0 } }, // easier to hit than the line
            { id: "shore", type: "line", source: "cells", filter: ["==", ["get", "kind"], "shore"], layout: { "line-cap": "round", "line-join": "round", "line-sort-key": ["get", "on"] }, paint: { "line-color": ["get", "c"], "line-width": ["interpolate", ["linear"], ["zoom"], 3, 2.5, 6, 5, 10, 9], "line-opacity": ["interpolate", ["linear"], ["get", "o"], 0.18, 0.3, 0.5, 0.95] } },
            { id: "place", type: "line", source: "place", paint: { "line-color": "#0b2538", "line-width": 2 } }, { id: "names", type: "raster", source: "names" },
            { id: "spots", type: "circle", source: "spots", layout: { "circle-sort-key": ["get", "on"] }, paint: { "circle-radius": ["interpolate", ["linear"], ["get", "n"], 1, 5, 40, 11], "circle-color": ["get", "c"], "circle-opacity": ["get", "o"], "circle-stroke-color": "#fff", "circle-stroke-width": 1.2, "circle-stroke-opacity": ["get", "o"] } }] } });
    } catch (_err) { map = null; flat = true; return; }
    map.addControl(new lib.NavigationControl({ showCompass: false }));
    map.touchZoomRotate.disableRotation();
    (el as any).map = map;
    map.on("load", () => { ready = true; void paint(); });
    for (const layer of ["cells", "spots", "shore-hit"]) { map.on("mouseenter", layer, () => { map.getCanvas().style.cursor = "pointer"; }); map.on("mouseleave", layer, () => { map.getCanvas().style.cursor = ""; }); }
    map.on("click", "spots", (e: any) => {
      const f = e.features[0], keys = picks.some(Boolean) ? picks.flatMap((p) => p?.refs || []) : baseRows();
      popup?.remove();
      popup = new lib.Popup({ maxWidth: "270px" }).setLngLat(f.geometry.coordinates).setHTML(o.dots!.tell(f.properties.i, keys.map((s) => s.key), esc)).addTo(map);
    });
    map.on("click", (e: any) => { // the shore before the basin that it runs through
      if (o.dots) return;
      const f = map.queryRenderedFeatures(e.point, { layers: ["shore-hit", "cells"] }).sort((a: any, b: any) => Number(b.layer.id === "shore-hit") - Number(a.layer.id === "shore-hit") || b.properties.on - a.properties.on)[0];
      if (f) void tell(String(f.properties.id), e.lngLat);
    });
  };

  const tell = async (id: string, spot: any) => {
    const lib = (window as any).maplibregl, d = drawn.get(id);
    if (!d) return;
    const chosen = d.at.flatMap((i) => picks[i]?.refs || []), all = [...new Map([...chosen, ...(d.at.length ? [] : baseRows())].map((s) => [s.key, s])).values()];
    const lake = [...lakes.values()].find((l) => l.id === lakeOf(id));
    const found = (await Promise.all(all.map(async (s) => {
      const rows = (await basinsOfMap(s.map)).rows(s.key), home = lakes.get(s.key), n = home ? lakeUnits(s.key, rows, home).units.find((u) => u[0] === id)?.[1] : 0;
      return { s, r: home ? (n ? [id, lake ? 0 : rows.find((r: any) => String(r[0]) === id)?.[1], n] : undefined) : rows.find((r: any) => String(r[0]) === id) };
    }))).filter((x) => x.r).sort((a, b) => b.r![2] - a.r![2]) as { s: TreeSpecies; r: any[] }[];
    const html = (name: string) => `<strong>${esc(name)}</strong><ul class="tx-pop">${found.slice(0, 8).map(({ s, r }) => `<li><em>${esc(s.name)}</em>: ${num(r[2])} record${r[2] === 1 ? "" : "s"}${r[1] ? `, first ${r[1]}` : ""}</li>`).join("")}</ul>${found.length > 8 ? `<p>and ${found.length - 8} more species</p>` : ""}<a href="${esc(st.home)}${lake ? `/lake?id=${lake.id}` : `/river?basin=${id}`}"${o.newTab ? ` target="_blank" rel="noopener"` : ""}>Everything in this ${lake ? "lake" : "river"}</a>`;
    popup?.remove();
    if (flat) {
      tellFlat(html(lake ? lake.name : "River basin"));
      const n = lake ? null : await names(id[0]).catch(() => null), shown = n && nameOfBasin(n, { hybas_id: id, pfaf_id: n.world.get(id)?.pfaf || "" });
      if (shown) tellFlat(html(shown.name));
      return;
    }
    popup = new lib.Popup({ maxWidth: "270px" }).setLngLat(spot).setHTML(html(!lake ? "River basin" : / \d+$/.test(id) ? `Shore of ${lake.name}` : lake.name)).addTo(map);
    if (lake) return;
    const mine = popup, n = await names(id[0]).catch(() => null), shown = n && nameOfBasin(n, { hybas_id: id, pfaf_id: n.world.get(id)?.pfaf || "" });
    if (shown && mine.isOpen()) mine.setHTML(html(shown.name));
  };

  const choose = (p: Pick) => {
    const next = togglePick(picks, p);
    if (!next) { say(`The map shows at most ${PICK_COLORS.length} at once. Remove one first.`); return; }
    picks = next;
    drawTree();
    void paint();
    o.changed?.(picks.filter(Boolean) as Pick[]);
  };
  box.addEventListener("click", async (e: any) => {
    const b = e.target.closest?.("button");
    if (!b || !box.contains(b)) return;
    const d = b.dataset;
    try {
      if (d.family) tellOf("family", d.family);
      else if (d.genus) tellOf("genus", d.genus);
      else if (d.orderAbout) tellOf("order", d.orderAbout);
      else if (d.familyAbout) tellOf("family", d.familyAbout);
      else if (d.orderPick) tellOf("order", d.orderPick);
      else if (d.familyPick) tellOf("family", d.familyPick);
      else if (d.genusPick) tellOf("genus", d.genusPick);
      else if (d.sp) { const s = o.families.flatMap((f) => f.genera).flatMap((g) => g.rows || []).find((x) => x.key === d.sp); if (s) tellOf(s.name.includes(" ") ? "species" : "genus", s.name, s.key); }
      if (d.orderAbout && st.orders) { base = d.orderAbout; await Promise.all(inOrder(base).map((f) => loadFamily(f.name))); void paint(); }
      else if (d.familyAbout) { base = d.familyAbout; await loadFamily(base); void paint(); }
      else if (d.family) {
        if (!st.families.delete(d.family)) { st.families.add(d.family); base = d.family; } else if (base === d.family || family(d.family)?.genera.some((g) => g.name === base)) base = "";
        drawTree();
        if (base === d.family) { await loadFamily(d.family); drawTree(); }
        void paint();
      } else if (d.familyPick) { const refs = await loadFamily(d.familyPick); choose({ id: familyId(d.familyPick), kind: "family", name: d.familyPick, refs }); }
      else if (d.orderPick) { const refs = (await Promise.all(inOrder(d.orderPick).map((f) => loadFamily(f.name)))).flat(); choose({ id: orderId(d.orderPick), kind: "order", name: d.orderPick, refs }); }
      else if (d.every) { st.every.add(d.every); drawTree(); }
      else if (d.genus) {
        const opened = !st.genera.delete(d.genus);
        if (opened) { st.genera.add(d.genus); base = d.genus; drawTree(); await load(d.genus); } else if (base === d.genus) base = [...st.genera].pop() || "";
        drawTree();
        void paint();
      } else if (d.genusPick) choose({ id: genusId(d.genusPick), kind: "genus", name: d.genusPick, refs: (await load(d.genusPick)).filter((s) => s.n) });
      else if (d.sp) { for (const f of o.families) for (const g of f.genera) { const s = g.rows?.find((x) => x.key === d.sp); if (s) { choose({ id: speciesId(s.key), kind: "species", name: s.name, refs: [s] }); return; } } }
      else if (d.list) { const p = picks.filter(Boolean) as Pick[]; o.dots?.list?.(p.flatMap((x) => x.refs.map((s) => s.key)), p.map((x) => x.name).join(", ")); }
      else if (d.drop) { const p = picks.find((x) => x?.id === d.drop); if (p) choose(p); }
    } catch (_err) { say("The species could not be read just now. Try again in a moment."); }
  });
  drawTree();
  const first = o.families.flatMap((f) => f.genera).flatMap((g) => g.rows || []).find((s) => s.key === o.current);
  if (first && o.current) { if (o.told) about = `species:${first.name}`; else tellOf("species", first.name, first.key); }
  else if (o.open?.length) { if (o.told) about = `genus:${o.open[0]}`; else tellOf("genus", o.open[0]); }
  if (o.open?.length) { const here = box.querySelector(o.current ? ".is-here" : ".tx-genus.is-open") as HTMLElement | null, tree = $(".tx-tree"); if (here) tree.scrollTop = here.offsetTop - (o.current ? tree.clientHeight / 2 : 60); } // the species in the middle of the tree, a genus near its top
  void paint();
}
