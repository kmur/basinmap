/**
 * Stage 18 part 4: "introduced?" for submissions outside a species' known basins.
 *
 * Pure functions (tests/rangecheck.test.mts). The known basins come from the release's
 * species_basins.json (primary HydroBASINS level: [hybas_id, first year, records, introduced]).
 * Nothing is inferred about the record: the contributor answers, and the answer is stored as
 * Darwin Core establishmentMeans.
 */

export const ESTABLISHMENT_CHOICES: Array<[string, string]> = [
  ["native", "Native here"],
  ["introduced", "Introduced here"],
  ["uncertain", "Not sure"],
];

/** Range-check outcomes the server accepts (stored for reviewers as range_check). */
export const RANGE_STATUSES = ["new_basin", "introduced_only", "known_basin", "no_basin", "not_in_map"];

function binomialOf(s: string): string {
  return String(s || "").trim().replace(/\s+/g, " ").split(" ").slice(0, 2).join(" ").toLowerCase();
}

/** Species keys of the current map for a written name: an accepted name or a synonym, not a genus. */
export function keysForName(entries: any[], name: string): any[] {
  const want = binomialOf(name);
  if (want.indexOf(" ") < 0) return [];
  for (const kind of ["species", "synonym"]) {
    const hit = (entries || []).find((e: any) => e && e.kind === kind && binomialOf(e.norm || e.label) === want);
    if (hit && Array.isArray(hit.speciesKeys) && hit.speciesKeys.length) return hit.speciesKeys;
  }
  return [];
}

/**
 * Where a point's basin stands for the species:
 *   known_basin      records there that are not stated as introduced
 *   introduced_only  records there, all stated as introduced
 *   new_basin        no records of the species in this basin
 *   no_basin         the point is outside every basin of the map
 *   not_in_map       the species is not in this map (no question asked)
 */
export function rangeStatus(doc: any, keys: any[], basinId: any): any {
  const species = doc && doc.species ? doc.species : null;
  const rows: any[] = [];
  for (const k of keys || []) {
    const r = species ? species[String(k)] : null;
    if (Array.isArray(r)) rows.push(...r);
  }
  if (!species || !rows.length) return { status: "not_in_map", basins: 0, records: 0, introduced: 0 };
  const basins = new Set(rows.map((r: any) => String(r[0]))).size;
  if (basinId === null || basinId === undefined || basinId === "") return { status: "no_basin", basins, records: 0, introduced: 0 };
  let records = 0;
  let introduced = 0;
  for (const r of rows) {
    if (String(r[0]) !== String(basinId)) continue;
    records += Number(r[2]) || 0;
    introduced += Number(r[3]) || 0;
  }
  const status = !records ? "new_basin" : introduced >= records ? "introduced_only" : "known_basin";
  return { status, basins, records, introduced };
}

/** Whether to ask "introduced?" for a status. */
export function asksIntroduced(status: string): boolean {
  return status === "new_basin" || status === "introduced_only";
}

/** The question shown in the submit form, or "" when none is asked. */
export function rangeQuestion(res: any, name: string, basinId: any, levelLabel: string): string {
  if (!res || !asksIntroduced(res.status)) return "";
  const where = `basin ${basinId}${levelLabel ? ` (${levelLabel})` : ""}`;
  const n = Number(res.basins) || 0;
  const elsewhere = `${n.toLocaleString("en-US")} basin${n === 1 ? "" : "s"}`;
  if (res.status === "introduced_only") {
    return `${name} is recorded in ${where} only as introduced. Is it introduced here too?`;
  }
  return `This map has no records of ${name} in ${where} (it is recorded in ${elsewhere}). Was it introduced here?`;
}

/** Reviewer-facing line for a stored record. */
export function rangeReviewText(rangeCheck: any, establishmentMeans: any): string {
  const parts: string[] = [];
  if (rangeCheck === "new_basin") parts.push("outside the basins where this map has records of the species");
  else if (rangeCheck === "introduced_only") parts.push("in a basin where the species is recorded only as introduced");
  else if (rangeCheck === "known_basin") parts.push("in a basin with records of the species");
  const label = (ESTABLISHMENT_CHOICES.find((c) => c[0] === establishmentMeans) || [])[1];
  if (label) parts.push(`contributor says: ${String(label).toLowerCase()}`);
  return parts.join("; ");
}
