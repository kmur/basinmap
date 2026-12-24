// 2026-12-13: "Paste a species list". Finds the species names in pasted text (a paper's species list, a
// museum ledger, a survey checklist, a club list) and resolves each to the species basinmap.org maps, using
// releases/species-names.json (scientific names and synonyms -> species keys) and releases/species-maps.json
// (key -> accepted name and the maps with records). Conservative: a name is reported only when it is a known
// scientific name (accepted or synonym); a close misspelling of a known name is offered, never applied; words
// that are not names are ignored. Pure helpers, unit-tested in tests/checklist.test.mts.

import { fuzzyLimit, normalizeAlias, spellingDistance } from "./explore.ts";

export const MAX_TEXT = 3_000_000; // characters read (a long paper is under half a million)
export const MAX_FOUND = 1500; // names listed
export const PAGE = "\f"; // stands before each page of a document

export type NameIndex = Map<string, string[]>; // normalised name -> species keys

export interface Mention {
  written: string; // as written (abbreviated genus expanded in ``name``)
  name: string; // the name looked up: genus + epithet (+ subspecies when that is the known name)
  qualifier: string; // "cf." or "aff." when written, else ""
  count: number; // times mentioned
  contexts: { page: number; text: string }[]; // the words around it, word for word, at most three places; page 0: pasted text
}

export interface MapHit { id: string; title: string; records: number; basins: number }

export interface FoundName extends Mention {
  status: "accepted" | "synonym" | "several" | "spelling" | "unknown";
  keys: string[]; // species keys (several for a name of two species; the suggestion's for "spelling")
  accepted: string[]; // accepted names of those keys
  suggestion: string; // for "spelling": the known name it is probably a misspelling of
  maps: MapHit[]; // live maps with records (for one key), most records first
  flags: { iucn?: string; sensitive?: boolean };
}

/** The names index from species-names.json; null when the file is not usable. */
export function namesIndex(doc: any): NameIndex | null {
  if (!doc || doc.schema !== "basinmap-species-names/1" || !doc.names || typeof doc.names !== "object") return null;
  const out: NameIndex = new Map();
  for (const [n, keys] of Object.entries(doc.names)) {
    if (Array.isArray(keys) && keys.length) out.set(n, keys.map(String));
  }
  return out.size ? out : null;
}

/** A smaller index when species-names.json is not there yet: accepted names from species-maps.json, plus the
 * open map's own names and synonyms (``extra``: normalised name -> keys). */
export function fallbackIndex(mapsDoc: any, extra?: Map<string, string[]>): NameIndex {
  const out: NameIndex = new Map();
  for (const [key, entry] of Object.entries((mapsDoc && mapsDoc.species) || {})) {
    if (Array.isArray(entry) && typeof entry[0] === "string") add(out, normalizeAlias(entry[0]), String(key));
  }
  if (extra) for (const [n, keys] of extra) for (const k of keys) add(out, n, k);
  return out;
}

function add(idx: NameIndex, n: string, key: string): void {
  if (!n || !n.includes(" ")) return;
  const cur = idx.get(n);
  if (!cur) idx.set(n, [key]);
  else if (!cur.includes(key)) cur.push(key);
}

/** Genera of the index (first word of every name), for telling a misspelt species from ordinary words. */
export function generaOf(idx: NameIndex): Set<string> {
  const out = new Set<string>();
  for (const n of idx.keys()) out.add(n.split(" ")[0]);
  return out;
}

// Genus (or "G."), optional (Subgenus), optional cf./aff., epithet, optional subspecies epithet.
const NAME_RE = /\b([A-Z][a-zà-ÿ]+(?:-[a-z]+)?|[A-Z]\.)[ \t]+(?:\(([A-Z][a-z]+)\)[ \t]+)?(?:(cf|aff)\.?[ \t]+)?([a-zà-ÿ][a-zà-ÿ-]+)(?:[ \t]+([a-zà-ÿ][a-zà-ÿ-]{2,}))?/g;
const NOT_EPITHET = new Set(["and", "the", "from", "with", "was", "were", "are", "for", "not", "has", "had", "this", "that",
  "which", "sp", "spp", "ssp", "var", "von", "van", "der", "del", "des", "les", "und", "de", "da", "do", "di", "et", "al", "in"]);

/** Species names mentioned in ``text`` (each name once, in order of first mention). Abbreviated genera ("A. ogoense")
 * take the last genus written in full with that letter; a line-end hyphen ("Aphyo-\nsemion") is joined. */
export function findMentions(text: string, idx: NameIndex, genera: Set<string> = generaOf(idx)): Mention[] {
  const t = String(text || "").slice(0, MAX_TEXT).replace(/([a-z])-[ \t]*\r?\n[ \t]*([a-z])/g, "$1$2").replace(/ /g, " ");
  const breaks: number[] = [];
  for (let i = t.indexOf(PAGE); i >= 0; i = t.indexOf(PAGE, i + 1)) breaks.push(i);
  const contextAt = (from: number, to: number) => {
    let page = 0;
    while (page < breaks.length && breaks[page] < from) page++;
    const a = Math.max(from - 70, page ? breaks[page - 1] + 1 : 0), b = Math.min(to + 70, breaks[page] ?? t.length);
    const words = t.slice(a, b).replace(/\s+/g, " ").trim();
    return { page, text: `${a > (page ? breaks[page - 1] + 1 : 0) ? "…" : ""}${words}${b < (breaks[page] ?? t.length) ? "…" : ""}` };
  };
  const lastGenus = new Map<string, string>(); // initial -> genus written in full
  let byEpithet: Map<string, Set<string>> | null = null; // "initial epithet" -> genera of known names
  const out = new Map<string, Mention>();
  NAME_RE.lastIndex = 0;
  for (let m = NAME_RE.exec(t); m; m = NAME_RE.exec(t)) {
    const [whole, g, , qual, ep, sub] = m;
    let genus = g;
    if (/^[A-Z]\.$/.test(g)) {
      genus = lastGenus.get(g[0]) || "";
      if (!genus) {
        // not written in full before: only when one known genus with that letter has this species name
        if (!byEpithet) {
          byEpithet = new Map();
          for (const n of idx.keys()) {
            const [gg, e2] = n.split(" ");
            const k = `${gg[0]} ${e2}`;
            (byEpithet.get(k) || byEpithet.set(k, new Set()).get(k)!).add(gg);
          }
        }
        const gs = byEpithet.get(`${g[0].toLowerCase()} ${normalizeAlias(ep)}`);
        if (!gs || gs.size !== 1) continue;
        genus = [...gs][0];
      }
    } else if (genera.has(normalizeAlias(g))) {
      lastGenus.set(g[0], g);
    }
    if (NOT_EPITHET.has(ep)) {
      // "Genus sp." and the like: not a species; let the regex look again from the epithet
      NAME_RE.lastIndex = m.index + g.length;
      continue;
    }
    const bi = normalizeAlias(`${genus} ${ep}`);
    const tri = sub && !NOT_EPITHET.has(sub) ? normalizeAlias(`${genus} ${ep} ${sub}`) : "";
    const name = tri && idx.has(tri) ? tri : bi;
    if (!idx.has(name) && !genera.has(normalizeAlias(genus))) {
      // not a known genus: "In this", "Lake victoria"; step past the first word only, so a name right after is found
      NAME_RE.lastIndex = m.index + g.length;
      continue;
    }
    const written = (name !== tri && sub ? whole.slice(0, whole.lastIndexOf(sub)) : whole).trim();
    const cur = out.get(name);
    const where = !cur || cur.contexts.length < 3 ? [contextAt(m.index, m.index + written.length)] : [];
    if (cur) { cur.count++; cur.contexts.push(...where); if (!qual) cur.qualifier = ""; } // written plainly once: the species is on the list
    else if (out.size < MAX_FOUND) out.set(name, { written, name, qualifier: qual ? `${qual}.` : "", count: 1, contexts: where });
  }
  return [...out.values()];
}

/** The text of a PDF's page from the pieces its reader gives, line breaks inside a sentence taken out: "Betta\nsplendens". */
export function pageText(items: { str?: string; hasEOL?: boolean }[]): string {
  return (items || []).map((i) => `${i.str || ""}${i.hasEOL ? "\n" : ""}`).join("").replace(/([A-Za-z.,;)])[ \t]*\n(?=[a-z])/g, "$1 ");
}

/** Each mention resolved: accepted names, maps with records, or a spelling suggestion among known names. */
export function resolveMentions(mentions: Mention[], idx: NameIndex, mapsDoc: any, liveIds: string[]): FoundName[] {
  const live = new Set(liveIds);
  const maps: any[] = (mapsDoc && Array.isArray(mapsDoc.maps)) ? mapsDoc.maps : [];
  const species = (mapsDoc && mapsDoc.species) || {};
  const accName = (k: string) => (Array.isArray(species[k]) ? String(species[k][0]) : "");
  const hits = (k: string): MapHit[] => {
    const e = species[k];
    if (!Array.isArray(e) || !Array.isArray(e[1])) return [];
    return e[1].map((p: any) => maps[Number(p[0])] && live.has(String(maps[Number(p[0])].id))
      ? { id: String(maps[Number(p[0])].id), title: String(maps[Number(p[0])].title || maps[Number(p[0])].id), records: Number(p[1]) || 0, basins: Number(p[2]) || 0 }
      : null).filter(Boolean) as MapHit[];
  };
  const flagsOf = (k: string) => {
    const e = species[k];
    const f = Array.isArray(e) && e[2] && typeof e[2] === "object" ? e[2] : {};
    return { ...(f.iucn ? { iucn: String(f.iucn) } : {}), ...(f.sensitive ? { sensitive: true } : {}) };
  };
  const byGenus = new Map<string, string[]>();
  for (const n of idx.keys()) {
    const g = n.split(" ")[0];
    (byGenus.get(g) || byGenus.set(g, []).get(g)!).push(n);
  }
  return mentions.map((m) => {
    let keys = idx.get(m.name) || [];
    let status: FoundName["status"] = "unknown";
    let suggestion = "";
    if (keys.length > 1) status = "several";
    else if (keys.length === 1) status = normalizeAlias(accName(keys[0])) === m.name ? "accepted" : "synonym";
    else {
      // a misspelling of a known name of the same genus: offered, not applied
      const [g, ...rest] = m.name.split(" ");
      const ep = rest.join(" ");
      let best = "", bestD = Infinity;
      for (const n of byGenus.get(g) || []) {
        const e2 = n.slice(g.length + 1);
        const lim = fuzzyLimit(ep);
        const d = lim ? spellingDistance(ep, e2, lim) : Infinity;
        if (d <= lim && (d < bestD || (d === bestD && n < best))) { best = n; bestD = d; }
      }
      if (best) { status = "spelling"; suggestion = best; keys = idx.get(best) || []; }
    }
    const one = keys.length === 1 ? keys[0] : "";
    return { ...m, status, keys, accepted: keys.map(accName), suggestion,
      maps: one && status !== "spelling" ? hits(one) : [], flags: one && status !== "spelling" ? flagsOf(one) : {} };
  });
}

/** Per live map: the species of the list with records there (one key each, cf./aff. names left out), best map first. */
export function mapGroups(found: FoundName[]): { id: string; title: string; keys: string[] }[] {
  const by = new Map<string, { id: string; title: string; keys: string[] }>();
  for (const f of found) {
    if ((f.status !== "accepted" && f.status !== "synonym") || f.qualifier) continue;
    for (const h of f.maps) {
      const g = by.get(h.id) || { id: h.id, title: h.title, keys: [] };
      if (!g.keys.includes(f.keys[0])) g.keys.push(f.keys[0]);
      by.set(h.id, g);
    }
  }
  return [...by.values()].sort((a, b) => b.keys.length - a.keys.length || (a.id < b.id ? -1 : 1));
}

/** The list as a table (tab-separated) for a spreadsheet. */
export function foundTable(found: FoundName[]): string {
  const clean = (s: string) => String(s || "").replace(/[\t\r\n]+/g, " ").trim();
  const head = ["name as written", "times", "status", "accepted name", "species key", "maps with records", "records", "basins"];
  const rows = found.map((f) => [clean(f.written), String(f.count), f.status === "spelling" ? `spelling? ${f.suggestion}` : f.status,
    clean(f.accepted.join(" | ")), f.keys.join(" | "), f.maps.map((h) => h.id).join(" | "),
    String(f.maps.reduce((s, h) => s + h.records, 0)), f.maps.map((h) => h.basins).join(" | ")].join("\t"));
  return [head.join("\t"), ...rows].join("\n") + "\n";
}
