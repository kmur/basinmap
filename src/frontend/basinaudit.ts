// 2026-12-24: a list of species from a paper beside what GBIF has for one river basin: names that have changed, species the
// text names that have no record there, threatened ones and ones not seen for long, and what is recorded there of the same
// families but not named. A comparison to check by hand, never a verdict: the text is searched for names, not understood.
// The Darwin Core file holds only the rows a person has ticked. Pure helpers, unit-tested in tests/basinaudit.test.mts.
import { normalizeAlias } from "./explore.ts";
import type { FoundName } from "./checklist.ts";
import { EXTINCT, QUIET, THREATENED, counts, type LifeSpecies } from "./riverlife.ts";

export type Finding = "old-name" | "no-record" | "threatened" | "extinct" | "quiet" | "introduced" | "doubtful" | "not-here" | "refs" | "no-map";

export const FINDING_NAMES: Record<Finding, string> = {
  "old-name": "older name in the text", "no-record": "no GBIF record in this basin", threatened: "threatened worldwide", extinct: "extinct (IUCN)",
  quiet: `no record for ${QUIET} years or more`, introduced: "introduced here", doubtful: "its records here are doubtful",
  "not-here": "the text may say it was not found", refs: "named only in the references", "no-map": "a species, but no map here has records of it",
};

const NOT_HERE = /\b(absent|absence|not (?:been |yet )?(?:found|recorded|collected|caught|captured|observed|seen|present|detected)|never|no (?:records?|specimens?|individuals)|failed to|extirpated|disappeared|lacking|ausentes?|no se (?:encontr|registr)\w*|não (?:foi|foram)|absente?s?)\b/i;

/** Words such as "absent" in the same sentence as the name. A hint to read the place, no more. */
export function saysNotHere(context: string, written: string): boolean {
  return context.split(/(?<!\b[A-Z]|\b(?:cf|aff|sp|spp|al))[.;!?]\s+(?=[A-Z])/).some((s) => s.includes(written.replace(/^\[[^\]]*\] /, "")) && NOT_HERE.test(s));
}

export interface AuditRow {
  key: string;
  written: string;
  accepted: string;
  qualifier: string;
  contexts: FoundName["contexts"];
  iucn: string;
  here: LifeSpecies | null; // its records in the basin
  elsewhere: number; // records on every map
  findings: Finding[];
}

export interface BasinAudit { rows: AuditRow[]; unplaced: FoundName[]; missing: LifeSpecies[]; families: string[] }

/** found: the names of the text (checklist.ts). life: the basin's species over every map. year: this year. */
export function auditBasin(found: FoundName[], life: LifeSpecies[], year: number): BasinAudit {
  const byKey = new Map<string, LifeSpecies>();
  for (const s of life) for (const k of [s.key, ...s.joined.map((j) => j.key)]) byKey.set(k, s);
  const rows = new Map<string, AuditRow>();
  const unplaced: FoundName[] = [];
  for (const f of found) {
    if ((f.status !== "accepted" && f.status !== "synonym" && f.status !== "unmapped") || f.keys.length !== 1) { unplaced.push(f); continue; }
    const key = f.keys[0], here = byKey.get(key) || null;
    const id = here ? here.key : key;
    const had = rows.get(id);
    if (had) { // the same species under two names in one text
      if (!had.written.split("; ").includes(f.written)) had.written += `; ${f.written}`;
      had.contexts = [...had.contexts, ...f.contexts].slice(0, 3);
      if (!f.refs) had.findings = had.findings.filter((x) => x !== "refs");
      if (f.status === "synonym" && !had.findings.includes("old-name")) had.findings.unshift("old-name");
      continue;
    }
    const iucn = here ? here.iucn : f.flags.iucn || "";
    const findings: Finding[] = [];
    if (f.refs) findings.push("refs");
    if (f.status === "synonym" || (f.other && normalizeAlias(f.other.name) !== f.name)) findings.push("old-name");
    if (f.other) findings.push("no-map");
    else if (!here) findings.push("no-record");
    if (EXTINCT.has(iucn)) findings.push("extinct");
    else if (THREATENED.has(iucn)) findings.push("threatened");
    if (here && here.last && year - here.last >= QUIET) findings.push("quiet");
    if (here && here.standing === "introduced") findings.push("introduced");
    if (here && !counts(here)) findings.push("doubtful");
    rows.set(id, { key: id, written: f.written, accepted: here ? here.name : f.accepted[0] || "", qualifier: f.qualifier, contexts: f.contexts, iucn, here,
      elsewhere: f.maps.reduce((n, m) => Math.max(n, m.records), 0), findings });
  }
  const list = [...rows.values()];
  for (const r of list) if (r.contexts.some((c) => r.written.split("; ").some((w) => saysNotHere(c.text, w)))) r.findings.unshift("not-here");
  const families = [...new Set(list.map((r) => r.here?.family || "").filter(Boolean))].sort();
  const missing = life.filter((s) => families.includes(s.family) && counts(s) && !rows.has(s.key)).sort((a, b) => b.count - a.count);
  return { rows: list, unplaced, missing, families };
}

const cell = (v: any): string => {
  const s = String(v ?? "").replace(/\s+/g, " ").trim();
  const safe = /^[=+\-@]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s) ? `'${s}` : s; // a spreadsheet must not read it as a formula
  return /[",]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};
const csv = (rows: any[][]): string => `${rows.map((r) => r.map(cell).join(",")).join("\r\n")}\r\n`;

export interface AuditSource { basin: string; hybas: string; level: string; cite: string; file: string; dois: string[]; made: string }

export const contextText = (c: { page: number; text: string }): string => `${c.page ? `p. ${c.page}: ` : ""}“${c.text}”`;
const lastSeen = (s: LifeSpecies | null): string => (s && s.last ? String(s.last) : "");

/** The whole comparison, for a spreadsheet. */
export function auditCsv(a: BasinAudit, o: AuditSource): string {
  const head = [[`# ${o.basin} (HydroBASINS level ${Number(o.level)}, HYBAS_ID ${o.hybas}) compared with: ${o.cite || o.file || "pasted text"}`],
    [`# Made ${o.made} on basinmap.org from the GBIF downloads ${o.dois.map((d) => `https://doi.org/${d}`).join(" ")}. Names: Catalogue of Life. A name in the text is not a statement that the species lives in this basin.`]];
  const line = (r: AuditRow) => [r.accepted, r.written, r.qualifier, r.key, r.iucn, r.findings.map((f) => FINDING_NAMES[f]).join("; "), r.here ? r.here.count : 0, r.here?.first || "", lastSeen(r.here), r.here?.standing || "", r.contexts.map(contextText).join(" | "), "text"];
  return csv([...head, ["accepted name", "name in the text", "qualifier", "Catalogue of Life ID", "IUCN category", "findings", "GBIF records in the basin", "first year", "last year", "standing", "where the text names it", "in"],
    ...a.rows.map(line), ...a.unplaced.map((f) => [f.accepted.join(" or "), f.written, f.qualifier, f.keys.join(" or "), "", f.status === "spelling" ? `spelling? ${f.suggestion}` : f.status === "several" ? "a name of several species" : "not on any map", "", "", "", "", f.contexts.map(contextText).join(" | "), "text"]),
    ...a.missing.map((s) => [s.name, "", "", s.key, s.iucn, "recorded here, not found in the text", s.count, s.first || "", s.last || "", s.standing, "", "GBIF only"])]);
}

export const DWC_COLUMNS = ["occurrenceID", "basisOfRecord", "occurrenceStatus", "scientificName", "taxonID", "taxonRank", "verbatimIdentification", "identificationQualifier", "eventDate", "locationID", "locationRemarks",
  "verbatimLocality", "associatedReferences", "occurrenceRemarks", "dynamicProperties"];

/** Darwin Core rows for the species a person has ticked as reported from the basin by the text: one MaterialCitation each,
 *  without coordinates or date, which the text has to give. */
export function auditDwc(rows: AuditRow[], o: AuditSource): string {
  const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return csv([DWC_COLUMNS, ...rows.map((r) => [`basinmap-literature:${o.hybas}:${slug(o.cite || o.file).slice(0, 60)}:${r.key}`, "MaterialCitation", "present", r.accepted, `https://www.catalogueoflife.org/data/taxon/${r.key}`, "species",
    r.written, r.qualifier, "", `HYBAS_ID:${o.hybas}`, `Compared with the river basin that basinmap.org calls ${o.basin} (HydroBASINS level ${Number(o.level)}). The name of the place in the text is not filled in.`, "", o.cite, `Named in the text: ${r.contexts.map(contextText).join(" | ")}. Ticked by hand as reported from this basin.`,
    JSON.stringify({ gbifRecordsInBasin: r.here ? r.here.count : 0, gbifLastYearInBasin: r.here?.last || null, comparedWith: o.dois.map((d) => `https://doi.org/${d}`), comparedOn: o.made })])]);
}
