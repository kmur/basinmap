// Stage 14 part 3: new-record alerts (species newly recorded in a basin since the previous release).
// Pure helpers (unit-tested in tests/alertsview.test.mts); the files are built by data-pipeline/alerts.py.

export const ALERTS_ABOUT =
  "New means GBIF now has a record of this species in this basin and the previous release had none: a new arrival, an old record newly published (check the first year), or a corrected name or place.";

/** One-line summary from the manifest's `layers.alerts`, or "" when there is nothing to say. */
export function alertsSummary(layer: any): string {
  if (!layer) return "";
  if (layer.baseline) return "This release is the starting point for new-record alerts; the next release will list what changed.";
  const n = Number(layer.alerts || 0);
  const since = layer.previous_version ? ` since ${layer.previous_version}` : "";
  if (!n) return `No species newly recorded in any basin${since}.`;
  const intro = Number(layer.possible_introductions || 0);
  const basins = Number(layer.basins || 0);
  return `${n.toLocaleString("en-US")} species–basin record${n === 1 ? "" : "s"} new${since}, in ${basins.toLocaleString("en-US")} basin${basins === 1 ? "" : "s"}` +
    (intro ? `; ${intro.toLocaleString("en-US")} possible introduction${intro === 1 ? "" : "s"} (stated introduced or GRIIS-listed)` : "") + ".";
}

/** Alerts filtered by kind: "all", "intro" (stated introduced or GRIIS-listed) or "dataset" (first record in the dataset). */
export function filterAlerts(alerts: any[], kind: string, query: string): any[] {
  const q = String(query || "").trim().toLowerCase();
  return (alerts || []).filter((a) => {
    if (kind === "intro" && !(Number(a.stated_introduced_records) > 0 || (a.griis_countries || []).length)) return false;
    if (kind === "dataset" && !a.new_to_dataset) return false;
    if (q && !`${a.scientific_name} ${a.family} ${a.basin_name}`.toLowerCase().includes(q)) return false;
    return true;
  });
}

/** Same-site link: keep the alert's query string but use this page's address. */
export function localLink(link: string, origin: string): string {
  const i = String(link || "").indexOf("?");
  return i >= 0 ? `${origin.replace(/\/$/, "")}/${link.slice(i)}` : origin;
}

export function alertRowHtml(a: any, esc: any, origin: string): string {
  const years = a.first_year ? (a.first_year === a.last_year ? String(a.first_year) : `${a.first_year}–${a.last_year}`) : "undated";
  const flags: string[] = [];
  if (Number(a.stated_introduced_records) > 0) flags.push(`<span class="est-badge est-introduced">Introduced (stated)</span>`);
  if ((a.griis_countries || []).length) flags.push(`<span class="est-badge est-griis">GRIIS: ${esc((a.griis_countries || []).join(", "))}</span>`);
  if (a.new_to_dataset) flags.push(`<span class="est-badge est-uncertain">New to dataset</span>`);
  return `<li><a href="${esc(localLink(a.link, origin))}"><em>${esc(a.scientific_name)}</em></a> ${flags.join(" ")}
    <div class="muted-note">${esc(a.basin_name || `Basin ${a.hybas_id}`)} · ${esc(a.records)} record${Number(a.records) === 1 ? "" : "s"} · ${esc(years)}</div></li>`;
}
