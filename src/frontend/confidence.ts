// 2026-12-11: a confidence label for each GBIF record (High, Medium, Low), from fields the record tiles
// already carry. It rates how far a dot can be trusted as "this species, at this spot": location
// precision, how far the record was moved into a basin, and GBIF's own data checks. It is a guide, not a
// verdict on the record or its publisher, and every label lists its reasons.
// The same rules exist twice: confidenceOf() for record details and lists, confidenceExpression() for
// the map filter; tests/confidence.test.mts checks they agree. Unit-tested there.

export const CONFIDENCE_LEVELS = ["low", "medium", "high"];
export const CONFIDENCE_LABELS: Record<string, string> = { high: "High", medium: "Medium", low: "Low" };

export const CONFIDENCE_ABOUT = "Confidence rates how far a dot can be trusted as this species at this spot: "
  + "Low when the location is uncertain by more than 10 km, the record was moved more than 5 km into a basin, GBIF found the "
  + "coordinates outside the stated country, the name matched only a higher rank or not at all, or the year is a placeholder "
  + "(1800 or earlier); Medium when the location is uncertain by 1 to 10 km, moved 0.5 to 5 km, the name match was fuzzy, the "
  + "uncertainty or precision is invalid, the date is invalid, unlikely or inconsistent, the record is undated, or it is from "
  + "before 1950 with no stated uncertainty (old records were often placed from a written description); otherwise High. "
  + "It is a guide based on the record's own fields, not a judgement of the record or its publisher.";

// Thresholds (metres)
const LOW_UNCERTAINTY = 10000;
const MED_UNCERTAINTY = 1000;
const LOW_SNAP = 5000;
const MED_SNAP = 500;
const OLD_YEAR = 1950;

const LOW_FLAGS: Record<string, string> = {
  cm: "coordinates outside the stated country", tn: "name not matched", th: "name matched only to a higher rank",
  dp: "placeholder year (1800 or earlier)",
};
const MED_FLAGS: Record<string, string> = {
  tf: "fuzzy name match", ui: "invalid coordinate uncertainty", pi: "invalid coordinate precision",
  di: "invalid date", du: "unlikely date", dm: "date fields disagree",
};

function km(m: number): string {
  return m >= 1000 ? `${Math.round(m / 100) / 10} km` : `${Math.round(m)} m`;
}

/** The label and its reasons for one record's properties (as in the record tiles). */
export function confidenceOf(p: any): { level: string; reasons: string[] } {
  const unc = Number(p && p.coordinateUncertaintyInMeters) || 0;
  const snap = Number(p && p.snap_m) || 0;
  const year = Number(p && p.year) || 0;
  const issues = String((p && p.issues) || "").split(",").filter(Boolean);
  const low: string[] = [];
  const med: string[] = [];
  if (unc > LOW_UNCERTAINTY) low.push(`location uncertain by ${km(unc)}`);
  else if (unc > MED_UNCERTAINTY) med.push(`location uncertain by ${km(unc)}`);
  if (snap > LOW_SNAP) low.push(`moved ${km(snap)} into the nearest basin`);
  else if (snap > MED_SNAP) med.push(`moved ${km(snap)} into the nearest basin`);
  for (const c of issues) {
    if (LOW_FLAGS[c]) low.push(LOW_FLAGS[c]);
    else if (MED_FLAGS[c]) med.push(MED_FLAGS[c]);
  }
  if (year <= 0) med.push("undated");
  else if (year < OLD_YEAR && unc <= 0) med.push(`recorded in ${year} with no stated location uncertainty`);
  if (low.length) return { level: "low", reasons: low.concat(med) };
  if (med.length) return { level: "medium", reasons: med };
  return { level: "high", reasons: [] };
}

/** MapLibre expression: 0 low, 1 medium, 2 high (the same rules as confidenceOf). */
export function confidenceExpression(): any {
  const unc: any = ["to-number", ["get", "coordinateUncertaintyInMeters"], 0];
  const snap: any = ["to-number", ["get", "snap_m"], 0];
  const year: any = ["to-number", ["get", "year"], 0];
  const issues: any = ["concat", ",", ["to-string", ["get", "issues"]], ","];
  const flag = (c: string) => ["in", `,${c},`, issues];
  const low: any = ["any", [">", unc, LOW_UNCERTAINTY], [">", snap, LOW_SNAP], ...Object.keys(LOW_FLAGS).map(flag)];
  const med: any = ["any", [">", unc, MED_UNCERTAINTY], [">", snap, MED_SNAP], ...Object.keys(MED_FLAGS).map(flag),
    ["<=", year, 0], ["all", [">", year, 0], ["<", year, OLD_YEAR], ["<=", unc, 0]]];
  return ["case", low, 0, med, 1, 2];
}

/** Filter clause keeping records at or above a level ("medium" or "high"); null for any. */
export function confidenceClause(min: string): any[] | null {
  const n = CONFIDENCE_LEVELS.indexOf(min);
  return n > 0 ? [">=", confidenceExpression(), n] : null;
}

export function confidenceBadgeHtml(c: any, esc: any): string {
  const title = c.reasons.length ? c.reasons.join("; ") : "no issues found in the record's location, name or date fields";
  return `<span class="conf-badge conf-${esc(c.level)}" title="${esc(title)}">${esc(CONFIDENCE_LABELS[c.level] || c.level)}</span>`;
}
