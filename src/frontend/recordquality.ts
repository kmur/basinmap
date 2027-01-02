// 2026-12-31: which records stand for a species' range, and which are only questions about it. One place for the rules that
// several pages share; nothing here names a species. The evidence is GBIF's own (positions, years, what the publisher says
// about establishment) and the flags of the map builds (data-pipeline/far_records.py). Three kinds:
//   questionable  records far from the rest of their kind, few and not repeated: out of ranges, communities and threatened lists
//   maybe settled the same place, but recorded there again and again in recent years: listed as possibly introduced
//   accepted      everything else, also populations that a publisher or a national list calls introduced
// No record is dropped: each keeps its count, its reason and a link to it on GBIF.
// Unit-tested in tests/recordquality.test.mts.
import { counted } from "./count.ts"; // 2027-01-02
import { regionsOfCountry } from "./countryregions.ts";
import { COL_XR_CHECKLIST } from "./gbifrecords.ts";

/** Recorded this often, all of it since this year: more than a jar with a wrong label. A museum's old series can be one lot. */
export const AGAIN = { records: 20, since: 1980, years: 3 };
/** `last` is not in every file; without it the first year has to do. */
export function recordedAgain(records: unknown, first: unknown, last: unknown = 0): boolean {
  const n = Number(records) || 0, from = Number(first) || 0, to = Number(last) || 0;
  return n >= AGAIN.records && from >= AGAIN.since && (!to || to - from >= AGAIN.years);
}

/** far-basins.json (data-pipeline/far_levels.py): species whose records in a great river basin were all flagged. Releases built
 *  before 2026-12-31 lost the flags at that level; a list that has its own is left alone. */
export function withFar(entry: any, map: string, version: string, basin: string, doc: any): any {
  const here = doc && doc.schema === "basinmap-far-basins/1" && doc.maps?.[map] === version ? doc.basins?.[basin] : null;
  if (!here || !entry || !Array.isArray(entry.species)) return entry;
  return { ...entry, species: entry.species.map((s: any) => (s.far === undefined && here[String(s.taxonKey)] ? { ...s, far: Math.min(Number(s.count) || 0, Number(here[String(s.taxonKey)])) } : s)) };
}

/** Is a species a stray in every part of the world that this country has basins in? `away`: species-lite.json's third column. */
export function strayInCountry(away: string, country: string): boolean {
  const regions = regionsOfCountry(country), from = String(away || "").split(" ").map((a) => a[0]).filter(Boolean);
  return Boolean(regions && from.length) && [...regions].every((r) => from.includes(r));
}

/** cooccurrence.json's entry for one species, counted anew over its accepted basins only, and leaving out other species that are
 *  strays there themselves. `rows`: species_basins.json's species; `awayOf`: species-lite.json's third column. */
export function companions(rows: Record<string, any[]>, key: string, accepted: Set<string>, awayOf: (key: string) => string): { basins: number; with: [string, number][] } {
  const out: [string, number][] = [];
  for (const [k, list] of Object.entries(rows || {})) {
    if (k === key) continue;
    let n = 0;
    let away: string | null = null;
    for (const r of list || []) {
      const id = String(r[0]);
      if (!accepted.has(id)) continue;
      away ??= awayOf(k);
      if (away && !(Number(r[3]) > 0) && away.split(" ").some((a) => a[0] === id[0]) && !recordedAgain(r[2], r[1])) continue;
      n++;
    }
    if (n) out.push([k, n]);
  }
  return { basins: accepted.size, with: out.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])) };
}

/** The records of one species around a place, on gbif.org: a box of `half` degrees about the basin's middle. */
export function gbifAround(key: unknown, keyType: string, lon: number, lat: number, half = 3): string {
  const f = (n: number) => String(Math.round(n * 100) / 100);
  const w = f(Math.max(-180, lon - half)), e = f(Math.min(180, lon + half)), s = f(Math.max(-90, lat - half)), n = f(Math.min(90, lat + half));
  const box = `POLYGON((${w} ${s},${e} ${s},${e} ${n},${w} ${n},${w} ${s}))`;
  return `https://www.gbif.org/occurrence/search?${keyType === "col" ? `checklist_key=${COL_XR_CHECKLIST}&` : ""}taxon_key=${encodeURIComponent(String(key))}&geometry=${encodeURIComponent(box)}`;
}

export interface Judged { id: string; records: number; first: number; country: string; passes: boolean; label: string; why: string; abroad?: boolean }

/** The block "Records to check" of a species report: every basin that the checks set apart, with the reason and the records
 *  themselves. "" when there are none. */
export function toCheckHtml(uses: Judged[], nameOf: (id: string) => string, countryOf: (code: string) => string, link: (id: string) => string, esc: (s: any) => string): string {
  const known = uses.filter((u) => u.abroad && u.label === "Documented introduced").sort((a, b) => b.records - a.records).slice(0, 10);
  const apart = uses.filter((u) => !u.passes).sort((a, b) => b.records - a.records);
  const abroad = uses.filter((u) => u.passes && u.abroad && u.label !== "Documented introduced").sort((a, b) => b.records - a.records);
  if (!apart.length && !abroad.length && !known.length) return "";
  const n = apart.reduce((a, u) => a + u.records, 0), all = uses.reduce((a, u) => a + u.records, 0);
  const few = apart.slice(0, 40);
  const line = (u: Judged) => `<li><strong>${esc(nameOf(u.id))}</strong>${u.country ? `, ${esc(countryOf(u.country))}` : ""}: ${u.records.toLocaleString("en-US")} record${u.records === 1 ? "" : "s"}${u.first ? `, the first of ${esc(u.first)}` : ""}. ${esc(u.why)}${link(u.id) ? ` <a href="${esc(link(u.id))}" target="_blank" rel="noopener noreferrer">See them on GBIF ↗</a>` : ""}</li>`;
  return `${!apart.length && !abroad.length ? "" : `<h3>Records to check</h3>${!apart.length ? "" : `
    <p class="muted-note">${n.toLocaleString("en-US")} of its ${counted(all, "record")} in basins look${n === 1 ? "s" : ""} out of place. ${n === 1 ? "It stays on GBIF and in the tables, but does" : "They stay on GBIF and in the tables, but do"} not count toward its habitat, the species found with it, or the first view of the map.</p>
    <ul class="to-check">${few.map(line).join("")}</ul>
    ${apart.length > few.length ? `<p class="muted-note">And ${(apart.length - few.length).toLocaleString("en-US")} more basins.</p>` : ""}`}${abroad.length ? `
    <p class="muted-note">Possibly introduced, far from its home rivers. These records count in the lists of those rivers, marked so, but not toward its native habitat.</p>
    <ul class="to-check">${abroad.map(line).join("")}</ul>` : ""}`}${!known.length ? "" : `<h3>Introduced far from home</h3>
    <p class="muted-note">A published source names it there. These records count in the lists of those rivers, marked as introduced, but not toward its native habitat.</p>
    <ul class="to-check">${known.map(line).join("")}</ul>`}`;
}
