// 2026-12-26: "Sampling history" of a river: when its records were made and who supplied them. A species list is only as
// good as the looking behind it: a river may have been fished out by one expedition in 1910 and never again. Shown small
// under "This river through time" (river.ts) and on the basin card (app.ts). Pure functions, tested in
// tests/sampling.test.mts. Collectors are named only where they have a page on /collector and their fish were
// caught in this basin (basin-collectors.json, data-pipeline/basin_collectors.py); other people's names are not shown.
import { LIFE_SKIP } from "./riverlife.ts";

export interface EraCount { id: "old" | "mid" | "new" | "none"; name: string; n: number }
export interface Sampling { records: number; dated: number; median: number; eras: EraCount[]; sources: { name: string; n: number }[]; specimens: number; years: Record<string, number> }
export interface CollectorHere { id: string; name: string; n: number; from: number; to: number }

const num = (x: any) => Number(x) || 0;
const said = (n: number) => n.toLocaleString("en-US");

/** The lists of all maps (as mergeLife takes them) in one. The watch list repeats other maps' records. */
export function samplingOf(lists: { id: string; entry: any }[]): Sampling {
  const years: Record<string, number> = {};
  const sources = new Map<string, number>();
  let records = 0, specimens = 0;
  for (const { id, entry } of lists) {
    if (!entry || id === "invasive-watch" || LIFE_SKIP.has(id)) continue;
    records += num(entry.basin?.occurrence_count);
    specimens += num(entry.basis_of_record?.PRESERVED_SPECIMEN);
    for (const [y, n] of Object.entries(entry.temporal_histogram || {})) if (num(y) > 0) years[y] = (years[y] || 0) + num(n);
    for (const d of entry.datasets || []) sources.set(String(d.datasetName), (sources.get(String(d.datasetName)) || 0) + num(d.count)); // iNaturalist stands there under several keys
  }
  const sum = (from: number, to: number) => Object.entries(years).reduce((a, [y, n]) => a + (num(y) >= from && num(y) <= to ? n : 0), 0);
  const dated = sum(1, 9999);
  let median = 0, passed = 0;
  for (const y of Object.keys(years).map(Number).sort((a, b) => a - b)) { passed += years[y]; if (passed * 2 >= dated) { median = y; break; } }
  return { records, dated, median, years, specimens, sources: [...sources].map(([name, n]) => ({ name, n })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)),
    eras: [{ id: "old", name: "Before 1950", n: sum(1, 1949) }, { id: "mid", name: "1950 to 1999", n: sum(1950, 1999) }, { id: "new", name: "2000 or later", n: sum(2000, 9999) }, { id: "none", name: "No year given", n: Math.max(0, records - dated) }] };
}

/** "41%", and never 0% or 100% for what is not. */
export function share(n: number, of: number): string {
  const p = of ? (n / of) * 100 : 0;
  return p > 0 && p < 1 ? "under 1%" : p > 99 && p < 100 ? "over 99%" : `${Math.round(p)}%`;
}

/** "most" from 55% on: "most" beside 50% reads as a mistake. */
const MOST = 0.55;
const bulk = (s: Sampling) => (Math.max(...s.eras.map((e) => e.n)) >= s.records * MOST ? "most" : "about half of the");

/** The main point in a few words, for the closed line on the card. */
export function samplingShort(s: Sampling): string {
  const [old, mid, late, none] = s.eras.map((e) => e.n * 2 > s.records);
  return !s.dated ? "no record has a year" : none ? `${bulk(s)} records have no year` : old ? `${bulk(s)} records are from before 1950` : mid ? `${bulk(s)} records are from 1950 to 1999` : late ? `${bulk(s)} records are from 2000 or later` : "records from several periods";
}

const GAP = 25;
const FEW = 10;

/** One to three plain sentences: when most records were made, and the longest silence. */
export function samplingText(s: Sampling, now: number): string {
  const [old, mid, late, none] = s.eras.map((e) => e.n * 2 > s.records);
  if (!s.dated) return "None of these records gives a year, so nothing can be said about change over time.";
  const lead = bulk(s) === "most" ? "Most of these" : "About half of these";
  const out = [none ? `${lead} records give no year, so when they were made is unknown.`
    : old ? `${lead} records are from before 1950. The list shows more of what lived here then than of the river today.`
    : mid ? `${lead} records are from 1950 to 1999. Later changes may be missing.`
    : late ? `${lead} records are from 2000 or later. The time before is covered more thinly.`
    : "No single period holds more than half of the records."];
  if (s.records < FEW) out.push(`With only ${s.records} record${s.records === 1 ? "" : "s"}, that is chance more than history.`);
  const ys = Object.keys(s.years).filter((y) => s.years[y] > 0).map(Number).sort((a, b) => a - b);
  let gap: [number, number] = [0, 0];
  ys.forEach((y, i) => { const next = ys[i + 1] ?? now; if (next - y > gap[1] - gap[0]) gap = [y, next]; });
  if (gap[1] - gap[0] >= GAP) out.push(gap[0] === ys[ys.length - 1] ? `None is dated after ${gap[0]}.` : `None is dated between ${gap[0]} and ${gap[1]}.`);
  return out.join(" ");
}

/** The people with a page of ours whose fish were caught in these level 6 basins, most records first. */
export function collectorsIn(doc: any, basins: string[]): CollectorHere[] {
  const out = new Map<string, CollectorHere>();
  for (const b of basins) for (const [id, n, from, to] of doc?.basins?.[b] || []) {
    const name = String(doc.people?.[id] || "");
    if (!name) continue;
    const had = out.get(id) || { id, name, n: 0, from: 0, to: 0 };
    out.set(id, { ...had, n: had.n + num(n), from: from && had.from ? Math.min(had.from, from) : from || had.from, to: Math.max(had.to, num(to)) });
  }
  return [...out.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
}

/** The block without its heading. */
export function samplingHtml(s: Sampling, people: CollectorHere[], now: number, esc: (x: any) => string): string {
  if (!s.records) return "";
  const eras = s.eras.filter((e) => e.n || e.id !== "none");
  const top = s.sources.slice(0, 3);
  const years = (p: CollectorHere) => (p.from ? ` (${p.from}${p.to > p.from ? `–${p.to}` : ""})` : "");
  return `<p class="sam-said">${esc(samplingText(s, now))}</p>
    <div class="sam-bar" aria-hidden="true">${eras.filter((e) => e.n).map((e) => `<i class="sam-${e.id}" style="flex-grow:${e.n}" title="${esc(`${e.name}: ${said(e.n)} (${share(e.n, s.records)})`)}"></i>`).join("")}</div>
    <ul class="sam-eras">${eras.map((e) => `<li><i class="sam-${e.id}" aria-hidden="true"></i>${esc(e.name)} <strong>${said(e.n)}</strong> <span>${share(e.n, s.records)}</span></li>`).join("")}</ul>
    <dl class="sam-facts">${s.dated >= FEW ? `<dt>Middle year</dt><dd>${s.median}: at least half of the ${s.dated < s.records ? "dated " : ""}records are from then or earlier</dd>` : ""}
      ${top.length ? `<dt>Main sources</dt><dd>${top.map((d) => `${esc(d.name)} (${share(d.n, s.records)})`).join("; ")}${s.sources.length > top.length ? `; ${s.sources.length - top.length} more` : ""}. ${s.specimens ? `Preserved specimens: ${share(s.specimens, s.records)} of the records.` : "No preserved specimens."}</dd>` : ""}
      ${people.length ? `<dt>Collectors</dt><dd>Records in collections: ${people.map((p) => `<a href="/collector?who=${esc(encodeURIComponent(p.id))}">${esc(p.name)}</a> ${said(p.n)}${years(p)}`).join("; ")}</dd>` : ""}</dl>
    <details class="sam-how"><summary>How to read this</summary><p>These are the records on our maps, by the year their publishers give for the catch or the sighting. ${people.length ? "Collectors are named only if we have a page on them and a museum places their fish in this basin; the numbers leave out records without coordinates, and can include fishes that are not on our maps. " : ""}Many records name no collector, old museum records above all, so nobody can be ranked from them. We do not show the names of private observers.</p></details>`;
}
