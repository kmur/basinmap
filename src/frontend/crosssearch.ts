// Stage 16 part 2: search across datasets. The taxon search also looks in the other maps listed in
// releases/datasets.json and offers "open in <map>" links. Pure helpers (unit-tested in
// tests/crosssearch.test.mts); app.ts loads each map's species index on first use.

import { readCode } from "./fishcodes.ts";
import { fold } from "./globalsearch.ts";
import { guessSpecies } from "./oldpairs.ts";

export interface OtherHit {
  datasetId: string;
  datasetTitle: string;
  kind: string;
  label: string;
  detail: string;
  keys?: string[]; // 2027-01-02: the species the name stands for: one everyday name can mean different fishes on two maps
  records?: number;
  group?: boolean; // one of the group that the line names (searchOfGroup)
  hint?: string; // why a name that is not the one typed is shown
}

/** Hits asked of each map: enough that the species of a genus typed in full are among them. */
export const PER_MAP = 8;

/** Best hits from the other datasets, at most `perMap` per map and `limit` overall, in map order. */
export function otherHits(groups: any[], search: any, query: string, perMap: number, limit: number): OtherHit[] {
  const q = String(query || "").trim();
  if (q.length < 3) return [];
  const out: OtherHit[] = [];
  for (const g of groups || []) {
    if (!g || !Array.isArray(g.entries) || !g.entries.length) continue;
    const hits = search(g.entries, q, perMap) || [];
    for (const h of hits) {
      if (out.length >= limit) return out;
      out.push({ datasetId: String(g.id), datasetTitle: String(g.title || g.id), kind: String(h.kind), label: String(h.label), detail: String(h.detail || ""),
        ...(h.speciesKeys ? { keys: h.speciesKeys.map(String) } : {}), ...(h.records ? { records: Number(h.records) } : {}), ...(h.group ? { group: true } : {}), ...(h.hint ? { hint: String(h.hint) } : {}) });
    }
  }
  return out;
}

/** 2026-12-25: does a hit start with what was typed, in one of its words? "salmonicaudus" for "Salmo" does too, but not in
 *  its first word: while the other maps are still being read, only a scientific name that begins with the words typed, or an
 *  everyday name that has them, is shown, so that a chance match is never the first answer. */
export function sureHit(h: { label: string; kind: string; hint?: string }, query: string): boolean {
  if (readCode(query)) return Boolean(h.hint); // "L46": only what stands for it is found at all (fishcodes.ts)
  const q = fold(query), name = fold(h.label);
  return Boolean(q) && (name.startsWith(q) || (h.kind === "common" && ` ${name}`.includes(` ${q}`)));
}

/** 2027-01-02: a search that puts the species of a group first when the line is the group's name ("darter": Etheostoma and Percina, before
 *  the South American tetras whose everyday names hold the word; "platy": Xiphophorus, before Platypanchax). A name typed in full stays first. */
export function searchOfGroup(search: any, taxa: { kind: string; label: string }[]): any {
  if (!taxa.length) return search;
  const lists = new Map<any, Set<string>>();
  const ofGroup = (entries: any[]): Set<string> => {
    let s = lists.get(entries);
    if (!s) { s = new Set(entries.filter((e) => taxa.some((t) => t.kind === e.kind && t.label === e.label)).flatMap((e) => (e.speciesKeys || []).map(String))); lists.set(entries, s); }
    return s;
  };
  return (entries: any[], q: string, limit: number) => {
    const own = ofGroup(entries);
    if (!own.size) return search(entries, q, limit);
    const all = search(entries, q, 400), want = fold(q), inGroup = (h: any) => (h.speciesKeys || []).length > 0 && h.speciesKeys.every((k: any) => own.has(String(k)));
    const first = all.filter((h: any) => fold(h.label) === want), rest = all.filter((h: any) => !first.includes(h));
    const mine = rest.filter(inGroup), old = (h: any) => h.kind === "synonym"; // today's names before the many old ones
    return [...first, ...[...mine.filter((h: any) => !old(h)), ...mine.filter(old)].map((h: any) => ({ ...h, group: true })), ...rest.filter((h: any) => !inGroup(h))].slice(0, limit);
  };
}

/** 2026-12-24: hits of several maps in one order: the very name typed first ("Salmo" the genus), then the species of that
 *  genus and names that begin so, then everything else. Within a step the order stays: the open map, then the others. */
export function rankHits<T extends { label: string; kind: string; group?: boolean }>(hits: T[], query: string): T[] {
  const q = fold(query);
  if (!q) return hits;
  const kinds = ["genus", "family", "species"];
  const step = (h: T): number => {
    const name = fold(h.label);
    if (name === q) return kinds.includes(h.kind) ? 0 : 1; // a trade or common name typed in full still follows a scientific one
    if (h.group) return 2;
    if (h.kind === "common") return ` ${name} `.includes(` ${q} `) ? 3 : 4; // "brown trout" for "trout"
    if (h.kind === "synonym") return name.startsWith(q) ? 3 : 4;
    return name.startsWith(`${q} `) && !/ (x|×) /.test(name) ? 2 : name.startsWith(q) ? 3 : 4;
  };
  return hits.map((h, i) => ({ h, i, s: step(h) })).sort((a, b) => a.s - b.s || a.i - b.i).map((x) => x.h);
}

/** Address that opens the other map with this taxon selected (same page, other dataset). */
export function otherLink(hit: OtherHit, base: string): string {
  const u = new URL(base);
  u.search = "";
  u.hash = "";
  if (hit.datasetId !== "default") u.searchParams.set("dataset", hit.datasetId);
  // Synonym and common-name hits open the accepted taxon by its label, as the search would.
  const kind = ["family", "genus", "species", "synonym", "common", "subspecies"].includes(hit.kind) ? hit.kind : "species";
  u.searchParams.set("taxon", `${kind}:${hit.label}`);
  return u.toString();
}

/** True when the other maps are worth asking: a few letters typed and few or no hits here. */
export function shouldSearchOthers(query: string, localHits: number, others: number): boolean {
  return others > 0 && String(query || "").trim().length >= 3 && localHits < 3;
}

/** 2026-12-26: when no map has the name typed, what it may stand for ("Radaella kunzi", oldpairs.ts), before mere spelling
 *  suggestions; `groups` with the open map first. Hits that need no hint are left as they are. */
export function withGuesses(hits: OtherHit[], groups: any[], query: string): OtherHit[] {
  if (hits.some((h) => !h.hint)) return hits;
  const found = (groups || []).flatMap((g) => (g && Array.isArray(g.entries) ? guessSpecies(g.entries, query) : []).map((x) => ({ sure: x.sure, hit: { datasetId: String(g.id), datasetTitle: String(g.title || g.id),
    kind: String(x.entry.kind), label: String(x.entry.label), detail: String(x.entry.detail || ""), hint: x.why } })));
  const sure = found.filter((x) => x.sure).map((x) => x.hit);
  return sure.length ? [...sure, ...hits] : [...hits, ...found.map((x) => x.hit)];
}
