// 2026-12-13: "Species in view": the species with records in the basins on screen. Basins, not record dots:
// zoomed out, the record tiles keep only a sample of the dots, so counting dots would miss rare species.
// A basin counts when its centre (from the river network file) is in view, or a point of a grid laid over the view lies in it
// (2026-12-25: zoomed in, a view inside one large basin held no centre and gave "0 basins"). Pure helpers, unit-tested in
// tests/viewspecies.test.mts.

export interface ViewBounds { west: number; south: number; east: number; north: number }

export interface ViewSpecies {
  key: string;
  basins: number;  // basins in view with records of it
  records: number; // its records in those basins
}

/** Longitude into -180..180. */
function wrap(lon: number): number {
  return ((((lon + 180) % 360) + 360) % 360) - 180;
}

/** Ids of the points inside the bounds. A view wider than the world takes every point; a view across the
 * antimeridian (west > east once wrapped) takes both sides. */
export function basinsInBounds(points: Iterable<[string, number, number]>, b: ViewBounds): Set<string> {
  const out = new Set<string>();
  const whole = b.east - b.west >= 360;
  const w = wrap(b.west), e = wrap(b.east);
  for (const [id, lon, lat] of points) {
    if (!Number.isFinite(lon) || !Number.isFinite(lat) || lat < b.south || lat > b.north) continue;
    const x = wrap(lon);
    if (whole || (w <= e ? x >= w && x <= e : x >= w || x <= e)) out.add(String(id));
  }
  return out;
}

/** A grid of n × n points over the view, [lon, lat], corners included. */
export function gridOver(b: ViewBounds, n = 14): [number, number][] {
  const out: [number, number][] = [];
  const at = (from: number, to: number, i: number) => from + ((to - from) * i) / (n - 1);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) out.push([wrap(at(b.west, b.east, i)), at(b.south, b.north, j)]);
  return out;
}

/** Several basins' species over every map (riverlife.ts), joined; what is no wild or introduced species there is left out by the caller. */
export function joinBasins(lists: { key: string; name: string; common?: string; family: string; iucn: string; count: number; map: string }[][]): { list: ViewSpecies[]; rows: Map<string, any> } {
  const by = new Map<string, ViewSpecies>(), rows = new Map<string, any>();
  for (const l of lists) for (const s of l) {
    const cur = by.get(s.key) || { key: s.key, basins: 0, records: 0 };
    cur.basins++;
    cur.records += s.count;
    by.set(s.key, cur);
    if (!rows.has(s.key)) rows.set(s.key, { key: s.key, name: s.name, common: s.common || "", family: s.family, iucn: s.iucn, map: s.map });
  }
  return { list: [...by.values()].sort((a, b) => b.records - a.records || b.basins - a.basins || (a.key < b.key ? -1 : 1)), rows };
}

/** species_basins.json "species" ({key: [[hybas_id, first_year, records, introduced], ...]}) -> species with
 * records in those basins, most records first. */
export function speciesInBasins(species: any, ids: Set<string>): ViewSpecies[] {
  const out: ViewSpecies[] = [];
  if (!species || typeof species !== "object" || !ids.size) return out;
  for (const key of Object.keys(species)) {
    let basins = 0, records = 0;
    for (const r of Array.isArray(species[key]) ? species[key] : []) {
      if (Array.isArray(r) && ids.has(String(r[0]))) { basins++; records += Number(r[2]) || 0; }
    }
    if (basins) out.push({ key, basins, records });
  }
  return out.sort((a, b) => b.records - a.records || b.basins - a.basins || (a.key < b.key ? -1 : 1));
}

/** CSV of the list; `rowOf` gives the species row (name, family, iucn) for a key. */
export function viewSpeciesCsv(list: ViewSpecies[], rowOf: (key: string) => any, head: string, commonOf: (row: any) => string = (row) => String(row.common || "")): string {
  const q = (v: any) => {
    const t = String(v ?? "");
    return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  // 2026-12-14: authority column
  const lines = ["species_key,scientific_name,authority,family,iucn,basins_in_view,records_in_view,common_name",
    ...list.map((s) => { const r = rowOf(s.key) || {}; return [s.key, q(r.name || ""), q(r.authorship || ""), q(r.family || ""), r.iucn || "", s.basins, s.records, q(commonOf(r))].join(","); })];
  return `# ${head}\n${lines.join("\n")}\n`;
}
