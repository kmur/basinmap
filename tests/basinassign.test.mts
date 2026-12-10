import { test } from "node:test";
import assert from "node:assert/strict";
import {
  decodeMvt, featureRings, insideRings, tileFor, basinInTile, partitionFor, assignLevel, assignmentSummary,
  nearestInTile, metresPerUnit,
} from "../src/frontend/basinassign.ts";

// --- A minimal vector-tile encoder (the inverse of what the module reads) --------------------
function varint(n: number): number[] {
  const out: number[] = [];
  while (n >= 128) { out.push((n % 128) | 128); n = Math.floor(n / 128); }
  out.push(n);
  return out;
}
const zz = (n: number) => (n < 0 ? -2 * n - 1 : 2 * n);
const key = (field: number, wire: number) => varint(field * 8 + wire);
const bytes = (field: number, b: number[]) => [...key(field, 2), ...varint(b.length), ...b];
const str = (field: number, s: string) => bytes(field, [...new TextEncoder().encode(s)]);
const packedField = (field: number, vals: number[]) => bytes(field, vals.flatMap(varint));
function dbl(field: number, v: number): number[] {
  const b = new Uint8Array(8);
  new DataView(b.buffer).setFloat64(0, v, true);
  return [...key(field, 1), ...b];
}

function polygonGeometry(rings: number[][][]): number[] {
  const g: number[] = [];
  let cx = 0;
  let cy = 0;
  for (const r of rings) {
    g.push(1 + 8 * 1, zz(r[0][0] - cx), zz(r[0][1] - cy));
    cx = r[0][0]; cy = r[0][1];
    g.push(2 + 8 * (r.length - 1));
    for (const [x, y] of r.slice(1)) { g.push(zz(x - cx), zz(y - cy)); cx = x; cy = y; }
    g.push(7 + 8);
  }
  return g;
}

function tile(features: { props: Record<string, any>; rings: number[][][] }[], name = "basins", extent = 4096): Uint8Array {
  const keys: string[] = [];
  const values: any[] = [];
  const feats = features.map((f) => {
    const tags: number[] = [];
    for (const [k, v] of Object.entries(f.props)) {
      let ki = keys.indexOf(k); if (ki < 0) { keys.push(k); ki = keys.length - 1; }
      let vi = values.indexOf(v); if (vi < 0) { values.push(v); vi = values.length - 1; }
      tags.push(ki, vi);
    }
    return bytes(2, [...packedField(2, tags), ...key(3, 0), ...varint(3), ...packedField(4, polygonGeometry(f.rings))]);
  });
  const layer = [
    ...key(15, 0), ...varint(2), ...str(1, name), ...feats.flat(),
    ...keys.flatMap((k) => str(3, k)),
    ...values.flatMap((v) => bytes(4, typeof v === "string" ? str(1, v) : Number.isInteger(v) && v >= 0 ? [...key(5, 0), ...varint(v)] : dbl(3, v))),
    ...key(5, 0), ...varint(extent),
  ];
  return new Uint8Array(bytes(3, layer));
}

const sq = (x0: number, y0: number, s: number) => [[x0, y0], [x0 + s, y0], [x0 + s, y0 + s], [x0, y0 + s], [x0, y0]];

test("decodes layers, properties and polygon rings", () => {
  const t = tile([
    { props: { hybas_id: "1060000010", sub_area_km2: 12.5, shard_path: "basins/a.json" }, rings: [sq(0, 0, 2048)] },
    { props: { hybas_id: "1060000020", up_area_km2: 7 }, rings: [sq(2048, 0, 2048), sq(2500, 500, 500).reverse()] },
  ]);
  const layers = decodeMvt(t);
  assert.equal(layers.length, 1);
  assert.equal(layers[0].name, "basins");
  assert.equal(layers[0].extent, 4096);
  assert.equal(layers[0].features[0].props.hybas_id, "1060000010");
  assert.equal(layers[0].features[0].props.sub_area_km2, 12.5);
  assert.equal(layers[0].features[1].props.up_area_km2, 7);
  const rings = featureRings(layers[0].features[1].geometry);
  assert.equal(rings.length, 2);
  assert.deepEqual(rings[0][0], [2048, 0]);
});

test("point in polygon, holes and tile positions", () => {
  const rings = [sq(0, 0, 10), sq(4, 4, 2)];
  assert.ok(insideRings(rings, 1, 1));
  assert.ok(!insideRings(rings, 5, 5), "inside the hole");
  assert.ok(!insideRings(rings, 11, 5));
  const p = tileFor(0.001, 0.001, 7);
  assert.deepEqual([p.z, p.x, p.y], [7, 64, 63]);
  assert.ok(p.px > 0 && p.px < 0.01 && p.py > 0.99);
  const q = tileFor(-180, 90, 3);
  assert.deepEqual([q.x, q.y], [0, 0]);
  const r = tileFor(180, -90, 3);
  assert.deepEqual([r.x, r.y], [7, 7]);
});

test("basin of a point inside one tile", () => {
  const t = decodeMvt(tile([
    { props: { hybas_id: "A" }, rings: [sq(0, 0, 2048)] },
    { props: { hybas_id: "B" }, rings: [sq(2048, 0, 2048), sq(2500, 500, 500)] },
  ]));
  const pos = (px: number, py: number) => ({ z: 0, x: 0, y: 0, px, py });
  assert.equal(basinInTile(t, "basins", pos(0.1, 0.1)).hybas_id, "A");
  assert.equal(basinInTile(t, "basins", pos(0.9, 0.1)).hybas_id, "B");
  assert.equal(basinInTile(t, "basins", pos(0.67, 0.18)), null, "inside B's hole");
  assert.equal(basinInTile(t, "basins", pos(0.5, 0.9)), null, "no polygon there");
  assert.equal(basinInTile([], "basins", pos(0.1, 0.1)), null);
});

test("partitions: the one whose bounds hold the point first", () => {
  const parts = [{ bounds: [-180, -90, 0, 90] }, { bounds: [0, -90, 180, 90] }, {}];
  assert.deepEqual(partitionFor(parts, 10, 5), [1, 2]);
  assert.deepEqual(partitionFor(parts, -10, 5), [0, 2]);
});

test("assignLevel fetches each tile once and maps every point", async () => {
  // One z0 tile covering the world: west half basin W, east half basin E.
  const world = tile([{ props: { hybas_id: "W" }, rings: [sq(0, 0, 2048).map(([x, y]) => [x, y * 2])] },
    { props: { hybas_id: "E" }, rings: [sq(2048, 0, 2048).map(([x, y]) => [x, y * 2])] }]);
  let fetches = 0;
  const getTile = async (part: number, z: number, x: number, y: number) => { fetches++; return z === 0 && x === 0 && y === 0 ? world : null; };
  const hits = await assignLevel([[-60, 10], [30, -20], [100, 45]], [{ max_zoom: 0 }], (p: any) => p.max_zoom, "basins", getTile);
  assert.deepEqual(hits.map((h) => h && h.hybas_id), ["W", "E", "E"]);
  assert.equal(fetches, 1);
  const none = await assignLevel([[10, 10]], [{ max_zoom: 0 }], () => 0, "basins", async () => { throw new Error("offline"); });
  assert.deepEqual(none, [null]);
  assert.match(assignmentSummary([{ a: 1 }, null], "level 6"), /1 of 2 points in a level 6 basin; 1 outside/);
  assert.equal(assignmentSummary([], "level 6"), "");
});

test("nearest basin for a point just outside every polygon (a hint, not an assignment)", async () => {
  const t = decodeMvt(tile([{ props: { hybas_id: "A" }, rings: [sq(0, 0, 2048)] }, { props: { hybas_id: "B" }, rings: [sq(3000, 0, 1000)] }]));
  const pos = { z: 0, x: 0, y: 0, px: 2100 / 4096, py: 0.1 };
  const n = nearestInTile(t, "basins", pos, 0);
  assert.equal(n.props.hybas_id, "A");
  assert.ok(Math.abs(n.km - (52 * metresPerUnit(0, 0, 4096)) / 1000) < 0.01);
  assert.ok(Math.abs(metresPerUnit(60, 10, 4096) - 40075016.686 * 0.5 / 1024 / 4096) < 1e-6);
  const world = tile([{ props: { hybas_id: "W" }, rings: [sq(0, 0, 2000).map(([x, y]) => [x, y * 2])] }]);
  const near: any[] = [];
  // 1 degree east of W's edge (2000/4096 of the world is about -4.2 degrees longitude) at the equator: about 111 km.
  const lon = (2000 / 4096) * 360 - 180 + 1;
  const hits = await assignLevel([[lon, 0], [-100, 0]], [{ max_zoom: 0 }], () => 0, "basins", async () => world, 150, near);
  assert.equal(hits[0], null, "outside stays unassigned");
  assert.equal(near[0].props.hybas_id, "W");
  assert.ok(near[0].km > 100 && near[0].km < 120, String(near[0].km));
  assert.equal(near[1], null, "inside points get no hint");
  const none: any[] = [];
  await assignLevel([[lon, 0]], [{ max_zoom: 0 }], () => 0, "basins", async () => world, 50, none);
  assert.equal(none[0], null, "beyond the limit");
  // The closing edge (last point back to the first) counts too: a triangle whose nearest edge is that one.
  const tri = decodeMvt(tile([{ props: { hybas_id: "T" }, rings: [[[1000, 1000], [3000, 1000], [1000, 3000], [1000, 1000]]] }]));
  const tn = nearestInTile(tri, "basins", { z: 0, x: 0, y: 0, px: 900 / 4096, py: 2000 / 4096 }, 0);
  assert.ok(Math.abs(tn.km - (100 * metresPerUnit(0, 0, 4096)) / 1000) < 0.5, String(tn.km));
});
