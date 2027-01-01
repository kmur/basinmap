// 2026-12-11: what a map's release leaves out, from the build counts in its manifest, for the
// Provenance card. Read-only and plain: every number comes from release_manifest.json "counts".

export interface LeftOutRow {
  key: string;
  label: string;
  count: number;
  note: string;
}

function num(v: any): number {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
}

export function fmt(n: number): string {
  return Math.round(n).toLocaleString("en-US");
}

/** Rows for the counts a release has (older releases have fewer); empty when there is nothing to say. */
export function leftOutRows(counts: any): LeftOutRow[] {
  const c = counts || {};
  const rows: LeftOutRow[] = [];
  const km = Number(c.offshore_max_km) > 0 ? Number(c.offshore_max_km) : 1;
  if (num(c.dropped_offshore)) {
    rows.push({ key: "offshore", label: `At sea, more than ${km} km from the shore`, count: num(c.dropped_offshore),
      note: "Open-sea records are left out. Records in bays, lagoons and estuaries within this distance stay." });
  }
  if (num(c.excluded_fossil)) {
    rows.push({ key: "fossil", label: "Fossils (paleontology collections)", count: num(c.excluded_fossil),
      note: "Fossil records can match living species' names but are not evidence the species lives there today." });
  }
  if (num(c.invalid_coordinates)) {
    rows.push({ key: "coords", label: "Without usable coordinates", count: num(c.invalid_coordinates), note: "" });
  }
  const kept = num(c.unassigned_kept);
  const outside = num(c.unassigned_occurrences);
  if (outside) {
    rows.push({ key: "outside", label: kept ? "Shown as dots, but outside every basin" : "Outside every basin (left out)",
      count: outside, note: kept ? "On the map, but not counted in any basin's totals." : "" });
  }
  return rows;
}

/** Top species among the records left out at sea, as [name, count]. */
export function leftOutSpecies(counts: any, limit: number): any[] {
  const list = (counts && counts.dropped_offshore_species) || [];
  return Array.isArray(list) ? list.filter((r: any) => Array.isArray(r) && r.length >= 2 && num(r[1])).slice(0, limit) : [];
}

/** A collapsed details block for the Provenance card, or "" when the release has no such counts. */
export function leftOutHtml(counts: any, esc: any): string {
  const rows = leftOutRows(counts);
  const c = counts || {};
  const islands = num(c.island_records);
  if (!rows.length && !islands && !c.record_rules) return "";
  const total = num(c.download_rows);
  const left = rows.filter((r) => r.key !== "outside").reduce((s, r) => s + r.count, 0);
  const head = total && left
    ? `What this map leaves out: ${fmt(left)} of ${fmt(total)} downloaded records (${(100 * left / total).toFixed(1)}%)`
    : "What this map leaves out";
  const items = rows.map((r) =>
    `<li><strong>${esc(fmt(r.count))}</strong> ${esc(r.label)}${r.note ? `<br/><span class="muted-note">${esc(r.note)}</span>` : ""}</li>`);
  const top = leftOutSpecies(c, 5);
  const topHtml = top.length
    ? `<p class="muted-note">Most often left out at sea: ${top.map((r: any) => `<em>${esc(String(r[0]))}</em> ${esc(fmt(num(r[1])))}`).join(", ")}.</p>`
    : "";
  const islandHtml = islands
    ? `<p class="muted-note">Included: ${esc(fmt(islands))} records on islands that HydroBASINS does not cover are counted in ${esc(fmt(num(c.island_basins)))} island basins drawn from the coastline.</p>`
    : "";
  // 2027-01-01: rules written down in the map's definition (data-pipeline/datasets.py)
  const r = c.record_rules || {}, sets: any[] = r.leave_out_datasets || [], bare: any[] = r.no_points || [];
  const rules = [
    ...sets.map((x) => `<li><strong>${esc(fmt(num(x.records)))}</strong> records of <a href="https://www.gbif.org/dataset/${esc(x.key)}" target="_blank" rel="noopener noreferrer">${esc(x.title)}</a>, not downloaded.<br/><span class="muted-note">${esc(x.reason)}</span></li>`),
    ...bare.map((x) => `<li><em>${esc(x.name)}</em> has no dots.<br/><span class="muted-note">${esc(x.reason)}</span></li>`),
    ...(num(c.vague_l08) ? [`<li><strong>${esc(fmt(num(c.vague_l08)))}</strong> records with a stated error above ${esc(String(r.max_uncertainty_km?.["8"] || 10))} km are on the map, but not counted in the smallest basins.</li>`] : []),
    ...(num(c.blurred_records) ? [`<li><strong>${esc(fmt(num(c.blurred_records)))}</strong> records of poached or very rare animals stand on a grid of 0.1 degree (about 11 km), without place name, collector or link to the record. The originals are public on GBIF.</li>`] : [])];
  const rulesHtml = rules.length ? `<p class="muted-note">Rules of this map:</p><ul>${rules.join("")}</ul>` : "";
  return `<details class="left-out" id="left-out"><summary>${esc(head)}</summary><ul>${items.join("")}</ul>${topHtml}${islandHtml}${rulesHtml}</details>`;
}
