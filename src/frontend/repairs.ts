// 2026-12-26: what could be put right in one collector's records: no coordinates, no year, no place, a point that is only a
// rounded or empty one, and records that may be the same fish twice. Everything comes from the person's own records
// (collector-<id>.json). A suggestion is only made where another of these records has the same words. Nothing is sent
// anywhere: the visitor downloads a table and writes to the museum. Unit-tested in tests/repairs.test.mts.
import type { Person, Rec } from "./collectors.ts";
import type { Author } from "./ichthyologists.ts";
import { placeOn } from "./labelplaces.ts";

export type Gap = "point" | "year" | "place" | "country" | "away" | "round" | "twice";
export interface Hint { xy?: [number, number]; y?: number; from?: Rec; twin?: Rec }
export interface Repairs { gaps: Record<Gap, Rec[]>; hints: Map<Rec, Hint>; withheld: number; aquarium: number }

const words = (s: any) => String(s ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const whole = (r: Rec) => Boolean(r.xy) && !r.v && r.xy!.every(Number.isInteger); // 9, -12 or 0, 0: a stand-in more often than a place
/** The figures of a catalogue number, and the letter of a part: "MHNG-ICHT-2674.052" and "MHNG 2674.052" are one, "100339.a" and "100339.b" two. */
const figures = (r: Rec) => { const n = (String(r.n || "").match(/\d+/g) || []).join("."), part = /\d[. _-]?([a-z])$/i.exec(String(r.n || ""))?.[1] || ""; return n.replace(/\D/g, "").length > 3 ? n + part.toLowerCase() : ""; };

function together(rows: Rec[], by: (r: Rec) => string): Map<string, Rec[]> {
  const m = new Map<string, Rec[]>();
  for (const r of rows) { const k = by(r); if (k) m.set(k, [...(m.get(k) || []), r]); }
  return m;
}
/** The same words for the place in the same country; a word as short as "Sud" says too little. */
const samePlace = (r: Rec) => (words(r.p).length > 5 ? `${r.c}|${words(r.p)}` : "");

export function repairsOf(p: Person): Repairs {
  const open = p.records.filter((r) => !r.x), rows = open.filter((r) => !r.a), hints = new Map<Rec, Hint>();
  const hint = (r: Rec, h: Hint) => hints.set(r, { ...hints.get(r), ...h });
  const pointless = rows.filter((r) => !r.q && (!r.xy || r.v)), undated = rows.filter((r) => !r.y);
  const placed = together(rows.filter((r) => r.xy && !r.v && !whole(r)), samePlace), dated = together(rows.filter((r) => r.y), samePlace);
  for (const r of pointless) {
    const same = placed.get(samePlace(r)) || [], apart = (i: 0 | 1) => Math.max(...same.map((x) => x.xy![i])) - Math.min(...same.map((x) => x.xy![i]));
    if (same.length && apart(0) < 0.1 && apart(1) < 0.1) hint(r, { xy: same[0].xy, from: same[0] });
  }
  for (const r of undated) { // three dated records of the place, all of one year: a visit, not proof
    const same = dated.get(samePlace(r)) || [];
    if (same.length > 2 && new Set(same.map((x) => x.y)).size === 1) hint(r, { y: same[0].y });
  }
  const twice: Rec[] = [];
  for (const same of together(open, (r) => (figures(r) ? `${r.s}|${r.c}|${figures(r)}` : "")).values()) {
    if (same.length < 2 || new Set(same.map((r) => r.y).filter(Boolean)).size > 1) continue;
    same.forEach((r, i) => hint(r, { twin: same[i ? 0 : 1] }));
    twice.push(...same);
  }
  return { gaps: { point: pointless, year: undated, place: rows.filter((r) => !r.p), country: rows.filter((r) => { const q = placeOn(r); return Boolean(q && !q.c.includes(r.c)); }), away: rows.filter((r) => r.q), round: rows.filter(whole), twice }, hints,
    withheld: p.records.length - open.length, aquarium: open.length - rows.length };
}

const WHAT: Record<Gap, string> = { point: "no coordinates", year: "no year of collecting", place: "no place name", country: "country does not fit the place, or is missing", away: "coordinates lie in another country, or at 0, 0", round: "coordinates rounded to whole degrees", twice: "may be on GBIF twice" };
const cell = (v: any) => { const s = String(v ?? "").replace(/\s+/g, " "); return `"${(/^[=+@\t]|^-(?!\d)/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`; };
const link = (r?: Rec) => (r?.g ? `https://www.gbif.org/occurrence/${r.g}` : r?.n || "");

/** What the museum has, what we think, why and how sure, and room for whoever checks it: these last columns are always empty. */
export const COLUMNS = ["gbif_occurrence_id", "gbif_record", "museum", "catalogNumber", "scientificName", "typeStatus", "original_locality", "original_countryCode", "original_decimalLatitude", "original_decimalLongitude", "original_year", "year_entered_by_museum",
  "to_check", "suggested_place_today", "suggested_countryCode", "suggested_basin", "precision_of_place", "suggested_decimalLatitude", "suggested_decimalLongitude", "suggested_year", "reason", "evidence", "confidence", "other_readings", "status",
  "your_correction", "your_evidence", "your_source", "verified_by", "verified_on", "notes"];
const STATUS = "suggestion by basinmap.org, not checked against the specimen, not sent to the museum";

/** The table to work through: what is missing or does not fit, our suggestion with its reason, and room for the answer. */
export function repairsCsv(p: Pick<Person, "records">, r: Repairs): string {
  const gaps = Object.keys(r.gaps) as Gap[], of = new Map(gaps.map((g) => [g, new Set(r.gaps[g])]));
  const rows = p.records.filter((x) => !x.x && gaps.some((g) => of.get(g)!.has(x))).map((x) => {
    const h = r.hints.get(x) || {}, q = placeOn(x), own = x.q || !x.v && x.xy, ours = !own && x.v ? x.xy : h.xy;
    const why = [q?.why, x.v ? "placed by us at the village that the label names" : "", h.xy ? `same words for the place as ${link(h.from)}` : "", h.y ? `every dated record with these words for the place is of ${h.y}` : "", h.twin ? `same species and number as ${link(h.twin)}` : ""].filter(Boolean);
    const proof = [q ? (q.source[1].startsWith("/") ? `https://basinmap.org${q.source[1]}` : q.source[1]) : "", h.xy ? link(h.from) : "", h.twin ? link(h.twin) : ""].filter(Boolean);
    const sure = [q ? `place: ${q.sure}` : "", h.xy || h.y || h.twin || x.v ? "the rest: a clue, not proof" : ""].filter(Boolean);
    return [x.g, link(x), x.m, x.n, x.s, x.t, x.p, x.c === "ZZ" ? "" : x.c, own ? own[1] : "", own ? own[0] : "", x.y, x.e, gaps.filter((g) => of.get(g)!.has(x)).map((g) => WHAT[g]).join("; "),
      q?.now, q ? q.c.join(" or ") : "", q?.basin ? `https://basinmap.org/river?basin=${q.basin}` : "", q?.what, ours?.[1], ours?.[0], h.y, why.join("; "), proof.join(" "), sure.join("; "), q?.or, why.length ? STATUS : "", "", "", "", "", "", ""].map(cell).join(",");
  });
  return `${COLUMNS.join(",")}\n${rows.join("\n")}\n`;
}

/** The type specimens of somebody who named fishes whose country does not fit the label. */
export function typesToCheck(p: Pick<Author, "species">): { n: number; csv: () => string } {
  const records: Rec[] = p.species.flatMap((s) => (s.t || []).map((t) => ({ s: s.s, c: t.c, m: t.h || "", t: t.t, p: t.p, g: t.g, n: t.n, ...(t.x ? { x: 1 as const } : {}) })));
  const country = records.filter((r) => !r.x && placeOn(r) && !placeOn(r)!.c.includes(r.c));
  return { n: country.length, csv: () => repairsCsv({ records }, { gaps: { point: [], year: [], place: [], country, away: [], round: [], twice: [] }, hints: new Map(), withheld: 0, aquarium: 0 }) };
}

/** Saves a table on the visitor's own computer. */
export function saveCsv(id: string, csv: string): void {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }));
  a.download = `basinmap-to-improve-${id}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
