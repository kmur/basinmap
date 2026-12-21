// 2026-12-20: twelve small bars on the basin card: the basin's year at a glance (the report keeps the full chart).
// The series follows the colouring: soil water for the soil-water colourings, temperature for temperature, else rainfall.
import { MONTH_SHORT } from "./climate.ts";

export type SparkSeries = "soil_water_pc" | "precip_mm" | "air_temp_c";

const SERIES: Record<SparkSeries, { label: string; unit: string; colour: string; mark: "min" | "max"; markWord: string; digits: number }> = {
  soil_water_pc: { label: "Soil water by month (modelled)", unit: "%", colour: "#a8865a", mark: "min", markWord: "driest", digits: 0 },
  precip_mm: { label: "Rainfall by month", unit: " mm", colour: "#60a5fa", mark: "min", markWord: "driest", digits: 0 },
  air_temp_c: { label: "Air temperature by month", unit: " °C", colour: "#f87171", mark: "max", markWord: "warmest", digits: 1 },
};

/** The series that goes with a colouring (falls back in sparkbarModel when a basin lacks it). */
export function sparkSeriesFor(metricId: string): SparkSeries {
  if (metricId === "env_soil_water_min_pc" || metricId === "env_soil_water_pc") return "soil_water_pc";
  if (metricId === "env_air_temp_c" || metricId === "month_air_temp") return "air_temp_c";
  return "precip_mm";
}

export interface SparkModel {
  series: SparkSeries;
  label: string;
  unit: string;
  colour: string;
  values: (number | null)[]; // 12, null for no data
  mark: number; // the month picked out: the driest (warmest for temperature), or the month the map shows
  markText: string; // "driest: Aug, 12%"
  digits: number;
}

function clean(v: any): number | null {
  const n = v === null || v === undefined || v === "" ? NaN : Number(v);
  return Number.isFinite(n) && n > -999 ? n : null;
}

/** The bars for one basin's monthly values, or null when it has none. `month` (0–11) marks the map's month instead. */
export function sparkbarModel(monthly: any, want: SparkSeries, month: number | null = null): SparkModel | null {
  const order: SparkSeries[] = [want, ...(["precip_mm", "air_temp_c", "soil_water_pc"] as SparkSeries[]).filter((s) => s !== want)];
  for (const series of order) {
    const raw = monthly && Array.isArray(monthly[series]) ? monthly[series] : [];
    if (raw.length !== 12) continue;
    const values = raw.map(clean);
    const known = values.map((v: number | null, i: number) => [v, i] as [number | null, number]).filter((x: [number | null, number]) => x[0] !== null) as [number, number][];
    if (known.length < 12) continue; // a gap would read as a dry month
    const s = SERIES[series];
    let mark: number;
    let word: string;
    if (month !== null && month >= 0 && month < 12) {
      mark = month;
      word = "shown";
    } else {
      mark = known.reduce((best, x) => ((s.mark === "min" ? x[0] < best[0] : x[0] > best[0]) ? x : best))[1];
      word = s.markWord;
    }
    const v = values[mark] as number;
    return { series, label: s.label, unit: s.unit, colour: s.colour, values, mark, digits: s.digits,
      markText: `${word}: ${MONTH_SHORT[mark]}, ${v.toFixed(s.digits)}${s.unit}` };
  }
  return null;
}

/** An inline SVG: twelve bars and month initials; each bar's title gives the month and value. */
export function sparkbarSvg(m: SparkModel, width = 180, height = 40): string {
  const vals = m.values.map((v) => v as number);
  const lo = Math.min(0, ...vals);
  const hi = Math.max(...vals);
  const span = hi - lo || 1;
  const gap = 2;
  const bw = (width - gap * 11) / 12;
  const ph = height - 11;
  const bars = vals.map((v, i) => {
    const h = Math.max(1.5, ((v - lo) / span) * ph);
    const x = i * (bw + gap);
    const marked = i === m.mark;
    return `<rect x="${x.toFixed(1)}" y="${(ph - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="1" fill="${m.colour}"${marked ? ' stroke="#0f172a" stroke-width="1.2"' : ' opacity="0.75"'}><title>${MONTH_SHORT[i]}: ${v.toFixed(m.digits)}${m.unit}</title></rect>`
      + `<text x="${(x + bw / 2).toFixed(1)}" y="${height - 1}" text-anchor="middle" font-size="8" fill="${marked ? "#0f172a" : "#64748b"}"${marked ? ' font-weight="700"' : ""}>${MONTH_SHORT[i].charAt(0)}</text>`;
  }).join("");
  return `<svg class="sparkbar" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${m.label}; ${m.markText}">${bars}</svg>`;
}

export function sparkbarHtml(monthly: any, want: SparkSeries, month: number | null = null): string {
  const m = sparkbarModel(monthly, want, month);
  if (!m) return "";
  return `<div class="spark-card"><div class="spark-head"><span>${m.label}</span><span class="spark-mark">${m.markText}</span></div>${sparkbarSvg(m)}</div>`;
}
