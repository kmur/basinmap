// Stage 15 part 1: HydroBASINS river network tracing (upstream, downstream, whole river system).
// Pure helpers (unit-tested in tests/network.test.mts); data from network_lNN.json files
// written by data-pipeline/network.py: [hybas_id, next_down, main_bas, up_area_km2, dist_main_km, flag, lon, lat].

export interface NetBasin {
  id: string;
  down: string;
  main: string;
  upArea: number;
  distMain: number;
  flag: number; // 0 drains towards the sea, 1 coastal without a river, 2 inland system, 3 inland sink
  lon: number;
  lat: number;
}

export interface Network {
  byId: Map<string, NetBasin>;
  children: Map<string, string[]>;
}

const ID = /^\d{6,12}$/;
const EMPTY: any = { down: "" };

/** Build (or extend) the lookup tables from one or more network files. */
export function addNetwork(net: Network | null, doc: any): Network {
  const out: Network = net || { byId: new Map(), children: new Map() };
  const rows = doc && Array.isArray(doc.basins) ? doc.basins : [];
  for (const r of rows) {
    if (!Array.isArray(r) || !ID.test(String(r[0]))) continue;
    const b: NetBasin = {
      id: String(r[0]), down: String(r[1] || "0"), main: String(r[2] || r[0]), upArea: Number(r[3]) || 0,
      distMain: Number(r[4]) || 0, flag: Number(r[5]) || 0, lon: Number(r[6]) || 0, lat: Number(r[7]) || 0,
    };
    if (out.byId.has(b.id)) continue;
    out.byId.set(b.id, b);
    const kids = out.children.get(b.down);
    if (kids) kids.push(b.id);
    else out.children.set(b.down, [b.id]);
  }
  return out;
}

/** Which bucket file holds a river system (Level 8 split files). */
export function bucketOf(mainBas: any, buckets: number): number {
  const s = String(mainBas || "");
  if (!/^\d+$/.test(s) || !buckets) return 0;
  // MAIN_BAS has up to 10 digits: take the remainder piecewise so it stays exact.
  let rem = 0;
  for (const ch of s) rem = (rem * 10 + Number(ch)) % buckets;
  return rem;
}

/** Downstream path from `id` to the outlet (inclusive), stopping on loops or missing basins. */
export function traceDown(net: Network, id: string, limit = 20000): string[] {
  const out: string[] = [];
  const seen: Set<string> = new Set();
  let cur = String(id);
  while (net.byId.has(cur) && !seen.has(cur) && out.length < limit) {
    out.push(cur);
    seen.add(cur);
    cur = (net.byId.get(cur) || EMPTY).down;
  }
  return out;
}

/** Every basin draining into `id`, with its number of steps upstream (id itself = 0). */
export function traceUp(net: Network, id: string, limit = 50000): Map<string, number> {
  const depth: Map<string, number> = new Map([[String(id), 0]]);
  const todo = [String(id)];
  while (todo.length && depth.size < limit) {
    const cur = String(todo.pop());
    for (const c of net.children.get(cur) || []) {
      if (!depth.has(c)) {
        depth.set(c, (depth.get(cur) || 0) + 1);
        todo.push(c);
      }
    }
  }
  return depth;
}

/** Every basin of the river system (MAIN_BAS) that `id` belongs to. */
export function riverSystem(net: Network, id: string): string[] {
  const b = net.byId.get(String(id));
  if (!b) return [];
  const out: string[] = [];
  net.byId.forEach((x) => {
    if (x.main === b.main) out.push(x.id);
  });
  return out;
}

/** Where the water ends up, in words. */
export function outletText(net: Network, path: string[]): string {
  if (!path.length) return "";
  const last = net.byId.get(path[path.length - 1]);
  if (!last) return "";
  if (last.flag === 3 || last.flag === 2) return "an inland sink (no outflow to the sea)";
  return "the sea";
}

export function areaText(km2: number): string {
  if (km2 >= 1e6) return `${(km2 / 1e6).toFixed(km2 >= 1e7 ? 0 : 1)} million km²`;
  if (km2 >= 1000) return `${Math.round(km2).toLocaleString("en-US")} km²`;
  return `${km2.toFixed(km2 < 10 ? 1 : 0)} km²`;
}

/** Colour ramp for upstream distance (near = dark). */
export const UP_COLORS = ["#08306b", "#2171b5", "#4292c6", "#6baed6", "#9ecae1", "#c6dbef"];
export const DOWN_COLOR = "#d94801";
export const SYSTEM_COLOR = "#6a51a3";

/** fill-color for a trace: upstream by steps, downstream path, or the whole system. */
export function traceExpression(kind: string, ids: string[], depth: Map<string, number> | null, start: string): any {
  if (!ids.length) return "rgba(0,0,0,0)";
  const pairs: any[] = [];
  for (const id of ids) {
    let c = kind === "down" ? DOWN_COLOR : SYSTEM_COLOR;
    if (kind === "up" && depth) {
      const d = depth.get(id) || 0;
      c = UP_COLORS[Math.min(UP_COLORS.length - 1, Math.floor(Math.log2(d + 1)))];
    }
    if (id === start) c = "#111827";
    pairs.push(id, c);
  }
  return ["match", ["to-string", ["get", "hybas_id"]], ...pairs, "rgba(0,0,0,0)"];
}

/** Bounds [w, s, e, n] around the basin centres of a trace, padded a little. */
export function traceBounds(net: Network, ids: string[]): number[] | null {
  let w = 180, s = 90, e = -180, n = -90, any = false;
  for (const id of ids) {
    const b = net.byId.get(id);
    if (!b) continue;
    any = true;
    w = Math.min(w, b.lon); e = Math.max(e, b.lon); s = Math.min(s, b.lat); n = Math.max(n, b.lat);
  }
  if (!any) return null;
  const pad = Math.max(0.3, (e - w) * 0.1, (n - s) * 0.1);
  return [Math.max(-180, w - pad), Math.max(-85, s - pad), Math.min(180, e + pad), Math.min(85, n + pad)];
}

/** One-paragraph summary for the basin card. */
export function traceSummary(net: Network, kind: string, ids: string[], start: string): string {
  const b = net.byId.get(start);
  if (!b) return "";
  if (kind === "down") {
    const n = ids.length - 1;
    return n <= 0
      ? `This basin is the outlet: its water goes straight to ${outletText(net, ids)}.`
      : `${n.toLocaleString("en-US")} basin${n === 1 ? "" : "s"} downstream to ${outletText(net, ids)}` +
        (b.distMain ? `, about ${Math.round(b.distMain).toLocaleString("en-US")} km along the river network.` : ".");
  }
  if (kind === "up") {
    const n = ids.length - 1;
    return n <= 0
      ? "No basins drain into this one (a headwater basin)."
      : `${n.toLocaleString("en-US")} basin${n === 1 ? "" : "s"} drain into this one; upstream area ${areaText(b.upArea)}.`;
  }
  const outlet: any = ids.map((id) => net.byId.get(id)).filter(Boolean).sort((a: any, c: any) => c.upArea - a.upArea)[0];
  return `This river system has ${ids.length.toLocaleString("en-US")} basin${ids.length === 1 ? "" : "s"} at this level` +
    (outlet ? ` and drains ${areaText(outlet.upArea)} to ${outlet.flag >= 2 ? "an inland sink" : "the sea"}.` : ".");
}

export const NETWORK_SOURCE = "HydroBASINS v1c network topology (NEXT_DOWN, MAIN_BAS, ENDO, COAST), Lehner & Grill 2013";
