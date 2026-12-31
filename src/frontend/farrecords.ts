// 2026-12-12: records far from the rest of their species' records (data-pipeline/far_records.py), flagged
// "far" in the record tiles (1 far away, 2 isolated with an aquarium/captive locality). The map hides them by
// default and can show them; basin lists mark species known there only from such records. Pure helpers,
// unit-tested in tests/farrecords.test.mts.

export const FAR = 1;
export const CAPTIVE = 2;
export const COUNTRY = 3; // 2026-12-31: put in the middle of its country by its source

export const FAR_ABOUT = "Hidden by default: records far from the rest of their species' records with no other records nearby, "
  + "such as an aquarium-bred specimen georeferenced to the aquarium, a mislabeled jar or swapped coordinates. They are "
  + "kept, counted and listed, and can be shown. Records stated as introduced are never hidden this way.";

/** Map filter clause that hides flagged records, or null when they are shown. */
export function farClause(show: boolean): any {
  return show ? null : ["==", ["to-number", ["get", "far"], 0], 0];
}

export function farReason(kind: any): string {
  const k = Number(kind) || 0;
  if (k === CAPTIVE) return "isolated from this species' other records, and its locality mentions an aquarium or captivity";
  if (k === FAR) return "far from the rest of this species' records, with no other records nearby";
  if (k === COUNTRY) return "its source knows only the country and gives the middle of it, so it is counted in no river basin";
  return "";
}

/** A note for a record's details. */
export function farNoteHtml(kind: any, esc: (s: any) => string): string {
  const r = farReason(kind);
  if (Number(kind) === COUNTRY) return `<p class="far-note"><strong>Hidden by default:</strong> ${esc(r)}.</p>`;
  return r ? `<p class="far-note"><strong>Hidden by default:</strong> ${esc(r)}. It may be a captive animal, a mislabeled specimen or a coordinate error; check the record on GBIF.</p>` : "";
}

/** Badge for a species row of a basin list: some or all of its records there are flagged. */
export function farBadgeHtml(sp: any, esc: (s: any) => string): string {
  const far = Math.max(0, Number(sp && sp.far) || 0);
  if (!far) return "";
  const count = Math.max(far, Number(sp && sp.count) || 0);
  const all = far >= count;
  const label = all ? "far-off records only" : `${far} far-off record${far === 1 ? "" : "s"}`;
  const title = all
    ? "Every record of this species in this basin lies far from the rest of its records (hidden on the map by default). It may not live here."
    : `${far} of ${count} records here lie far from the rest of this species' records (hidden on the map by default).`;
  return `<span class="far-badge" title="${esc(title)}">${esc(label)}</span>`;
}

/** Provenance line: how many records the map hides by default, with a switch. */
export function farProvenanceHtml(counts: any, shown: boolean, esc: (s: any) => string): string {
  const n = Number(counts && counts.far_records) || 0;
  if (!counts || counts.flag_far_records === false || !n) return "";
  const top = (Array.isArray(counts.far_records_species) ? counts.far_records_species : []).slice(0, 3)
    .filter((p: any) => Array.isArray(p) && p.length === 2).map((p: any) => `${esc(p[0])} ${esc(Number(p[1]).toLocaleString("en-US"))}`).join(", ");
  return `<p class="muted-note far-prov">${shown ? "Shown" : "Hidden"} on the map: ${esc(n.toLocaleString("en-US"))} record${n === 1 ? "" : "s"} far from
    the rest of their species' records${top ? ` (${top})` : ""}. <button type="button" class="link-btn" id="far-toggle">${shown ? "Hide them" : "Show them"}</button></p>`;
}
