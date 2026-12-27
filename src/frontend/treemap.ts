// 2026-12-27: the family tree with its map (taxotree.ts has the tree): river basins with records of what is chosen, drawn with
// MapLibre over the light terrain. Outlines are the static files of the small maps, records each map's species_basins.json, read
// only when something of that map is shown. Used by the species report, /genus, /place and /tree.
import { nameOfBasin } from "./basinnames.ts";
import { BASEMAPS } from "./explore.ts";
import { basinShapes, placeShapes, viewOf, type Ring } from "./minimap.ts";
import { dataAt, lite, names } from "./pagedata.ts";
import { readJson } from "./riverdata.ts";
import { liteOf } from "./riverlife.ts";
import { BOTH_COLOR, LETTERS, PICK_COLORS, drawnBasins, isStray, genusId, keyHtml, linksHtml, speciesId, speciesOf, togglePick, treeHtml, type Drawn, type Pick, type TreeFamily, type TreeSpecies, type TreeState } from "./taxotree.ts";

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
  const at = await dataAt(), man = await readJson(at(manifestOf(map))), [doc, small] = await Promise.all([readJson(at(String(man.layers.species_basins.path)), 30000), lite()]);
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
  changed?: (picks: Pick[]) => void;
}

/** Puts tree and map in the box. */
export function mountTree(outer: HTMLElement, o: TreeOptions): void {
  const st: TreeState = { families: new Set(o.families.filter((f) => f.genera.some((g) => o.open?.includes(g.name))).map((f) => f.name)), genera: new Set(o.open || []), every: new Set(), picks: [], current: o.current || "", home: o.home || "", where: o.where };
  let picks: (Pick | null)[] = [...(o.picks || [])].slice(0, PICK_COLORS.length), base = o.open?.[0] || "", drawn: Drawn = new Map(), map: any = null, ready = false, seq = 0, features: any[] = [], marks: any[] = [], view = "", popup: any = null;
  const inPlace = o.country?.length ? placeShapes(o.country) : Promise.resolve([] as Ring[][]);
  outer.classList.add("tx-box");
  outer.dataset.noGenus = "1"; // the genera here are buttons and names of what is drawn, not links to /genus
  outer.innerHTML = `<div class="tx"></div>`;
  const box = outer.firstElementChild as HTMLElement;
  box.innerHTML = `<div class="tx-tree"></div><div class="tx-side"><div class="tx-map" role="region" aria-label="Map of the river basins with records of what is chosen in the tree"></div><p class="tx-said" role="status"></p><div class="tx-below"></div></div>`;
  const $ = (c: string) => box.querySelector(c) as HTMLElement;
  const genus = (name: string) => { for (const f of o.families) { const g = f.genera.find((x) => x.name === name); if (g) return g; } return null; };
  const say = (text: string) => { $(".tx-said").textContent = text; };
  const newTabs = () => { if (o.newTab) box.querySelectorAll("a").forEach((a: any) => { a.target = "_blank"; a.rel = "noopener"; }); };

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

  const paint = async () => {
    const mine = ++seq, chosen = picks.filter(Boolean) as Pick[], others = (genus(base)?.rows || []).filter((s) => s.n);
    if (!chosen.length && !others.length) { drawn = new Map(); show([], []); $(".tx-below").innerHTML = ""; say("Open a genus, or choose species, to see where they are recorded."); return; }
    say("Reading the records…");
    try {
      const need = [...new Set([...chosen.flatMap((p) => p.refs), ...others].map((s) => s.map))], docs = new Map(await Promise.all(need.map(async (m) => [m, await basinsOfMap(m)] as [string, OfMap])));
      const rows = (s: TreeSpecies) => docs.get(s.map)?.rows(s.key) || [];
      const next = drawnBasins(picks, others, (s) => rows(s).map((r) => String(r[0])));
      const shapes = await outlines([...next.keys()]);
      if (mine !== seq) return;
      drawn = next;
      const strays = new Set((chosen.length ? chosen.flatMap((p) => p.refs) : others).flatMap((s) => (docs.get(s.map)?.strays(s.key) || []).map((id) => `${s.key} ${id}`))).size;
      const missing = [...drawn.keys()].filter((id) => !shapes.has(id)).length;
      const best = picks.map((p) => p && [...p.refs.flatMap(rows)].filter((r) => shapes.has(String(r[0]))).sort((a, b) => b[2] - a[2])[0]);
      show([...drawn].filter(([id]) => shapes.has(id)).map(([id, d]) => ({ id, d, rings: shapes.get(id)! })), best.map((r, i) => (r ? { i, rings: shapes.get(String(r[0]))! } : null)).filter(Boolean) as any[]);
      const total = (p: Pick) => p.refs.reduce((n, s) => n + rows(s).reduce((m, r) => m + r[2], 0), 0);
      $(".tx-below").innerHTML = `${keyHtml(picks, drawn, others.length ? base : "", total, esc)}<div class="btn-row">${linksHtml(picks, st.home, esc)}</div>
        <p class="tx-note">River basins with records on GBIF, native or not. A basin without colour can simply lack records.${strays ? ` Left out: ${num(strays)} ${strays === 1 ? "basin" : "basins"} in a part of the world where ${chosen.length === 1 && chosen[0].kind === "species" ? "it is" : "the species is"} known only from strays, such as released, mislabelled or museum fishes.` : ""}${missing ? ` ${num(missing)} ${missing === 1 ? "basin has" : "basins have"} no outline to draw (small islands).` : ""}</p>`;
      newTabs();
      say("");
    } catch (_err) { if (mine === seq) say("The records could not be read just now. Choose again in a moment."); }
  };

  const show = (cells: { id: string; d: { at: number[]; base: boolean }; rings: Ring[] }[], tops: { i: number; rings: Ring[] }[]) => {
    const some = picks.some(Boolean);
    features = cells.map(({ id, d, rings }) => ({ type: "Feature", properties: { id, on: d.at.length ? 1 : 0, c: d.at.length > 1 ? BOTH_COLOR : d.at.length ? PICK_COLORS[d.at[0]] : BASE, o: d.at.length ? 0.62 : some ? 0.18 : 0.5 }, geometry: { type: "MultiPolygon", coordinates: rings.map((r) => [r]) } }));
    void (async () => {
      const outline = await inPlace, focus = outline.length ? outline : cells.filter((c) => !some || c.d.at.length).map((c) => c.rings);
      if (!map) start(outline, focus);
      if (!map || !ready) return;
      (map.getSource("cells") as any).setData({ type: "FeatureCollection", features });
      marks.forEach((m) => m.remove());
      popup?.remove();
      const lib = (window as any).maplibregl;
      marks = tops.map(({ i, rings }) => { // a letter in the basin with most records: the colours have names
        const el = document.createElement("span"), pts = rings.reduce((a, b) => (b.length > a.length ? b : a)), mid = (k: 0 | 1) => { const v = pts.map((p) => p[k]); return (Math.min(...v) + Math.max(...v)) / 2; };
        el.className = "tx-dot is-on tx-mark"; el.style.setProperty("--c", PICK_COLORS[i]); el.textContent = LETTERS[i]; el.setAttribute("aria-hidden", "true");
        return new lib.Marker({ element: el }).setLngLat([mid(0), mid(1)]).addTo(map);
      });
      if (focus.length) { const v = whereTo(focus); if (v !== view) { view = v; const [lng, lat, z] = v.split(",").map(Number); map.easeTo({ center: [lng, lat], zoom: Math.min(z, 6), duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 500 }); } }
    })();
  };
  const whereTo = (shapes: Ring[][]) => { const el = $(".tx-map"); return viewOf(shapes, Math.max(200, el.clientWidth), Math.max(200, el.clientHeight)); };

  const start = (outline: Ring[][], focus: Ring[][]) => {
    const lib = (window as any).maplibregl, el = $(".tx-map"), land: any = BASEMAPS[0];
    if (!lib) { el.innerHTML = `<p class="rv-loading">The map could not be loaded. The numbers are below.</p>`; return; }
    view = focus.length ? whereTo(focus) : "10,10,0.5";
    const [lng, lat, z] = view.split(",").map(Number), empty = { type: "FeatureCollection", features: [] };
    try {
      map = new lib.Map({ container: el, center: [lng, lat], zoom: Math.min(z, 6), maxZoom: 10, cooperativeGestures: true, dragRotate: false, attributionControl: { compact: true },
        style: { version: 8, sources: { land: { type: "raster", tiles: land.tiles, tileSize: 256, maxzoom: land.maxzoom, attribution: land.attribution }, names: { type: "raster", tiles: ["https://tiles.maps.eox.at/wmts/1.0.0/overlay_base_bright_3857/default/g/{z}/{y}/{x}.png"], tileSize: 256, maxzoom: 14 },
          cells: { type: "geojson", data: empty }, place: { type: "geojson", data: { type: "Feature", properties: {}, geometry: { type: "MultiPolygon", coordinates: outline.flat().map((r) => [r]) } } } },
          layers: [{ id: "sea", type: "background", paint: { "background-color": "#dfe9f0" } }, { id: "land", type: "raster", source: "land" },
            { id: "cells", type: "fill", source: "cells", layout: { "fill-sort-key": ["get", "on"] }, paint: { "fill-color": ["get", "c"], "fill-opacity": ["get", "o"] } },
            { id: "edges", type: "line", source: "cells", paint: { "line-color": ["get", "c"], "line-width": 0.8, "line-opacity": ["+", 0.2, ["get", "o"]] } },
            { id: "place", type: "line", source: "place", paint: { "line-color": "#0b2538", "line-width": 2 } }, { id: "names", type: "raster", source: "names" }] } });
    } catch (_err) { map = null; el.innerHTML = `<p class="rv-loading">This browser cannot draw the map. The numbers are below.</p>`; return; }
    map.addControl(new lib.NavigationControl({ showCompass: false }));
    map.touchZoomRotate.disableRotation();
    (el as any).map = map;
    map.on("load", () => { ready = true; void paint(); });
    map.on("mouseenter", "cells", () => { map.getCanvas().style.cursor = "pointer"; });
    map.on("mouseleave", "cells", () => { map.getCanvas().style.cursor = ""; });
    map.on("click", "cells", (e: any) => void tell(String(e.features[0].properties.id), e.lngLat));
  };

  const tell = async (id: string, spot: any) => {
    const lib = (window as any).maplibregl, d = drawn.get(id);
    if (!d) return;
    const chosen = d.at.flatMap((i) => picks[i]?.refs || []), all = [...new Map([...chosen, ...(d.at.length ? [] : (genus(base)?.rows || []).filter((s) => s.n))].map((s) => [s.key, s])).values()];
    const found = (await Promise.all(all.map(async (s) => ({ s, r: (await basinsOfMap(s.map)).rows(s.key).find((r: any) => String(r[0]) === id) })))).filter((x) => x.r).sort((a, b) => b.r[2] - a.r[2]);
    const html = (name: string) => `<strong>${esc(name)}</strong><ul class="tx-pop">${found.slice(0, 8).map(({ s, r }) => `<li><em>${esc(s.name)}</em>: ${num(r[2])} record${r[2] === 1 ? "" : "s"}${r[1] ? `, first ${r[1]}` : ""}</li>`).join("")}</ul>${found.length > 8 ? `<p>and ${found.length - 8} more species</p>` : ""}<a href="${esc(st.home)}/river?basin=${id}"${o.newTab ? ` target="_blank" rel="noopener"` : ""}>Everything in this river</a>`;
    popup?.remove();
    popup = new lib.Popup({ maxWidth: "270px" }).setLngLat(spot).setHTML(html("River basin")).addTo(map);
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
      if (d.family) { if (!st.families.delete(d.family)) st.families.add(d.family); drawTree(); }
      else if (d.every) { st.every.add(d.every); drawTree(); }
      else if (d.genus) {
        const opened = !st.genera.delete(d.genus);
        if (opened) { st.genera.add(d.genus); base = d.genus; drawTree(); await load(d.genus); } else if (base === d.genus) base = [...st.genera].pop() || "";
        drawTree();
        void paint();
      } else if (d.genusPick) choose({ id: genusId(d.genusPick), kind: "genus", name: d.genusPick, refs: (await load(d.genusPick)).filter((s) => s.n) });
      else if (d.sp) { for (const f of o.families) for (const g of f.genera) { const s = g.rows?.find((x) => x.key === d.sp); if (s) { choose({ id: speciesId(s.key), kind: "species", name: s.name, refs: [s] }); return; } } }
      else if (d.drop) { const p = picks.find((x) => x?.id === d.drop); if (p) choose(p); }
    } catch (_err) { say("The species could not be read just now. Try again in a moment."); }
  });
  drawTree();
  if (o.open?.length) { const here = box.querySelector(o.current ? ".is-here" : ".tx-genus.is-open") as HTMLElement | null, tree = $(".tx-tree"); if (here) tree.scrollTop = here.offsetTop - (o.current ? tree.clientHeight / 2 : 60); } // the species in the middle of the tree, a genus near its top
  void paint();
}
