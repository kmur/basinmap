// Stage 17 part 3: exports of the user's own localities. A CSV with each point's basin at every
// level and the primary level's BasinATLAS values, a project file to save and reopen the list,
// and a printable list. Pure (no DOM); unit-tested in tests/locexport.test.mts.

export const PROJECT_SCHEMA = "basinmap-localities/1";

/** Annual BasinATLAS values carried by the basin tiles (already in display units). */
export const ENV_COLUMNS: string[][] = [
  ["env_air_temp_c", "air_temp_c", "Air temperature, annual mean (°C)"],
  ["env_precip_mm", "precip_mm", "Precipitation, annual (mm)"],
  ["env_elevation_m", "elevation_m", "Elevation, mean (m)"],
  ["env_slope_deg", "slope_deg", "Terrain slope, mean (degrees)"],
  ["env_aridity_index", "aridity_index", "Aridity index (P/PET)"],
  ["env_forest_pc", "forest_pc", "Forest cover (%)"],
  ["env_lake_pc", "lake_pc", "Lake area (limnicity, %)"],
  ["env_inundation_pc", "inundation_pc", "Floodplain inundation, long-term maximum (%)"],
  ["env_karst_pc", "karst_pc", "Exposed carbonate rock (%)"],
  ["env_protected_pc", "protected_pc", "Protected area (%)"],
  ["env_human_footprint", "human_footprint", "Human footprint (0-50)"],
];

export interface LocExportTable {
  header: string[];
  rows: any[][];
}

function levelKeyOf(l: any): string {
  return String(l.key || String(l.level).padStart(2, "0"));
}

/**
 * One row per accepted point. `near` (optional) gives the nearest primary-level basin of points outside
 * every polygon: a hint in its own columns, never an assignment. `assign` maps a row number to {levelKey: basin properties or null};
 * `groups` gives the key numbers; `matches` the name matches by cleaned name; `clean` cleans a name.
 */
export function localitiesTable(rows: any[], groups: any[], matches: any, assign: any, levels: any[], clean: any, near?: any): LocExportTable {
  const lv = [...(levels || [])].sort((a, b) => a.level - b.level);
  const primary = lv.find((l) => l.primary) || lv[0] || null;
  const pk = primary ? levelKeyOf(primary) : "";
  const numOf: any = {};
  for (const g of groups || []) for (const n of g.rows) numOf[n] = g.num;
  const envCols = ENV_COLUMNS.filter(([prop]) => rows.some((r) => {
    const b = pk && assign[r.n] ? assign[r.n][pk] : null;
    return b && b[prop] !== undefined && b[prop] !== null && b[prop] !== "";
  }));
  const header = ["row", "key_number", "species_as_written", "matched_name", "name_match", "decimalLatitude", "decimalLongitude",
    "locality", "date", "id", "notes", "checks"];
  // 2026-12-12: uncertainty, source and method, for lists that have them (e.g. points from a published map)
  const extra = rows.some((r) => (r.uncertainty !== null && r.uncertainty !== undefined) || r.reference || r.georef);
  if (extra) header.push("coordinateUncertaintyInMeters", "associatedReferences", "georeferenceProtocol");
  for (const l of lv) {
    const p = `l${levelKeyOf(l)}_`;
    header.push(p + "hybas_id", p + "basin_name", p + "pfaf_id");
  }
  if (primary) {
    header.push(`l${pk}_nearest_hybas_id`, `l${pk}_nearest_km`);
    header.push(`l${pk}_sub_area_km2`, `l${pk}_up_area_km2`);
    for (const c of envCols) header.push(`l${pk}_${c[1]}`);
  }
  const out: any[][] = [];
  for (const r of rows) {
    const name = clean(r.species);
    const m = name ? matches[name] : null;
    const checks = (r.problems || []).concat(r.swapped ? ["latitude and longitude swapped by hand"] : [],
      r.placed ? [`place from the GBIF locality “${r.placed.text}”${r.placed.gbifID ? ` (GBIF record ${r.placed.gbifID})` : ""}, chosen by hand; approximate`] : r.edited ? ["coordinates edited by hand"] : []);
    const row: any[] = [r.n, numOf[r.n] || "", r.species, m && m.label ? m.label : "", m ? m.status : (name ? "" : "blank"),
      r.lat, r.lon, r.locality, r.date, r.id, r.notes, checks.join("; ")];
    if (extra) row.push(r.uncertainty ?? "", r.reference || "", r.georef || "");
    const a = assign[r.n] || {};
    for (const l of lv) {
      const b = a[levelKeyOf(l)];
      row.push(b ? b.hybas_id : (b === null ? "outside" : ""), b ? b.basin_name || "" : "", b ? b.pfaf_id || "" : "");
    }
    if (primary) {
      const b = a[pk];
      const nb = !b && near ? near[r.n] : null;
      row.push(nb ? nb.props.hybas_id : "", nb ? Math.round(nb.km * 100) / 100 : "");
      row.push(b ? b.sub_area_km2 ?? "" : "", b ? b.up_area_km2 ?? "" : "");
      for (const c of envCols) row.push(b && b[c[0]] !== undefined && b[c[0]] !== null ? b[c[0]] : "");
    }
    out.push(row);
  }
  return { header, rows: out };
}

function csvCell(v: any): string {
  const s = v === null || v === undefined ? "" : String(v);
  const Q = String.fromCharCode(34);
  return /[,\n\r]/.test(s) || s.indexOf(Q) >= 0 ? Q + s.split(Q).join(Q + Q) + Q : s;
}

export function tableCsv(t: LocExportTable): string {
  return [t.header, ...t.rows].map((r) => r.map(csvCell).join(",")).join("\n") + "\n";
}

// --- Project file -----------------------------------------------------------------------------

export interface LocProject {
  text: string;
  mapping: any;
  fixes: any;
  excluded: number[];
  size: string;
  showOnMap: boolean;
  dataset: string;
  saved: string;
}

export function projectJson(p: LocProject): string {
  return JSON.stringify({ schema: PROJECT_SCHEMA, ...p, app: "basinmap.org", about: "Your localities, saved in your browser. Open it again with Your localities > Open file." }, null, 1) + "\n";
}

const FIELD_NAMES = ["lat", "lon", "coords", "species", "locality", "date", "id", "notes", "uncertainty", "reference", "georef"];

/** A saved project, checked field by field; null when the text is not one. */
export function parseProject(text: string): LocProject | null {
  let d: any = null;
  try { d = JSON.parse(String(text || "")); } catch (e) { return null; }
  if (!d || d.schema !== PROJECT_SCHEMA || typeof d.text !== "string") return null;
  const mapping: any = {};
  for (const f of FIELD_NAMES) {
    const v = d.mapping ? Number(d.mapping[f]) : -1;
    mapping[f] = Number.isInteger(v) && v >= -1 && v < 500 ? v : -1;
  }
  const fixes: any = {};
  for (const k of Object.keys(d.fixes || {})) {
    const f = d.fixes[k];
    if (!/^\d+$/.test(k) || !f) continue;
    fixes[k] = { lat: String(f.lat ?? ""), lon: String(f.lon ?? ""), edited: Boolean(f.edited), swapped: Boolean(f.swapped) };
    if (f.placed && typeof f.placed === "object") {
      fixes[k].placed = { text: String(f.placed.text ?? "").slice(0, 160), gbifID: Number(f.placed.gbifID) || 0, country: String(f.placed.country ?? "").slice(0, 2) };
    }
  }
  return {
    text: d.text.slice(0, 20 * 1024 * 1024),
    mapping: d.mapping ? mapping : null,
    fixes,
    excluded: (Array.isArray(d.excluded) ? d.excluded : []).map(Number).filter((n: number) => Number.isInteger(n) && n > 0),
    size: ["s", "m", "l"].indexOf(d.size) >= 0 ? d.size : "m",
    showOnMap: d.showOnMap !== false,
    dataset: typeof d.dataset === "string" ? d.dataset.slice(0, 60) : "",
    saved: typeof d.saved === "string" ? d.saved.slice(0, 40) : "",
  };
}

// --- Printable list -----------------------------------------------------------------------------

export function escHtml(v: any): string {
  return String(v === null || v === undefined ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .split(String.fromCharCode(34)).join("&quot;");
}

export interface PrintableList {
  title: string;
  mapTitle: string; // the map (dataset) the basins and names come from
  version: string;
  generated: string; // ISO date
  mapImage: string; // data URL, or "" when the map could not be captured
  groups: any[];
  matches: any;
  table: LocExportTable;
  primaryKey: string; // "06"
  levelLabel: string; // "level 6"
  summary: string;
  sources: string[];
}

const MATCH_WORDS: any = {
  exact: "in this map", synonym: "synonym in this map", common: "common name in this map", spelling: "possible spelling",
  genus: "genus only", none: "not in this map", nolist: "", blank: "",
};

/** A self-contained page to print or save: map, species key and the table. */
export function printableHtml(p: PrintableList): string {
  const col = (name: string) => p.table.header.indexOf(name);
  const basinCol = p.table.header.indexOf(`l${p.primaryKey}_hybas_id`);
  const nameCol = basinCol >= 0 ? basinCol + 1 : -1;
  const envPick = ["air_temp_c", "precip_mm", "elevation_m"].map((k) => p.table.header.findIndex((h) => h.endsWith("_" + k)));
  const envHead = ["°C", "mm/yr", "m"];
  const key = p.groups.map((g: any) => {
    const m = g.name ? p.matches[g.name] : null;
    const note = m ? MATCH_WORDS[m.status] || "" : "";
    return `<li><span class="n" style="background:${escHtml(g.color)}">${g.num}</span> ${g.name ? `<em>${escHtml(g.name)}</em>` : "no species name"} <span class="m">${g.rows.length} point${g.rows.length === 1 ? "" : "s"}${note ? " · " + escHtml(note) : ""}${m && m.status === "spelling" ? ": " + escHtml(m.label) + "?" : ""}</span></li>`;
  }).join("");
  const body = p.table.rows.map((r) => `<tr><td>${escHtml(r[col("row")])}</td><td>${escHtml(r[col("key_number")])}</td><td><em>${escHtml(r[col("species_as_written")])}</em></td>
    <td>${escHtml(r[col("decimalLatitude")])}, ${escHtml(r[col("decimalLongitude")])}</td><td>${escHtml(r[col("locality")])}</td><td>${escHtml(r[col("date")])}</td>
    <td>${basinCol >= 0 ? `${escHtml(r[nameCol])}<br><small>${escHtml(r[basinCol])}</small>` : ""}</td>
    ${envPick.map((i) => `<td class="num">${i >= 0 ? escHtml(r[i]) : ""}</td>`).join("")}<td><small>${escHtml(r[col("checks")])}</small></td></tr>`).join("");
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${escHtml(p.title)}</title>
<style>
body{font-family:system-ui,-apple-system,"Segoe UI",sans-serif;color:#13222e;margin:1.5rem auto;max-width:1100px;padding:0 1rem;font-size:13px}
h1{font-size:1.4rem;margin:0 0 .2rem}h2{font-size:1rem;margin:1.2rem 0 .4rem}.sub{color:#4b6173;margin:0 0 .8rem}
img{max-width:100%;border:1px solid #d3dfe8}.key{list-style:none;padding:0;columns:2;margin:0}.key li{margin:.15rem 0;break-inside:avoid}
.n{display:inline-block;min-width:1.3em;text-align:center;border-radius:50%;color:#fff;font-weight:700;font-size:11px;border:2px solid #111827}
.m{color:#4b6173;font-size:12px}table{border-collapse:collapse;width:100%;font-size:12px}th,td{border-bottom:1px solid #d3dfe8;padding:.25rem .35rem;text-align:left;vertical-align:top}
th{background:#f2f6f9}.num{text-align:right}small{color:#4b6173}.tools{margin:.6rem 0}.notes{color:#4b6173;font-size:12px}
@media print{.tools{display:none}body{margin:0}}
</style></head><body>
<h1>${escHtml(p.title)}</h1>
<p class="sub">Basins and names from ${escHtml(p.mapTitle)} (release ${escHtml(p.version)}) · ${escHtml(p.generated.slice(0, 10))} · ${escHtml(p.summary)}</p>
<div class="tools"><button id="pl-print" type="button">Print or save as PDF</button></div>
${p.mapImage ? `<img src="${escHtml(p.mapImage)}" alt="Map of the points, numbered by species">` : ""}
<h2>Species</h2><ul class="key">${key}</ul>
<h2>Points</h2>
<table><thead><tr><th>Row</th><th>No.</th><th>Species as written</th><th>Latitude, longitude</th><th>Locality</th><th>Date</th><th>Basin (${escHtml(p.levelLabel)})</th>${envHead.map((h) => `<th class="num">${h}</th>`).join("")}<th>Checks</th></tr></thead>
<tbody>${body}</tbody></table>
<h2>Notes and sources</h2>
<p class="notes">These points are your own list: they were checked and assigned to basins in your browser and are not GBIF records. Basin values (temperature, rainfall, elevation) describe the whole sub-basin, not the exact place. A name match is a suggestion against this map's species list, not an identification.</p>
<ul class="notes">${p.sources.map((s) => `<li>${escHtml(s)}</li>`).join("")}</ul>
</body></html>`;
}
