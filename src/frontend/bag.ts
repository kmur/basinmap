// 2026-12-25: /bag, "What's behind the name on the bag?": a killifish label looked up in the GBIF records of the killifish
// map (bagname.ts reads it), with the river, seasons and neighbours of the place. Draws the page; keeps and sends nothing.
import { fetchWithin } from "./fetchwithin.ts";
import { addWorldNames, nameOfBasin, parseBasinNames, type BasinNames } from "./basinnames.ts";
import { bagIndex, bareCode, carriesCode, codeText, findBag, foundWords, leftOut, readBag, villageFile, villagesOf, type BagFind, type BagIndex, type BagName, type BagSpecies } from "./bagname.ts";
import { seasonsText } from "./climate.ts";
import { locWords, matchPlaces, pickShards, shardUrl } from "./locsearch.ts";
import { climateChartSvg } from "./report.ts";
import { basinsWithout, guessedPlaces } from "./guessedplaces.ts";
import { readJson } from "./riverdata.ts";
import { waterHtml, waterOf } from "./traits.ts";

const esc = (s: any) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" } as any)[c]);
const $ = (id: string): any => document.getElementById(id);
const many = (n: number, one: string) => `${n.toLocaleString("en-US")} ${one}${n === 1 ? "" : "s"}`;
const EXAMPLES = ["Fp. gardneri Makurdi", "Aph. australe Cap Esterias", "N. guentheri Zanzibar", "Chr. bivittatum Funge", "Fp. gardneri Misaje"];
const MOST_SHARDS = 6; // locality files read for one search

interface Data { at: (path: string) => string; idx: BagIndex; places: any; basins: string; ofSpecies: any; version: string; sensitive: any }

let load: Promise<Data> | null = null;
function data(): Promise<Data> {
  load ??= (async () => {
    const r = await fetchWithin("/api/config", 8000).catch(() => null);
    const c: any = r && r.ok ? await r.json().catch(() => ({})) : {};
    const base = String((c && c.public_data_url) || "").replace(/\/+$/, "");
    const at = (path: string) => `${base}${path}`;
    const man = await readJson(at("/releases/manifest.json"));
    const l = man && man.layers;
    if (!l || !l.localities || !l.species_index) throw new Error("no locality names");
    const [index, aliases, sensitive] = await Promise.all([readJson(at(l.species_index), 20000), l.taxonomy_aliases ? readJson(at(l.taxonomy_aliases), 20000).catch(() => null) : null,
      l.sensitive ? readJson(at(l.sensitive.path)) : null]);
    return { at, idx: bagIndex(index, aliases), places: l.localities, basins: String(l.basin_shards_template || ""), ofSpecies: l.species_basins, version: String(man.current_version || ""), sensitive };
  })();
  load.catch(() => { load = null; });
  return load;
}

const files = new Map<string, Promise<any>>();
function once(url: string): Promise<any> {
  if (!files.has(url)) {
    const p = readJson(url, 20000);
    p.catch(() => files.delete(url));
    files.set(url, p);
  }
  return files.get(url)!;
}

/** The river names of the parts of the world that these basins are in. */
async function namesFor(ids: string[]): Promise<BasinNames> {
  const parts = [...new Set(ids.filter(Boolean).map((id) => id[0]))].slice(0, 4);
  const [own, ...world] = await Promise.all([once("/basin-names.json").catch(() => null), ...parts.map((p) => once(`/basin-names/${p}.json`).catch(() => null))]);
  const n = parseBasinNames(own);
  for (const w of world) if (w) addWorldNames(n, w);
  return n;
}
const riverName = (n: BasinNames, id: string): string => nameOfBasin(n, { hybas_id: id, pfaf_id: n.world.get(id)?.pfaf || "" })?.name || `River basin ${id}`;

function countryName(code: string): string {
  try { return new Intl.DisplayNames(["en"], { type: "region" }).of(code) || code; } catch (_err) { return code; }
}

const fishName = (s: BagSpecies) => `<em>${esc(s.name)}</em>`;
const pageOf = (s: BagSpecies) => `/?dataset=default&amp;report=species&amp;species=${encodeURIComponent(s.key)}`;

/** What the search found, in one sentence and one more. */
function said(bag: BagName, f: BagFind & { used: string[] }): [string, string] {
  const who = bag.species ? fishName(bag.species) : `<em>${esc(bag.genus)}</em>`;
  const place = `“${esc(bag.place)}”`;
  const more = leftOut(bag, f.used);
  const without = f.level && more.length ? ` No record there has the rest of the label (${esc(more.join(" "))}).` : "";
  if (!bag.words.length) return [`This label names no place, so here is the fish itself: ${who}.`, "Add the village, river or town if you know it."];
  if (f.level === "fish") return [`${who} was recorded at or near a place of that name.`, `${many(f.rivers.reduce((s, r) => s + r.places.length, 0), "place")} with “${esc(foundWords(bag, f.used))}” in the name, in ${many(f.rivers.length, "river basin")}.${without}`];
  if (f.level === "genus") return [bag.species ? `No record of ${who} names ${place}, but its close relatives were recorded there.` : `${who} was recorded at a place of that name.`,
    `${bag.species ? `These records are of other species of <em>${esc(bag.genus)}</em>.` : "The species are named under each place. A fish without a species name cannot be told from them here."}${bag.species ? " Older records may carry an older name, and most collections by hobbyists never reach GBIF." : ""}${without}`];
  if (f.level === "place") return [`No record of ${who} names ${place}, but other killifishes were recorded at a place of that name.`, `It lies within or near the range of ${who}, so it may be the place meant.${without}`];
  return [`No GBIF record of ${who} names ${place}.`, "That is common and says nothing against the fish: many places known in the hobby were never reported to a museum or to GBIF, or are spelled another way there. Here is what is known of the fish as a whole."];
}

function mapHtml(s: BagSpecies | null, genus: string, lon: number, lat: number, zoom: number, title: string, pin = false): string {
  const src = `/?embed=1&dataset=default&taxon=${s ? `species:${encodeURIComponent(s.name)}` : `genus:${encodeURIComponent(genus)}`}&v=${lon.toFixed(2)},${lat.toFixed(2)},${zoom}&demo=0${pin ? `&m=none&lat=${lat.toFixed(2)}&lon=${lon.toFixed(2)}` : ""}`; // a pin: a ring there, and its river basin outlined
  return `<iframe class="bag-map" src="${esc(src)}" title="${esc(title)}" loading="lazy" allow="fullscreen"></iframe>`;
}

/** Where no record of the fish names the place: a village of that name on the map, which GeoNames knows. */
async function drawVillage(bag: BagName, f: BagFind, mine: number, threatened: Promise<boolean>): Promise<void> {
  const el = $("bag-village"), s = bag.species, file = villageFile(bag.words);
  if (!el || !s || !file || f.level === "fish") return;
  const text = await fetchWithin(`/villages/${file}.txt`).then((r) => (r.ok && !/html/.test(r.headers.get("content-type") || "") ? r.text() : "")).catch(() => "");
  const all = villagesOf(text, bag.words, s.bbox);
  if (mine !== turn || !all.length) return;
  const v = all[0], called = (x: typeof v) => `${esc(x.name)}${x.also.length ? ` (also ${esc(x.also.join(", "))})` : ""}, ${esc(countryName(x.country))}`;
  if (await threatened) { // 2026-12-31: a place worked out by us is no public record, so for these it stops at the country
    if (mine !== turn) return;
    const lands = [...new Set(all.map((x) => countryName(x.country)))];
    el.innerHTML = `<h2>But the name exists</h2><p class="rv-sub">${all.length === 1 ? "A village" : `${all.length} villages`} of that name in ${esc(lands.join(", "))} would fit the label. ${fishName(s)} is threatened or traded, so we do not say where. <a href="/?dataset=default&amp;report=species&amp;species=${encodeURIComponent(s.key)}">See its public records</a>.</p>`;
    el.hidden = false;
    return;
  }
  el.innerHTML = `<h2>${all.length === 1 ? "But there is a village of that name" : `But there are ${all.length} villages of that name`}</h2>
    <p class="rv-sub">${all.length === 1 ? `${called(v)}, lies` : `The nearest to the middle of its range is ${called(v)}. ${all.length === 2 ? "Both lie" : "All lie"}`} within or near the range of ${fishName(s)}. That fits the label, but it does not prove that this is the place meant.</p>
    <div class="bag-two">${mapHtml(s, "", v.lon, v.lat, 9, `Map around ${v.name}`, true)}
      <div class="rv-panel"><h3>On the map</h3><p>The ring marks the village and the orange line its river basin. Zoom out to see the nearest records of ${fishName(s)}.</p>
        ${all.length > 1 ? `<ul class="bag-places">${all.slice(0, 6).map((x) => `<li>${called(x)} <span class="rv-care">${x.lat.toFixed(2)}, ${x.lon.toFixed(2)}</span></li>`).join("")}</ul>${all.length > 6 ? `<p class="rv-care">And ${all.length - 6} more.</p>` : ""}` : `<p class="rv-care">${v.lat.toFixed(2)}, ${v.lon.toFixed(2)}</p>`}
        <p class="rv-care">Village names: GeoNames, for Africa only.</p></div></div>`;
  el.hidden = false;
}

let turn = 0;

async function look(text: string, push: boolean): Promise<void> {
  const mine = ++turn;
  const out = $("bag-out");
  if (!text.trim()) { out.innerHTML = ""; return; }
  if (push) try { window.history.pushState(null, "", `/bag?name=${encodeURIComponent(text)}`); } catch (_err) { /* stays */ }
  document.title = `${text} · What’s behind the name on the bag? · basinmap.org`;
  out.innerHTML = `<p class="rv-loading">Looking it up…</p>`;
  try {
    const d = await data();
    const bag = readBag(text, d.idx);
    const letters = !bag.species && !bag.genus ? bareCode(text) : "";
    if (letters) { await drawCode(d, text.trim(), letters, mine); return; }
    if (!bag.species && !bag.genus && !bag.maybe.length) {
      if (mine === turn) out.innerHTML = `<section class="rv-sec"><h2>We do not know a killifish by that name</h2><p class="rv-sub">Start with the fish, in full or shortened as on a label: <em>Fundulopanchax gardneri</em>, Fp. gardneri or Aph. australe. Then the place.</p></section>`;
      return;
    }
    if (!bag.species && bag.maybe.length) { // nearly right: asked, not taken
      if (mine === turn) out.innerHTML = `<section class="rv-sec"><h2>Did you mean ${bag.maybe.map((m) => `<em>${esc(m.name)}</em>`).join(" or ")}?</h2><p class="rv-sub">No killifish is spelled quite like that.</p>
        <div class="rv-actions">${bag.maybe.map((m) => `<button type="button" class="btn btn-primary" data-bag="${esc([m.name, bag.place, ...bag.codes].filter(Boolean).join(" "))}">Look up ${esc(m.name)}</button>`).join("")}</div></section>`;
      return;
    }
    const find = await findBag(bag, d.idx, async (q) => {
      const docs = await Promise.all(pickShards(locWords(q), d.places).slice(0, MOST_SHARDS).map((k) => once(d.at(shardUrl(d.places, k)))));
      return docs.filter(Boolean);
    });
    if (mine !== turn) return;
    await draw(d, bag, find, mine);
  } catch (_err) {
    if (mine === turn) out.innerHTML = `<p class="banner">The records could not be read just now. Please try again in a moment.</p>`;
  }
}

/** 2027-01-02: a code without a fish ("TZL"): the places of GBIF records that carry its letters, and what the letters can and cannot say. */
async function drawCode(d: Data, typed: string, letters: string, mine: number): Promise<void> {
  const docs = (await Promise.all(pickShards(locWords(letters), d.places).slice(0, MOST_SHARDS).map((k) => once(d.at(shardUrl(d.places, k))).catch(() => null)))).filter(Boolean);
  if (mine !== turn) return;
  const places = matchPlaces(docs, letters, 2000).filter((p) => carriesCode(p.text, letters) && !p.species.some((k) => d.sensitive?.species?.[String(k)]));
  const lands = [...new Set(places.map((p) => p.country).filter(Boolean))].map((c) => countryName(c));
  $("bag-out").innerHTML = `<section class="rv-sec"><h2>${esc(letters)} looks like the letters of a collecting code</h2>
    <p class="rv-sub">They stand for a country, for the collectors or for a village, and the numbers after them for the year and the stop of a trip. There is no public list of them, so we do not guess what ${esc(letters)} means. ${codeText(typed)}</p>
    ${places.length ? `<h3>Places of killifish records that carry ${esc(letters)}</h3><p class="rv-sub">${many(places.length, "place")}${lands.length ? ` in ${esc(lands.slice(0, 4).join(", "))}` : ""}. The same letters can be something else there, such as a road or a museum.</p>
      <ul class="bag-places">${places.slice(0, 12).map((p) => `<li>${esc(p.text)}${p.gbifID ? ` <a href="https://www.gbif.org/occurrence/${esc(p.gbifID)}" target="_blank" rel="noopener noreferrer">record</a>` : ""}<br /><span class="rv-care">${p.species.slice(0, 4).map((k: any) => d.idx.species.get(String(k))).filter(Boolean).map((x: any) => fishName(x)).join(", ")}</span></li>`).join("")}</ul>`
      : `<p class="rv-sub">No place of a killifish record on GBIF carries these letters.</p>`}
    <p class="rv-sub">To look up the fish, type its name with the place or the code, such as <em>Nothobranchius</em> and then the rest of the label. <a href="/stories#hobby-codes">How to read a killifish code</a></p></section>`;
}

async function draw(d: Data, bag: BagName, f: BagFind & { used: string[] }, mine: number): Promise<void> {
  const out = $("bag-out");
  const [head, sub] = said(bag, f);
  const s = bag.species;
  const read = [s ? `Read as ${fishName(s)}` : `Read as a <em>${esc(bag.genus)}</em> without a species name`, bag.place ? `from “${esc(bag.place)}”` : ""].filter(Boolean).join(" ");
  const others = bag.others.length ? ` The name also fits ${bag.others.map((o) => `<button type="button" class="link-btn" data-bag="${esc(`${o.name} ${bag.place}`.trim())}"><em>${esc(o.name)}</em></button>`).join(", ")}.` : "";
  const code = bag.codes.length ? ` ${esc(bag.codes.join(", "))} looks like a collecting code. Codes are not looked up, because GBIF records seldom carry them. ${codeText(bag.codes[0])}` : "";
  out.innerHTML = `<section class="rv-sec"><h2>${head}</h2>
      <p class="rv-sub">${sub}</p>
      <p class="bag-read">${read}.${others}${code}</p>
      ${f.rivers.length > 1 ? `<div class="life-chips bag-rivers" id="bag-rivers" role="group" aria-label="River basins with a place of that name"></div>` : ""}
      <div id="bag-place"></div></section>
    <section class="rv-sec" id="bag-village" hidden></section>
    <section class="rv-sec" id="bag-fish"></section>
    <section class="rv-sec"><h2>What this can and cannot tell you</h2>
      <p class="rv-sub">It finds records with the same name and place. It cannot show that the fish in your bag come from there: only their history from keeper to keeper can. Keep the whole label, code included, and do not cross fish from different places, even of one species.</p></section>`;
  void drawVillage(bag, f, mine, data().then((d) => Boolean(d.sensitive?.species?.[bag.species?.key || ""])));
  if (f.rivers.length) {
    const n = await namesFor(f.rivers.map((r) => r.basin));
    if (mine !== turn) return;
    const chips = $("bag-rivers");
    const show = (i: number) => {
      chips?.querySelectorAll("button").forEach((b: any, k: number) => { b.classList.toggle("on", k === i); b.setAttribute("aria-pressed", String(k === i)); });
      void drawPlace(d, bag, f, i, n, mine);
    };
    if (chips) {
      chips.innerHTML = f.rivers.slice(0, 12).map((r) => `<button type="button" class="life-chip">${esc(r.basin ? riverName(n, r.basin) : r.places[0].text.slice(0, 40))} <span>${r.places.length}</span></button>`).join("");
      chips.querySelectorAll("button").forEach((b: any, i: number) => b.addEventListener("click", () => show(i)));
    }
    show(0);
  }
  if (s) await drawFish(d, s, f, mine);
}

let shown = 0;
async function drawPlace(d: Data, bag: BagName, f: BagFind, i: number, n: BasinNames, mine: number): Promise<void> {
  const el = $("bag-place"), my = ++shown;
  const r = f.rivers[i], p = r.places[0], s = bag.species;
  const careful = [...(s ? [s.key] : []), ...r.places.flatMap((x) => x.species.map(String))].some((k) => d.sensitive && d.sensitive.species && d.sensitive.species[k]);
  const doc = r.basin ? await once(d.at(d.basins.replace("{hybas_id}", r.basin))).catch(() => null) : null;
  if (mine !== turn || my !== shown || !el) return;
  const months = doc?.environment?.monthly;
  const chart = months ? climateChartSvg(months, 420, 200) : "";
  const list = (doc && Array.isArray(doc.species) ? doc.species : []).filter((x: any) => !s || String(x.taxonKey) !== s.key).sort((a: any, b: any) => b.count - a.count);
  const names = (keys: any[]) => keys.slice(0, 4).map((k) => d.idx.species.get(String(k))).filter(Boolean).map((x) => fishName(x!)).join(", ");
  const onMap = f.level === "fish" ? s : null;
  el.innerHTML = `<div class="bag-two">
      <div class="rv-panel"><h3>${r.basin ? `<a href="/river?basin=${esc(r.basin)}">${esc(riverName(n, r.basin))}</a>` : "A place outside the river basins, such as a small island"}${p.country ? `, ${esc(countryName(p.country))}` : ""}</h3>
        <p class="rv-care">The place, as the record’s publisher wrote it:</p>
        <ul class="bag-places">${r.places.slice(0, 5).map((x) => `<li>${esc(x.text)}${x.gbifID && !careful ? ` <a href="https://www.gbif.org/occurrence/${esc(x.gbifID)}" target="_blank" rel="noopener noreferrer">record</a>` : ""}${names(x.species) ? `<br /><span class="rv-care">${names(x.species)}</span>` : ""}</li>`).join("")}</ul>
        ${r.places.length > 5 ? `<p class="rv-care">And ${r.places.length - 5} more.</p>` : ""}
        ${careful ? `<p class="rv-care">A threatened or traded fish lives here, so the map shows the area only and the single records are not linked.</p>` : ""}</div>
      ${mapHtml(onMap, bag.genus, p.lon, p.lat, careful ? 6 : 8, `Map of the records around ${r.basin ? riverName(n, r.basin) : p.text}`)}
      ${chart ? `<div class="rv-panel"><h3>Its year</h3><p>${esc(seasonsText(months))}</p>${chart}<p class="rv-care">Air temperature and rain over the whole river basin (BasinATLAS). The water of a shaded stream is cooler than the air, and a pool in the sun is warmer.</p></div>` : ""}
      ${r.basin ? `<div class="rv-panel"><h3>Its neighbors</h3>${list.length ? `<p>Other killifishes and livebearers recorded in this river basin:</p><ul class="bag-places">${list.slice(0, 10).map((x: any) => `<li><em>${esc(x.scientificName)}</em> <span class="rv-care">${many(Number(x.count) || 0, "record")}</span></li>`).join("")}</ul>${list.length > 10 ? `<p class="rv-care">And ${list.length - 10} more.</p>` : ""}` : `<p>${doc ? "No other killifish is recorded in this river basin." : "The list of this basin could not be read just now."}</p>`}
        <p><a href="/river?basin=${esc(r.basin)}">Every fish recorded in this river: tetras, cichlids, catfishes and the rest</a></p></div>` : ""}
    </div>`;
}

/** The fish as a whole: where it was recorded, and what FishBase says of its water. */
async function drawFish(d: Data, s: BagSpecies, f: BagFind, mine: number): Promise<void> {
  const [doc, water] = await Promise.all([d.ofSpecies ? Promise.all([once(d.at(d.ofSpecies.path)), guessedPlaces()]).then(([b, g]) => basinsWithout(b, "default", d.version, g)).catch(() => null) : null, once("/fish-water.json").catch(() => null)]);
  const rows: any[] = ((doc && doc.species && doc.species[s.key]) || []).slice().sort((a: any, b: any) => b[2] - a[2]);
  const n = await namesFor(rows.map((r) => String(r[0])));
  const el = $("bag-fish");
  if (mine !== turn || !el) return;
  const b = s.bbox;
  const wide = b ? Math.max(b[2] - b[0], (b[3] - b[1]) * 1.4, 0.5) : 0;
  el.innerHTML = `<h2>${fishName(s)} as a whole</h2>
    <p class="rv-sub">${rows.length ? `${many(s.records, "GBIF record")} in ${many(rows.length, "river basin")}${s.first ? `, ${s.first} to ${s.last}` : ""}.` : "No GBIF record with coordinates."} <a href="${pageOf(s)}">Its page: range, photos, type specimens and collectors</a> · <a href="/habitat?species=${encodeURIComponent(s.key)}">Its home: seasons, land and the fishes beside it</a></p>
    <div class="bag-two">${rows.length ? `<div class="rv-panel"><h3>Where it was recorded most</h3><ul class="bag-places">${rows.slice(0, 8).map((r) => `<li><a href="/river?basin=${esc(r[0])}">${esc(riverName(n, String(r[0])))}</a> <span class="rv-care">${many(Number(r[2]) || 0, "record")}</span></li>`).join("")}</ul></div>` : ""}
    ${!f.rivers.length && b ? mapHtml(s, "", (b[0] + b[2]) / 2, (b[1] + b[3]) / 2, Math.max(1.5, Math.min(7, Math.log2(360 / wide) - 0.6)), `Map of all records of ${s.name}`) : ""}
    ${waterHtml(waterOf(water, s.key), esc)}</div>`;
}

const asked = () => { const q = new URLSearchParams(window.location.search); return (q.get("name") || q.get("q") || "").slice(0, 200); }; // 2026-12-31: q= too

function start(): void {
  const form = $("bag-form"), q = $("bag-q");
  $("bag-examples").innerHTML = `<span>Try</span> ${EXAMPLES.map((e) => `<button type="button" class="life-chip" data-bag="${esc(e)}">${esc(e)}</button>`).join("")}`;
  form.addEventListener("submit", (e: any) => { e.preventDefault(); void look(q.value, true); });
  document.addEventListener("click", (e: any) => {
    const b = e.target.closest?.("[data-bag]");
    if (b) { q.value = b.dataset.bag; void look(q.value, true); }
  });
  window.addEventListener("popstate", () => { q.value = asked(); void look(q.value, false); });
  q.value = asked();
  if (q.value) void look(q.value, false);
}

if (typeof document !== "undefined") start();
