// 2026-12-12: species links that name no map (/?report=species&species=<key>, or the shorthand
// /?species=<key>), as the Fish Taxonomy Highlighter extension makes them. releases/species-maps.json
// (data-pipeline/species_maps.py) says which live maps have records of each species, most records first.
// Pure helpers, unit-tested in tests/specieslink.test.mts.

export interface SpeciesMapHit { id: string; title: string; records: number }

export interface SpeciesLinkPlan {
  key: string;                 // the species key asked for ("" when the address asks for no species)
  datasetId: string;           // map to open ("" = keep the usual choice)
  maps: SpeciesMapHit[];       // every live map with records of it, most records first
  missing: boolean;            // the index was read and no live map has it
  name: string;                // accepted name from the index, when known
  search: string;              // the address to use (the shorthand rewritten), or "" when unchanged
}

const KEY = /^[A-Za-z0-9]{1,24}$/;

/** The species key a map-less species link asks for, and the address to use instead of the shorthand. */
export function speciesLinkKey(search: string): { key: string; search: string } {
  const p = new URLSearchParams(search || "");
  if (p.get("dataset")) return { key: "", search: "" }; // a map was named: nothing to resolve
  const report = p.get("report");
  const sp = p.get("species") || "";
  if (!KEY.test(sp)) return { key: "", search: "" };
  if (report === "species") return { key: sp, search: "" };
  if (!report) {
    p.set("report", "species");
    return { key: sp, search: `?${p.toString()}` };
  }
  return { key: "", search: "" };
}

/** Every live map (in the catalog) with records of a key, most records first. */
export function mapsForSpecies(index: any, key: string, liveIds: string[]): SpeciesMapHit[] {
  if (!index || !Array.isArray(index.maps) || !index.species || typeof index.species !== "object") return [];
  const entry = index.species[key];
  if (!Array.isArray(entry) || !Array.isArray(entry[1])) return [];
  const live = new Set(liveIds);
  const out: SpeciesMapHit[] = [];
  for (const pair of entry[1]) {
    if (!Array.isArray(pair)) continue;
    const m = index.maps[Number(pair[0])];
    if (!m || !live.has(String(m.id))) continue;
    out.push({ id: String(m.id), title: String(m.title || m.id), records: Number(pair[1]) || 0 });
  }
  return out.sort((a, b) => b.records - a.records || (a.id < b.id ? -1 : 1));
}

export function planSpeciesLink(search: string, index: any, liveIds: string[]): SpeciesLinkPlan {
  const { key, search: rewritten } = speciesLinkKey(search);
  const plan: SpeciesLinkPlan = { key, datasetId: "", maps: [], missing: false, name: "", search: rewritten };
  if (!key || !index) return plan; // no index: behave as before (the default map)
  const entry = index.species && index.species[key];
  plan.name = Array.isArray(entry) ? String(entry[0] || "") : "";
  plan.maps = mapsForSpecies(index, key, liveIds);
  if (plan.maps.length) plan.datasetId = plan.maps[0].id;
  else plan.missing = Array.isArray(index.maps);
  return plan;
}

/** "Also in" line for a species page: the other live maps with records of it. */
export function alsoInHtml(maps: SpeciesMapHit[], currentId: string, linkFor: (id: string) => string, esc: (s: any) => string): string {
  const others = maps.filter((m) => m.id !== currentId);
  if (!others.length) return "";
  return `<p class="muted-note also-in">Also in: ${others.map((m) =>
    `<a href="${esc(linkFor(m.id))}">${esc(m.title)}</a> <span class="muted">(${esc(m.records.toLocaleString("en-US"))} records)</span>`).join(", ")}</p>`;
}

/** The page shown when no live map has the species. */
export function notCoveredHtml(key: string, name: string, esc: (s: any) => string): string {
  const label = name ? `<em>${esc(name)}</em>` : `Species <code>${esc(key)}</code>`;
  const q = encodeURIComponent(name || key);
  return `<p>${label} is not in any basinmap.org map yet.</p>
    <p class="muted-note">basinmap.org maps freshwater groups river basin by river basin, one map per group; marine species and
    groups without a map are not covered. The map below is the main map.</p>
    <ul class="link-list">
      <li><a href="https://www.catalogueoflife.org/data/taxon/${esc(encodeURIComponent(key))}" target="_blank" rel="noopener noreferrer">Catalogue of Life</a></li>
      <li><a href="https://www.gbif.org/species/search?q=${esc(q)}" target="_blank" rel="noopener noreferrer">GBIF</a></li>
      <li><a href="?report=maps">All basinmap.org maps</a></li>
    </ul>`;
}
