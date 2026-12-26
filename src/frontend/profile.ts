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
  "Conditions in the basins where it has been recorded (each basin counted once; bar: middle half, whiskers: the middle 8 in 10). Basin averages, not the water it lives in, and not limits of what it tolerates.";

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
    <div class="prof-ends"><span>lowest basin ${esc(fmt(q[0]))}${esc(unit)}</span><span>8 in 10 basins: ${esc(fmt(q[1]))} to ${esc(fmt(q[5]))}${esc(unit)}</span><span>highest basin ${esc(fmt(q[6]))}${esc(unit)}</span></div></div>`;
}

/** 2026-12-24: values that are names with a number (freshwater ecoregion, main rock type). A median or a range of them means
 *  nothing, so a species gets the share of its basins in each class, the commonest first. */
export interface ClassRow {
  key: string; // env key, e.g. ecoregion
  label: string;
  basins: number; // its basins with a known class
  shares: { id: number; name: string; n: number }[];
}

/** `rows`: the species' rows of species_basins.json (basin ID first); `doc`: basin-classes.json, [ecoregion, rock type]. */
export function classRows(rows: any[] | null | undefined, doc: any, defs: { key: string; label: string; at: number; name: (id: number) => string }[]): ClassRow[] {
  if (!Array.isArray(rows) || !doc || doc.schema !== "basinmap-basin-classes/1" || !doc.basins) return [];
  const ids = new Set(rows.map((r) => String(r[0])));
  const out: ClassRow[] = [];
  for (const d of defs) {
    const n = new Map<number, number>();
    for (const id of ids) {
      const c = Number((doc.basins[id] || [])[d.at]) || 0;
      if (c > 0 && d.name(c)) n.set(c, (n.get(c) || 0) + 1);
    }
    const shares = [...n].map(([id, k]) => ({ id, name: d.name(id), n: k })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
    if (shares.length) out.push({ key: d.key, label: d.label, basins: shares.reduce((a, x) => a + x.n, 0), shares });
  }
  return out;
}

export function sharePc(n: number, of: number): string {
  const p = of > 0 ? (n / of) * 100 : 0;
  return p > 0 && p < 1 ? "<1%" : `${Math.round(p)}%`;
}

/** The commonest classes as bars; the others in one line. */
export function classRowHtml(row: ClassRow, esc: any, limit = 5): string {
  const top = row.shares.slice(0, limit);
  const rest = row.shares.slice(limit);
  return `<div class="prof-row"><div class="prof-label">${esc(row.label)} <span class="muted">share of its ${esc(row.basins.toLocaleString("en-US"))} basin${row.basins === 1 ? "" : "s"}</span></div>
    <ul class="prof-shares">${top.map((x) => `<li><span class="ps-name">${esc(x.name)}</span><span class="ps-bar"><span style="width:${((x.n / row.basins) * 100).toFixed(1)}%"></span></span><span class="ps-pc">${esc(sharePc(x.n, row.basins))}</span></li>`).join("")}</ul>
    ${rest.length ? `<div class="muted prof-rest">${rest.length} more: ${esc(sharePc(rest.reduce((a, x) => a + x.n, 0), row.basins))}</div>` : ""}</div>`;
}

/** A number for a table: no thousands mark. */
const plain = (v: number): string => fmt(v).replace(/,/g, "");

export function profileCsv(rows: ProfileRow[], label: string, basins: number, classes: ClassRow[] = [], used = ""): string {
  const lines = ["species,variable,unit,basins,min,p10,p25,median,p75,p90,max,record_weighted_median,class,basins_in_class,basins_used"];
  const cell = (s: any) => {
    const t = String(s);
    const q = String.fromCharCode(34);
    return t.includes(",") || t.includes(q) ? q + t.split(q).join(q + q) + q : t;
  };
  for (const r of rows) lines.push([label, r.label, r.unit, basins, ...r.q.map(plain), plain(r.weighted), "", "", used].map(cell).join(","));
  for (const c of classes) for (const x of c.shares) lines.push([label, c.label, "", c.basins, "", "", "", "", "", "", "", "", x.name, x.n, used].map(cell).join(","));
  return lines.join("\n") + "\n";
}
