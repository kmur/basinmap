// 2026-12-31: how well the records cover a genus or family, and why a species has none on our maps. The numbers are counts made
// by data-pipeline/coverage.py; here they become sentences, and only where they say something a reader should know. One place
// for the words, so that every page keeps to the same limits:
//   records in one place are a count, never called an error or a bias that is proved;
//   no records is no sign that a species is rare, gone or was never there, and many are no measure of how many animals live there;
//   where the records are is not where a genus is most diverse; a name, a type locality and a record are three things.
// Unit-tested in tests/coverage.test.mts.
import { fetchWithin } from "./fetchwithin.ts";
import { counted } from "./count.ts"; // 2027-01-02

export interface Sources { of: number; sets: [string, number][]; kinds: [string, number][]; lands: [string, number][] }
export interface Measures { n: number; on: number; why: [number, number, number, number]; rec: number; top: [string, number][]; basins: number; most: [string, number] | []; in: number; gbif: number; usable: number; gone?: number; fossil?: number; src?: Sources; names?: string[]; asked?: string }
/** [GBIF records, with coordinates, reason: 0 none, 1 no usable place, 2 only a country, 3 other, -1 extinct, Red List] */
export type Unmapped = [number, number, number, string];

const CROWDED = 0.9, ONE_BASIN = 0.8, ENOUGH = 50, FEW_SPECIES = 5; // coverage.py has the same
const num = (n: number) => n.toLocaleString("en-US");
const many = (n: number, one: string, more = `${one}s`) => `${num(n)} ${n === 1 ? one : more}`;
/** Never "100%" of something that is not all of it, nor "0%" of something that is there. */
export const share = (part: number, all: number): string => { const p = (100 * part) / all; return part === all ? "all" : p > 99 ? "more than 99%" : p < 1 ? "less than 1%" : `${Math.round(p)}%`; };
const SMALL = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
const word = (n: number) => SMALL[n] ?? num(n);
const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const fewMapped = (m: Measures): boolean => m.n >= FEW_SPECIES && m.n - m.on >= m.n / 2;
export const crowded = (m: Measures): boolean => m.n >= FEW_SPECIES && m.rec >= ENOUGH && m.on > 2 && m.top.reduce((a, t) => a + t[1], 0) >= CROWDED * m.rec && m.basins >= 5 && Number(m.most[1]) >= ONE_BASIN * m.in;

/** "22 recognized species: 8 with mapped records and 14 without." `off`: species of the genus that no map of ours is meant to have. */
export function countLine(m: Measures, off = 0): string {
  const all = m.n + off, without = all - m.on;
  if (!all) return m.gone ? `${many(m.gone, "extinct species", "extinct species")}, and none living.` : "";
  const parts = !m.on ? `none has a mapped record` : !without ? (all === 1 ? "with mapped records" : `all with mapped records`) : `${num(m.on)} with mapped records and ${num(without)} without`;
  return `${many(all, "recognized species", "recognized species")}${m.on ? ":" : ","} ${all === 1 && !m.on ? "without a mapped record" : parts}.${m.gone ? ` ${many(m.gone, "more is", "more are")} extinct.` : ""}`;
}

/** The short text and what it rests on; null where the records give no reason to speak. `what`: genus or family. */
export function summaryOf(m: Measures | undefined, what: "genus" | "family"): { title: string; text: string; facts: string[] } | null {
  if (!m || !m.n || m.fossil) return null; // of fossils a map of rivers says nothing
  const few = fewMapped(m), packed = crowded(m);
  if (!few && !packed) return null;
  const without = m.n - m.on, two = m.top.reduce((a, t) => a + t[1], 0), source = m.src?.sets[0];
  const oneSource = source && m.src && source[1] >= m.src.of / 2 && m.src.of >= ENOUGH ? source : null;
  const text: string[] = [];
  const said = few ? `${upper(without === m.n ? "none" : num(without))} of the ${num(m.n)} recognized species ${without === m.n ? "has a mapped record" : without === 1 ? "has no mapped record" : "have no mapped records"}.` : "";
  if (packed) text.push(`${upper(share(two, m.rec))} of the mapped records belong to two species${oneSource ? ", most of them from one dataset" : ""}.`);
  if (said) text.push(said);
  if (m.on) text.push(`The map may say more about where people looked and published than about where the ${what} is most diverse.`);
  return { title: packed ? "Uneven coverage" : m.on ? "Many species without records" : "No mapped records", text: text.join(" "), facts: factsOf(m) };
}

const KIND: Record<string, string> = { PRESERVED_SPECIMEN: "museum specimens", HUMAN_OBSERVATION: "observations by people", MATERIAL_SAMPLE: "samples, often for genetics", MACHINE_OBSERVATION: "observations by instruments", MATERIAL_CITATION: "specimens cited in papers", OCCURRENCE: "records of no stated kind", OBSERVATION: "observations", LIVING_SPECIMEN: "living specimens", FOSSIL_SPECIMEN: "fossils" };
const country = (code: string): string => { try { return new Intl.DisplayNames(["en"], { type: "region" }).of(code) || code; } catch (_err) { return code; } };
const list = (parts: string[]) => (parts.length < 2 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`);

/** Every number a summary rests on, as sentences. Plain text. */
export function factsOf(m: Measures): string[] {
  const out: string[] = [], without = m.n - m.on, [none, place, land, other] = m.why;
  if (without) out.push(`Why ${m.on ? `${word(without)} of the ${num(m.n)} species ${without === 1 ? "is" : "are"} not` : `none of the ${num(m.n)} species is`} on the map: ${list([none ? `${word(none)} ${none === 1 ? "has" : "have"} no record on GBIF` : "", place ? `${word(place)} ${place === 1 ? "has" : "have"} records there, but none with a place that can be used` : "",
    land ? `of ${word(land)} only the country is known` : "", other ? `${word(other)} ${other === 1 ? "has" : "have"} records that our map leaves out or does not have yet` : ""].filter(Boolean))}.`);
  if (m.rec && m.on > 1 && m.top.length > 1) out.push(`${num(m.rec)} mapped records in ${many(m.basins, "river basin")}. The most recorded species: ${m.top.map((t, i) => `${m.names?.[i] || t[0]} (${num(t[1])})`).join(" and ")}.${m.most.length && m.basins > 1 ? ` The basin with most holds ${share(m.most[1]!, m.in)} of the records.` : ""}`);
  if (m.gbif > m.usable) out.push(`GBIF has ${counted(m.gbif, "record")} of these species, ${num(m.gbif - m.usable)} of them without a place that can be used.`);
  if (m.src && m.src.of) {
    const s = m.src, main = s.kinds[0];
    out.push(`The largest source: “${s.sets[0][0]}”, with ${share(s.sets[0][1], s.of)} of the records that have a place.${main ? ` ${upper(share(main[1], s.of))} of them are ${KIND[main[0]] || "of another kind"}.` : ""}${s.lands.length ? ` ${s.lands[0][1] === s.of ? `All are from ${country(s.lands[0][0])}` : `By country: ${list(s.lands.map(([c, n]) => `${country(c)} ${share(n, s.of)}`))}`}.` : ""}`);
  }
  return out;
}

export const LIMITS = "These are counts of published records. They cannot say why a place has none: nobody may have looked, a survey may not be published, or the species may not live there. Few records do not make a species rare, and many do not make it common.";

const esc = (s: any) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export function summaryHtml(m: Measures | undefined, what: "genus" | "family"): string {
  const s = summaryOf(m, what);
  if (!s) return "";
  return `<div class="cov-note"><p><strong>${esc(s.title)}.</strong> ${esc(s.text)}</p>
    <details><summary>What this is based on</summary><ul>${s.facts.map((f) => `<li>${esc(f)}</li>`).join("")}</ul><p>${esc(LIMITS)}</p>
    <p>Recognized: accepted by the Catalogue of Life and not called extinct there.${m?.asked ? ` Counted at GBIF on ${esc(new Date(`${m.asked}T12:00:00Z`).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" }))}.` : ""}</p></details></div>`;
}

/** Why a species is not on our maps, in a sentence or two. `gbif`: undefined when we have not asked. */
export function reasonOf(u: Unmapped | undefined, o: { extinct?: boolean; withheld?: boolean } = {}): { title: string; text: string } {
  const [n, placed, why] = u || [0, 0, -2, ""];
  const gone = why === -1 || o.extinct, records = many(n, "record");
  const name = gone ? "The Catalogue of Life lists this species as extinct" : "The Catalogue of Life recognizes this species";
  if (!u) return { title: "No mapped records", text: "None of our maps has a record of it. The link below shows what GBIF has today." };
  if (!n) return { title: gone ? "No records" : "No records yet", text: `${name}, but GBIF has no record of it.${gone ? "" : " It may live where nobody has looked, or what was found is not published there."}` };
  if (why === 2) return { title: "No place known", text: `${name}. GBIF has ${records}, but for ${n === 1 ? "it" : "those with a position"} the source knows only the country and gives the middle of it. That is not a place where the species was found, so it is on no river here.` };
  if (!placed) return { title: "No place published", text: `${name}. GBIF has ${records}, ${n === 1 ? "and it has no" : "none of them with a"} position that can be used, so ${n === 1 ? "it" : "they"} cannot be drawn as points.${o.withheld ? " Publishers often hold back the places of species that collectors look for." : ""}` };
  return { title: "Not on our map", text: `${name}. GBIF has ${records}, ${num(placed)} with a position, but none is on our map: ${placed === 1 ? "it lies" : "they lie"} out at sea, ${placed === 1 ? "is a fossil, was" : "are fossils, were"} set aside by our checks, or came after the map was made.` };
}

/** The same, short, for a line in a list. */
export function reasonShort(u: Unmapped | undefined): string {
  if (!u) return "no mapped records";
  return !u[0] ? "no record on GBIF" : u[2] === 2 ? "only the country is known" : !u[1] ? `${many(u[0], "GBIF record")}, no usable place` : "not on our map";
}

// --- the files ---------------------------------------------------------------------------------------------------------------

const parts: Record<string, Promise<any> | undefined> = {};
const once = (path: string): Promise<any> => (parts[path] ??= fetchWithin(path).then((r) => (r.ok ? r.json() : null)).catch(() => { parts[path] = undefined; return null; }));
/** One species without mapped records; undefined when it has some, or the file cannot be read. */
export const unmapped = async (key: string): Promise<Unmapped | undefined> => (await once("/coverage-species.json"))?.[key];
export const allUnmapped = (): Promise<Record<string, Unmapped> | null> => once("/coverage-species.json");
const measuresOf = async (what: "genus" | "family", name: string): Promise<Measures | undefined> => (await once(`/coverage/${what}-${name.slice(0, 1).toLowerCase()}.json`))?.[name];
export { measuresOf };

/** Put a genus' or family's note in a box; an empty box where there is nothing to say. */
export async function fillCoverage(box: HTMLElement | null, what: string, name: string): Promise<void> {
  if (!box) return;
  box.innerHTML = "";
  if (what !== "genus" && what !== "family") return;
  box.dataset.of = name;
  const html = summaryHtml(await measuresOf(what, name), what);
  if (box.dataset.of === name) box.innerHTML = html; // another one was chosen meanwhile
}
