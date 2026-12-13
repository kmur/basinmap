import { confidenceClause, confidenceOf, CONFIDENCE_LEVELS } from "./confidence.ts";
// Stage 13 part 2: filters for individual GBIF records, using fields the record tiles already carry
// (basisOfRecord, institutionCode, license, year). Pure helpers, unit-tested in tests/recordfilters.test.mts.
// Filters need record-level points: aggregated count dots (low zoom) and basin colours count all records.

export interface RecordFilters {
  basis: string[]; // basisOfRecord codes to show; empty = all
  institution: string; // institutionCode, case-insensitive exact match; "" = all
  licences: string[]; // cc0, by, bync to show; empty = all
  hideUndated: boolean;
  // Part 3 (releases whose record tiles carry these fields)
  establishment: string[]; // native, introduced, ... and "unstated"; empty = all
  typesOnly: boolean;
  collector: string; // part of recordedBy, case-insensitive
  hideDateFlags: boolean; // GBIF date issues and placeholder years (1800 or earlier)
  hideNameFlags: boolean; // fuzzy or higher-rank name matches
  maxUncertainty: number; // metres; 0 = any (records without a stated uncertainty are kept)
  photosOnly?: boolean; // 2026-12-11: records with a photo on GBIF (releases whose tiles carry "photo")
  minConfidence?: string; // 2026-12-11: "", "medium" or "high" (confidence.ts)
  // 2026-12-12: show records flagged far from their species' other records (hidden by default; farrecords.ts).
  // Not a filter: filtersActive() and recordFilterClauses() ignore it, the address keeps it ("fa=1").
  showFar?: boolean;
}

export const ESTABLISHMENT_OPTIONS: { code: string; label: string }[] = [
  { code: "native", label: "Native" },
  { code: "introduced", label: "Introduced" },
  { code: "naturalised", label: "Naturalised" },
  { code: "invasive", label: "Invasive" },
  { code: "managed", label: "Managed (stocked, cultivated)" },
  { code: "uncertain", label: "Uncertain" },
  { code: "unstated", label: "Not stated (most records)" },
];

export const UNCERTAINTY_OPTIONS = [0, 100, 1000, 10000];
const DATE_FLAGS = ["di", "du", "dm", "dp"];
const NAME_FLAGS = ["tf", "th", "tn"];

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
  return { basis: [], institution: "", licences: [], hideUndated: false, establishment: [], typesOnly: false, collector: "",
    hideDateFlags: false, hideNameFlags: false, maxUncertainty: 0 };
}

export function filtersActive(f: RecordFilters): boolean {
  return f.basis.length > 0 || f.institution.trim() !== "" || f.licences.length > 0 || f.hideUndated || f.establishment.length > 0
    || f.typesOnly || f.collector.trim() !== "" || f.hideDateFlags || f.hideNameFlags || f.maxUncertainty > 0 || Boolean(f.photosOnly)
    || (f.minConfidence === "medium" || f.minConfidence === "high");
}

function flagTest(codes: string[]): any {
  const issues: any = ["to-string", ["get", "issues"]];
  return ["any", ...codes.map((c) => ["in", c, issues])];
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
  if (f.establishment.length && f.establishment.length < ESTABLISHMENT_OPTIONS.length) {
    const values = f.establishment.map((e) => (e === "unstated" ? "" : e));
    out.push(["in", ["to-string", ["get", "establishmentMeans"]], ["literal", values]]);
  }
  if (f.typesOnly) out.push(["!=", ["to-string", ["get", "typeStatus"]], ""]);
  const who = f.collector.trim().toLowerCase();
  if (who) out.push(["in", who, ["downcase", ["to-string", ["get", "recordedBy"]]]]);
  if (f.hideDateFlags) out.push(["!", flagTest(DATE_FLAGS)]);
  if (f.hideNameFlags) out.push(["!", flagTest(NAME_FLAGS)]);
  if (f.maxUncertainty > 0) out.push(["<=", ["to-number", ["get", "coordinateUncertaintyInMeters"], 0], f.maxUncertainty]);
  if (f.photosOnly) out.push(["==", ["to-number", ["get", "photo"], 0], 1]);
  const conf = confidenceClause(f.minConfidence || "");
  if (conf) out.push(conf);
  return out;
}

/** The same test in plain code (for lists and tests). */
export function recordPasses(f: RecordFilters, p: any): boolean {
  if (f.basis.length && !f.basis.includes(String(p.basisOfRecord || ""))) return false;
  const inst = f.institution.trim().toLowerCase();
  if (inst && String(p.institutionCode || "").toLowerCase() !== inst) return false;
  if (f.licences.length && !f.licences.includes(licenceClass(p.license))) return false;
  if (f.hideUndated && !(Number(p.year) > 0)) return false;
  if (f.establishment.length && !f.establishment.includes(String(p.establishmentMeans || "") || "unstated")) return false;
  if (f.typesOnly && !String(p.typeStatus || "")) return false;
  const who = f.collector.trim().toLowerCase();
  if (who && !String(p.recordedBy || "").toLowerCase().includes(who)) return false;
  const issues = String(p.issues || "").split(",");
  if (f.hideDateFlags && DATE_FLAGS.some((c) => issues.includes(c))) return false;
  if (f.hideNameFlags && NAME_FLAGS.some((c) => issues.includes(c))) return false;
  if (f.maxUncertainty > 0 && Number(p.coordinateUncertaintyInMeters || 0) > f.maxUncertainty) return false;
  if (f.photosOnly && Number(p.photo || 0) !== 1) return false;
  const min = CONFIDENCE_LEVELS.indexOf(f.minConfidence || "");
  if (min > 0 && CONFIDENCE_LEVELS.indexOf(confidenceOf(p).level) < min) return false;
  return true;
}

/** Plain-language meanings of the short GBIF issue codes kept in record tiles. */
export const ISSUE_LABELS: Record<string, string> = {
  di: "date invalid", du: "date unlikely", dm: "date fields disagree", dp: "placeholder year (1800 or earlier)",
  tf: "fuzzy name match", th: "matched only to a higher rank", tn: "no name match",
  ui: "coordinate uncertainty invalid", cm: "country and coordinates disagree", pi: "coordinate precision invalid",
};

export function issueText(codes: string): string {
  return String(codes || "").split(",").filter(Boolean).map((c) => ISSUE_LABELS[c] || c).join("; ");
}

/** One line describing the active filters, for the panel, legends, exports and descriptions. */
export function describeFilters(f: RecordFilters): string {
  const parts: string[] = [];
  if (f.basis.length) parts.push(f.basis.map((c) => (BASIS_OPTIONS.find((b) => b.code === c) || { label: c }).label.replace(/ \(.*\)$/, "").toLowerCase()).join(" or "));
  if (f.institution.trim()) parts.push(`institution ${f.institution.trim()}`);
  if (f.licences.length) parts.push(`licence ${f.licences.map((l) => (l === "cc0" ? "CC0" : l === "by" ? "CC BY" : "CC BY-NC")).join(" or ")}`);
  if (f.hideUndated) parts.push("dated records only");
  if (f.establishment.length) parts.push(f.establishment.map((e) => (e === "unstated" ? "establishment not stated" : e)).join(" or "));
  if (f.typesOnly) parts.push("type specimens only");
  if (f.collector.trim()) parts.push(`collector “${f.collector.trim()}”`);
  if (f.hideDateFlags) parts.push("no flagged dates");
  if (f.hideNameFlags) parts.push("no uncertain name matches");
  if (f.photosOnly) parts.push("with photos");
  if (f.minConfidence === "high") parts.push("high confidence only");
  else if (f.minConfidence === "medium") parts.push("medium or high confidence");
  if (f.showFar) parts.push("including records far from their species' other records");
  if (f.maxUncertainty > 0) parts.push(`location uncertainty at most ${f.maxUncertainty >= 1000 ? `${f.maxUncertainty / 1000} km` : `${f.maxUncertainty} m`}`);
  return parts.length ? `GBIF records: ${parts.join("; ")}` : "";
}

/** Compact form for the page address: "b=ps,ho;i=OS;l=cc0,by;u=1". */
export function encodeFilters(f: RecordFilters): string {
  const parts: string[] = [];
  if (f.basis.length) parts.push(`b=${f.basis.map((c) => (BASIS_OPTIONS.find((b) => b.code === c) || { short: "" }).short).filter(Boolean).join(",")}`);
  if (f.institution.trim()) parts.push(`i=${f.institution.trim()}`);
  if (f.licences.length) parts.push(`l=${f.licences.join(",")}`);
  if (f.hideUndated) parts.push("u=1");
  if (f.establishment.length) parts.push(`e=${f.establishment.join(",")}`);
  if (f.typesOnly) parts.push("t=1");
  if (f.collector.trim()) parts.push(`c=${f.collector.trim()}`);
  const q = [f.hideDateFlags ? "d" : "", f.hideNameFlags ? "n" : ""].filter(Boolean);
  if (q.length) parts.push(`q=${q.join(",")}`);
  if (f.maxUncertainty > 0) parts.push(`p=${f.maxUncertainty}`);
  if (f.photosOnly) parts.push("ph=1");
  if (f.minConfidence === "medium" || f.minConfidence === "high") parts.push(`cf=${f.minConfidence[0]}`);
  if (f.showFar) parts.push("fa=1");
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
    if (k === "e") f.establishment = v.split(",").filter((x) => ESTABLISHMENT_OPTIONS.some((o) => o.code === x));
    if (k === "t") f.typesOnly = v === "1";
    if (k === "c" && v.length <= 60 && ![60, 62, 59, 61, 96, 34, 39].some((c) => v.includes(String.fromCharCode(c)))) f.collector = v;
    if (k === "q") {
      const q = v.split(",");
      f.hideDateFlags = q.includes("d");
      f.hideNameFlags = q.includes("n");
    }
    if (k === "p" && UNCERTAINTY_OPTIONS.includes(Number(v))) f.maxUncertainty = Number(v);
    if (k === "ph") f.photosOnly = v === "1";
    if (k === "cf") f.minConfidence = v === "h" ? "high" : v === "m" ? "medium" : "";
    if (k === "fa") f.showFar = v === "1";
  }
  return f;
}
