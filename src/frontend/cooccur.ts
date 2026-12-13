// Stage 15 part 3: species most often recorded in the same basins as a selected species.
// "Recorded in the same basin", not "lives with": basins are large, and well-surveyed basins weigh
// more. Pure helpers (unit-tested in tests/cooccur.test.mts); data from cooccurrence.json.

export interface CoRow {
  key: string;
  name: string;
  family: string;
  iucn: string;
  shared: number; // basins with records of both
  share: number; // shared / basins of the selected species (0-1)
}

export const COOCCUR_ABOUT =
  "Species with records in the same basins as this one. Being recorded in the same basin does not mean they share a habitat or meet: basins can be large, and well-surveyed basins count more.";

/** Rows for one species key, with names from the release's species rows. */
export function coRecorded(doc: any, key: any, rows: any[], limit = 15): CoRow[] {
  const entry = doc && doc.species ? doc.species[String(key)] : null;
  if (!entry || !Array.isArray(entry.with)) return [];
  const own = Number(entry.basins) || 0;
  const byKey: Map<string, any> = new Map();
  for (const r of rows || []) byKey.set(String(r.key), r);
  const out: CoRow[] = [];
  for (const pair of entry.with) {
    if (!Array.isArray(pair)) continue;
    const r = byKey.get(String(pair[0]));
    const shared = Number(pair[1]) || 0;
    out.push({ key: String(pair[0]), name: r ? r.name : String(pair[0]), family: r ? r.family || "" : "", iucn: r ? r.iucn || "" : "",
      shared, share: own ? shared / own : 0 });
    if (out.length >= limit) break;
  }
  return out;
}

export function basinsOf(doc: any, key: any): number {
  const entry = doc && doc.species ? doc.species[String(key)] : null;
  return entry ? Number(entry.basins) || 0 : 0;
}

export function shareText(r: CoRow, own: number): string {
  return `${r.shared.toLocaleString("en-US")} of its ${own.toLocaleString("en-US")} basin${own === 1 ? "" : "s"} (${Math.round(r.share * 100)}%)`;
}

/** A map selection of the species plus its top companions (original key first). */
export function groupKeys(key: any, rows: CoRow[], n: number): any[] {
  return [key, ...rows.slice(0, n).map((r) => r.key)];
}

/** 2026-12-13: same-genus species among those recorded in the same basins (all of the file's list, not only the top). */
export function sameGenus(doc: any, key: any, rows: any[], genus: string, limit = 10): CoRow[] {
  if (!genus) return [];
  const g = (r: any) => String(r && (r.genus || String(r.name || "").split(" ")[0]) || "");
  const genusOf = new Map<string, string>();
  for (const r of rows || []) genusOf.set(String(r.key), g(r));
  return coRecorded(doc, key, rows, 100000).filter((c) => genusOf.get(c.key) === genus).slice(0, limit);
}
