// 2026-12-31: what the numbers on the pages of people count, in plain words (Ken: figures that do not claim a whole life's work, names
// that are no longer used told apart by reason, and records without a place or year shown as such). Pages: ichthyologists.ts and
// collectors.ts. Unit-tested in tests/peoplefacts.test.mts.
import type { Rec } from "./collectors.ts";

type Esc = (s: any) => string;
const count = (n: number, one: string, more = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : more}`;

// ---------------------------------------------------------------- names no longer in use

/** Why the Catalogue of Life no longer uses a name (`why_gone` in data-pipeline/ichthyologists.py). */
export type Why = "older" | "own" | "younger" | "unsure" | "used" | "spelling";
export const WHYS: [Why, string, (short: string) => string][] = [
  ["older", "The species already had a name", () => "Somebody else had named the same species before, and the older name stands. Biologists call the later one a junior synonym."],
  ["own", "Named twice by the same author", (short) => `${short} had given the same species another name, earlier or in the same year, and that one is used today.`],
  ["younger", "Replaced by a younger name", () => "The name used today is the later one. That happens when the first name was already taken by another animal, or was given to a different fish than people thought. The Catalogue does not say which."],
  ["unsure", "Not settled", () => "The Catalogue marks the name as ambiguous: it has been used for more than one species, or it is not certain which one was meant."],
  ["used", "An earlier author’s name", (short) => `The same name, or nearly the same, that somebody else had given before. ${short} most likely used it and did not propose it as new.`],
  ["spelling", "Only another spelling", () => "The same name written another way: a misprint, an ending changed to fit the genus, one i for two. No separate species was described."]];

/** The names by reason, in the order above; a name without a reason counts as older. */
export function goneByReason<T extends { why?: Why }>(gone: T[]): { why: Why; title: string; text: (short: string) => string; rows: T[] }[] {
  return WHYS.map(([why, title, text]) => ({ why, title, text, rows: gone.filter((g) => (g.why || "older") === why) })).filter((x) => x.rows.length);
}
/** Names given to what was taken for a species: without other spellings and names that were somebody else's. */
export const namesGiven = (gone: { why?: Why }[]) => gone.filter((g) => g.why !== "spelling" && g.why !== "used").length;

// ---------------------------------------------------------------- how complete a collector's records are

export interface Coverage { all: number; point: number; placed: number; words: number; nowhere: number; withheld: number; aquarium: number; year: number; entered: number; undated: number; both: number }
/** Every record once in each half: where (point, placed, words, nowhere, withheld, aquarium) and when (year, entered, undated). */
export function coverageOf(records: Rec[]): Coverage {
  const c: Coverage = { all: records.length, point: 0, placed: 0, words: 0, nowhere: 0, withheld: 0, aquarium: 0, year: 0, entered: 0, undated: 0, both: 0 };
  for (const r of records) {
    c[r.x ? "withheld" : r.a ? "aquarium" : r.xy ? (r.v ? "placed" : "point") : r.p ? "words" : "nowhere"]++;
    c[r.y ? "year" : r.e ? "entered" : "undated"]++;
    if (r.y && r.xy && !r.x && !r.a) c.both++;
  }
  return c;
}

const share = (n: number, all: number) => { const p = (n / all) * 100; return p > 0 && p < 1 ? "under 1%" : p < 100 && p > 99 ? "over 99%" : `${Math.round(p)}%`; };

/** A panel with two bars, each of all records, and a sentence on what is missing. */
export function coverageHtml(c: Coverage, short: string, esc: Esc): string {
  if (!c.all) return "";
  const half = (title: string, parts: [number, string, string][]) => {
    const some = parts.filter(([n]) => n);
    return `<h4>${title}</h4><div class="cov" aria-hidden="true">${some.map(([n, tone]) => `<span class="cov-${tone}" style="flex-grow:${n}"></span>`).join("")}</div>
      <ul class="cov-key">${some.map(([n, tone, text]) => `<li><span class="cov-dot cov-${tone}" aria-hidden="true"></span><b>${n.toLocaleString("en-US")}</b> ${text} <span class="rv-care">${share(n, c.all)}</span></li>`).join("")}</ul>`;
  };
  const shown = c.point + c.placed;
  return `<div class="rv-panel" id="coverage"><h3>How complete these records are</h3><p class="rv-care">Both lists count all ${count(c.all, "record")}.</p>
    ${half("Where", [[c.point, "good", "with coordinates from the museum"], [c.placed, "fair", "without them, put on the map by us at the village the label names"], [c.words, "poor", "with a place in words only"], [c.nowhere, "none", "without any place"], [c.withheld, "kept", "whose place we leave out: a threatened or traded species"], [c.aquarium, "tank", "of aquarium fish"]])}
    ${half("When", [[c.year, "good", "with the year of collecting"], [c.entered, "fair", "with only the year in which the museum entered the fish"], [c.undated, "none", "without any year"]])}
    <p class="rv-care">${shown === c.all && c.year === c.all ? "" : `${shown ? `The map can show ${shown.toLocaleString("en-US")} of them.` : "None of them can be put on a map."} ${c.both ? `${c.both.toLocaleString("en-US")} ${c.both === 1 ? "has" : "have"} both a point and a year of collecting.` : "None has both a point and a year of collecting."} `}An empty stretch on the map, or a year without records, can be a gap in the museums’ data. It does not show that ${esc(short)} was not there.</p></div>`;
}

// ---------------------------------------------------------------- fishes named after somebody, near the top

export interface Eponym { s: string; note: string; k?: string; rank?: "genus" | "species" | "subspecies"; n?: string; by?: string; now?: string }

/** Fishes whose species name honors the person and is in use: one of each kind, six at most, and more of a kind only up to four. */
export function pickEponyms(after: Eponym[], kind: (name: string) => string): Eponym[] {
  const open = after.filter((x) => (x.rank ? x.rank === "species" : !/for the genus name/.test(x.note)) && !x.now), seen = new Set<string>(), first: Eponym[] = [], more: Eponym[] = [];
  for (const x of open) { const k = kind(x.s) || x.note; (seen.has(k) ? more : first).push(x); seen.add(k); }
  const chosen = new Set(first.length >= 4 ? first.slice(0, 6) : [...first, ...more].slice(0, 4));
  return open.filter((x) => chosen.has(x));
}

/** One line below the figures; the whole list, with genera and older names, is in the panel "Named after". "" when no species in use is among them. */
export function eponymsLine(after: Eponym[], short: string, kind: (name: string) => string, fish: (s: string, k?: string) => string, esc: Esc): string {
  const some = pickEponyms(after, kind);
  if (!some.length) return "";
  return `<p class="col-eponyms"><b>Named after ${esc(short)}:</b> ${some.map((x) => `<span>${fish(x.s, x.k)}${kind(x.s) ? ` <span class="rv-care">${esc(kind(x.s))}</span>` : ""}</span>`).join(" ")}${after.length > some.length ? ` <button type="button" class="link-btn" data-go="named-after">all ${after.length}</button>` : ""}</p>`;
}
