// 2027-01-01, owner: "if a fish is exculusively a tanganyika lake fish, highlighting basins doesn't make as much sense as highlighting
// shorlines". Files made by data-pipeline/lake_shores.py: lake-fishes.json (species -> its one lake) and lake-shore-bl-NNNN.json (the shore in
// stretches of about 10 km, and each species' records by stretch). No DOM, no MapLibre. Unit-tested in tests/lakeshore.test.mts.
import { shadeOf, type Area, type AreaGroup } from "./unmapped.ts";

type Ring = [number, number][];
export interface ShoreFish { shore: [number, number][]; off?: number; vague?: number; open?: string; mostly?: number; /** the records alone say so, without a published list: may be used in embeds */ seen?: number }
export interface LakeShore { id: string; name: string; countries: string[]; label: string; outline: Ring[]; lines: Ring[]; species: Record<string, ShoreFish>; basins?: number[] }

/** The pale end must still be seen as a line on water and on land. */
export const SHORE_COLORS = ["#f3c4f7", "#e08ceb", "#c24bd0", "#951aa3", "#5b0d66"];
const NEAR = 15; // km: a place on a label farther from the shore than this is no place at the lake

const flat = (p: [number, number], q: [number, number]): [number, number] => [(q[0] - p[0]) * 111.32 * Math.cos((p[1] * Math.PI) / 180), (q[1] - p[1]) * 110.57];
export function nearestStretch(lines: Ring[], p: [number, number], most = NEAR): number {
  let best = most, at = -1;
  lines.forEach((l, i) => {
    for (let j = 1; j < l.length; j++) {
      const [ax, ay] = flat(p, l[j - 1]), [bx, by] = flat(p, l[j]), dx = bx - ax, dy = by - ay, len = dx * dx + dy * dy, t = len ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len)) : 0, d = Math.hypot(ax + t * dx, ay + t * dy);
      if (d <= best) { best = d; at = i; }
    }
  });
  return at;
}

/** The area read from a label, for a fish of this lake: the stretch of shore at the place, else the lake as a whole. A record from a country
 *  that the lake does not touch stays what it is, unless its words name the lake. */
export function toShore(a: Area | null, lake: LakeShore, fish: ShoreFish, text = ""): Area | null {
  const named = new RegExp(lake.label, "i").test(text); // "Kalungwe, lac Tanganika" under the wrong Congo
  if (!a || (!named && !lake.countries.includes(a.code))) return a;
  const at = a.tier === "basin" && a.at && !fish.open ? nearestStretch(lake.lines, a.at) : -1, base = { code: a.code, quote: a.quote, placed: true };
  return at >= 0 ? { ...base, tier: "shore", ids: [`${lake.id} ${at}`], label: `Shore of ${lake.name}`, how: `${a.how} Shaded is the shore nearest to it.` }
    : { ...base, tier: "lake", ids: [lake.id], label: lake.name, how: "The label names no place that we could find at the shore." };
}

export interface ShoreShades { stretches: Map<number, number>; whole: number; rest: number }
/** Records by stretch, those with coordinates and those placed by their label together. `whole`: for a fish of open or deep water, all its
 *  records in the lake; `rest`: records without a stretch. */
export function shoreRecords(lake: LakeShore, fish: ShoreFish, groups: AreaGroup[]): ShoreShades {
  const stretches = new Map<number, number>(fish.shore), rest = groups.filter((g) => g.area.tier === "lake" && g.area.ids[0] === lake.id).reduce((n, g) => n + g.records, 0);
  for (const g of groups) if (g.area.tier === "shore") { const i = Number(g.area.ids[0].split(" ")[1]); stretches.set(i, (stretches.get(i) || 0) + g.records); }
  const far = (fish.off || 0) + (fish.vague || 0);
  if (!fish.open) return { stretches, whole: 0, rest: rest + (fish.vague || 0) };
  return { stretches: new Map(), whole: [...stretches.values()].reduce((a, b) => a + b, 0) + far + rest, rest: 0 };
}

/** What a map colors for a fish of one lake in place of its basins, as [id, records]: stretches of shore ("bl-0001 12"), the whole lake for a
 *  fish of open water ("bl-0001 open") or its outline when no record is near the shore ("bl-0001 edge"). Never the land around the lake
 *  (owner: that would say "they live on land"). Basins elsewhere only where it was introduced, by a record's own word or because many of its
 *  records are there (the sardine of Tanganyika in Lake Kariba); `left` counts the others, single records at wrong coordinates. */
export function lakeUnits(key: string, rows: any[][], lake: LakeShore): { units: [string, number][]; left: number } {
  const fish = lake.species[key], basins = rows.map((r): [string, number] => [String(r[0]), r[2]]);
  if (!fish) return { units: basins, left: 0 };
  const sum = (list: any[][]) => list.reduce((n, r) => n + r[r.length > 2 ? 2 : 1], 0), here = sum(fish.shore) + (fish.off || 0) + (fish.vague || 0), at = new Set((lake.basins || []).map(String));
  const own: [string, number][] = fish.open ? [[`${lake.id} open`, here]] : fish.shore.length ? fish.shore.map(([i, n]) => [`${lake.id} ${i}`, n]) : [[`${lake.id} edge`, here]];
  const away = rows.filter((r) => !at.has(String(r[0]))), many = sum(away) >= 10 && sum(away) * 2 >= here, kept = away.filter((r) => many || r[3]);
  return { units: [...own, ...kept.map((r): [string, number] => [String(r[0]), r[2]])], left: away.length - kept.length };
}
/** The lake of a colored unit, "" for a river basin. */
export const lakeOf = (id: string): string => /^bl-\d+(?= )/.exec(id)?.[0] || "";
/** What to draw for a unit of a lake. */
export function lakeShape(lake: LakeShore, id: string): { kind: "shore" | "open" | "edge"; rings: Ring[] } {
  const part = id.slice(lake.id.length + 1);
  return part === "open" || part === "edge" ? { kind: part, rings: lake.outline } : { kind: "shore", rings: [lake.lines[Number(part)]].filter((l) => l?.length) };
}

/** GeoJSON: each stretch with its shade, and the lake itself when it is shaded as a whole, or
 *  only outlined because no record is near the shore (`whole` 0). */
export function shoreFeatures(lake: LakeShore, s: ShoreShades): any {
  const of = (type: string, coordinates: any, properties: any) => ({ type: "Feature", properties, geometry: { type, coordinates } });
  return { type: "FeatureCollection", features: [
    ...(s.whole || ![...s.stretches.values()].some(Boolean) ? [of("MultiPolygon", polygons(lake.outline), { whole: s.whole ? 1 : 0 })] : []),
    ...[...s.stretches].filter(([i, n]) => n > 0 && lake.lines[i]?.length).sort((a, b) => a[1] - b[1]).map(([i, n]) => of("LineString", lake.lines[i], { shade: shadeOf(n), n })),
  ] };
}
const area = (r: Ring) => Math.abs(r.reduce((n, [x, y], i) => { const [u, v] = r[(i + 1) % r.length]; return n + x * v - u * y; }, 0)) / 2;
/** The largest ring is the lake, the others its islands. */
export function polygons(rings: Ring[]): Ring[][] {
  const closed = rings.map((r) => (r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1] ? r : [...r, r[0]])) as Ring[];
  return [closed.sort((a, b) => area(b) - area(a))];
}
