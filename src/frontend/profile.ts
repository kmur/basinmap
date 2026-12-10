// Stage 15 part 4: environmental profile of a species: the range of BasinATLAS values across the basins
// where it is recorded, and how one basin compares. "Conditions where it has been recorded", not limits
// of tolerance. Pure helpers (unit-tested in tests/profile.test.mts); data from profiles.json.
// Rows: [min, p10, p25, median, p75, p90, max, record-weighted median] in the release's stored units;
// the caller converts with `conv` (report.envValue) so the labels match the map.

export interface ProfileRow {
  key: string; // env key, e.g. air_temp_c
  label: string;
  unit: string;
  q: number[]; // converted [min, p10, p25, median, p75, p90, max]
  weighted: number;
}

export const PROFILE_ABOUT =
  "Conditions in the basins where it has been recorded (each basin counted once; bar: middle half, whiskers: 10th to 90th percentile). Basin averages, not the water it lives in, and not limits of what it tolerates.";

/** Profile rows in the order of `defs` ({key, label, unit}), converted with conv(key, raw). */
export function profileRows(doc: any, speciesKey: any, defs: any[], conv: any): ProfileRow[] {
  const sp = doc && doc.species ? doc.species[String(speciesKey)] : null;
  if (!sp || !sp.v) return [];
  const out: ProfileRow[] = [];
  for (const d of defs) {
    const raw = sp.v[d.key];
    if (!Array.isArray(raw) || raw.length < 8) continue;
    const q = raw.slice(0, 7).map((x: any) => conv(d.key, x));
    if (q.some((x: any) => x === null || !Number.isFinite(x))) continue;
    out.push({ key: d.key, label: d.label, unit: d.unit, q, weighted: conv(d.key, raw[7]) });
  }
  return out;
}

export function basinCount(doc: any, speciesKey: any): number {
  const sp = doc && doc.species ? doc.species[String(speciesKey)] : null;
  return sp ? Number(sp.n) || 0 : 0;
}

/** Monthly medians {t: [12], p: [12]} (already in °C and mm), or null. */
export function profileMonths(doc: any, speciesKey: any): any {
  const sp = doc && doc.species ? doc.species[String(speciesKey)] : null;
  return sp && sp.m ? sp.m : null;
}

/** Rough share of the species' basins below `v`, by straight lines between the stored quantiles. */
export function percentileOf(q: number[], v: number): number {
  const at = [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1];
  if (v <= q[0]) return 0;
  if (v >= q[6]) return 1;
  for (let i = 0; i < 6; i++) {
    if (v <= q[i + 1]) {
      const span = q[i + 1] - q[i];
      return span > 0 ? at[i] + ((v - q[i]) / span) * (at[i + 1] - at[i]) : at[i + 1];
    }
  }
  return 1;
}

/** "warmer than 92% of its basins"-style note, or "" when the basin sits inside the 10-90% range. */
export function profileCompare(row: ProfileRow, v: number, words: any): string {
  if (!Number.isFinite(v)) return "";
  const p = percentileOf(row.q, v);
  const w = words || { more: "higher", less: "lower" };
  if (v > row.q[6]) return `${w.more} than any basin where it has been recorded`;
  if (v < row.q[0]) return `${w.less} than any basin where it has been recorded`;
  if (p >= 0.9) return `${w.more} than ${Math.round(p * 100)}% of its basins`;
  if (p <= 0.1) return `${w.less} than ${Math.round((1 - p) * 100)}% of its basins`;
  return "";
}

/** Position (0-100%) of a value on a row's min..max axis. */
export function axisPos(row: ProfileRow, v: number): number {
  const span = row.q[6] - row.q[0];
  if (!(span > 0)) return 50;
  return Math.max(0, Math.min(100, ((v - row.q[0]) / span) * 100));
}

export function fmt(v: number): string {
  const a = Math.abs(v);
  if (a >= 1000) return Math.round(v).toLocaleString("en-US");
  if (a >= 100) return String(Math.round(v));
  return String(Math.round(v * 10) / 10);
}

/** A range bar row as HTML; `esc` escapes text. `marker` (optional) draws one basin's value. */
export function profileBarHtml(row: ProfileRow, esc: any, marker: any): string {
  const q = row.q;
  const p10 = axisPos(row, q[1]), p25 = axisPos(row, q[2]), p50 = axisPos(row, q[3]), p75 = axisPos(row, q[4]), p90 = axisPos(row, q[5]);
  const unit = row.unit === "%" || row.unit === "°" || row.unit === "°C" ? row.unit : ` ${row.unit}`;
  const mark = typeof marker === "number" && Number.isFinite(marker)
    ? `<span class="prof-mark" style="left:${axisPos(row, marker)}%" title="This basin: ${esc(fmt(marker))}${esc(unit)}"></span>` : "";
  return `<div class="prof-row"><div class="prof-label">${esc(row.label)} <span class="muted">median ${esc(fmt(q[3]))}${esc(unit)}</span></div>
    <div class="prof-track" title="${esc(`${fmt(q[0])}–${fmt(q[6])}${unit}; middle half ${fmt(q[2])}–${fmt(q[4])}`)}">
      <span class="prof-whisker" style="left:${p10}%;width:${Math.max(0.5, p90 - p10)}%"></span>
      <span class="prof-box" style="left:${p25}%;width:${Math.max(0.5, p75 - p25)}%"></span>
      <span class="prof-median" style="left:${p50}%"></span>${mark}
    </div>
    <div class="prof-ends"><span>${esc(fmt(q[0]))}</span><span>${esc(fmt(q[6]))}${esc(unit)}</span></div></div>`;
}

export function profileCsv(rows: ProfileRow[], label: string, basins: number): string {
  const lines = ["species,variable,unit,basins,min,p10,p25,median,p75,p90,max,record_weighted_median"];
  const cell = (s: any) => {
    const t = String(s);
    const q = String.fromCharCode(34);
    return t.includes(",") || t.includes(q) ? q + t.split(q).join(q + q) + q : t;
  };
  for (const r of rows) lines.push([label, r.label, r.unit, basins, ...r.q.map(fmt), fmt(r.weighted)].map(cell).join(","));
  return lines.join("\n") + "\n";
}
