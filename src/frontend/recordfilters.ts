// Stage 13 part 2: filters for individual GBIF records, using fields the record tiles already carry
// (basisOfRecord, institutionCode, license, year). Pure helpers, unit-tested in tests/recordfilters.test.mts.
// Filters need record-level points: aggregated count dots (low zoom) and basin colours count all records.

export interface RecordFilters {
  basis: string[]; // basisOfRecord codes to show; empty = all
  institution: string; // institutionCode, case-insensitive exact match; "" = all
  licences: string[]; // cc0, by, bync to show; empty = all
  hideUndated: boolean;
}

export const BASIS_OPTIONS: { code: string; short: string; label: string }[] = [
  { code: "PRESERVED_SPECIMEN", short: "ps", label: "Preserved specimen (museum)" },
  { code: "HUMAN_OBSERVATION", short: "ho", label: "Human observation" },
  { code: "MACHINE_OBSERVATION", short: "mo", label: "Machine observation (camera, sensor)" },
  { code: "MATERIAL_SAMPLE", short: "ms", label: "Material sample (tissue, eDNA)" },
  { code: "MATERIAL_CITATION", short: "mc", label: "Material citation (literature)" },
  { code: "OBSERVATION", short: "ob", label: "Observation (unspecified)" },
  { code: "OCCURRENCE", short: "oc", label: "Occurrence (unspecified)" },
  { code: "LIVING_SPECIMEN", short: "ls", label: "Living specimen" },
];

export const LICENCE_OPTIONS: { code: string; label: string }[] = [
  { code: "cc0", label: "CC0 (no restrictions)" },
  { code: "by", label: "CC BY (credit)" },
  { code: "bync", label: "CC BY-NC (credit, non-commercial)" },
];

export function emptyFilters(): RecordFilters {
  return { basis: [], institution: "", licences: [], hideUndated: false };
}

export function filtersActive(f: RecordFilters): boolean {
  return f.basis.length > 0 || f.institution.trim() !== "" || f.licences.length > 0 || f.hideUndated;
}

/** cc0 / by / bync / other for a licence URL or short name. */
export function licenceClass(raw: string): string {
  const s = String(raw || "").toLowerCase();
  if (s.includes("publicdomain") || s.includes("zero") || s === "cc0" || s.includes("cc0")) return "cc0";
  if (s.includes("by-nc") || s.includes("by_nc")) return "bync";
  if (s.includes("/by/") || s.includes("cc_by_4") || s === "cc-by" || s === "by") return "by";
  return "other";
}

/** MapLibre filter clauses for record-level points (added to the year/taxon filter); [] when no filter. */
export function recordFilterClauses(f: RecordFilters): any[] {
  const out: any[] = [];
  const allBasis = BASIS_OPTIONS.map((b) => b.code);
  if (f.basis.length && f.basis.length < allBasis.length) out.push(["in", ["get", "basisOfRecord"], ["literal", f.basis]]);
  const inst = f.institution.trim().toLowerCase();
  if (inst) out.push(["==", ["downcase", ["to-string", ["get", "institutionCode"]]], inst]);
  if (f.licences.length && f.licences.length < LICENCE_OPTIONS.length) {
    const lic: any = ["downcase", ["to-string", ["get", "license"]]];
    const tests: any[] = [];
    if (f.licences.includes("cc0")) tests.push(["any", ["in", "publicdomain", lic], ["in", "zero", lic]]);
    if (f.licences.includes("bync")) tests.push(["in", "by-nc", lic]);
    if (f.licences.includes("by")) tests.push(["in", "/by/", lic]);
    out.push(tests.length === 1 ? tests[0] : ["any", ...tests]);
  }
  if (f.hideUndated) out.push([">", ["to-number", ["get", "year"], 0], 0]);
  return out;
}

/** The same test in plain code (for lists and tests). */
export function recordPasses(f: RecordFilters, p: any): boolean {
  if (f.basis.length && !f.basis.includes(String(p.basisOfRecord || ""))) return false;
  const inst = f.institution.trim().toLowerCase();
  if (inst && String(p.institutionCode || "").toLowerCase() !== inst) return false;
  if (f.licences.length && !f.licences.includes(licenceClass(p.license))) return false;
  if (f.hideUndated && !(Number(p.year) > 0)) return false;
  return true;
}

/** One line describing the active filters, for the panel, legends, exports and descriptions. */
export function describeFilters(f: RecordFilters): string {
  const parts: string[] = [];
  if (f.basis.length) parts.push(f.basis.map((c) => (BASIS_OPTIONS.find((b) => b.code === c) || { label: c }).label.replace(/ \(.*\)$/, "").toLowerCase()).join(" or "));
  if (f.institution.trim()) parts.push(`institution ${f.institution.trim()}`);
  if (f.licences.length) parts.push(`licence ${f.licences.map((l) => (l === "cc0" ? "CC0" : l === "by" ? "CC BY" : "CC BY-NC")).join(" or ")}`);
  if (f.hideUndated) parts.push("dated records only");
  return parts.length ? `GBIF records: ${parts.join("; ")}` : "";
}

/** Compact form for the page address: "b=ps,ho;i=OS;l=cc0,by;u=1". */
export function encodeFilters(f: RecordFilters): string {
  const parts: string[] = [];
  if (f.basis.length) parts.push(`b=${f.basis.map((c) => (BASIS_OPTIONS.find((b) => b.code === c) || { short: "" }).short).filter(Boolean).join(",")}`);
  if (f.institution.trim()) parts.push(`i=${f.institution.trim()}`);
  if (f.licences.length) parts.push(`l=${f.licences.join(",")}`);
  if (f.hideUndated) parts.push("u=1");
  return parts.join(";");
}

export function decodeFilters(s: string): RecordFilters {
  const f = emptyFilters();
  for (const part of String(s || "").split(";")) {
    const i = part.indexOf("=");
    if (i < 1) continue;
    const k = part.slice(0, i);
    const v = part.slice(i + 1);
    if (k === "b") f.basis = v.split(",").map((x) => (BASIS_OPTIONS.find((b) => b.short === x) || { code: "" }).code).filter(Boolean);
    if (k === "i" && /^[A-Za-z0-9 ._:/()&-]{1,60}$/.test(v)) f.institution = v;
    if (k === "l") f.licences = v.split(",").filter((x) => LICENCE_OPTIONS.some((o) => o.code === x));
    if (k === "u") f.hideUndated = v === "1";
  }
  return f;
}
