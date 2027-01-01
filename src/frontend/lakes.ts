// 2026-12-18: lake outlines, a shared reference layer (HydroLAKES roadmap step 2; ops/github-workflows/build-lakes.yml).
// HydroLAKES v1.0 (Messager et al. 2016) via LakeATLAS v1.0 (Lehner et al. 2022), CC BY 4.0: every lake and reservoir
// of 10 ha or more. Tile properties (rounded by data-pipeline/rivers_trial.py): Lake_name, Lake_type (1 lake,
// 2 reservoir, 3 lake with a regulating structure), Lake_area (km²), Depth_avg (m, modelled for most lakes),
// Vol_total (million m³), Res_time (days), Dis_avg (m³/s, mean outflow), Elevation (m).
// Pure functions, unit-tested in tests/lakes.test.mts. Labels stay factual.

export const LAKES_ATTRIBUTION = "Lakes: HydroLAKES (Messager et al. 2016) via LakeATLAS v1.0 (Lehner et al. 2022), CC BY 4.0";

/** The lakes file named in releases/datasets.json shared.lakes, when it is a plain releases/lakes/*.pmtiles path. */
export function lakesTilesPath(shared: any): string {
  const t = shared && typeof shared.tiles === "string" ? shared.tiles : "";
  return /^\/releases\/lakes\/[a-z0-9_.-]+\.pmtiles$/.test(t) ? t : "";
}

function num(v: any): number | null {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
}

function fmt(n: number): string {
  if (n >= 100) return Math.round(n).toLocaleString("en-US");
  if (n >= 10) return n.toFixed(0);
  return n.toFixed(n >= 1 ? 1 : 2);
}

const LAKE_TYPE: Record<number, string> = { 1: "Lake", 2: "Reservoir", 3: "Lake with a dam or weir regulating it" };

function residence(days: number): string {
  if (days >= 365 * 2) return `${fmt(days / 365)} years`;
  if (days >= 60) return `${fmt(days / 30.4)} months`;
  return `${fmt(days)} days`;
}

/** Popup for one lake; missing or no-data values (HydroLAKES uses -1 or -9999) are left out. */
export function lakePopupHtml(p: Record<string, any>, esc: (s: string) => string, known = "", link = ""): string {
  const name = known || (typeof p.Lake_name === "string" && p.Lake_name.trim() ? p.Lake_name.trim() : "");
  const type = LAKE_TYPE[num(p.Lake_type) ?? 0] || "Lake";
  const rows: string[] = [];
  const area = num(p.Lake_area);
  if (area !== null && area > 0) rows.push(`Area ${fmt(area)} km²`);
  const depth = num(p.Depth_avg);
  if (depth !== null && depth > 0) rows.push(`Mean depth about ${fmt(depth)} m`);
  const vol = num(p.Vol_total);
  if (vol !== null && vol > 0) rows.push(vol >= 1000 ? `Volume about ${fmt(vol / 1000)} km³` : `Volume about ${fmt(vol)} million m³`);
  const res = num(p.Res_time);
  if (res !== null && res > 0) rows.push(`Water stays about ${residence(res)} on average (residence time)`);
  const q = num(p.Dis_avg);
  if (q !== null && q > 0) rows.push(`Mean outflow about ${q >= 1 ? `${fmt(q)} m³/s` : `${Math.round(q * 1000)} L/s`} (modeled)`);
  const el = num(p.Elevation);
  if (el !== null && el > -500) rows.push(`Surface at ${Math.round(el).toLocaleString("en-US")} m above sea level`);
  const titleHtml = name ? `<strong>${esc(name)}</strong> <span class="muted-note">(${esc(type.toLowerCase())})</span>` : `<strong>${esc(type)}</strong>`;
  return `${titleHtml}${link || "<br>"}<span class="muted-note">${rows.map(esc).join("<br>")}${rows.length ? "<br>" : ""}${esc("HydroLAKES (Messager et al. 2016); depth and volume modeled for most lakes")}</span>`;
}
