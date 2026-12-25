// Stage 14 part 4: spread over time. Colour basins by the year a selected species (or any species in
// a selected genus/family) was first recorded there, and play it forward year by year.
// Pure helpers (unit-tested in tests/spread.test.mts); data from species_basins.json.

export interface SpreadBasin {
  id: string;
  first: number; // earliest dated record in the basin (0 = only undated records)
  records: number;
  introduced: number; // records stated introduced, naturalised, invasive or managed
}

/** Fixed bands so maps of different species can be compared. Lower-inclusive start years. */
export const SPREAD_BANDS = {
  edges: [0, 1900, 1950, 1980, 2000, 2010, 2020],
  colors: ["#4a1486", "#6a51a3", "#807dba", "#2b8cbe", "#41ae76", "#fdae61", "#d7301f"],
  labels: ["Before 1900", "1900–1949", "1950–1979", "1980–1999", "2000–2009", "2010–2019", "2020 or later"],
};
export const SPREAD_UNDATED = "#bdbdbd";

export const SPREAD_ABOUT =
  "Year of the earliest dated GBIF record of the selection in each basin. It shows when people recorded it there, not when it arrived: many basins were simply not sampled earlier. Basins with no records stay uncoloured.";

/** Merge the selected species: one row per basin with the earliest year and summed records. */
export function spreadBasins(doc: any, keys: any[]): SpreadBasin[] {
  const species = doc && doc.species ? doc.species : {};
  const byId: Map<string, SpreadBasin> = new Map();
  for (const k of keys || []) {
    const rows = species[String(k)];
    if (!Array.isArray(rows)) continue;
    for (const r of rows) {
      if (!Array.isArray(r) || !/^\d{6,12}$/.test(String(r[0]))) continue;
      const id = String(r[0]);
      const first = Number(r[1]) > 0 ? Math.floor(Number(r[1])) : 0;
      const cur = byId.get(id);
      if (!cur) {
        byId.set(id, { id, first, records: Number(r[2]) || 0, introduced: Number(r[3]) || 0 });
      } else {
        if (first && (!cur.first || first < cur.first)) cur.first = first;
        cur.records += Number(r[2]) || 0;
        cur.introduced += Number(r[3]) || 0;
      }
    }
  }
  return [...byId.values()].sort((a, b) => (a.first || 9999) - (b.first || 9999) || a.id.localeCompare(b.id));
}

export function spreadColor(year: number): string {
  if (!year) return SPREAD_UNDATED;
  let c = SPREAD_BANDS.colors[0];
  SPREAD_BANDS.edges.forEach((e, i) => {
    if (year >= e) c = SPREAD_BANDS.colors[i];
  });
  return c;
}

/** MapLibre fill-color: basins reached by `until` (inclusive) coloured by first year, others transparent. */
export function spreadExpression(basins: SpreadBasin[], until: number): any {
  const pairs: any[] = [];
  for (const b of basins) {
    if (until && b.first && b.first > until) continue;
    if (until && !b.first) continue; // undated records have no place on the timeline
    pairs.push(b.id, spreadColor(b.first));
  }
  if (!pairs.length) return "rgba(0,0,0,0)";
  return ["match", ["to-string", ["get", "hybas_id"]], ...pairs, "rgba(0,0,0,0)"];
}

/** 2026-12-25: the outlines under this colouring. Seen from afar a sub-basin is a few pixels wide and its dark outline
 * covered its colour: there only the reached basins have a line, a broad one in their own colour, and the dark outlines
 * of all basins come in while zooming to a continent. */
export function spreadOutline(basins: SpreadBasin[], until: number, dark: string): { color: any; width: any } {
  return { color: ["interpolate", ["linear"], ["zoom"], 3, spreadExpression(basins, until), 4.5, dark],
    width: ["interpolate", ["linear"], ["zoom"], 0, 2, 3, 1.6, 4.5, 0.5, 10, 0.9] };
}

/** The overview dots under it: small from afar, so that they do not hide the basins they stand in. */
export const SPREAD_DOT_RADIUS: any = ["interpolate", ["linear"], ["zoom"],
  2, ["interpolate", ["linear"], ["ln", ["+", 1, ["get", "count"]]], 0, 1, 8, 2.2],
  5, ["interpolate", ["linear"], ["ln", ["+", 1, ["get", "count"]]], 0, 3.5, 8, 11]];

/** Year range for the slider (first dated record to the latest first year). */
export function spreadRange(basins: SpreadBasin[]): [number, number] | null {
  const ys = basins.map((b) => b.first).filter((y) => y > 0);
  if (!ys.length) return null;
  return [Math.min(...ys), Math.max(...ys)];
}

export interface SpreadStats {
  shown: number;
  total: number;
  dated: number;
  introduced: number;
}

/** Counts for the legend and the "reached by" line. */
export function spreadStats(basins: SpreadBasin[], until: number): SpreadStats {
  const dated = basins.filter((b) => b.first > 0);
  const shown = until ? dated.filter((b) => b.first <= until).length : basins.length;
  return { shown, total: basins.length, dated: dated.length, introduced: basins.filter((b) => b.introduced > 0).length };
}

/** Basins newly reached in each decade, for a small bar chart. */
export interface DecadeCount {
  decade: number;
  basins: number;
}

export function spreadByDecade(basins: SpreadBasin[]): DecadeCount[] {
  const m: Map<number, number> = new Map();
  for (const b of basins) {
    if (!b.first) continue;
    const d = Math.floor(b.first / 10) * 10;
    m.set(d, (m.get(d) || 0) + 1);
  }
  return [...m.entries()].sort((a, b) => a[0] - b[0]).map(([decade, n]) => ({ decade, basins: n }));
}
