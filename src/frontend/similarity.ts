// 2026-12-24: how alike the fishes of two basins are, over every map: the usual scores for two species lists, and what the
// difference is made of. Pure; tested in tests/similarity.test.mts. app.ts reads the lists (mergeLife) and draws them in
// "Compared with ...".
//
// With a = species in both, b and c = species in only one:
//   Jaccard a / (a + b + c); Sørensen 2a / (2a + b + c); Simpson a / (a + min(b, c)).
//   Baselga (2010, Global Ecology and Biogeography 19: 134-143, doi 10.1111/j.1466-8238.2009.00490.x): the Sørensen
//   dissimilarity is the part from replacement (1 - Simpson) and the part from one list being poorer (the rest).
// Wild species are the default: carp and trout stocked in both rivers say nothing about their history.

// A species is known by its name, not its GBIF key: where records under an old name were joined to the current one
// (riverlife.ts RENAMES, by place), the name says which fish it is and the key may still be the old one.
import { FAIRLY, completeness, newPerHundred } from "./completeness.ts";

export interface FaunaSpecies { name: string; standing: string; iucn: string; count: number }
export interface Fauna { name: string; records: number; species: FaunaSpecies[]; unread: number; downloads: string[] }
export type FaunaScope = "wild" | "all";

export interface Similarity {
  both: FaunaSpecies[];
  onlyA: FaunaSpecies[];
  onlyB: FaunaSpecies[];
  jaccard: number | null; // null: a basin without species has no score
  sorensen: number | null;
  simpson: number | null;
  replaced: number | null; // Sørensen dissimilarity from replacement
  poorer: number | null; // and from one basin having fewer species
}

/** The species a comparison counts: never the doubtful, nor fishes that live only in the sea. */
export function inScope(f: Fauna, scope: FaunaScope): FaunaSpecies[] {
  return f.species.filter((s) => (scope === "wild" ? s.standing === "wild" : s.standing !== "doubtful" && s.standing !== "sea"));
}

export function similarity(a: Fauna, b: Fauna, scope: FaunaScope): Similarity {
  const la = inScope(a, scope), lb = inScope(b, scope);
  const inA = new Set(la.map((s) => s.name)), inB = new Set(lb.map((s) => s.name));
  const both = la.filter((s) => inB.has(s.name)), onlyA = la.filter((s) => !inB.has(s.name)), onlyB = lb.filter((s) => !inA.has(s.name));
  const out: Similarity = { both, onlyA, onlyB, jaccard: null, sorensen: null, simpson: null, replaced: null, poorer: null };
  if (!la.length || !lb.length) return out;
  const n = both.length, x = onlyA.length, y = onlyB.length;
  out.jaccard = n / (n + x + y);
  out.sorensen = (2 * n) / (2 * n + x + y);
  out.simpson = n / (n + Math.min(x, y));
  out.replaced = 1 - out.simpson;
  out.poorer = Math.max(0, out.simpson - out.sorensen);
  return out;
}

const two = (v: number | null) => (v === null ? "–" : v.toFixed(2));

/** What the scores mean here, in plain words. */
export function readingOf(s: Similarity, a: Fauna, b: Fauna, scope: FaunaScope): string {
  const what = scope === "wild" ? "native species" : "species";
  if (s.jaccard === null) {
    const none = inScope(a, scope).length ? b.name : a.name;
    return `No ${what} recorded in ${none}, so the two cannot be scored.`;
  }
  const total = s.both.length + s.onlyA.length + s.onlyB.length;
  const lead = `${s.both.length.toLocaleString("en-US")} of ${total.toLocaleString("en-US")} ${what} are recorded in both (${Math.round(s.jaccard * 100)}%).`;
  if (!s.onlyA.length && !s.onlyB.length) return `${lead} The two lists are the same.`;
  if (!s.both.length) return `${lead} The two basins share none.`;
  const poor = s.onlyA.length < s.onlyB.length ? a.name : b.name;
  const why = s.replaced! >= 2 * s.poorer! ? "Most of the difference is replacement: each basin has species that the other lacks."
    : s.poorer! >= 2 * s.replaced! ? `Most of the difference is that ${poor} has fewer recorded species, most of them also in the other basin.`
      : `Part of the difference is replacement by other species, and part is that ${poor} has fewer recorded species.`;
  return `${lead} ${why}`;
}

/** Lists from very unequal numbers of records are not comparable without care. "" when they are close. */
export function samplingCaution(a: Fauna, b: Fauna): string {
  return [recordsCaution(a, b), ...[a, b].map((f) => {
    const c = foundOf(f);
    return c && c.coverage < FAIRLY ? `${f.name} is little studied, so shared species may be missing from its list.` : "";
  })].filter(Boolean).join(" ");
}

const foundOf = (f: Fauna) => completeness(inScope(f, "all").map((s) => s.count));

function recordsCaution(a: Fauna, b: Fauna): string {
  const [less, more] = a.records <= b.records ? [a, b] : [b, a];
  const unread = a.unread + b.unread ? " Some maps could not be read, so species may be missing." : "";
  if (less.records && more.records < 3 * less.records) return unread.trim();
  const times = less.records ? Math.round(more.records / less.records) : 0;
  return `${more.name} has ${times ? `about ${times.toLocaleString("en-US")} times as many records as` : "records, and there are none for"} ${less.name}, so some of the difference may be where people have looked.${unread}`;
}

export interface FaunaRow { key: string; label: string; a: string; b: string; diff: string }

/** The comparison table's species rows, over all maps. */
export function faunaRows(a: Fauna, b: Fauna): FaunaRow[] {
  const n = (v: number) => v.toLocaleString("en-US");
  const row = (key: string, label: string, x: number, y: number): FaunaRow => ({ key, label, a: n(x), b: n(y), diff: x === y ? "0" : `${y > x ? "+" : "−"}${n(Math.abs(y - x))}` });
  const count = (f: Fauna, test: (s: FaunaSpecies) => boolean) => inScope(f, "all").filter(test).length;
  const threatened = (s: FaunaSpecies) => s.standing === "wild" && ["CR", "EN", "VU"].includes(s.iucn);
  const toCome = (f: Fauna) => { const c = foundOf(f); return c ? newPerHundred(c) : "too few records"; };
  const all = similarity(a, b, "all"), wild = similarity(a, b, "wild");
  return [
    row("records", "GBIF records, all maps", a.records, b.records),
    row("species", "Species, all maps", inScope(a, "all").length, inScope(b, "all").length),
    { key: "found", label: "New species expected in 100 more records", a: toCome(a), b: toCome(b), diff: "" },
    row("wild", "Native species (documented or presumed)", inScope(a, "wild").length, inScope(b, "wild").length),
    row("introduced", "Introduced or possibly introduced", count(a, (s) => s.standing !== "wild"), count(b, (s) => s.standing !== "wild")),
    row("threatened", "Threatened native species", count(a, threatened), count(b, threatened)),
    { key: "shared", label: "Species in both basins, introduced ones included", a: `${n(all.onlyA.length)} only here`, b: `${n(all.onlyB.length)} only here`, diff: `${n(all.both.length)} shared` },
    { key: "jaccard", label: "Similarity of native species (Jaccard / Sørensen / Simpson)", a: "", b: "", diff: wild.jaccard === null ? "–" : `${two(wild.jaccard)} / ${two(wild.sorensen)} / ${two(wild.simpson)}` },
  ];
}

export function faunaHtml(a: Fauna, b: Fauna, scope: FaunaScope, esc: (s: any) => string): string {
  const s = similarity(a, b, scope);
  const caution = samplingCaution(a, b);
  const tab = (id: FaunaScope, label: string) => `<button type="button" class="life-chip${scope === id ? " on" : ""}" data-fauna="${id}" aria-pressed="${scope === id}">${label}</button>`;
  const score = (label: string, v: number | null, what: string) => `<div class="metric-tile"><div class="metric-label">${label}</div><div class="metric-value">${two(v)}</div><div class="metric-note">${what}</div></div>`;
  const list = (title: string, rows: FaunaSpecies[]) => (rows.length ? `<details class="fauna-list"><summary>${esc(title)} (${rows.length.toLocaleString("en-US")})</summary><p>${[...rows].sort((x, y) => x.name.localeCompare(y.name)).map((x) => `<em>${esc(x.name)}</em>`).join(", ")}</p></details>` : "");
  return `<div class="fauna">
    <div class="life-chips" role="group" aria-label="Species compared">${tab("wild", "Native species")}${tab("all", "With introduced species")}</div>
    <p>${esc(readingOf(s, a, b, scope))}</p>
    ${caution ? `<p class="muted-note">${esc(caution)}</p>` : ""}
    ${s.jaccard === null ? "" : `<div class="metric-grid">${score("Jaccard", s.jaccard, "Share of all their species that both have")}${score("Sørensen", s.sorensen, "The same, with shared species counted twice")}${score("Simpson", s.simpson, "Share of the shorter list that the longer one has too")}</div>
    <p class="muted-note">0 is nothing in common, 1 is the same. Sørensen difference ${two(1 - s.sorensen!)}: ${two(s.replaced)} from replacement and ${two(s.poorer)} from one basin having fewer species (<a href="https://doi.org/10.1111/j.1466-8238.2009.00490.x" target="_blank" rel="noopener">Baselga 2010</a>). From recorded species on every map; doubtful species and sea fishes are left out.</p>`}
    ${list("In both", s.both)}${list(`Only in ${a.name}`, s.onlyA)}${list(`Only in ${b.name}`, s.onlyB)}
  </div>`;
}

/** The same in one paragraph, for the copied table and the printable report. */
export function similarityNote(a: Fauna, b: Fauna): string {
  const downloads = [...new Set([...a.downloads, ...b.downloads])];
  return [readingOf(similarity(a, b, "wild"), a, b, "wild"), samplingCaution(a, b),
    "Similarity is from recorded species on every map: Jaccard = shared / all; Sørensen = 2 × shared / (2 × shared + unshared); Simpson = shared / the shorter list (Baselga 2010, doi:10.1111/j.1466-8238.2009.00490.x). Doubtful species and sea fishes are left out.",
    downloads.length ? `GBIF downloads counted: ${downloads.map((d) => `doi:${d.replace(/^(doi:|https:\/\/doi\.org\/)/, "")}`).join(", ")}.` : ""]
    .filter(Boolean).join(" ");
}
