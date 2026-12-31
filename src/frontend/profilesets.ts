// 2026-12-26: which basins an environmental profile stands on. profiles.json of a map counts every basin with a record, so
// two jars from Canada and the United States gave the cardinal tetra a coldest basin of -4.9 °C. Here each of a species'
// basins is judged by the rules and lists of the river pages (riverlife.ts, nativity.ts), and the ranges are worked out
// from the basins that a reader chooses. What is left out keeps its reason, for the list under the profile.
// Pure functions (unit-tested in tests/profilesets.test.mts); values from basin-env-<region>.json (data-pipeline/basin_env.py).
import { labelId, labelName, liteOf, standingOf, type Standing } from "./riverlife.ts";
import { saidOf } from "./nativity.ts";

export type ProfileSet = "native" | "checked" | "all";
export const PROFILE_SETS: { id: ProfileSet; name: string; about: string }[] = [
  { id: "native", name: "Native basins", about: "Basins where it is documented or presumed native. Introduced and possibly introduced populations and uncertain records are left out." },
  { id: "checked", name: "Records passing checks", about: "Native and introduced basins alike. Left out: uncertain records (strays, fossils, old names) and basins outside the area of its other records." },
  { id: "all", name: "All published records", about: "Every basin with a record, strays and mistakes included. One mislabeled jar can set the lowest or the highest value." },
];

export interface BasinUse {
  id: string;
  records: number;
  first: number; // year of the first dated record; 0: undated
  country: string; // ISO code with most of the basin's records
  standing: Standing;
  label: string; // "Documented native", "Uncertain record", ...
  why: string;
  checked: string; // its published source
  abroad?: boolean; // in a part of the world where it is a stray, yet recorded there again and again (recordquality.ts)
  passes: boolean; // geographic and quality checks
  native: boolean; // passes, and documented or presumed native (or a fish of the sea, which nobody brought)
}

export interface SpeciesFacts { key: string; name: string; family: string; map: string; bbox?: number[] | null }

/** A basin whose centre lies further than this outside the box of the species' records is outside its area. The box leaves
 *  out the records a map hides as far-off (far_records.py). Half the width of a very large level 6 basin, so that a basin
 *  on the edge stays in. */
export const EDGE_DEG = 3;
const outside = (bbox: number[] | null | undefined, lon: unknown, lat: unknown): boolean => {
  if (!Array.isArray(bbox) || bbox.length !== 4 || !bbox.every(Number.isFinite) || typeof lon !== "number" || typeof lat !== "number") return false;
  const [w, s, e, n] = bbox;
  if (lat < s - EDGE_DEG || lat > n + EDGE_DEG) return true;
  return w <= e ? lon < w - EDGE_DEG || lon > e + EDGE_DEG : lon < w - EDGE_DEG && lon > e + EDGE_DEG;
};
const FAR_WHY = "Far from the area of all its other records: a museum or aquarium specimen, a released animal, a wrong name or a mistyped position are all possible.";

/** Every basin of a species, judged. `rows`: species_basins.json, [basin, first year, records, records stated introduced];
 *  `env`: basin -> its row of basin-env (Pfafstetter code, centre); `lists`: region -> published lists (nativity.ts). */
export function judgeBasins(sp: SpeciesFacts, rows: any[], info: Record<string, any>, env: Map<string, any[]>, lite: any, lists: Record<string, any>): BasinUse[] {
  const extra = liteOf(lite, sp.key);
  const out: BasinUse[] = [];
  const seen = new Set<string>();
  for (const r of rows || []) {
    const id = String(r?.[0] ?? "");
    if (!/^\d{6,12}$/.test(id) || seen.has(id)) continue;
    seen.add(id);
    const at = env.get(id), pfaf = String(at?.[0] || "");
    const country = String(info?.[id]?.[1] || ""), here = /^[A-Z]{2}$/.test(country) ? [country] : [];
    const records = Number(r[2]) || 0, introduced = Number(r[3]) || 0;
    const st = standingOf({ scientificName: sp.name, taxonKey: sp.key, family: sp.family, map: sp.map, count: records, firstYear: Number(r[1]) || 0, est: introduced ? { introduced } : undefined }, id, here, extra.griis, extra.away, pfaf, extra.sea,
      pfaf ? saidOf(lists[id[0]], sp.name, [pfaf], here) : null);
    // a list or a publisher that knows the species there outweighs the distance
    const far = outside(sp.bbox, at?.[1], at?.[2]) && !introduced && !(st.standing === "introduced" && st.checked) && !(st.standing === "maybe" && st.by === "stray") && labelId(st) !== "native";
    const standing: Standing = far ? "doubtful" : st.standing;
    out.push({ id, records, first: Number(r[1]) || 0, country, standing, label: far ? "Uncertain record" : labelName(st), why: far && st.standing !== "doubtful" ? FAR_WHY : st.why, checked: far && st.standing !== "doubtful" ? "" : st.checked,
      ...((st.by === "stray" && standing === "maybe") || (st.by === "local" && standing === "introduced" && extra.away.split(" ").some((a: string) => a[0] === id[0])) ? { abroad: true } : {}), passes: standing !== "doubtful", native: standing === "wild" || (standing === "sea" && !introduced) });
  }
  return out;
}

export const basinsOfSet = (uses: BasinUse[], set: ProfileSet): BasinUse[] => uses.filter((b) => (set === "all" ? true : set === "checked" ? b.passes : b.native));

/** Fewer basins than this, where others pass the checks, are too thin a base for a range. */
export const FEW_NATIVE = 3;
/** The set shown at first: native basins; where there are hardly any on record, those that pass the checks; else all. */
export function defaultSet(uses: BasinUse[]): ProfileSet {
  const native = basinsOfSet(uses, "native").length, checked = basinsOfSet(uses, "checked").length;
  return native && (native >= FEW_NATIVE || native === checked) ? "native" : checked ? "checked" : "all";
}

/** As data-pipeline/spread.py: lowest, 10th, 25th, 50th, 75th, 90th percentile and highest. */
const AT = [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1];
function quantile(sorted: number[], q: number): number {
  const pos = (sorted.length - 1) * q, lo = Math.floor(pos), hi = Math.min(lo + 1, sorted.length - 1);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}
const tenth = (v: number) => Math.round(v * 10) / 10;

/** The chosen basins' ranges in the form of profiles.json for one species, so that profile.ts reads both alike.
 *  `columns`: of basin-env. */
export function profileFrom(uses: BasinUse[], env: Map<string, any[]>, columns: string[]): { n: number; v: Record<string, number[]>; m?: { t: number[]; p: number[] } } {
  const with_ = uses.filter((b) => (env.get(b.id) || []).slice(3).some((x) => typeof x === "number"));
  const v: Record<string, number[]> = {};
  const months: Record<string, (number | null)[]> = { t: [], p: [] };
  columns.forEach((name, i) => {
    if (i < 3) return;
    const pairs = with_.map((b) => [env.get(b.id)![i], b.records || 1]).filter(([x]) => typeof x === "number") as [number, number][];
    const month = /^([tp])\d\d$/.exec(name);
    if (!pairs.length) { if (month) months[month[1]].push(null); return; }
    pairs.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const values = pairs.map(([x]) => x);
    if (month) { months[month[1]].push(tenth(quantile(values, 0.5))); return; }
    const half = pairs.reduce((a, [, w]) => a + w, 0) / 2;
    let sum = 0, weighted = values[values.length - 1];
    for (const [x, w] of pairs) { sum += w; if (sum >= half) { weighted = x; break; } }
    v[name] = [...AT.map((q) => tenth(quantile(values, q))), tenth(weighted)];
  });
  const full = [months.t, months.p].every((m) => m.length === 12 && m.every((x) => x !== null));
  return { n: with_.length, v, ...(full ? { m: months as any } : {}) };
}

/** What was left out, by reason: "2 uncertain, 14 introduced". */
export function leftText(uses: BasinUse[], set: ProfileSet): string {
  const used = new Set(basinsOfSet(uses, set).map((b) => b.id));
  const n = (f: (b: BasinUse) => boolean) => uses.filter((b) => !used.has(b.id) && f(b)).length;
  const parts: [number, string][] = [[n((b) => b.standing === "doubtful"), "with uncertain records only"], [n((b) => b.standing === "introduced"), "where it was introduced"], [n((b) => b.standing === "maybe"), "where it was possibly introduced"], [n((b) => b.standing === "sea"), "with records of a sea fish stated as introduced"]];
  return parts.filter(([k]) => k).map(([k, w]) => `${k.toLocaleString("en-US")} ${w}`).join(", ");
}

/** Every basin of the species, used or left out, with the reason and its own values: a table to check the choice by. */
export function basinsCsv(name: string, uses: BasinUse[], set: ProfileSet, env: Map<string, any[]>, columns: string[], nameOf: (id: string) => string): string {
  const cell = (v: any) => { const t = String(v ?? ""); return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
  const used = new Set(basinsOfSet(uses, set).map((b) => b.id));
  const head = ["species", "hybas_id", "basin", "main_country", "records", "first_year", "used", "label", "why", "checked_against", ...columns.slice(3).filter((c) => !/^[tp]\d\d$/.test(c))];
  const at = columns.map((c, i) => [c, i] as [string, number]).slice(3).filter(([c]) => !/^[tp]\d\d$/.test(c));
  const lines = uses.map((b) => [name, b.id, nameOf(b.id), b.country, b.records, b.first || "", used.has(b.id) ? "yes" : "no", b.label, b.why, b.checked, ...at.map(([, i]) => env.get(b.id)?.[i] ?? "")]);
  return [head, ...lines].map((r) => r.map(cell).join(",")).join("\n") + `\n# used: ${PROFILE_SETS.find((s) => s.id === set)!.name}. Labels are basinmap.org's best estimates; no expert has reviewed them. Values: BasinATLAS v1.0 (CC BY 4.0).\n`;
}
