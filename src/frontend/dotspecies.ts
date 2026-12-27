// 2026-12-27: which species a dot on the map stands for, whatever the dots are coloured by. A zoomed-out dot is one cell of
// a grid over a map tile and carries only its family and genus (group_bins) or a count (occurrence_bins); the species are in
// species_bins, whose cells are wider. One zoom level further in (two for the plain count dots) the cells of species_bins are
// exactly the clicked dot's cell, so that tile is read. At the last overview zooms there is no such tile: the wider cell
// around the dot is taken. (Not the single records: a dot of several carries only the first one's species.)
// The cell sizes are those of data-pipeline/release_tiling.py. Pure; tests/dotspecies.test.mts.

import { decodeMvt } from "./basinassign.ts";

/** Cells along a tile's side, as powers of two: release_tiling.py's bin_shift, group_bin_shift, species_bin_shift. */
export const CELL_SHIFT = { count: 6, group: 5, species: 4 };

export interface DotCell {
  z: number; x: number; y: number; // the tile to read
  /** the species dots' cell that holds the dot, inside that tile, from 0 to 1 */
  x0: number; y0: number; x1: number; y1: number;
}

function world(lon: number, lat: number): [number, number] {
  const s = Math.sin((Math.max(-85.0511, Math.min(85.0511, lat)) * Math.PI) / 180);
  return [lon / 360 + 0.5, 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)];
}

/** Where the species of an overview dot are: the dot at lon, lat drawn from tiles of tileZoom. overviewMax: the last zoom with
 *  overview dots (occurrence_bins_max_zoom). */
export function cellOfDot(lon: number, lat: number, tileZoom: number, kind: "count" | "group", overviewMax: number): DotCell {
  const [u, v] = world(lon, lat);
  const cz = tileZoom + CELL_SHIFT[kind];
  const cells = 2 ** cz;
  const at = (w: number) => Math.max(0, Math.min(cells - 1, Math.floor(w * cells)));
  const cx = at(u), cy = at(v);
  const z = Math.min(cz - CELL_SHIFT.species, overviewMax);
  const wide = 2 ** (cz - CELL_SHIFT.species - z), per = 2 ** CELL_SHIFT.species;
  const sx = Math.floor(cx / wide), sy = Math.floor(cy / wide);
  const x = Math.floor(sx / per), y = Math.floor(sy / per);
  return { z, x, y, x0: sx / per - x, y0: sy / per - y, x1: (sx + 1) / per - x, y1: (sy + 1) / per - y };
}

/** Records per species key among a tile's points inside the cell. `same` drops those the map is not showing (another genus,
 *  another country, hidden ones). Records without a species count under "". */
export function speciesInCell(tile: Uint8Array | null, cell: DotCell, sourceLayer: string, same: (props: any) => boolean): Map<string, number> {
  const out = new Map<string, number>();
  const layer = tile ? decodeMvt(tile).find((l) => l.name === sourceLayer) : null;
  if (!layer) return out;
  const zig = (n: number) => (n % 2 ? -(n + 1) / 2 : n / 2);
  const slack = 0.5 / layer.extent; // a point is rounded to the tile's grid
  for (const f of layer.features) {
    if (f.type !== 1 || f.geometry.length < 3) continue;
    const x = zig(f.geometry[1]) / layer.extent, y = zig(f.geometry[2]) / layer.extent;
    if (x < cell.x0 - slack || x > cell.x1 + slack || y < cell.y0 - slack || y > cell.y1 + slack || !same(f.props)) continue;
    const key = f.props.speciesKey ? String(f.props.speciesKey) : "";
    out.set(key, (out.get(key) || 0) + (Number(f.props.count) || 1));
  }
  return out;
}

/** The box, "south,north" and "west,east", that takes in the records drawn as one dot at a zoom: a tile pixel each way. */
export function spotRange(lon: number, lat: number, tileZoom: number): { lat: string; lon: string } {
  const d = 360 / 2 ** tileZoom / 4096;
  const range = (v: number, step: number) => `${(v - step).toFixed(6)},${(v + step).toFixed(6)}`;
  return { lat: range(lat, d * Math.cos((lat * Math.PI) / 180)), lon: range(lon, d) };
}
