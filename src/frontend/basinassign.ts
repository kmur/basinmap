// Stage 17 part 2: assign the user's own points to HydroBASINS basins in the browser.
// Reads the release's basin vector tiles (Mapbox Vector Tile format, fetched from the same
// PMTiles archives the map draws) and tests each point against the polygons of its tile at the
// archive's most detailed zoom. Nothing about the points leaves the browser: only tiles are
// fetched, the same ones the map loads. Unit-tested in tests/basinassign.test.mts.
import { counted } from "./count.ts"; // 2027-01-02

export interface MvtFeature {
  type: number; // 1 point, 2 line, 3 polygon
  props: any;
  geometry: number[]; // raw command stream
}

export interface MvtLayer {
  name: string;
  extent: number;
  features: MvtFeature[];
}

export interface TilePos {
  z: number;
  x: number;
  y: number;
  px: number; // position inside the tile, 0..1
  py: number;
}

export interface BasinHit {
  level: string; // "06"
  props: any; // the basin's tile properties (hybas_id, basin_name, env_*, shard_path, ...)
}

// --- Protocol buffers, as far as vector tiles need them -------------------------------------

// A reader is {buf, pos, end}; plain functions keep the build's type stripper happy (no classes).
function pbf(buf: Uint8Array, start: number, end: number): any {
  return { buf, pos: start, end };
}

function varint(p: any): number {
  let result = 0;
  let mul = 1;
  for (let i = 0; i < 10; i++) {
    if (p.pos >= p.end) throw new Error("truncated varint");
    const b = p.buf[p.pos++];
    result += (b & 0x7f) * mul;
    if (b < 0x80) return result;
    mul *= 128;
  }
  throw new Error("bad varint");
}

function sub(p: any): any {
  const len = varint(p);
  const start = p.pos;
  p.pos += len;
  if (p.pos > p.end) throw new Error("truncated field");
  return pbf(p.buf, start, start + len);
}

function readString(p: any): string {
  const q = sub(p);
  return new TextDecoder().decode(q.buf.subarray(q.pos, q.end));
}

function readFloat(p: any): number {
  const v = new DataView(p.buf.buffer, p.buf.byteOffset + p.pos, 4).getFloat32(0, true);
  p.pos += 4;
  return v;
}

function readDouble(p: any): number {
  const v = new DataView(p.buf.buffer, p.buf.byteOffset + p.pos, 8).getFloat64(0, true);
  p.pos += 8;
  return v;
}

function packed(p: any): number[] {
  const q = sub(p);
  const out: number[] = [];
  while (q.pos < q.end) out.push(varint(q));
  return out;
}

function skip(p: any, wire: number): void {
  if (wire === 0) varint(p);
  else if (wire === 1) p.pos += 8;
  else if (wire === 2) sub(p);
  else if (wire === 5) p.pos += 4;
  else throw new Error("unsupported wire type " + wire);
}

function zigzag(n: number): number {
  return n % 2 === 1 ? -(n + 1) / 2 : n / 2;
}

function readValue(p: any): any {
  let v: any = null;
  while (p.pos < p.end) {
    const tag = varint(p);
    const field = Math.floor(tag / 8);
    const wire = tag & 7;
    if (field === 1) v = readString(p);
    else if (field === 2) v = readFloat(p);
    else if (field === 3) v = readDouble(p);
    else if (field === 4 || field === 5) v = varint(p);
    else if (field === 6) v = zigzag(varint(p));
    else if (field === 7) v = varint(p) !== 0;
    else skip(p, wire);
  }
  return v;
}

function readLayer(p: any): MvtLayer {
  const keys: string[] = [];
  const values: any[] = [];
  const raw: any[] = [];
  let name = "";
  let extent = 4096;
  while (p.pos < p.end) {
    const tag = varint(p);
    const field = Math.floor(tag / 8);
    const wire = tag & 7;
    if (field === 1) name = readString(p);
    else if (field === 2) {
      const f = sub(p);
      const feat: any = { type: 0, tags: [], geometry: [] };
      while (f.pos < f.end) {
        const t = varint(f);
        const ff = Math.floor(t / 8);
        if (ff === 2) feat.tags = packed(f);
        else if (ff === 3) feat.type = varint(f);
        else if (ff === 4) feat.geometry = packed(f);
        else skip(f, t & 7);
      }
      raw.push(feat);
    } else if (field === 3) keys.push(readString(p));
    else if (field === 4) values.push(readValue(sub(p)));
    else if (field === 5) extent = varint(p);
    else skip(p, wire);
  }
  const features = raw.map((f) => {
    const props: any = {};
    for (let i = 0; i + 1 < f.tags.length; i += 2) props[keys[f.tags[i]]] = values[f.tags[i + 1]];
    return { type: f.type, props, geometry: f.geometry };
  });
  return { name, extent, features };
}

/** Decode a (decompressed) vector tile. */
export function decodeMvt(buf: Uint8Array): MvtLayer[] {
  const p = pbf(buf, 0, buf.length);
  const layers: MvtLayer[] = [];
  while (p.pos < p.end) {
    const tag = varint(p);
    if (Math.floor(tag / 8) === 3 && (tag & 7) === 2) layers.push(readLayer(sub(p)));
    else skip(p, tag & 7);
  }
  return layers;
}

/** Polygon rings of a feature, in tile units. */
export function featureRings(geometry: number[]): number[][][] {
  const rings: number[][][] = [];
  let ring: number[][] = [];
  let x = 0;
  let y = 0;
  let i = 0;
  while (i < geometry.length) {
    const cmd = geometry[i] & 7;
    const count = Math.floor(geometry[i] / 8);
    i++;
    if (cmd === 7) {
      if (ring.length) { rings.push(ring); ring = []; }
      continue;
    }
    for (let k = 0; k < count && i + 1 < geometry.length; k++) {
      x += zigzag(geometry[i]);
      y += zigzag(geometry[i + 1]);
      i += 2;
      if (cmd === 1) {
        if (ring.length) rings.push(ring);
        ring = [[x, y]];
      } else ring.push([x, y]);
    }
  }
  if (ring.length) rings.push(ring);
  return rings;
}

/** Even-odd test over every ring: outer rings and holes of one or several polygons. */
export function insideRings(rings: number[][][], px: number, py: number): boolean {
  let inside = false;
  for (const r of rings) {
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const xi = r[i][0];
      const yi = r[i][1];
      const xj = r[j][0];
      const yj = r[j][1];
      if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
    }
  }
  return inside;
}

/** The web-mercator tile holding a point, and the point's place inside it. */
export function tileFor(lon: number, lat: number, z: number): TilePos {
  const n = Math.pow(2, z);
  const clat = Math.max(-85.0511, Math.min(85.0511, lat));
  const fx = ((lon + 180) / 360) * n;
  const rad = (clat * Math.PI) / 180;
  const fy = ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n;
  const x = Math.min(n - 1, Math.max(0, Math.floor(fx)));
  const y = Math.min(n - 1, Math.max(0, Math.floor(fy)));
  return { z, x, y, px: fx - x, py: fy - y };
}

/** The basin polygon of a decoded tile that holds the point, or null. */
export function basinInTile(layers: MvtLayer[], layerName: string, pos: TilePos): any {
  const layer = layers.find((l) => l.name === layerName) || layers[0];
  if (!layer) return null;
  const px = pos.px * layer.extent;
  const py = pos.py * layer.extent;
  for (const f of layer.features) {
    if (f.type !== 3) continue;
    if (insideRings(featureRings(f.geometry), px, py)) return f.props;
  }
  return null;
}

/** Shortest distance from a point to a segment, in the same units. */
function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const L = dx * dx + dy * dy;
  const t = L === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/** Metres per tile unit at this latitude (web mercator). */
export function metresPerUnit(lat: number, z: number, extent: number): number {
  return (40075016.686 * Math.cos((lat * Math.PI) / 180)) / Math.pow(2, z) / extent;
}

/**
 * For a point outside every polygon: the basin whose edge is nearest within this tile (polygons are
 * clipped to the tile plus a small buffer, so a closer basin just across a tile edge can be missed).
 * Returns {props, km} or null.
 */
export function nearestInTile(layers: MvtLayer[], layerName: string, pos: TilePos, lat: number): any {
  const layer = layers.find((l) => l.name === layerName) || layers[0];
  if (!layer) return null;
  const px = pos.px * layer.extent;
  const py = pos.py * layer.extent;
  let best: any = null;
  for (const f of layer.features) {
    if (f.type !== 3) continue;
    for (const ring of featureRings(f.geometry)) {
      // Every edge, including the closing one back to the first point (tiles leave it implicit).
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i === 0 ? ring.length - 1 : i - 1];
        const d = segDist(px, py, a[0], a[1], ring[i][0], ring[i][1]);
        if (!best || d < best.d) best = { d, props: f.props };
      }
    }
  }
  if (!best) return null;
  return { props: best.props, km: (best.d * metresPerUnit(lat, pos.z, layer.extent)) / 1000 };
}

/** Which of an archive's partitions covers the point (bounds [W, S, E, N]); parts without bounds match anything. */
export function partitionFor(parts: any[], lon: number, lat: number): number[] {
  const out: number[] = [];
  parts.forEach((p, i) => {
    const b = p && p.bounds;
    if (!Array.isArray(b) || b.length !== 4) out.push(i);
    else if (lon >= b[0] && lon <= b[2] && lat >= b[1] && lat <= b[3]) out.unshift(i);
  });
  return out;
}

/**
 * Assign points to the basins of one level. With `nearKm` and `nearOut`, points outside every polygon
 * get the nearest basin within that distance in `nearOut` (a hint only; they stay unassigned). `getTile(partIndex, z, x, y)` resolves to the tile's
 * bytes or null; each tile is fetched once. Returns one basin's properties (or null) per point.
 */
export async function assignLevel(points: number[][], parts: any[], zoom: any, sourceLayer: string, getTile: any,
  nearKm?: number, nearOut?: any[]): Promise<any[]> {
  const out: any[] = points.map(() => null);
  const cache: any = {};
  const decoded = async (part: number, pos: TilePos) => {
    const key = part + "/" + pos.z + "/" + pos.x + "/" + pos.y;
    if (!(key in cache)) {
      cache[key] = Promise.resolve(getTile(part, pos.z, pos.x, pos.y))
        .then((buf: any) => (buf && buf.byteLength ? decodeMvt(buf instanceof Uint8Array ? buf : new Uint8Array(buf)) : []))
        .catch(() => []);
    }
    return cache[key];
  };
  // Group by tile so neighbouring points share one fetch; a few tiles at a time.
  const jobs: any[] = points.map((pt, i) => async () => {
    let near: any = null;
    for (const part of partitionFor(parts, pt[0], pt[1])) {
      const z = Math.max(0, Math.floor(Number(zoom(parts[part]))));
      const pos = tileFor(pt[0], pt[1], z);
      const layers = await decoded(part, pos);
      const props = basinInTile(layers, sourceLayer, pos);
      if (props) { out[i] = props; if (nearOut) nearOut[i] = null; return; }
      if (nearOut && nearKm) {
        const n = nearestInTile(layers, sourceLayer, pos, pt[1]);
        if (n && n.km <= nearKm && (!near || n.km < near.km)) near = n;
      }
    }
    if (nearOut) nearOut[i] = near;
  });
  let next = 0;
  const worker = async () => {
    while (next < jobs.length) {
      const j = jobs[next++];
      await j();
    }
  };
  await Promise.all([worker(), worker(), worker(), worker(), worker(), worker()]);
  return out;
}

/** Plain-language summary of an assignment. */
export function assignmentSummary(hits: any[], levelLabel: string): string {
  const n = hits.length;
  const inside = hits.filter((h) => h).length;
  if (!n) return "";
  const out = n - inside;
  return `${inside.toLocaleString("en-US")} of ${counted(n, "point")} in a ${levelLabel} basin` +
    (out ? `; ${out.toLocaleString("en-US")} outside every basin polygon (at sea, on a coast or outside this map's area)` : "");
}
