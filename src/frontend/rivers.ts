// 2026-12-18: river lines, a shared reference layer (HydroRIVERS roadmap step 3; ops/github-workflows/build-rivers.yml).
// RiverATLAS v1.0 (Linke et al. 2019, CC BY 4.0): every HydroRIVERS reach (Lehner & Grill 2013) with a few
// HydroATLAS values. Tile properties (rounded by data-pipeline/rivers_trial.py): DIS_AV_CMS mean flow 1971-2000
// (m³/s), ORD_STRA Strahler order, DIST_DN_KM km to the sea or inland sink, UPLAND_SKM upstream area (km²),
// sgr_dk_rav stream gradient (dm/km), dor_pc_pva degree of regulation (tenths of a percent), tmp_dc_cmn/cmx/cyr
// catchment air temperature, coldest month, warmest month, year (°C, already converted from tenths).
// 2026-12-18: US reaches along a USGS Geospatial Fabric reach also carry the USGS modelled water temperature range
// (data-pipeline/streamtemp_rivers.py): wt_min (coldest month's mean daily minimum, °C), wt_max (warmest month's mean
// daily maximum, °C), 1991-2021 (Diaz and Oliver 2025, CC0), and wt_cls (r reservoir, g groundwater, a atmospheric,
// t thermoelectric, o other).
// Pure functions, unit-tested in tests/rivers.test.mts. Labels stay factual: modelled flow and catchment values.

// 2026-12-21: names HydroRIVERS, the reaches drawn (a host's users know the layer by that name)
export const RIVERS_ATTRIBUTION = "Rivers: HydroRIVERS reaches via RiverATLAS v1.0 (Linke et al. 2019, CC BY 4.0), from HydroSHEDS (Lehner & Grill 2013; © World Wildlife Fund, Inc. 2006-2022)";
/** 2026-12-21: credit for the river colours by modelled water temperature, in exported pictures. */
export const RIVER_TEMP_CREDIT = "River water temperature: USGS model, 1991-2021 (Diaz and Oliver 2025, CC0)";
/** HydroSHEDS licence, Exhibit B wording (start), for the credits. */
export const HYDROSHEDS_STATEMENT = "This product incorporates data from the HydroSHEDS version 1 database which is © World Wildlife Fund, Inc. (2006-2022) and has been used herein under license.";

/** The rivers file named in releases/datasets.json shared.rivers, when it is a plain releases/rivers/*.pmtiles path. */
export function riversTilesPath(shared: any): string {
  const t = shared && typeof shared.tiles === "string" ? shared.tiles : "";
  return /^\/releases\/rivers\/[a-z0-9_.-]+\.pmtiles$/.test(t) ? t : "";
}

export const RIVER_BLUE = "#1d4ed8";
/** 2026-12-18: line colour by modelled warmest-month water temperature where the USGS model covers the reach, grey elsewhere.
 *  Re-centred the same day (owner: "mostly looks red"): across the 57,810 USGS reaches the warmest month's mean daily
 *  maximum has median 23.9 °C, quartiles 21.1 and 26.3, so the scale turns at fish-relevant thresholds: blues below
 *  20 °C (cold water: trout and salmon), teal to yellow 20-25 °C (cool), orange to red above 25 °C (warm). */
export const RIVER_TEMP_COLOR: any = ["case", ["has", "wt_max"],
  ["interpolate", ["linear"], ["get", "wt_max"], 12, "#1e3a8a", 16, "#2563eb", 19.9, "#60a5fa", 20, "#14b8a6", 22.5, "#a3e635", 25, "#facc15", 25.1, "#fb923c", 27.5, "#ea580c", 30, "#b91c1c"],
  "#94a3b8"];
/** The colour bands of RIVER_TEMP_COLOR, for the toggle's key. */
export const RIVER_TEMP_BANDS = [
  { label: "below 20 °C: cold water (trout, salmon)", color: "#2563eb" },
  { label: "20–25 °C: cool", color: "#a3e635" },
  { label: "above 25 °C: warm", color: "#ea580c" },
];

/** Line width by mean flow, wider as you zoom in. */
export const RIVER_WIDTH: any = ["interpolate", ["linear"], ["zoom"],
  2, ["interpolate", ["linear"], ["coalesce", ["get", "DIS_AV_CMS"], 0], 100, 0.4, 1000, 0.9, 10000, 1.8, 100000, 3],
  6, ["interpolate", ["linear"], ["coalesce", ["get", "DIS_AV_CMS"], 0], 1, 0.4, 10, 0.7, 100, 1.2, 1000, 2.2, 10000, 3.5],
  10, ["interpolate", ["linear"], ["coalesce", ["get", "DIS_AV_CMS"], 0], 0.1, 0.6, 1, 1, 10, 1.6, 100, 2.6, 1000, 4, 10000, 6]];

function num(v: any): number | null {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
}

function flowText(q: number): string {
  if (q >= 100) return `${Math.round(q).toLocaleString("en-US")} m³/s`;
  if (q >= 1) return `${q.toFixed(q >= 10 ? 0 : 1)} m³/s`;
  return `${Math.round(q * 1000).toLocaleString("en-US")} L/s`;
}

/** Popup for one reach; missing or no-data values (HydroATLAS uses large negative numbers) are left out. */
export function riverPopupHtml(p: Record<string, any>, esc: (s: string) => string): string {
  const rows: string[] = [];
  const q = num(p.DIS_AV_CMS);
  if (q !== null && q >= 0) rows.push(`Mean flow about ${flowText(q)} (modelled, 1971–2000)`);
  const ord = num(p.ORD_STRA);
  if (ord !== null && ord > 0) rows.push(`Stream order ${ord} (Strahler; 1 = headwater stream)`);
  const up = num(p.UPLAND_SKM);
  if (up !== null && up >= 0) rows.push(`Upstream area ${Math.round(up).toLocaleString("en-US")} km²`);
  const dn = num(p.DIST_DN_KM);
  if (dn !== null && dn >= 0) rows.push(`${Math.round(dn).toLocaleString("en-US")} km to the sea or an inland sink`);
  const g = num(p.sgr_dk_rav);
  if (g !== null && g >= 0) rows.push(`Stream gradient ${(g / 10).toFixed(g >= 100 ? 0 : 1)} m per km`);
  const dor = num(p.dor_pc_pva);
  if (dor !== null && dor >= 0) rows.push(dor === 0 ? "No flow regulated by dams upstream" : `Dams upstream can hold ${(dor / 10).toFixed(dor >= 100 ? 0 : 1)}% of a year's flow`);
  const t = [num(p.tmp_dc_cmn), num(p.tmp_dc_cmx), num(p.tmp_dc_cyr)].map((v) => (v !== null && v > -100 ? v : null));
  if (t[0] !== null && t[1] !== null) rows.push(`Catchment air temperature: coldest month ${t[0].toFixed(1)} °C, warmest ${t[1].toFixed(1)} °C${t[2] !== null ? `, year ${t[2].toFixed(1)} °C` : ""} (air, not water)`);
  else if (t[2] !== null) rows.push(`Catchment air temperature: year ${t[2].toFixed(1)} °C (air, not water)`);
  // 2026-12-18: USGS modelled water temperature (US rivers only)
  const wmin = num(p.wt_min), wmax = num(p.wt_max);
  let source = "RiverATLAS v1.0 (HydroSHEDS)";
  if (wmax !== null) {
    rows.push(`Water temperature, modelled: warmest month about ${wmax.toFixed(1)} °C (mean daily maximum)${wmin !== null ? `, coldest month about ${wmin.toFixed(1)} °C (mean daily minimum)` : ""}, 1991–2021, within about 2 °C`);
    const cls = String(p.wt_cls || "");
    if (cls === "r") rows.push("Reservoir-influenced reach: the model is less reliable here");
    else if (cls === "g") rows.push("Groundwater-fed reach: the model is less reliable here");
    else if (cls === "t") rows.push("Reach with power-plant cooling water: the model is less reliable here");
    source += "; water temperature: USGS model (Diaz and Oliver 2025)";
  }
  return `<strong>River reach</strong><br><span class="muted-note">${rows.map(esc).join("<br>")}${rows.length ? "<br>" : ""}${esc(source)}</span>`;
}
