// 2026-12-26: the opening question answers for more than rivers: a species, genus or family of any map, and a country, by
// the name typed. Kept out of riverask.ts, which is among the page's first few files. Tests: tests/asktaxa.test.mts.
import { PER_MAP, rankHits, searchOfGroup, sureHit } from "./crosssearch.ts";
import { readCode } from "./fishcodes.ts";
import { capital, fold, genusPageItem } from "./globalsearch.ts";
import { countriesNamed, groupTaxa, placePageUrl, type Sources } from "./groupplace.ts";
import type { AskHit } from "./riverask.ts";

const KINDS: Record<string, string> = { family: "Family", genus: "Genus", species: "Species", synonym: "Older name", common: "Everyday name", subspecies: "Subspecies" };

/** Names of every map for what was typed, each once with the map that has most records of it; the country first. */
export function askTaxa(q: string, src: Pick<Sources, "indexes" | "search" | "country"> & { genera?: { now: Set<string>; old: Set<string> } | null }, limit = 6): AskHit[] {
  const line = String(q || "").trim();
  if (line.length < 3) return [];
  const best = new Map<string, any>();
  const search = searchOfGroup(src.search, groupTaxa(line, src.indexes));
  for (const map of src.indexes) {
    if (map.id.endsWith("-base")) continue; // a map's build, not a map to open
    for (const e of search(map.entries, line, PER_MAP)) {
      let id = `${e.kind}|${e.label}`; // 2027-01-02: one everyday name of two different fishes gives two rows
      if (e.kind !== "genus" && e.kind !== "family") while (best.has(id) && e.speciesKeys && !best.get(id).speciesKeys?.some((k: any) => e.speciesKeys.map(String).includes(String(k)))) id += "|";
      const had = best.get(id);
      // a genus counts by its species there; the watch list has only a few of them
      const size = (x: any, id: string) => (id === "invasive-watch" ? 0 : 1e9) * Number(!x.records) + (x.records || (x.speciesKeys || []).length);
      if (!had || size(e, map.id) > size(had, had.map)) best.set(id, { ...e, map: map.id, title: map.title });
    }
  }
  const seen = new Set<string>();
  const hits = rankHits([...best.values()], line).flatMap((e): AskHit[] => {
    const one = e.speciesKeys && e.speciesKeys.length === 1 && e.kind !== "genus" && e.kind !== "family" ? String(e.speciesKeys[0]) : "";
    if (one && seen.has(one)) return []; // "cardinal tetra" and its scientific name are one fish
    if (one) seen.add(one);
    const p = new URLSearchParams(e.map === "default" ? {} : { dataset: e.map });
    if (one) { p.set("report", "species"); p.set("species", one); } else p.set("taxon", `${e.kind}:${e.label}`);
    return [{ id: "", label: e.kind === "common" ? capital(e.label) : e.label, detail: [KINDS[e.kind] || "", e.hint && readCode(line) ? e.hint : "", one ? e.detail : e.title].filter(Boolean).join(" · "), act: { type: "url", url: `/?${p}` }, sure: sureHit(e, line) }];
  }).slice(0, limit);
  // 2027-01-01: no map is open at this question, so a genus leads to its page first, also while it is being typed; and an old genus (Haplochilus)
  const q1 = fold(line), typed = q1.charAt(0).toUpperCase() + q1.slice(1);
  const own = hits.find((h) => h.label.startsWith(typed) && /^Genus\b/.test(h.detail)), name = own?.label || typed, old = !own && !src.genera?.now.has(typed);
  if (own || src.genera?.now.has(typed) || src.genera?.old.has(typed)) { const g = genusPageItem(name, old); hits.unshift({ id: "", label: g.label, detail: capital(g.detail), act: g.act, sure: true }); }
  const land = countriesNamed(line, src.country, true).filter((c) => c.code);
  return [...land.map((c): AskHit => ({ id: "", label: c.name, detail: "Country: every freshwater fish recorded there", act: { type: "url", url: placePageUrl([c.code!]) }, sure: true })), ...hits];
}
