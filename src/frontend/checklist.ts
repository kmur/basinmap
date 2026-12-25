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
  qualifier: string; // "cf.", "aff." or "gr." (species group) when written, else ""
  refs?: boolean; // named only in the list of references
  count: number; // times mentioned
  contexts: { page: number; text: string; hit?: string }[]; // hit: the name as the page has it; the words around it, word for word, at most three places; page 0: pasted text
}

export interface MapHit { id: string; title: string; records: number; basins: number }

export interface FoundName extends Mention {
  status: "accepted" | "synonym" | "several" | "spelling" | "unmapped" | "unknown";
  keys: string[]; // species keys (several for a name of two species; the suggestion's for "spelling")
  accepted: string[]; // accepted names of those keys
  suggestion: string; // for "spelling": the known name it is probably a misspelling of
  maps: MapHit[]; // live maps with records (for one key), most records first
  flags: { iucn?: string; sensitive?: boolean };
  other?: OtherFish; // for "unmapped": a species that no map has records of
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

/** fish-names.json (data-pipeline/fish_names.py): the fishes no map has records of. */
export interface OtherFish { name: string; family: string; provisional: boolean; extinct: boolean; sea: boolean }

/** The maps' names and those of all other fishes in one index; the maps' own win. */
export function withOtherFish(main: NameIndex, doc: any): { idx: NameIndex; other: Map<string, OtherFish> } {
  const other = new Map<string, OtherFish>();
  if (!doc || doc.schema !== "basinmap-fish-names/1") return { idx: main, other };
  const idx: NameIndex = new Map(main);
  for (const [key, v] of Object.entries<any>(doc.species || {})) {
    const flags = Number(v[2]) || 0;
    other.set(key, { name: String(v[0]), family: String((doc.families || [])[v[1]] || ""), provisional: Boolean(flags & 1), extinct: Boolean(flags & 2), sea: Boolean(flags & 4) });
    const n = normalizeAlias(v[0]);
    if (!main.has(n)) idx.set(n, idx.has(n) ? [...idx.get(n)!, key] : [key]);
  }
  for (const [n, keys] of Object.entries<any>(doc.names || {})) if (!idx.has(n)) idx.set(n, Array.isArray(keys) ? keys.map(String) : [String(keys)]);
  return { idx, other };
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

// Genus (or "G.", "Fundulop."), optional (Subgenus) or (Sub.), optional cf./aff., epithet, optional subspecies epithet.
const NAME_RE = /\b([A-Z][a-zà-ÿ]+(?:-[a-z]+)?(?=[ \t])|[A-Z][a-z]{0,9}\.)[ \t]*(?:\((?:= ?)?([A-Z][a-z]*\.?\??\.?)\)[ \t]*)?(?:(cf|aff|gr(?=\.))\.?[ \t]+)?([a-zà-ÿ][a-zà-ÿ-]+)(?:[ \t]+([a-zà-ÿ][a-zà-ÿ-]{2,}))?/g;
// The next epithet of a list, after an author or a year: "(Rachow, 1921), bivittatum", " and cognatum".
const NEXT_EPITHET = /[ \t\r\n]*(?:\([^()\f]{0,60}\)[ \t\r\n]*)?(?:[,;&]|\b(?:and|or|und|et|y|e)\b)[ \t\r\n]*(?:(?:and|or|und|et|y|e|&)[ \t\r\n]+)?([a-z][a-z-]{3,})\b/y;
const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);
const NOT_EPITHET = new Set(["and", "the", "from", "with", "was", "were", "are", "for", "not", "has", "had", "this", "that",
  "which", "is", "to", "as", "an", "or", "on", "by", "sp", "spp", "ssp", "var", "von", "van", "der", "del", "des", "les", "und", "de", "da", "do", "di", "et", "al", "in"]);

// Ordinary words after a genus ("Channa comprised", "Tilapia culture"); asked only of words that are no known species' epithet.
const ORDINARY = /^(?:species|genus|genera|group|complex|could|would|may|can|might|being|been|both|but|also|than|then|their|its|only|we|it|gr|gill|http|https|boundary|culture|found|sensu|catfish(?:es)?|cichlids?|tetras?|shows?|shown|seems?|records?|samples?|specimens?|populations?|individuals?|males?|females?|juveniles?|spec|nov|under|into|between|within|during|where|when|while|who|have|will|does|did|all|other|more|most|some|such|these|those|there|here|represent|occurs?|differs?|belongs?|had|because|since)$|(?:[^e]ed|ing|ly|tion|tions|ment|ness)$/;

// How the epithets end that are no known name and no misspelling of one, yet perhaps a species: "Brochis garbei", "O. serrata".
const LATIN = /(?:us|um|is|a|i|ae|ax|ops|eps|ens|ans|ides|ades|or)$/;

const REFERENCES = /^[ \t]*(?:\d+\.?[ \t]*)?(?:r ?e ?f ?e ?r ?e ?n ?c ?e ?s|literature cited|bibliography|referencias|refer[êe]ncias|bibliograf[íi]a|r[ée]f[ée]rences|literatur(?:verzeichnis)?)[ \t]*$/gim;

/** Where the list of references begins (its last heading, in the later part of the text); the text's length without one. */
export function referencesAt(t: string): number {
  let at = t.length;
  for (const m of t.matchAll(REFERENCES)) if (m.index! > t.length * 0.3) at = m.index!;
  return at;
}

/** Words that look like a scientific name of a genus no map here has: "Plagioscion squamosissimus". The epithet is one we know from
 *  another genus, or both words end as Latin does. For a note only; the list of references is left out. */
export function outsideNames(text: string, idx: NameIndex, genera: Set<string>): string[] {
  const t = joinLines(String(text || "").slice(0, MAX_TEXT), idx);
  const eps = epithets(idx), out = new Set<string>();
  for (const m of t.slice(0, referencesAt(t)).matchAll(/\b([A-Z][a-z]{3,}) ([a-z][a-z-]{3,})\b/g)) {
    const g = normalizeAlias(m[1]), ep = normalizeAlias(m[2]);
    if (genera.has(g) || ORDINARY.test(ep) || /^(?:major|minor|this|analysis|data|genus|basis|status|various|previous|same|area|via|bonus|virus|maximum|minimum|medium|radius|focus|forum|campus|census|corpus|museum|spectrum)$/.test(ep) || genusLike(g, ep, eps)) continue;
    if (/(?:us|a|is|on|um|es|ys|ops|er|as)$/.test(m[1]) && (eps.has(ep) || /(?:us|um|is|ii|ae|iae|oides|ana|ata)$/.test(ep))) out.add(m[0]);
  }
  return [...out];
}

/** Words and names that the end of a line or a page has cut in two, joined again; a page's heading stays, after the word. */
function joinLines(text: string, idx: NameIndex): string {
  return text.replace(/([a-z])-[ \t]*\r?\n[ \t]*([a-z])/g, "$1$2")
    .replace(/([a-z])-[ \t]*\r?\n\f([^\n]{0,160})\n([a-z]+(?: [a-z-]+)?)/g, "$1$3\n\f$2\n")
    .replace(/([A-Z][a-z]+)[ \t]*\r?\n\f([^\n]{0,160})\n([a-z][a-z-]+)/g, (w, g, head, ep) => (idx.has(normalizeAlias(`${g} ${ep}`)) ? `${g} ${ep}\n\f${head}\n` : w));
}

/** A subspecies' name that is now a species of the same genus, other than the one it was put under; "" otherwise. */
function raisedTo(idx: NameIndex, genus: string, third: string, bi: string): string {
  const own = `${genus} ${third}`, keys = idx.get(own), was = idx.get(bi);
  return keys && was && !keys.some((k) => was.includes(k)) ? own : "";
}

/** Species epithet -> the genera that have it. */
function epithets(idx: NameIndex): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>();
  for (const n of idx.keys()) {
    const [g, ep] = n.split(" ");
    (out.get(ep) || out.set(ep, new Set()).get(ep)!).add(g);
  }
  return out;
}

/** A known genus that ``genus`` is probably a misspelling of, one that has this species: "pterophylum scalare"; else "". */
function genusLike(genus: string, ep: string, byEpithet: Map<string, Set<string>>): string {
  const lim = fuzzyLimit(genus);
  const near = lim ? [...(byEpithet.get(ep) || [])].map((g) => ({ g, d: spellingDistance(genus, g, lim) })).filter((x) => x.d <= lim) : [];
  return near.sort((a, b) => a.d - b.d || (a.g < b.g ? -1 : 1))[0]?.g || "";
}

/** Fishes of a known genus that the text leaves without a species: "Betta sp.", "Corydoras sp. aff. aeneus". Not looked up. */
export function openNames(text: string, genera: Set<string>): string[] {
  const out = new Set<string>();
  for (const m of String(text || "").slice(0, MAX_TEXT).matchAll(/\b([A-Z][a-z]+)[ \t]+spp?\.(?:[ \t]+(?:aff|cf)\.?[ \t]+[a-z-]+)?/g)) if (genera.has(normalizeAlias(m[1]))) out.add(m[0].replace(/\s+/g, " "));
  return [...out];
}

/** Species names mentioned in ``text`` (each name once, in order of first mention). Abbreviated genera ("A. ogoense")
 * take the latest genus written in full with that letter that has the species; a line-end hyphen ("Aphyo-\nsemion") is joined. ``main``: the names of the maps, when ``idx`` holds more. */
export function findMentions(text: string, idx: NameIndex, genera: Set<string> = generaOf(idx), main: NameIndex = idx): Mention[] {
  const raw = joinLines(String(text || "").slice(0, MAX_TEXT), idx).replace(/ /g, " ");
  // the same text, letter for letter in place, with names over two lines and names in capitals made readable
  const t = raw.replace(/([A-Z][a-z]+)([ \t]*\r?\n[ \t]*)([a-z][a-z-]+)/g, (w, g, gap, ep) => (idx.has(normalizeAlias(`${g} ${ep}`)) ? g + " ".repeat(gap.length) + ep : w))
    .replace(/\b([A-Z]{3,})([ \t]+)([A-Z]{3,})\b/g, (w, g, gap, ep) => (idx.has(normalizeAlias(`${g} ${ep}`)) ? g[0] + g.slice(1).toLowerCase() + gap + ep.toLowerCase() : w))
    .replace(/\b([A-Z][a-z]{2,})([ \t]+)([A-Z][a-z]{3,}(?:-[a-z]+)?)\b/g, (w, g, gap, ep) => (!genera.has(normalizeAlias(ep)) && idx.has(normalizeAlias(`${g} ${ep}`)) ? g + gap + ep.toLowerCase() : w)); // "Barbus Smithii"
  const breaks: number[] = [];
  for (let i = t.indexOf(PAGE); i >= 0; i = t.indexOf(PAGE, i + 1)) breaks.push(i);
  const contextAt = (from: number, to: number) => {
    let page = 0;
    while (page < breaks.length && breaks[page] < from) page++;
    const a = Math.max(from - 70, page ? breaks[page - 1] + 1 : 0), b = Math.min(to + 70, breaks[page] ?? t.length);
    const words = raw.slice(a, b).replace(/\s+/g, " ").trim();
    return { page, text: `${a > (page ? breaks[page - 1] + 1 : 0) ? "…" : ""}${words}${b < (breaks[page] ?? t.length) ? "…" : ""}`, ...(page ? { hit: raw.slice(from, to).replace(/\s+/g, " ").trim() } : {}) };
  };
  const refsFrom = referencesAt(raw);
  const seen = new Map<string, string[]>(); // initial -> genera written in full, the latest first
  const byEpithet = epithets(idx);
  const known = (genus: string, ep: string) => idx.has(normalizeAlias(`${genus} ${ep}`));
  const out = new Map<string, Mention>();
  const first = new Map<string, number>();
  const record = (name: string, written: string, qual: string, from: number, to: number) => {
    const cur = out.get(name);
    const where = !cur || cur.contexts.length < 3 ? [contextAt(from, to)] : [];
    if (cur) { cur.count++; cur.contexts.push(...where); if (!qual) cur.qualifier = ""; } // written plainly once: the species is on the list
    else if (out.size < MAX_FOUND) { out.set(name, { written, name, qualifier: qual ? `${qual}.` : "", count: 1, contexts: where, ...(from >= refsFrom ? { refs: true } : {}) }); first.set(name, from); }
  };
  // "Aphyosemion australe, bivittatum and cognatum": the epithets that follow, while the genus has a species of that name
  const readList = (genus: string, at: number, opened = false) => {
    for (let pos = at, start = opened; ; start = false) {
      NEXT_EPITHET.lastIndex = pos;
      const m = start ? /^\s*([a-z][a-z-]{3,})\b/.exec(t.slice(pos, pos + 60)) : NEXT_EPITHET.exec(t);
      if (!m || NOT_EPITHET.has(m[1]) || ORDINARY.test(m[1]) || !known(genus, m[1])) return;
      const end = (start ? pos : m.index) + m[0].length;
      record(normalizeAlias(`${genus} ${m[1]}`), `[${genus}] ${m[1]}`, "", end - m[1].length, end);
      pos = end;
    }
  };
  for (const m of t.matchAll(/\b([A-Z][a-z]{3,})\s*[:(]\s*(?=[a-z])/g)) if (genera.has(normalizeAlias(m[1]))) readList(m[1], m.index! + m[0].length, true); // "Aphyosemion: australe, ..."
  NAME_RE.lastIndex = 0;
  for (let m = NAME_RE.exec(t); m; m = NAME_RE.exec(t)) {
    const [whole, g, subgenus, qual, epWritten, sub] = m;
    let ep = epWritten;
    let genus = g;
    if (g.endsWith(".")) {
      // the latest genus that begins so and has this species; else the only known genus that does; else, for one letter,
      // the latest genus, whose species may be misspelt. "Fundulop. mamfensis" is read, "Fig. minor" is not
      const short = g.slice(0, -1).toLowerCase();
      const near = [...t.slice(Math.max(0, m.index - 400), m.index).matchAll(/\b[A-Z][a-z]{2,}\b/g)].map((x) => x[0]).filter((x) => x[0] === g[0] && genera.has(normalizeAlias(x))).reverse();
      const before = [...near, ...(seen.get(g[0]) || [])].filter((x) => x.toLowerCase().startsWith(short)); // also a genus named alone just before: "a new Pseudanos ... P. gracilis"
      const fits = [...(byEpithet.get(normalizeAlias(ep)) || [])].filter((x) => x.startsWith(short));
      const onMaps = fits.filter((x) => main.has(`${x} ${normalizeAlias(ep)}`));
      const only = onMaps.length === 1 ? onMaps : fits;
      genus = before.find((x) => known(x, ep)) || (only.length === 1 ? cap(only[0]) : "") || (short.length === 1 ? before[0] : "") || "";
      if (!genus) { NAME_RE.lastIndex = m.index + g.length; continue; }
    } else if (genera.has(normalizeAlias(g))) {
      seen.set(g[0], [g, ...(seen.get(g[0]) || []).filter((x) => x !== g)]);
    }
    if (NOT_EPITHET.has(ep)) {
      // "Genus sp." and the like: not a species; let the regex look again from the epithet
      NAME_RE.lastIndex = m.index + g.length;
      continue;
    }
    if (!known(genus, ep) && /[äöüøæœ]/.test(ep)) { // "jörgenscheeli" is joergenscheeli in today's lists
      const full = ep.replace(/ä|æ/g, "ae").replace(/ö|ø|œ/g, "oe").replace(/ü/g, "ue");
      if (known(genus, full)) ep = full;
    }
    if (subgenus && !known(genus, ep)) { // "Aphyosemion (Scr.) bertholdi", now in the genus Scriptaphyosemion
      const stem = subgenus.replace(/[.?]/g, "").toLowerCase();
      const fits = stem.length > 1 ? [...(byEpithet.get(normalizeAlias(ep)) || [])].filter((x) => x.startsWith(stem)) : [];
      if (fits.length === 1) genus = cap(fits[0]);
    }
    const bi = normalizeAlias(`${genus} ${ep}`);
    const tri = sub && !NOT_EPITHET.has(sub) ? normalizeAlias(`${genus} ${ep} ${sub}`) : "";
    // 2026-12-25: "Carassius auratus gibelio" is a species of its own today: offered, not read as the goldfish without a word
    const third = tri && !idx.has(tri) ? raisedTo(idx, normalizeAlias(genus), normalizeAlias(sub), bi) : "";
    const name = tri && (idx.has(tri) || third) ? tri : bi;
    const g2 = normalizeAlias(genus);
    if (!idx.has(name) && !third && ((!genera.has(g2) && !genusLike(g2, normalizeAlias(ep), byEpithet)) // not a known genus: "In this", "Lake victoria"
      || ORDINARY.test(ep))) { // "Tilapia culture"
      NAME_RE.lastIndex = m.index + g.length; // past the first word only, so a name right after is found
      continue;
    }
    const length = name !== tri && sub ? whole.lastIndexOf(sub) : whole.length;
    record(name, raw.slice(m.index, m.index + length).replace(/\s+/g, " ").trim(), qual || "", m.index, m.index + length);
    if (idx.has(name)) readList(genus, m.index + whole.slice(0, length).trimEnd().length);
  }
  return [...out.values()].sort((a, b) => first.get(a.name)! - first.get(b.name)!);
}

/** Of a pasted list (short lines), those in which no name was found: "largemouth bass". Running text gives none. */
export function passedOver(text: string, found: string[]): string[] {
  const lines = String(text || "").split(/[\n;]|,(?=\s*[A-Za-z])/).map((x) => x.replace(/\s+/g, " ").replace(/^[\s\d.*•-]+/, "").trim()).filter((x) => /[a-z]{3}/i.test(x));
  if (!lines.length || lines.filter((x) => x.length <= 45 && x.split(" ").length <= 5).length < lines.length * 0.8) return [];
  const names = found.map(normalizeAlias);
  return [...new Set(lines.filter((x) => { const n = normalizeAlias(x); return x.length <= 45 && !names.some((f) => n.includes(f) || f.includes(n)); }))];
}

/** The text of a PDF's page from the pieces its reader gives, line breaks inside a sentence taken out: "Betta\nsplendens". */
export function pageText(items: { str?: string; hasEOL?: boolean }[]): string {
  return (items || []).map((i) => `${i.str || ""}${i.hasEOL ? "\n" : ""}`).join("").replace(/([A-Za-z.,;)])[ \t]*\n(?=[a-z])/g, "$1 ");
}

/** Each mention resolved: accepted names, maps with records, or a spelling suggestion among known names. */
export function resolveMentions(mentions: Mention[], idx: NameIndex, mapsDoc: any, liveIds: string[], other: Map<string, OtherFish> = new Map()): FoundName[] {
  const live = new Set(liveIds);
  const maps: any[] = (mapsDoc && Array.isArray(mapsDoc.maps)) ? mapsDoc.maps : [];
  const species = (mapsDoc && mapsDoc.species) || {};
  const accName = (k: string) => (Array.isArray(species[k]) ? String(species[k][0]) : other.get(k)?.name || "");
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
  const byEpithet = epithets(idx);
  const all = mentions.map((m): FoundName => {
    let keys = idx.get(m.name) || [];
    let status: FoundName["status"] = "unknown";
    let suggestion = "";
    if (keys.length > 1) status = "several";
    else if (keys.length === 1 && !species[keys[0]] && other.has(keys[0])) status = "unmapped";
    else if (keys.length === 1) status = normalizeAlias(accName(keys[0])) === m.name ? "accepted" : "synonym";
    else {
      // a misspelling of a known name of the same genus: offered, not applied
      const [g, ...rest] = m.name.split(" ");
      const ep = rest.join(" ");
      let best = rest.length === 2 ? raisedTo(idx, g, rest[1], `${g} ${rest[0]}`) : "", bestD = best ? 0 : Infinity;
      for (const n of byGenus.get(g) || []) {
        const e2 = n.slice(g.length + 1);
        const lim = fuzzyLimit(ep);
        const d = lim ? spellingDistance(ep, e2, lim) : Infinity;
        if (d <= lim && (d < bestD || (d === bestD && n < best))) { best = n; bestD = d; }
      }
      if (!best) {
        const g2 = byGenus.has(g) ? "" : genusLike(g, rest[0], byEpithet);
        if (g2) best = `${g2} ${rest[0]}`;
      }
      if (best) { status = "spelling"; suggestion = best; keys = idx.get(best) || []; }
    }
    const one = keys.length === 1 ? keys[0] : "";
    return { ...m, status, keys, accepted: keys.map(accName), suggestion,
      maps: one && status !== "spelling" ? hits(one) : [], flags: one && status !== "spelling" ? flagsOf(one) : {}, ...(status === "unmapped" ? { other: other.get(one) } : {}) };
  });
  return all.filter((f) => f.status !== "unknown" || LATIN.test(f.name)); // "Argentina border", "Brachyhypopomus electric"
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
