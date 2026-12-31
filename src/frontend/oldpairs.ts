// 2026-12-26: old pairs of genus and species that no catalogue lists. Killifish moved from genus to genus, and books and
// hobbyists wrote pairs that were never published: Aphyosemion kunzi is an old name of Aphyosemion batesii, and that fish
// has also been called Raddaella batesii, so "Raddaella kunzi" (or "Radella kunzi") means Aphyosemion batesii. The answer
// is a guess, shown as one, under today's name, and only when no map has the name as typed (crosssearch.ts withGuesses).
// Pure helpers, unit-tested in tests/oldpairs.test.mts.
import { outside } from "./outside.ts";
import { fuzzyLimit, latinEndingForms, normalizeAlias, spellingDistance, type TaxonEntry } from "./explore.ts";

export interface Guess { entry: TaxonEntry; why: string; sure: boolean } // sure: the fish has carried both words, only not together

interface Index {
  species: Map<string, TaxonEntry>; // today's species by key
  genera: Map<string, Set<string>>; // each genus of today's and old names -> keys of the species that carried it
  epithets: Map<string, Map<string, string>>; // each second word -> key -> the name it was read in
}
const indexes = new WeakMap<TaxonEntry[], Index>();

function indexOf(entries: TaxonEntry[]): Index {
  let ix = indexes.get(entries);
  if (ix) return ix;
  ix = { species: new Map(), genera: new Map(), epithets: new Map() };
  for (const e of entries) {
    if ((e.kind !== "species" && e.kind !== "synonym") || e.speciesKeys.length !== 1) continue;
    const words = e.norm.split(" ");
    if (words.length !== 2) continue; // no hybrids, no subspecies
    const key = String(e.speciesKeys[0]);
    if (e.kind === "species") ix.species.set(key, e);
    const [genus, epithet] = words;
    if (!ix.genera.has(genus)) ix.genera.set(genus, new Set());
    ix.genera.get(genus)!.add(key);
    if (!ix.epithets.has(epithet)) ix.epithets.set(epithet, new Map());
    const at = ix.epithets.get(epithet)!;
    if (e.kind === "species" || !at.has(key)) at.set(key, e.label);
  }
  indexes.set(entries, ix);
  return ix;
}

/** Genera that authors have split off and the Catalogue of Life mostly keeps in the old one (Corydoras: Dias and others, 2024). */
const SPLIT_GENERA: Record<string, string> = { hoplisoma: "Corydoras", osteogaster: "Corydoras", gastrodermus: "Corydoras", brochis: "Corydoras" };

const capital = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);

/** The species that "Genus epithet" may stand for, the likeliest first; for a genus alone, those once placed in one spelt nearly so. */
export function guessSpecies(entries: TaxonEntry[], query: string, limit = 3): Guess[] {
  const words = normalizeAlias(query).replace(/[^a-z -]/g, "").split(" ").filter(Boolean);
  if (!words.length || words.length > 2 || words[0].length < 5 || outside(query)) return [];
  const [typedGenus, typed] = words;
  const ix = indexOf(entries);
  const near = (most: number) => [...ix.genera.keys()].map((g) => ({ g, d: g === typedGenus ? 0 : spellingDistance(typedGenus, g, most) })).filter((x) => x.d <= most).sort((a, b) => a.d - b.d);
  const byRecords = (a: string, b: string) => (ix.species.get(b)?.records || 0) - (ix.species.get(a)?.records || 0);
  const out: Guess[] = [];
  const add = (key: string, why: string, sure: boolean) => {
    const entry = ix.species.get(key);
    if (entry && !out.some((x) => x.entry === entry)) out.push({ entry, why, sure });
  };
  if (!typed) {
    const best = near(fuzzyLimit(typedGenus)).filter((x) => x.d > 0); // the genus itself needs no guess
    for (const { g } of best.filter((x) => x.d === best[0].d)) {
      for (const key of [...ix.genera.get(g)!].sort(byRecords)) add(key, `a guess: did you mean ${capital(g)}? This fish has been placed there`, false);
    }
    return out.slice(0, limit);
  }
  if (typed.length < 4) return [];
  const from = SPLIT_GENERA[typedGenus]; // 2026-12-31: "Hoplisoma panda" brought a Glyptothorax too
  if (from) for (const w of [typed, ...latinEndingForms(typed)]) ix.epithets.get(w)?.forEach((name, key) => {
    if (ix.species.get(key)?.label.startsWith(`${from} `)) add(key, `a guess: ${capital(typedGenus)} is a genus that some authors split from ${from}; our names keep this fish in ${from}`, true);
  });
  if (out.length) return out.slice(0, limit);
  const keys = new Map<string, string>(); // species that carry the second word, or one that differs by its ending or a letter
  const take = (w: string) => ix.epithets.get(w)?.forEach((name, key) => { if (!keys.has(key)) keys.set(key, name); });
  for (const w of [typed, ...latinEndingForms(typed)]) take(w);
  const exact = new Set(keys.keys());
  for (const w of ix.epithets.keys()) if (w.startsWith(typed) || (typed.length >= 5 && spellingDistance(typed, w, 1) <= 1)) take(w);
  // both words belong to one fish, which allows for a genus spelt more freely: "Radella" is Raddaella
  for (const { g } of near(typedGenus.length >= 6 ? 2 : 1)) {
    const had = ix.genera.get(g)!;
    for (const key of [...keys.keys()].filter((k) => had.has(k)).sort((a, b) => Number(exact.has(b)) - Number(exact.has(a)) || byRecords(a, b))) {
      const today = ix.species.get(key)?.label, name = keys.get(key)!;
      add(key, name === today ? `a guess: this fish has also been called ${capital(g)}` : `a guess: ${name} is an old name of this fish, which has also been called ${capital(g)}`, true);
    }
  }
  if (out.length) return out.slice(0, limit);
  // the second word alone, when it can only mean one or two fishes and the genus is one of the same map
  if (exact.size > 2 || !near(fuzzyLimit(typedGenus)).length) return [];
  for (const key of [...exact].sort(byRecords)) {
    const today = ix.species.get(key)?.label, name = keys.get(key)!;
    add(key, name === today ? `a guess: “${capital(typedGenus)} ${typed}” is not a listed name` : `a guess: ${name} is an old name of this fish`, false);
  }
  return out.slice(0, limit);
}
