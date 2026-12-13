// 2026-12-12: watch-list species recorded upstream of a basin but not in it. From two files the map
// already uses, each fetched once: the river network (network_lNN.json) and species_basins.json at the
// same level. No per-basin requests, however large the catchment.
// Wording stays neutral ("watch-list species", not "invasive"): carp and snakeheads are native in parts of
// their range. A species is tagged only when publishers stated records upstream as introduced.
// Distance is in basins (hops along the network) and, where the network gives it, river km.

export interface UpstreamHit {
  key: string;
  hops: number;              // basins upstream of this one, to the nearest basin with records
  nearest: string;           // that basin
  km: number | null;         // river distance to it (difference of distance to the outlet), if known
  basins: number;            // upstream basins with records
  records: number;
  introducedRecords: number; // records stated as introduced in those basins
  ids: string[];             // those basins, nearest first
}

export const NEAR_HOPS = 10;

/**
 * depth: traceUp() of this basin (id -> basins upstream, this basin = 0).
 * species: species_basins.json "species" ({key: [[hybas_id, first_year, records, introduced], ...]}).
 * distMain: optional id -> km to the outlet, for river distances.
 */
export function upstreamNotHere(depth: Map<string, number>, species: any, here: string,
                                distMain?: (id: string) => number | null): UpstreamHit[] {
  const out: UpstreamHit[] = [];
  if (!species || typeof species !== "object") return out;
  const hereId = String(here);
  for (const key of Object.keys(species)) {
    const rows = Array.isArray(species[key]) ? species[key] : [];
    let inHere = false;
    const up: [string, number, number, number][] = [];
    for (const r of rows) {
      if (!Array.isArray(r)) continue;
      const id = String(r[0]);
      if (id === hereId) { inHere = true; break; }
      const d = depth.get(id);
      if (d !== undefined && d > 0) up.push([id, d, Number(r[2]) || 0, Number(r[3]) || 0]);
    }
    if (inHere || !up.length) continue;
    up.sort((a, b) => a[1] - b[1] || b[2] - a[2] || (a[0] < b[0] ? -1 : 1));
    const nearest = up[0][0];
    let km: number | null = null;
    if (distMain) {
      const a = distMain(nearest);
      const b = distMain(hereId);
      if (a !== null && b !== null && Number.isFinite(a) && Number.isFinite(b) && a > b) km = Math.round(a - b);
    }
    out.push({
      key, hops: up[0][1], nearest, km, basins: up.length,
      records: up.reduce((s, u) => s + u[2], 0), introducedRecords: up.reduce((s, u) => s + u[3], 0),
      ids: up.map((u) => u[0]),
    });
  }
  out.sort((a, b) => a.hops - b.hops || b.records - a.records || (a.key < b.key ? -1 : 1));
  return out;
}

export function distanceText(h: UpstreamHit): string {
  const basins = h.hops === 1 ? "the next basin upstream" : `${h.hops} basins upstream`;
  return h.km ? `${basins} (about ${h.km.toLocaleString("en-US")} km by river)` : basins;
}

/** The callout: species within NEAR_HOPS listed (nearest first), the farther ones counted. */
export function upstreamCalloutHtml(hits: UpstreamHit[], nameOf: (key: string) => string, esc: (s: any) => string,
                                    maxList = 8, nearHops = NEAR_HOPS): string {
  if (!hits.length) return `<p class="muted-note">No watch-list species are recorded upstream of this basin without also being recorded here.</p>`;
  const near = hits.filter((h) => h.hops <= nearHops);
  const far = hits.length - near.length;
  const items = near.slice(0, maxList).map((h) => `<li>
      <button type="button" class="link-btn" data-upsp="${esc(h.key)}" title="Show the upstream basins with records of it"><em>${esc(nameOf(h.key))}</em></button>
      ${h.introducedRecords ? `<span class="est-badge est-introduced" title="Publishers stated ${esc(h.introducedRecords)} of these records as introduced">stated introduced upstream</span>` : ""}
      <span class="muted">${esc(distanceText(h))} · ${esc(h.records.toLocaleString("en-US"))} record${h.records === 1 ? "" : "s"} in ${esc(h.basins)} basin${h.basins === 1 ? "" : "s"}</span>
    </li>`).join("");
  const moreNear = near.length > maxList ? `<p class="muted-note">…and ${esc(near.length - maxList)} more within ${esc(nearHops)} basins.</p>` : "";
  const farNote = far ? `<p class="muted-note">${esc(far)} more only farther upstream (more than ${esc(nearHops)} basins away).</p>` : "";
  const head = near.length
    ? `${esc(near.length)} watch-list species recorded upstream, not yet here`
    : `No watch-list species within ${esc(nearHops)} basins upstream that are not yet here`;
  return `<p><strong>${head}</strong></p>${items ? `<ul class="top-species upstream-list">${items}</ul>` : ""}${moreNear}${farNote}
    <p class="muted-note">From GBIF records and the HydroBASINS river network: water flows from those basins into this one. Not a prediction, and "not yet here" means no GBIF record here, not absence.</p>`;
}

export function upstreamSummary(h: UpstreamHit, name: string): string {
  return `${name}: recorded in ${h.basins} basin${h.basins === 1 ? "" : "s"} upstream, nearest ${distanceText(h)}`;
}
