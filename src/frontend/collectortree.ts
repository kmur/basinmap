// 2026-12-27: the family tree on a collector's page and on /tree?collector=<id>: only the fishes that person's records name, and a map
// with the places of those records, not of everybody's. treemap.ts draws. Pure; unit-tested in tests/collectortree.test.mts.
import type { Person, Rec } from "./collectors.ts";
import { treeOf, type TreeFamily } from "./taxotree.ts";

/** What build_dist.py adds to a person's file: the family of each genus, orders, and a species' everyday name and map by its key. */
export interface Kin { orders: Record<string, string>; genera: Record<string, string>; species: Record<string, [string, string]> }
export interface Spot { lon: number; lat: number; records: Rec[] }
export interface Dots {
  spots: Spot[];
  rows: (key: string) => [string, number, number][]; // [place, first year, records], as species_basins.json has them for basins
  tell: (spot: number, keys: string[], esc: (s: any) => string) => string;
  note: (keys: string[]) => string;
  view: (spots: number[], width: number, height: number) => string;
  list?: (keys: string[], title: string) => void;
}

const num = (n: number) => n.toLocaleString("en-US");
const many = (n: number, one: string) => `${num(n)} ${one}${n === 1 ? "" : "s"}`;
const keyOf = (r: Rec) => r.k || r.s;
/** Whether a record is of one of these species; a genus alone has its name as key. */
export const isOf = (keys: string[]) => { const set = new Set(keys); return (r: Rec) => Boolean(r.s) && set.has(keyOf(r)); };

/** The dots: one for each place with coordinates, with its records. */
export function placesOf(p: Pick<Person, "records">): Spot[] {
  const at = new Map<string, Spot>();
  for (const r of p.records) {
    if (!r.xy || r.a) continue;
    const e = at.get(r.xy.join()) || { lon: r.xy[0], lat: r.xy[1], records: [] };
    e.records.push(r);
    at.set(r.xy.join(), e);
  }
  return [...at.values()];
}

/** Where a map of the dots opens: their middle, and a zoom that holds nearly all (single far ones may lie outside). */
export function viewOf(rows: Rec[], width: number, height: number, least = 5): { lon: number; lat: number; zoom: number } | null {
  const xy = rows.filter((r) => r.xy && !r.a).map((r) => r.xy!);
  if (xy.length < least) return null;
  const range = (i: 0 | 1) => { const v = xy.map((p) => p[i]).sort((a, b) => a - b), cut = Math.floor(v.length * 0.05); return [v[cut], v[v.length - 1 - cut]]; };
  const [w, e] = range(0), [s, n] = range(1);
  const zoom = Math.min(Math.log2((width * 360) / (512 * Math.max(e - w, 0.8))), Math.log2((height * 360) / (512 * Math.max(n - s, 0.8)))) - 0.5;
  return { lon: (w + e) / 2, lat: (s + n) / 2, zoom: Math.max(1.5, Math.min(7, Math.round(zoom * 10) / 10)) };
}

/** The person's fishes by order, family and genus. A record that names no genus is in none. */
export function treeOfRecords(records: Rec[], kin: Kin): TreeFamily[] {
  const n = new Map<string, { key: string; name: string; count: number }>();
  for (const r of records) if (r.s) { const e = n.get(keyOf(r)) || { key: keyOf(r), name: r.s, count: 0 }; e.count++; n.set(e.key, e); }
  return treeOf([...n.values()].map((s) => ({ ...s, common: kin.species[s.key]?.[0] || "", map: kin.species[s.key]?.[1] || "", family: kin.genera[s.name.split(" ")[0]] || "" })), kin.orders);
}

export function dotsOf(p: Pick<Person, "records">, list?: Dots["list"]): Dots {
  const spots = placesOf(p), of = new Map<string, [string, number, number][]>();
  spots.forEach((d, i) => {
    const here = new Map<string, [string, number, number]>();
    for (const r of d.records) if (r.s) { const e = here.get(keyOf(r)) || [String(i), 0, 0]; e[2]++; if (r.y && (!e[1] || r.y < e[1])) e[1] = r.y; here.set(keyOf(r), e as [string, number, number]); }
    for (const [key, row] of here) of.set(key, [...(of.get(key) || []), row]);
  });
  const chosen = (keys: string[]) => (keys.length ? p.records.filter(isOf(keys)) : p.records);
  return {
    spots, list,
    rows: (key) => of.get(key) || [],
    tell: (i, keys, esc) => {
      const all = spots[i].records, mine = keys.length ? all.filter(isOf(keys)) : all, rows = mine.length ? mine : all;
      const names = new Map<string, number>();
      for (const r of rows) names.set(r.s || "Not identified", (names.get(r.s || "Not identified") || 0) + 1);
      const best = [...names].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])), years = [...new Set(rows.map((r) => r.y).filter(Boolean))].sort();
      return `<strong>${esc(rows.find((r) => r.p)?.p || "No place name")}</strong><ul class="tx-pop">${best.slice(0, 6).map(([s, n]) => `<li>${s === "Not identified" ? s : `<em>${esc(s)}</em>`}: ${many(n, "record")}</li>`).join("")}</ul>${best.length > 6 ? `<p>and ${best.length - 6} more</p>` : ""}${years.length ? `<p>${years.length > 6 ? `${years[0]} to ${years[years.length - 1]}` : years.join(", ")}</p>` : ""}`;
    },
    note: (keys) => {
      const rows = chosen(keys), kept = rows.filter((r) => r.a), wild = rows.filter((r) => !r.a), on = wild.filter((r) => r.xy), hid = wild.filter((r) => !r.xy && r.x), odd = wild.filter((r) => r.q).length, none = wild.length - on.length - hid.length - odd, near = on.filter((r) => r.v).length;
      const off = [none ? `${num(none)} without coordinates` : "", odd ? `${num(odd)} whose point lies in another country` : "", hid.length ? `${num(hid.length)} whose place we leave out here, because the species is threatened or traded` : "", kept.length ? `${num(kept.length)} of aquarium fish` : ""].filter(Boolean);
      return `${on.length ? `On the map: ${num(on.length)} of the ${many(rows.length, "record")}${keys.length ? " of what is chosen" : ""}.` : `None of the ${many(rows.length, "record")}${keys.length ? " of what is chosen" : ""} can be shown on the map.`}${off.length ? ` Not on it: ${off.join(", ")}.` : ""}${near ? ` We put ${num(near)} at the village the label names, so they are near, not exact.` : ""}`;
    },
    view: (ids, width, height) => { const v = viewOf(ids.flatMap((i) => spots[i].records), width, height, 1); return v ? `${v.lon.toFixed(3)},${v.lat.toFixed(3)},${v.zoom}` : ""; },
  };
}
