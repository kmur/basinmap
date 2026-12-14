// 2026-12-13: "Species in view": the species with records in the basins on screen. Basins, not record dots:
// zoomed out, the record tiles keep only a sample of the dots, so counting dots would miss rare species.
// A basin counts when its centre (from the river network file) is in view. Pure helpers, unit-tested in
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
export function viewSpeciesCsv(list: ViewSpecies[], rowOf: (key: string) => any, head: string): string {
  const q = (v: any) => {
    const t = String(v ?? "");
    return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  // 2026-12-14: authority column
  const lines = ["species_key,scientific_name,authority,family,iucn,basins_in_view,records_in_view",
    ...list.map((s) => { const r = rowOf(s.key) || {}; return [s.key, q(r.name || ""), q(r.authorship || ""), q(r.family || ""), r.iucn || "", s.basins, s.records].join(","); })];
  return `# ${head}\n${lines.join("\n")}\n`;
}
