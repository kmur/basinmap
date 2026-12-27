// 2026-12-27: /tree, the family tree with its map alone, made to be put in a page of another site (embed=1): ?genus=Epiplatys,
// ?species=Fundulopanchax walkeri (a name, today's or an old one) or ?country=GH, the killifishes recorded there (&map=<id> for
// another group), or ?collector=bates, the fishes in one collector's records and where they were caught. treemap.ts does the rest. What the address asks for is pure, tested in tests/taxotree.test.mts.
import type { Person } from "./collectors.ts";
import { dotsOf, treeOfRecords } from "./collectortree.ts";
import { dataAt, lite } from "./pagedata.ts";
import { isFish, placeLife } from "./place.ts";
import { countryName } from "./speciesdata.ts";
import { readJson } from "./riverdata.ts";
import { speciesId, treeOf } from "./taxotree.ts";
import { familyOf, mountTree, readGenus } from "./treemap.ts";

const esc = (s: any) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export interface Asked { genus: string; species: string; country: string; collector: string; map: string; embed: boolean }
/** Only what looks like a name, a country code or a map is taken from the address. */
export function askedOf(search: string): Asked {
  const q = new URLSearchParams(search), words = (k: string) => { const v = (q.get(k) || "").trim().replace(/\s+/g, " "); return /^[A-Za-z][A-Za-z .-]{1,80}$/.test(v) ? v[0].toUpperCase() + v.slice(1).toLowerCase() : ""; };
  const country = (q.get("country") || "").trim().toUpperCase(), map = q.get("map") || "", who = (q.get("collector") || "").trim().toLowerCase();
  return { genus: words("genus").split(" ")[0], species: words("species").includes(" ") ? words("species") : "", country: /^[A-Z]{2}$/.test(country) ? country : "", collector: /^[a-z]{2,30}$/.test(who) ? who : "", map: /^[a-z0-9-]{1,60}$/.test(map) ? map : "default", embed: q.get("embed") === "1" };
}

async function start(): Promise<void> {
  const $ = (id: string): any => document.getElementById(id), a = askedOf(window.location.search), out = $("tr-out");
  const home = a.embed ? window.location.origin : "", common = { home, newTab: a.embed };
  const title = (html: string, text: string, lead: string, page: string) => {
    $("tr-title").innerHTML = html; document.title = `${text} · basinmap.org`; $("tr-lead").textContent = lead;
    $("tr-credit").innerHTML = `<a href="${esc(home + page)}"${a.embed ? ` target="_blank" rel="noopener"` : ""}>More on basinmap.org</a> · Records: <a href="https://www.gbif.org" target="_blank" rel="noopener">GBIF</a> · Names: <a href="https://www.catalogueoflife.org" target="_blank" rel="noopener">Catalogue of Life</a>`;
  };
  try {
    if (a.collector) {
      const p: Person | undefined = (await readJson(`/collector-${a.collector}.json`, 30000).catch(() => null))?.people?.[0];
      if (!p?.kin) { $("tr-lead").textContent = ""; out.innerHTML = `<p class="banner">We have no collector at this address. <a href="${home}/collector">See all collectors</a></p>`; return; }
      const giver = p.given ? p.records.length : p.records.filter((r) => r.d).length;
      title(`The fishes of ${esc(p.name)}`, `The fishes of ${p.name}`, `${p.records.length.toLocaleString("en-US")} museum records${giver ? `, ${giver === p.records.length ? "all" : giver.toLocaleString("en-US")} of them naming ${p.short} only as the giver` : ""}. Choose up to four species, genera or whole families to see where they were collected.`, `/collector?who=${p.id}`);
      out.innerHTML = "";
      mountTree(out, { ...common, families: treeOfRecords(p.records, p.kin), dots: dotsOf(p) });
      return;
    }
    if (a.country) {
      const at = await dataAt(), man = await readJson(at(a.map === "default" ? "/releases/manifest.json" : `/releases/datasets/${encodeURIComponent(a.map)}/manifest.json`)), where = countryName(a.country);
      const [doc, small, orders, catalog] = await Promise.all([readJson(at(String(man.layers.countries.path)), 30000), lite(), readJson("/family-orders.json").catch(() => ({})), readJson(at("/releases/datasets.json"))]);
      const name = String((catalog?.datasets || []).find((d: any) => d.id === a.map)?.title || "Fishes").replace(/ \([^)]*\)|:.*$/g, "");
      const fish = placeLife([{ id: a.map, title: name, doc }], [a.country], small).species.filter((s) => isFish(s.group));
      title(`${esc(name)} of ${esc(where)}`, `${name} of ${where}`, `${fish.length} species recorded there. Open a genus to see its river basins.`, `/place?in=${a.country}`);
      if (!fish.length) { out.innerHTML = `<p class="banner">That map has no fishes with records in ${esc(where)}.</p>`; return; }
      out.innerHTML = "";
      mountTree(out, { ...common, families: treeOf(fish, orders), country: [a.country], where: `in ${where}` });
      return;
    }
    let species = a.species, genus = species.split(" ")[0] || a.genus;
    if (!genus) { genus = "Epiplatys"; }
    let g = await readGenus(genus);
    const now = species && !g?.s?.some((s: any) => s[1] === species) ? g?.o?.find((o: any) => o[2].includes(species))?.[1] : ""; // an old name leads to today's
    if (now) { species = now; genus = now.split(" ")[0]; g = await readGenus(genus); }
    const family = await familyOf(genus), row = family?.genera.find((x) => x.name === genus)?.rows?.find((s) => s.name === species);
    if (!family) { $("tr-lead").textContent = ""; out.innerHTML = `<p class="banner">We know no species of ${esc(genus)}. <a href="/genus?name=${encodeURIComponent(genus)}">Look for the genus</a></p>`; return; }
    title(`<em>${esc(row ? species : genus)}</em>`, row ? species : genus, row ? "Choose other species of the genus to compare where they are recorded." : "Choose up to four species to compare where they are recorded.", row ? `/?dataset=${encodeURIComponent(row.map || "default")}&report=species&species=${encodeURIComponent(row.key)}` : `/genus?name=${encodeURIComponent(genus)}`);
    out.innerHTML = "";
    mountTree(out, { ...common, families: [family], open: [genus], current: row?.key, picks: row?.n ? [{ id: speciesId(row.key), kind: "species", name: species, refs: [row] }] : [] });
  } catch (_err) { out.innerHTML = `<p class="banner">The species could not be read just now. <a href="">Try again</a></p>`; }
}

if (typeof document !== "undefined" && document.getElementById("tr-out")) void start();
