// Stage 16 part 2: search across datasets. The taxon search also looks in the other maps listed in
// releases/datasets.json and offers "open in <map>" links. Pure helpers (unit-tested in
// tests/crosssearch.test.mts); app.ts loads each map's species index on first use.

export interface OtherHit {
  datasetId: string;
  datasetTitle: string;
  kind: string;
  label: string;
  detail: string;
}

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
      out.push({ datasetId: String(g.id), datasetTitle: String(g.title || g.id), kind: String(h.kind), label: String(h.label), detail: String(h.detail || "") });
    }
  }
  return out;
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
