// 2026-12-11: find GBIF records by the locality text their publishers wrote, using the release's
// locality-name index (data-pipeline/locality_index.py, manifest layers.localities). The word rules
// here must match the build's (fold, filler words, shard keys). Unit-tested in tests/locsearch.test.mts.

export const LOC_STOPWORDS = new Set(`
de da do das dos del la las el los le les du des et en au aux of the and at in on to from near nr ca approx
von der die und am im an bei zum zur van het een y e o a km mi m ft
`.split(/\s+/).filter(Boolean));

export interface Place {
  text: string;
  lon: number;
  lat: number;
  records: number;
  species: any[];
  country: string;
  gbifID: number;
  basin: string;
}

export function foldText(text: string): string {
  return String(text ?? "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/ß/g, "ss").replace(/æ/g, "ae").replace(/œ/g, "oe").replace(/Æ/g, "ae").replace(/Œ/g, "oe")
    .toLowerCase();
}

/** Words of a locality text, as the build indexes them. */
export function locWords(text: string): string[] {
  return foldText(text).split(/[^a-z0-9]+/).filter((t) => (t.length >= 2 || /^\d+$/.test(t)) && !LOC_STOPWORDS.has(t));
}

/** The shard keys holding a word: the longest key that prefixes it, or (for a word shorter than the
 * keys it was split into) every key that starts with it. */
export function shardsForWord(word: string, prefixes: string[]): string[] {
  let best = "";
  for (const k of prefixes) if (word.startsWith(k) && k.length > best.length) best = k;
  if (best) return [best];
  return prefixes.filter((k) => k.startsWith(word));
}

/** The shards to fetch for a query: those of the word whose shards are smallest in total. */
export function pickShards(words: string[], spec: any): string[] {
  const prefixes: string[] = spec && Array.isArray(spec.prefixes) ? spec.prefixes : [];
  const sizes: any = spec && spec.sizes ? spec.sizes : {};
  let pick: string[] | null = null;
  let pickBytes = Infinity;
  for (const w of words) {
    const keys = shardsForWord(w, prefixes);
    if (!keys.length) return []; // a word no locality has: nothing can match
    const bytes = keys.reduce((s, k) => s + (Number(sizes[k]) || 50000), 0);
    if (bytes < pickBytes) {
      pick = keys;
      pickBytes = bytes;
    }
  }
  return pick || [];
}

export function shardUrl(spec: any, key: string): string {
  return String(spec.template || "").replace("{prefix}", encodeURIComponent(key));
}

export function toPlace(row: any[]): Place {
  return {
    text: String(row[0] ?? ""), lon: Number(row[1]), lat: Number(row[2]), records: Number(row[3]) || 0,
    species: Array.isArray(row[4]) ? row[4] : [], country: String(row[5] ?? ""), gbifID: Number(row[6]) || 0, basin: String(row[7] ?? ""),
  };
}

/** How many of the query words the place has (each query word must start one of the place's words). */
export function wordsMatched(placeText: string, words: string[]): number {
  const have = locWords(placeText);
  return words.filter((w) => have.some((h) => h.startsWith(w))).length;
}

/** Places from fetched shards that contain every query word, most records first, without duplicates. */
export function matchPlaces(shards: any[], query: string, limit = 50): Place[] {
  const words = locWords(query);
  if (!words.length) return [];
  const seen = new Set<string>();
  const out: Place[] = [];
  for (const doc of shards) {
    for (const row of doc && Array.isArray(doc.places) ? doc.places : []) {
      const key = `${row[0]}|${row[1]}|${row[2]}`;
      if (seen.has(key)) continue;
      if (wordsMatched(String(row[0]), words) !== words.length) continue;
      seen.add(key);
      out.push(toPlace(row));
    }
  }
  out.sort((a, b) => b.records - a.records || a.text.localeCompare(b.text));
  return out.slice(0, limit);
}

/**
 * Suggested places for one of the user's localities that has no coordinates. Places whose text has
 * every word come first; with three or more words, one missing word is allowed. Places that recorded
 * the same species (then the same genus) rank higher, then by records.
 */
export function suggestPlaces(shards: any[], localityText: string, speciesKey: any, genusKeys: Set<string> | null, limit = 5): any[] {
  const words = locWords(localityText);
  if (!words.length) return [];
  const need = words.length >= 3 ? words.length - 1 : words.length;
  const seen = new Set<string>();
  const scored: any[] = [];
  for (const doc of shards) {
    for (const row of doc && Array.isArray(doc.places) ? doc.places : []) {
      const key = `${row[0]}|${row[1]}|${row[2]}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const hit = wordsMatched(String(row[0]), words);
      if (hit < need) continue;
      const p = toPlace(row);
      const keys = p.species.map((k) => String(k));
      const sameSpecies = speciesKey !== null && speciesKey !== undefined && speciesKey !== "" && keys.includes(String(speciesKey));
      const sameGenus = !sameSpecies && Boolean(genusKeys && keys.some((k) => genusKeys.has(k)));
      scored.push({ place: p, all: hit === words.length, sameSpecies, sameGenus });
    }
  }
  scored.sort((a, b) => Number(b.all) - Number(a.all) || Number(b.sameSpecies) - Number(a.sameSpecies)
    || Number(b.sameGenus) - Number(a.sameGenus) || b.place.records - a.place.records || a.place.text.localeCompare(b.place.text));
  return scored.slice(0, limit);
}
