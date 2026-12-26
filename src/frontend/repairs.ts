// 2026-12-26: what could be put right in one collector's records: no coordinates, no year, no place, a point that is only a
// rounded or empty one, and records that may be the same fish twice. Everything comes from the person's own records
// (collector-<id>.json). A suggestion is only made where another of these records has the same words. Nothing is sent
// anywhere: the visitor downloads a table and writes to the museum. Unit-tested in tests/repairs.test.mts.
import type { Person, Rec } from "./collectors.ts";

export type Gap = "point" | "year" | "place" | "round" | "twice";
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
  const pointless = rows.filter((r) => !r.xy || r.v), undated = rows.filter((r) => !r.y);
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
  return { gaps: { point: pointless, year: undated, place: rows.filter((r) => !r.p), round: rows.filter(whole), twice }, hints,
    withheld: p.records.length - open.length, aquarium: open.length - rows.length };
}

const WHAT: Record<Gap, string> = { point: "no coordinates", year: "no year of collecting", place: "no place name", round: "coordinates rounded to whole degrees", twice: "may be on GBIF twice" };
const cell = (v: any) => { const s = String(v ?? "").replace(/\s+/g, " "); return `"${(/^[=+@\t]|^-(?!\d)/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`; };
const link = (r?: Rec) => (r?.g ? `https://www.gbif.org/occurrence/${r.g}` : r?.n || "");

/** The table to work through and send to the museum: what is missing, our suggestion with its reason, and room for the answer. */
export function repairsCsv(p: Person, r: Repairs): string {
  const gaps = Object.keys(r.gaps) as Gap[], of = new Map(gaps.map((g) => [g, new Set(r.gaps[g])]));
  const head = ["gbif_record", "museum", "catalogNumber", "scientificName", "countryCode", "locality", "year", "to_check", "suggested_decimalLatitude", "suggested_decimalLongitude", "suggested_year", "why", "your_correction", "your_source"];
  const rows = p.records.filter((x) => gaps.some((g) => of.get(g)!.has(x))).map((x) => {
    const h = r.hints.get(x) || {}, why = [h.xy ? `same words for the place as ${link(h.from)}` : "", h.y ? `every dated record with these words for the place is of ${h.y}` : "", h.twin ? `same species and number as ${link(h.twin)}` : ""].filter(Boolean);
    return [link(x), x.m, x.n, x.s, x.c, x.p, x.y, gaps.filter((g) => of.get(g)!.has(x)).map((g) => WHAT[g]).join("; "), h.xy?.[1], h.xy?.[0], h.y, why.join("; "), "", ""].map(cell).join(",");
  });
  return `${head.join(",")}\n${rows.join("\n")}\n`;
}
