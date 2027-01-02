// 2026-12-27: /genus?name=Rivulus, one genus and its species: those on our maps, those on none, and those that were once placed
// in it and have another name today. Names of genera all over the site lead here (genuslinks.ts). Data: genera.json, made by
// data-pipeline/genera.py and cut by build_dist.py. Unit-tested in tests/genus.test.mts.
import { fetchWithin } from "./fetchwithin.ts";
import { fillLakes } from "./lakeways.ts";
import { countLine, measuresOf, reasonShort, summaryHtml, allUnmapped, type Measures, type Unmapped } from "./coverage.ts"; // 2026-12-31
import { sameNameHtml } from "./homonyms.ts";
import { authorHtml } from "./people.ts";
import { fillAbout, plain, readAbout } from "./descriptions.ts";
import { catalogOfFishesUrl, colUrl, gbifTaxonUrl } from "./taxonlinks.ts";
import { fold } from "./globalsearch.ts";
import { genusUrl, parseNames, type GenusNames } from "./genuslinks.ts";
import { iucnHtml } from "./lifeview.ts";
import { namedAfterHtml, readNamedAfter } from "./namedafter.ts";
import { placeInSentence } from "./countrymulti.ts";
import { animalOf } from "./terms.ts";
import { familyOf, mountTree } from "./treemap.ts";

/** key, name, everyday name, records, Red List, map, 1 = the Catalogue has not settled the name */
/** The last one: all its records on GBIF, where those are more than the mapped ones (gbif-totals.json). */
export type GenusSpecies = [string, string, string, number, string, string, number, number?];
/** f families; s species on our maps; m maps and species recorded there; x species on none (key, name, 1 = extinct); o once here (key, today's name, names here); d drawings (illustrator, name, how many); e whom the genus honors (person, page, its author, others) */
export interface Genus { /** its Catalogue of Life identifier (genus_ids.py) */ id?: string; f?: string[]; s?: GenusSpecies[]; m?: [string, number][]; x?: [string, string, number][]; /** countries with records: code, species, records, map where it is not the first of m */ c?: [string, number, number, string?][]; o?: [string, string, string[]][]; d?: [string, string, number][]; k?: number; /** its author, where the author has a page here */ a?: string; e?: [string, string, string, string][] }

const esc = (s: any) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const many = (n: number, one: string, more = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : more}`;
const report = (key: string, map = "") => `/?${map ? `dataset=${encodeURIComponent(map)}&amp;` : ""}report=species&amp;species=${encodeURIComponent(key)}`;

export function countryName(code: string): string {
  try { return placeInSentence(new Intl.DisplayNames(["en"], { type: "region" }).of(code) || code); } catch (_err) { return code; }
}

/** The file a genus is in. */
export const partOf = (name: string) => name.slice(0, 2).toLowerCase();

/** Genera for what was typed: the name itself, then those that begin so. */
export function findGenera(names: GenusNames, typed: string, limit = 12): string[] {
  const q = fold(typed).split(" ")[0] || "";
  if (q.length < 2) return [];
  const hits = (set: Set<string>) => [...set].filter((n) => fold(n).startsWith(q)).sort((a, b) => a.length - b.length || a.localeCompare(b));
  return [...hits(names.now), ...hits(names.old)].slice(0, limit);
}

/** 2026-12-31: whom the genus honors. Its species may honor somebody else, and their authors may be others. */
export const honorsHtml = (name: string, g: Genus): string => (g.e?.length ? `<em>${esc(name)}</em>${g.e[0][2] ? ` (${authorHtml(g.e[0][2], esc, { name })})` : ""} is named after ${g.e.map(([who, url, , whom]) => (whom ? `${esc(whom)}: see <a href="${esc(url)}">${esc(who)}</a>` : `<a href="${esc(url)}">${esc(who)}</a>`)).join(" and ")}.` : "");

/** 2027-01-01: the countries where its species were recorded, each with the map's own report of it, narrowed to the genus. */
export function countriesHtml(name: string, g: Genus): string {
  const rows = g.c || [], FIRST = 16;
  if (!rows.length) return "";
  const chip = ([code, n, records, map]: [string, number, number, string?]) => `<a class="life-chip" href="/?dataset=${encodeURIComponent(map || g.m?.[0]?.[0] || "")}&amp;taxon=genus:${encodeURIComponent(name)}&amp;report=country&amp;country=${esc(code)}">${esc(countryName(code).replace(/^the /, ""))} <span>${many(n, "species", "species")}, ${many(records, "record")}</span></a>`;
  const more = rows.slice(FIRST).sort((a, b) => countryName(a[0]).replace(/^the /, "").localeCompare(countryName(b[0]).replace(/^the /, "")));
  return `<section class="rv-sec" id="countries"><h2>Countries with records <span class="rv-care">(${rows.length})</span></h2><p class="rv-sub">${rows.length > 1 ? "The most species first. Choose a country" : "Choose it"} to see which species were recorded there. Introduced species count too. A country that is not here has no mapped record, which does not prove that the genus is absent.</p>
      <p class="life-chips">${rows.slice(0, FIRST).map(chip).join(" ")}</p>${more.length ? `<details class="gn-more"><summary>${many(more.length, "more country", "more countries")}, by name</summary><p class="life-chips">${more.map(chip).join(" ")}</p></details>` : ""}</section>`;
}

/** One sentence on what the page has; settled names only are counted. 2026-12-31: with `m` (coverage.ts) the living species, and
 *  how many of them have a record on a map; until then the genus page called every name of the list "on our maps". */
export function leadOf(name: string, g: Genus, m?: Measures): string {
  if (m) {
    const line = countLine(m, (g.x || []).filter((x) => !x[2]).length), was = (g.o || []).length;
    if (line) return `A genus${g.f?.length ? `, family ${g.f.join(" or ")}` : ""}. ${line}${was ? ` ${many(was, "other species was", "other species were")} once placed here.` : ""}`;
  }
  const on = (g.s || []).filter((s) => !s[6] && s[3]).length, off = (g.x || []).length + (g.s || []).filter((s) => !s[6] && !s[3]).length, once = (g.o || []).length;
  const family = g.f?.length ? `, family ${g.f.join(" or ")}` : "";
  if (on + off) return `A genus${family}. ${on ? `${many(on, "species", "species")} with records on our maps` : "None of its species has a record on our maps"}${off ? `${on ? ", " : "; "}${off.toLocaleString("en-US")} ${on ? "more " : ""}${off === 1 ? "has" : "have"} none` : ""}.${once ? ` ${many(once, "other species was", "other species were")} once placed here.` : ""}`;
  return `No species is called ${name} today${g.s?.length ? ", apart from names that are not settled" : ""}.${once ? ` ${many(once, "species that once carried", "species that once carried")} this name, or a spelling of it, ${once === 1 ? "has" : "have"} another one now.` : ""}`;
}

function onMaps(rows: GenusSpecies[], why: Record<string, Unmapped> | null = null): string {
  return `<ul class="tm-list">${rows.map(([key, name, common, n, iucn, map, open, all]) => `<li class="life-row"><div class="life-names">${common ? `<strong>${esc(common)}</strong> ` : ""}<a href="${report(key, map)}"><em>${esc(name)}</em></a>${sameNameHtml(key, esc)} ${iucnHtml(iucn || (n ? "" : (why?.[key]?.[3] || "").replace("NE", "")), esc)}${why?.[key]?.[2] === -1 ? ` <span class="rv-care">extinct</span>` : ""}${open ? ` <span class="rv-care">name not settled</span>` : ""}</div><span class="rv-care">${n ? (all ? `${n.toLocaleString("en-US")} mapped of ${all.toLocaleString("en-US")} on GBIF` : many(n, "record")) : esc(reasonShort(why?.[key]))}</span></li>`).join("")}</ul>`;
}

export function pageHtml(name: string, g: Genus, maps: Record<string, string>, why: Record<string, Unmapped> | null = null): string {
  const all = g.s || [], settled = all.filter((s) => !s[6]), open = all.filter((s) => s[6]), reach = settled.filter((s) => s[3]), gone = settled.filter((s) => !s[3] && why?.[s[0]]?.[2] === -1), bare = settled.filter((s) => !s[3] && !gone.includes(s));
  const short = (id: string) => (maps[id] || id).replace(/ \([^)]*\)|:.*$/g, "");
  const reached = (g.m || []).filter(([id], _i, a) => id !== "invasive-watch" || a.length === 1);
  const more = [...(g.d || []).map(([id, who, n]) => `<a href="/illustrators?who=${esc(id)}&amp;q=${encodeURIComponent(name)}">${many(n, "drawing")} by ${esc(who)}</a>`),
    g.id ? `${esc(name)} in the <a href="${esc(colUrl(g.id))}" target="_blank" rel="noopener noreferrer">Catalogue of Life ↗</a> and on <a href="${esc(gbifTaxonUrl(g.id))}" target="_blank" rel="noopener noreferrer">GBIF ↗</a>` : "",
    animalOf(...(g.f || [])).one === "fish" ? `<a href="${esc(catalogOfFishesUrl(name))}" target="_blank" rel="noopener noreferrer">Look up ${esc(name)} in Eschmeyer’s Catalog of Fishes ↗</a> (its names can differ from ours, which follow the Catalogue of Life)` : "",
    g.k ? `<a href="/killi-names?q=${encodeURIComponent(name)}">Its story among the old killifish names</a>` : ""].filter(Boolean);
  return `${countriesHtml(name, g)}${all.some((s) => s[3]) ? `<section class="rv-sec" id="tree"><h2>Choose species for the map</h2><p class="rv-sub">Up to four at once, each in its own color. With two or three of them, “Compare selected” sets them side by side. Other genera of the family can be opened too.</p><div id="gn-tree"></div></section>` : ""}
    ${reached.length ? `<p class="gn-maps">${reached.map(([id, n]) => `<a class="btn btn-primary" href="/?dataset=${encodeURIComponent(id)}&amp;taxon=genus:${encodeURIComponent(name)}">See ${reached.length > 1 ? `${n} of them` : all.length === 1 ? "it" : n === all.length ? `all ${n}` : `the ${n} with records`} on the map: ${esc(short(id))}</a>`).join(" ")}</p>${open.some((s) => s[3]) ? `<p class="rv-sub">The map counts ${open.filter((s) => s[3]).length === 1 ? "one name" : `${open.filter((s) => s[3]).length} names`} more than the species above: provisional names, listed under “Names not settled”.</p>` : ""}` : ""}
    ${more.length ? `<p>${more.join(" · ")}</p>` : ""}
    ${reach.length ? `<section class="rv-sec" id="species"><h2>Species with mapped records</h2><p class="rv-sub">Choose one to open its report. Records are those of its map.</p>${onMaps(reach)}</section>` : ""}
    ${bare.length ? `<section class="rv-sec" id="without"><h2>Species without mapped records</h2><p class="rv-sub">The Catalogue of Life has these names, but no record on GBIF puts them on a map. That does not mean they are gone or rare. Each report says what is known.</p>${onMaps(bare, why)}</section>` : ""}
    ${gone.length ? `<section class="rv-sec" id="extinct"><h2>Extinct species without mapped records</h2><p class="rv-sub">Extinct by the Catalogue of Life, many of them known only as fossils.</p>${onMaps(gone, why)}</section>` : ""}
    ${open.length ? `<section class="rv-sec"><h2>Names not settled</h2><p class="rv-sub">The Catalogue of Life keeps these names as provisional: they may belong to a species with another name.</p>${onMaps(open)}</section>` : ""}
    ${g.x?.length ? `<section class="rv-sec"><h2>Species on none of our maps</h2><p class="rv-sub">${g.m?.some(([id]) => id === "freshwater-mammals") ? "Our map of mammals is a chosen list of those bound to fresh water. These live by the sea, are little recorded, or died out." : "Mostly fishes of the sea, or without a record that can be put on a map."} The names lead to the Catalogue of Life.</p>
      <ul class="bag-places gn-cols">${g.x.map(([key, n, gone]) => `<li><a href="${esc(colUrl(key))}" target="_blank" rel="noopener noreferrer"><em>${esc(n)}</em></a>${gone ? ` <span class="rv-care">extinct</span>` : ""}</li>`).join("")}</ul></section>` : ""}
    ${g.o?.length ? `<section class="rv-sec" id="once"><h2>Once called <em>${esc(name)}</em></h2><p class="rv-sub">Species that some book or label has under this genus, with the name they have today.</p>
      <ul class="bag-places gn-cols">${g.o.map(([key, now, was]) => { const [genus, ...rest] = now.split(" "); return `<li>${key ? `<a href="${report(key)}"><em>${esc(now)}</em></a>` : `<em><a href="${genusUrl(genus)}">${esc(genus)}</a> ${esc(rest.join(" "))}</em>`} <span class="rv-care">as ${was.map((w) => `<em>${esc(w)}</em>`).join(", ")}</span></li>`; }).join("")}</ul></section>` : ""}`;
}

/** 2026-12-27: the family tree with its map, open at this genus, is how the page's species are chosen (Ken). */
async function drawTree(name: string): Promise<void> {
  const box = document.getElementById("gn-tree"), family = await familyOf(name).catch(() => null);
  if (box && family) mountTree(box, { families: [family], open: [name], told: true }); else document.getElementById("tree")?.remove();
}

async function start(): Promise<void> {
  const $ = (id: string): any => document.getElementById(id);
  const read = async (path: string) => { const r = await fetchWithin(path); if (!r.ok) throw new Error(String(r.status)); return (await r.json()) as any; };
  const asked = (new URLSearchParams(window.location.search).get("name") || "").trim().split(/\s+/)[0];
  const out = $("gn-out"), q = $("gn-q"), list = $("gn-found");
  let names: Promise<GenusNames> | null = null;
  const look = async () => {
    try {
      const hits = findGenera(await (names ??= read("/genus-names.json").then(parseNames)), q.value);
      list.innerHTML = hits.length ? hits.map((n) => `<a class="life-chip" href="${genusUrl(n)}"><em>${esc(n)}</em></a>`).join("") : fold(q.value).length > 1 ? `<span class="rv-care">No genus here begins like that.</span>` : "";
      return hits;
    } catch (_err) { names = null; list.innerHTML = `<span class="rv-care">The names could not be read just now.</span>`; return []; }
  };
  q.addEventListener("input", () => void look());
  $("gn-form").addEventListener("submit", async (e: any) => { e.preventDefault(); const [first] = await look(); if (first) window.location.href = genusUrl(first); });
  if (!asked) { out.innerHTML = ""; return; }
  const name = asked[0].toUpperCase() + asked.slice(1).toLowerCase();
  $("gn-title").innerHTML = `<em>${esc(name)}</em>`;
  document.title = `${name}, its species · basinmap.org`;
  try {
    const known = await (names ??= read("/genus-names.json").then(parseNames));
    if (!known.now.has(name) && !known.old.has(name)) {
      $("gn-lead").textContent = "We know no genus by that name. Look for it below.";
      out.innerHTML = "";
      q.value = name.slice(0, 4);
      void look();
      return;
    }
    const [doc, m, why] = await Promise.all([read(`/genera/${partOf(name)}.json`), measuresOf("genus", name), allUnmapped()]), g: Genus = doc.genera[name];
    $("gn-lead").textContent = leadOf(name, g, m);
    out.innerHTML = `${g.a && !g.e?.[0][2] ? `<p class="gn-after">The genus was named by ${authorHtml(g.a, esc, { name })}.</p>` : ""}${g.e ? `<p class="gn-after">${honorsHtml(name, g)}</p>` : ""}<p id="gn-after" class="gn-after"></p><p id="gn-lakes" class="gn-after"></p><div id="gn-about"></div>${summaryHtml(m, "genus")}${pageHtml(name, g, doc.maps, why)}`;
    void fillAbout($("gn-about"), "genus", name, { family: g.f?.[0], photo: true, headed: true }); // 2026-12-27: what the genus is, or its family; 2026-12-31: with its picture
    void readAbout("genus", name).then((a) => a && document.querySelector('meta[name="description"]')?.setAttribute("content", `${name}: ${plain(a.entry.text)}`));
    void fillLakes($("gn-lakes"), "genera", name, esc);
    void readNamedAfter().then((after) => { const said = namedAfterHtml(after, name, countryName, esc), el = $("gn-after"); if (said) el.innerHTML = said; else el.remove(); }); // 2026-12-31
    void drawTree(name);
  } catch (_err) {
    names = null;
    out.innerHTML = `<p class="banner">The species could not be read just now. Please try again in a moment.</p>`;
  }
}

if (typeof document !== "undefined" && document.getElementById("gn-out")) void start();
