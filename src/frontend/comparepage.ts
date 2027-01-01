// 2026-12-26: /compare, two or three species side by side: range and shared basins, climate and land, the quality of their
// records, and one package of tables with settings, versions, methods and sources. Address: ?species=<map>:<key>,<map>:<key>
// &basins=native|checked|all. Sums, words and files: sidebyside.ts; reading a species: speciesdata.ts. Quality is counted by
// GBIF live, three questions a species.
import { BUILD_ID } from "./buildid.ts";
import { citationBibtex, citationRis, citationText } from "./citation.ts";
import { MONTH_NAMES } from "./climate.ts";
import { zipStore } from "./dwca.ts";
import { citesOf, citesText } from "./cites.ts";
import { facetCounts, gbifSearchPage, searchUrl, taxonParams } from "./gbifrecords.ts";
import { lakesOf, onShore } from "./lakefish.ts";
import { basinShapes, drawMini, type Ring } from "./minimap.ts";
import { maps } from "./pagedata.ts";
import { gbifImageCacheUrl, heroPhoto, photosFromSearch } from "./photos.ts";
import { fmt } from "./profile.ts";
import { basinsOfSet, leftText, PROFILE_SETS, type ProfileSet } from "./profilesets.ts";
import { readJson } from "./riverdata.ts";
import { checkShare, climateOutliers, commonSet, differText, FIRST_ROWS, METHODS, monthsSvg, MOST, otherNames, overlapOf, overlapText, packFiles, pageOf, parseRefs, qualityChecks, qualityText, SHARED_COLOR, SIDE_COLORS, stripHtml, type Check, type GbifFacts, type Pack, type Ref, type Side } from "./sidebyside.ts";
import { isBlurred } from "./sensitive.ts";
import { factsOf, TIES, toolUse } from "./ties.ts";
import { basinName, bindSpeciesSearch, countryName, gbif, mapOfKey, nameOfKey, readHome, withSet, type Home } from "./speciesdata.ts";
import { badSpeciesKeys } from "./specieslink.ts";
import { traitsOf, traitsText } from "./traits.ts";

const esc = (s: any) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" } as any)[c]);
const $ = (id: string): any => document.getElementById(id);
const num = (n: number) => Number(n || 0).toLocaleString("en-US");
const many = (n: number, one: string, more = `${one}s`) => `${num(n)} ${n === 1 ? one : more}`;
const today = () => new Date().toISOString().slice(0, 10);

/** What to look at first, and why. */
const EXAMPLES: [string, string, string][] = [
  ["Three neon tetras", "characiformes:4CPDX,characiformes:4CPDY,characiformes:4CPDZ", "Cardinal, neon and green neon: alike in the tank, but do they share rivers?"],
  ["Rainbow and greenside darter", "percidae:3BL2Q,percidae:3BL2H", "Two darters of the same streams, with thousands of records"],
  ["Nile and Mozambique tilapia", "cichlidae:6SSRC,cichlidae:6T53D", "Carried round the world: switch between their native basins and all records"],
  ["Pearl gourami and Siamese fighting fish", "gouramis-snakeheads:58HQN,gouramis-snakeheads:LP2V", "Lowland waters of Southeast Asia"],
];

interface Quality { facts: GbifFacts; checks: Check[]; asked: string; biggest: string }
let refs: Ref[] = [];
let homes: Home[] = [];
let leftOut = ""; // what of the link is not on the page, and why
let set: ProfileSet = "native";
let studied: (id: string) => number = () => 0;
let titles = new Map<string, string>();
const quality = new Map<string, Quality | null>(); // null: GBIF did not answer
let turn = 0;

const short = (h: Home) => h.common || String(h.row.name);
const dot = (i: number) => `<span class="cp-dot" style="background:${SIDE_COLORS[i]}"></span>`;
const heads = () => homes.map((h, i) => `<span>${dot(i)}${esc(short(h))}</span>`).join("");
const mapQuery = (h: Home) => `${h.dataset === "default" ? "" : `dataset=${encodeURIComponent(h.dataset)}&`}species=${encodeURIComponent(h.key)}`;
const link = () => `${window.location.origin}${pageOf(refs, set)}`;

// --- the parts ----------------------------------------------------------------------------------------------

function drawPage(): void {
  const names = homes.map(short);
  document.title = `${names.join(", ")} compared · basinmap.org`;
  $("cp-find-label").textContent = homes.length === 1 ? "Compare it with" : "Add a third species";
  document.querySelector<HTMLElement>(".hb-find")!.hidden = homes.length >= MOST;
  $("cp-out").innerHTML = `${leftOut ? `<p class="banner">${esc(leftOut)}</p>` : ""}<div class="cp-top"><p class="hb-kicker">Compare species</p><h1>${homes.map((h, i) => `<span class="cp-name">${dot(i)}${esc(short(h))}</span>`).join(`<span class="cp-and"> and </span>`)}</h1></div>
    ${homes.length === 1 ? `<p class="rv-sub">One species is chosen. Add another in the box above to see what they share.</p>` : ""}
    <div class="cp-cards" id="cp-cards"></div>
    <section class="rv-sec" aria-labelledby="cp-h-set"><h2 id="cp-h-set">Which records count?</h2>
      <div class="cp-sets" role="radiogroup" aria-labelledby="cp-h-set">${PROFILE_SETS.map((s) => `<label class="cp-set"><input type="radio" name="cp-set" value="${s.id}"${s.id === set ? " checked" : ""} /><span><strong>${esc(s.name)}</strong> <span class="cp-n">${homes.map((h) => num(basinsOfSet(h.uses, s.id).length)).join(" / ")} basins</span><br />${esc(s.about)}</span></label>`).join("")}</div></section>
    <div id="cp-body"></div>
    <section class="rv-sec" aria-labelledby="cp-h-q"><h2 id="cp-h-q">How good are the records?</h2><div id="cp-quality"><p class="rv-loading">Asking GBIF…</p></div></section>
    <section class="rv-sec" aria-labelledby="cp-h-take"><h2 id="cp-h-take">Take it with you</h2>
      <p class="rv-sub">One package with every table behind this page: basins with the reason why each counts or not, shared basins and scores, climate and land, the checks of the records, and a README with settings, versions, methods and what to cite.</p>
      <div class="rv-actions"><button type="button" class="btn btn-primary" id="cp-zip">Download all (.zip)</button><button type="button" class="btn" id="cp-cite">Copy the citation</button><button type="button" class="btn btn-ghost" id="cp-link">Copy the link</button></div><p class="rv-said" id="cp-said" role="status"></p>
      <details class="cp-methods"><summary>How it is worked out</summary><ul>${METHODS.map((m) => `<li>${esc(m)}</li>`).join("")}</ul></details></section>`;
  document.querySelectorAll<HTMLInputElement>('input[name="cp-set"]').forEach((r) => r.addEventListener("change", () => {
    set = r.value as ProfileSet;
    homes = homes.map((h) => withSet(h, set));
    try { window.history.replaceState(window.history.state, "", pageOf(refs, set)); } catch (_err) { /* stays */ }
    drawCards(); drawBody(); drawQuality();
  }));
  bindTake();
  drawCards(); drawBody();
}

const IUCN: Record<string, string> = { LC: "Least Concern", NT: "Near Threatened", VU: "Vulnerable", EN: "Endangered", CR: "Critically Endangered", EW: "Extinct in the Wild", EX: "Extinct", DD: "Data Deficient", NE: "Not evaluated" };
const photos = new Map<string, string>(), looked = new Set<string>();
const traits = { doc: null as any };
function drawCards(): void {
  $("cp-cards").innerHTML = homes.map((h, i) => {
    const lands = new Map<string, number>();
    for (const b of h.used) if (b.country) lands.set(b.country, (lands.get(b.country) || 0) + b.records);
    const top = [...lands].sort((a, b) => b[1] - a[1]).map(([c]) => countryName(c));
    const lat = h.used.map((b) => Number(h.env.get(b.id)?.[2])).filter(Number.isFinite), ns = (v: number) => `${Math.abs(Math.round(v))}°${Math.round(v) === 0 ? "" : v > 0 ? " N" : " S"}`;
    const first = h.used.map((b) => b.first).filter(Boolean), t = traitsOf(traits.doc, h.key);
    const facts: [string, string][] = [["Family", h.row.family], ["Records", `${num(h.used.reduce((a, b) => a + b.records, 0))} in ${many(h.used.length, "river basin")}`],
      ["Left out", leftText(h.uses, set) || "nothing"], ["Countries", top.length ? `${top.slice(0, 3).join(", ")}${top.length > 3 ? ` and ${top.length - 3} more` : ""}` : ""],
      ["Latitudes", lat.length ? `${ns(Math.min(...lat))} to ${ns(Math.max(...lat))}` : ""], ["First record", first.length ? String(Math.min(...first)) : ""],
      ["Ties to fresh water", factsOf(h.row.name)?.ties.map((x) => TIES[x].name).join("; ") || ""], ["Size and food", traitsText(t, h.row.family)], ["IUCN Red List", IUCN[h.row.iucn] || h.row.iucn || "not assessed, or not given"], ["CITES (trade)", ((c) => (c ? citesText(c) : "not on the lists we read"))(citesOf(String(h.row.name), String(h.row.family || "")))]];
    return `<article class="cp-card" style="--c:${SIDE_COLORS[i]}"><div class="cp-photo" data-photo="${i}">${photos.get(h.key) || (photos.size && looked.has(h.key) ? `<p class="cp-nophoto">No picture found</p>` : "")}</div>
      <h2>${h.common ? `${esc(h.common)} <small><em>${esc(h.row.name)}</em></small>` : `<em>${esc(h.row.name)}</em>`}</h2>
      <dl class="hb-facts">${facts.filter(([, v]) => v).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
      <p class="cp-links"><a href="/habitat?${esc(mapQuery(h))}">Its habitat</a> <a href="/?${esc(mapQuery(h))}">Map</a> <a href="/?${esc(mapQuery(h).replace("species=", "report=species&species="))}">Report</a>${homes.length > 1 ? ` <a class="cp-off" href="${esc(pageOf(refs.filter((_, k) => k !== i)))}" aria-label="Take ${esc(short(h))} out">Take out</a>` : ""}</p></article>`;
  }).join("");
  document.querySelectorAll<HTMLElement>(".cp-photo img").forEach((img) => img.addEventListener("error", () => { img.closest(".cp-photo")!.innerHTML = ""; }));
}

function drawBody(): void {
  const names = homes.map(short), ids = homes.map((h) => h.used.map((b) => b.id)), mine = ++turn;
  const sets = ids.map((l) => new Set(l)), count = (id: string) => sets.filter((s) => s.has(id)).length;
  const pairs = homes.flatMap((_, i) => homes.slice(i + 1).map((_x, k) => [i, i + 1 + k] as [number, number]));
  const shared = [...new Set(ids.flat())].filter((id) => count(id) > 1);
  const at = (h: Home, id: string) => h.used.find((b) => b.id === id)?.records || 0;
  const total = (id: string) => homes.reduce((a, h) => a + at(h, id), 0);
  shared.sort((a, b) => count(b) - count(a) || total(b) - total(a));
  const row = (id: string) => { const h = homes.find((x) => at(x, id))!, n = basinName(h, id); return `<tr><th scope="row"><a href="/river?basin=${esc(id)}">${esc(n.name)}</a>${n.context ? ` <span>${esc(n.context)}</span>` : ""}</th>${homes.map((x) => `<td>${at(x, id) ? num(at(x, id)) : "–"}</td>`).join("")}</tr>`; };
  const table = (list: string[]) => `<div class="cp-scroll"><table class="cp-table"><thead><tr><th scope="col">River basin</th>${names.map((n, i) => `<th scope="col">${dot(i)}${esc(n)}</th>`).join("")}</tr></thead><tbody>${list.map(row).join("")}</tbody></table></div>`;
  const two = (v: number | null) => (v === null ? "–" : v.toFixed(2));
  const rows = (keys: string[]) => keys.map((k) => stripHtml(homes.map((h) => h.rows.find((r) => r.key === k)), names, SIDE_COLORS, esc)).join("");
  const keys = [...new Set(homes.flatMap((h) => h.rows.map((r) => r.key)))], more = keys.filter((k) => !FIRST_ROWS.includes(k));
  const sides = homes.map((h) => { const lat = h.used.map((b) => Number(h.env.get(b.id)?.[2])).filter(Number.isFinite); return lat.some((x) => x > 3) && lat.some((x) => x < -3); });
  const air = homes.map((h) => h.months?.t || null), rain = homes.map((h) => h.months?.p || null);
  const differ = pairs.filter(([i, k]) => homes[i].n && homes[k].n).map(([i, k]) => ({ who: `${names[i]} and ${names[k]}`, text: differText(homes[i].rows, homes[k].rows, names[i], names[k], homes[i].n, homes[k].n) }));
  const alike = differ.filter((d) => !d.text);
  $("cp-body").innerHTML = `<section class="rv-sec" aria-labelledby="cp-h-where"><h2 id="cp-h-where">Where they live, and what they share</h2>
      <p class="cp-key">${heads()}${pairs.length ? `<span><span class="cp-dot" style="background:${SHARED_COLOR}"></span>more than one of them</span>` : ""}</p>
      <div class="cp-map" id="cp-map"></div>
      ${pairs.map(([i, k]) => { const o = overlapOf(ids[i], ids[k]); return `<div class="cp-pair"><h3>${dot(i)}${esc(names[i])} and ${dot(k)}${esc(names[k])}</h3><p>${esc(overlapText(o, names[i], names[k], studied))}</p>
        <p class="cp-scores"><span title="Shared basins out of all basins of the two">Jaccard <strong>${two(o.jaccard)}</strong></span> <span title="Twice the shared basins out of the two lists added up">Sørensen <strong>${two(o.sorensen)}</strong></span> <span title="Shared basins out of the shorter list: 1 when one range lies within the other">Simpson <strong>${two(o.simpson)}</strong></span></p></div>`; }).join("")}
      ${pairs.length ? `<p class="rv-care">Scores run from 0, nothing shared, to 1, the same basins. A shared river basin is not a shared stream: basins here are often larger than a county.</p>` : ""}
      ${shared.length ? `${table(shared.slice(0, 8))}${shared.length > 8 ? `<details class="cp-more"><summary>${num(shared.length - 8)} more shared basins</summary>${table(shared.slice(8, 208))}${shared.length > 208 ? `<p class="rv-care">All of them are in the download.</p>` : ""}</details>` : ""}` : ""}</section>
    <section class="rv-sec" aria-labelledby="cp-h-env"><h2 id="cp-h-env">Climate and land of their basins</h2>
      ${homes.some((h) => toolUse("environment", h.row.name).use !== "yes") ? `<p class="rv-care">These are averages of whole river basins. Some of these animals live on banks, in marshes or on land as well as in water, so this compares the regions they live in, not their habitats.</p>` : ""}
      ${differ.map((d) => (d.text ? `<p class="rv-sub">${esc(d.text)}</p>` : "")).join("")}${alike.length ? `<p class="rv-sub">Much alike: ${esc(alike.map((d) => d.who).join("; "))}. None of the first eight measures sets the middle half of their basins apart.</p>` : ""}
      <p class="cp-key cp-how"><span><i class="cp-k-mid"></i>middle basin</span><span><i class="cp-k-half"></i>middle half</span><span><i class="cp-k-most"></i>8 in 10</span><span><i class="cp-k-all"></i>all basins</span></p>
      <div class="cp-strips">${rows(FIRST_ROWS)}</div>${more.length ? `<details class="cp-more"><summary>${many(more.length, "more measure")}</summary><div class="cp-strips">${rows(more)}</div></details>` : ""}
      <p class="cp-key">${heads()}</p>
      <div class="hb-two">${monthsSvg(air, names, SIDE_COLORS, "Air temperature, °C", "°C", MONTH_NAMES, esc)}${monthsSvg(rain, names, SIDE_COLORS, "Rain, mm a month", "mm", MONTH_NAMES, esc)}</div>
      <p class="rv-care">The middle one of its basins, month by month.${sides.some(Boolean) ? ` ${esc(names.filter((_, i) => sides[i]).join(" and "))} ${sides.filter(Boolean).length === 1 ? "lives" : "live"} north and south of the equator, where the seasons are opposite, so ${sides.filter(Boolean).length === 1 ? "its" : "their"} line is flatter than any real year.` : ""} Averages of whole basins: air, not water, and not limits of what a species stands.</p></section>`;
  void lakesOf(homes.map((h) => h.key)).then((lakes) => { // 2027-01-01: a fish of one lake by its shore, without the land around
  const on = homes.map((h, i) => onShore(h.key, h.used.map((b) => [b.id, 0, b.records, 0]), lakes.get(h.key), SIDE_COLORS[i])), land = on.map((x) => new Set(x.basins)), by = (id: string) => land.filter((s) => s.has(id)).length;
  const places = new Map<string, number>();
  for (const x of on) for (const s of x.shores) { const at = JSON.stringify(s.rings[0]?.[0]) + s.kind; places.set(at, (places.get(at) || 0) + 1); }
  const shores = on.flatMap((x) => x.shores).map((s) => (places.get(JSON.stringify(s.rings[0]?.[0]) + s.kind)! > 1 ? { ...s, color: SHARED_COLOR } : s));
  const groups = [...homes.map((h, i) => ({ color: SIDE_COLORS[i], ids: on[i].basins.filter((id) => by(id) === 1), h })), ...homes.map((h, i) => ({ color: SHARED_COLOR, ids: on[i].basins.filter((id) => by(id) > 1 && land.findIndex((s) => s.has(id)) === i), h }))];
  void Promise.all(groups.map((g) => basinShapes(g.ids.map((id) => [String(g.h.env.get(id)?.[0] || ""), id] as [string, string])))).then((all) => {
    if (mine !== turn) return;
    const shapes: Ring[][] = [], colors: string[] = [];
    all.forEach((list, i) => { if (list.length) { shapes.push(list.flat()); colors.push(groups[i].color); } });
    drawMini($("cp-map"), shapes.length || shores.length ? { shapes, colors, shores, href: "", size: window.innerWidth < 700 ? [360, 300] : [960, 460], maxZoom: 7, label: `Map of the ${lakes.size ? "lakes and " : ""}river basins of ${names.join(", ")}` } : null);
  });
  });
}

// --- quality ------------------------------------------------------------------------------------------------

async function askQuality(h: Home): Promise<Quality | null> {
  const base = taxonParams(h.key, h.keyType), ask = (extra: [string, string][]) => gbif(searchUrl([...base, ["limit", "0"], ...extra]));
  const facet = (list: string[]) => list.map((f) => ["facet", f] as [string, string]);
  try {
    const [where, exact, rest] = await Promise.all([ask(facet(["hasCoordinate", "hasGeospatialIssue"])), ask([["hasCoordinate", "true"], ...facet(["coordinateUncertaintyInMeters"]), ["facetLimit", "1000"]]),
      ask([...facet(["basisOfRecord", "year", "issue", "taxonomicIssue", "datasetKey", "establishmentMeans", "degreeOfEstablishment", "scientificName"]), ["facetLimit", "600"]])]);
    const yes = (f: string) => facetCounts(where, f).find((c) => /^(1|true)$/i.test(c.name))?.count || 0;
    const facts: GbifFacts = { total: Number(rest.count) || 0, located: yes("hasCoordinate"), wrongPlace: yes("hasGeospatialIssue"), uncertainty: facetCounts(exact, "coordinateUncertaintyInMeters"), basis: facetCounts(rest, "basisOfRecord"),
      years: facetCounts(rest, "year"), issues: [...facetCounts(rest, "nonTaxonomicIssues"), ...facetCounts(rest, "issue")], nameIssues: facetCounts(rest, "taxonomicIssue"), datasets: facetCounts(rest, "datasetKey"),
      means: facetCounts(rest, "establishmentMeans"), degree: facetCounts(rest, "degreeOfEstablishment"), names: facetCounts(rest, "scientificName") };
    const top = facts.datasets[0]?.name;
    const biggest = top ? String((await gbif(`https://api.gbif.org/v1/dataset/${encodeURIComponent(top)}`).catch(() => null))?.title || "") : "";
    return { facts, checks: qualityChecks(facts, String(h.row.name), new Date().getUTCFullYear()), asked: today(), biggest };
  } catch (_err) { return null; }
}

function drawQuality(): void {
  const box = $("cp-quality");
  if (!box || homes.some((h) => !quality.has(h.key))) return;
  const got = homes.map((h) => quality.get(h.key) || null), any = got.find(Boolean);
  const cellOf = (c: Check | undefined, i: number) => (!c ? `<td class="cp-none">no answer</td>` : !c.of ? `<td>–</td>` : `<td><span class="cp-share"><strong>${checkShare(c)}</strong> <span>${num(c.n)}</span></span><span class="cp-bar"><i style="width:${((c.n / c.of) * 100).toFixed(1)}%;background:${SIDE_COLORS[i]}"></i></span></td>`);
  let group = "";
  const body = (any?.checks || []).map((c, k) => { const head = c.group === group ? "" : `<tr class="cp-group"><th colspan="${homes.length + 1}" scope="colgroup">${esc(group = c.group)}</th></tr>`;
    return `${head}<tr><th scope="row">${esc(c.label)}${c.good ? "" : ` <span class="cp-warn">a caution</span>`}<span>${esc(c.about)}${c.ofWhat === "records" ? "" : ` Share of its ${esc(c.ofWhat)}.`}</span></th>${got.map((q, i) => cellOf(q?.checks[k], i)).join("")}</tr>`; }).join("");
  const odd = homes.map((h, i) => {
    const bad = h.uses.filter((b) => b.standing === "doubtful"), brought = h.uses.filter((b) => b.standing === "introduced" || b.standing === "maybe");
    const far = climateOutliers(h.used, h.env, h.columns), other = got[i] ? otherNames(got[i]!.facts.names, String(h.row.name)) : [], single = h.used.filter((b) => b.records === 1).length;
    const river = (id: string) => `<a href="/river?basin=${esc(id)}">${esc(basinName(h, id).name)}</a>`;
    const list = (title: string, items: string[], limit = 5) => (items.length ? `<h4>${esc(title)} <span>${num(items.length)}</span></h4><ul>${items.slice(0, limit).map((x) => `<li>${x}</li>`).join("")}</ul>${items.length > limit ? `<details class="cp-more"><summary>${num(items.length - limit)} more</summary><ul>${items.slice(limit, limit + 100).map((x) => `<li>${x}</li>`).join("")}</ul></details>` : ""}` : "");
    return `<div class="cp-odd"><h3>${dot(i)}${esc(short(h))}</h3>
      ${got[i] ? `<ul class="cp-first">${qualityText(got[i]!.checks, h.uses).map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : `<p class="rv-care">GBIF did not answer. <button type="button" class="link-btn" data-again="${esc(h.key)}">Ask again</button></p>`}
      ${list("Doubtful basins", bad.map((b) => `${river(b.id)}${b.country ? `, ${esc(countryName(b.country))}` : ""}: ${esc(b.why)}`), 3)}
      ${list("Climate far from its other basins", far.map((x) => `${river(x.id)}: ${esc(x.what)} ${esc(fmt(x.value))} ${x.what.startsWith("air") ? "°C" : "mm"}`), 4)}
      ${list("Published under other names", other.map((n) => `<em>${esc(n.name)}</em>, ${many(n.count, "record")}`), 4)}
      <p class="rv-care">${single ? `${many(single, "basin")} of the ${num(h.used.length)} used ${single === 1 ? "rests" : "rest"} on a single record. ` : ""}${brought.length ? `${many(brought.length, "basin")} where it was, or may have been, introduced. ` : ""}${got[i]?.biggest ? `Largest dataset: ${esc(got[i]!.biggest)}. ` : ""}<a href="${esc(gbifSearchPage(h.key, h.keyType))}" target="_blank" rel="noopener noreferrer">Its records on GBIF</a></p></div>`;
  }).join("");
  box.innerHTML = `<p class="rv-sub">Look here before you trust a difference between two species: it may be a difference in how people recorded them.</p>
    <div class="cp-odds">${odd}</div>
    ${body ? `<details class="cp-more cp-checks"${window.innerWidth < 700 ? "" : " open"}><summary>All checks, species by species</summary><div class="cp-scroll"><table class="cp-table cp-q" style="--n:${homes.length}"><thead><tr><th scope="col">Check</th>${homes.map((h, i) => `<th scope="col">${dot(i)}${esc(short(h))}<span>${got[i] ? many(got[i]!.facts.total, "record") : ""}</span></th>`).join("")}</tr></thead><tbody>${body}</tbody></table></div>
    <p class="rv-care">All records of each species at GBIF, counted on ${esc(any!.asked)}, with those that have no coordinates. A wrong identification shows in none of these numbers unless somebody corrected it.</p></details>` : ""}`;
  box.querySelectorAll("[data-again]").forEach((b: any) => b.addEventListener("click", () => { b.textContent = "Asking…"; const h = homes.find((x) => x.key === b.dataset.again)!; void askQuality(h).then((q) => { quality.set(h.key, q); drawQuality(); }); }));
}

// --- the package --------------------------------------------------------------------------------------------

/** Sources of several maps in one list, each named once. */
const merged = (texts: string[], cut: RegExp, glue: string) => [...new Set(texts.flatMap((t) => t.trim().split(cut)).map((t) => t.trim()).filter(Boolean))].join(glue);

function pack(): Pack {
  const sides: Side[] = homes.map((h) => {
    const p = h.manifest?.provenance || {}, q = quality.get(h.key);
    return { name: String(h.row.name), common: h.common, key: h.key, dataset: h.dataset, mapTitle: titles.get(h.dataset) || h.dataset, family: String(h.row.family || ""), iucn: String(h.row.iucn || ""), version: String(h.manifest?.current_version || ""), made: String(h.manifest?.generated_at || "").slice(0, 10),
      doi: String(p.gbif_doi || ""), gbifCreated: String(p.gbif_download_created || "").slice(0, 10), taxonomy: String(p.taxonomy?.source || ""), uses: h.uses, used: h.used, rows: h.rows, n: h.n, months: h.months, checks: q?.checks || null, asked: q?.asked || "", notes: [], basinName: (id) => basinName(h, id).name };
  });
  const seen = homes.filter((h, i) => homes.findIndex((x) => x.dataset === h.dataset) === i), day = today();
  const each = (f: typeof citationText) => seen.map((h) => f(h.manifest, titles.get(h.dataset) || h.dataset, link(), day));
  return { sides, set, link: link(), today: day, build: BUILD_ID, studied, citations: merged(each(citationText), /\n/, "\n"), bibtex: `${merged(each(citationBibtex), /\n\n/, "\n\n")}\n`, ris: `${merged(each(citationRis), /\r\n\r\n/, "\r\n\r\n").replace(/ER  -(?=\r|$)/g, "ER  - ")}\r\n` };
}

function bindTake(): void {
  const said = (t: string) => { $("cp-said").textContent = t; };
  const copy = (text: string, done: string) => navigator.clipboard.writeText(text).then(() => said(done), () => said("Your browser did not allow copying."));
  $("cp-zip").addEventListener("click", () => {
    const p = pack(), waiting = homes.some((h) => !quality.has(h.key)), a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([zipStore(packFiles(p).map(([n, t]) => [n, n.endsWith(".csv") ? `\ufeff${t}` : t]), new Date()) as any], { type: "application/zip" }));
    a.download = `basinmap-compare-${homes.map((h) => String(h.row.name).replace(/[^A-Za-z]+/g, "-").toLowerCase()).join("-")}-${p.today}.zip`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    said(waiting ? "Saved, but without the checks of the records: GBIF has not answered yet." : "Saved.");
  });
  $("cp-cite").addEventListener("click", () => void copy(pack().citations, "Citation copied."));
  $("cp-link").addEventListener("click", () => void copy(link(), "Link copied."));
}

// --- start --------------------------------------------------------------------------------------------------

function drawStart(note = ""): void {
  $("cp-out").innerHTML = `${note ? `<p class="banner">${esc(note)}</p>` : ""}<div class="hb-start"><h1>Compare species</h1>
    <p class="rv-lead">Put two or three fishes side by side. Do they share river basins? Does one live warmer, higher or wetter than the other? And are their records good enough to tell?</p>
    <ul class="hb-examples">${EXAMPLES.map(([name, species, why]) => `<li><a href="${esc(pageOf(parseRefs(species)))}"><strong>${esc(name)}</strong><span>${esc(why)}</span></a></li>`).join("")}</ul></div>`;
  document.querySelector(".hb-find")!.before($("cp-out").querySelector("h1"), $("cp-out").querySelector(".rv-lead")!);
}

async function start(): Promise<void> {
  const q = new URLSearchParams(window.location.search);
  const text = String(q.get("species") || ""), asked = parseRefs(text, 40);
  refs = asked.slice(0, MOST);
  bindSpeciesSearch("cp", (dataset, key) => {
    if (refs.some((r) => r.key === key)) { $("cp-note").textContent = "That species is here already."; return; }
    window.location.assign(pageOf([...refs, { dataset, key }].slice(0, MOST)));
  });
  if (!refs.length) { drawStart(q.get("species") ? "That link does not name species we know. Search for them here." : ""); $("cp-q").focus({ preventScroll: true }); return; }
  $("cp-out").innerHTML = `<p class="rv-loading">Reading their rivers…</p>`;
  refs = await Promise.all(refs.map(async (r) => ({ ...r, dataset: r.dataset || (await mapOfKey(r.key)) }))); // 2026-12-31: a key alone
  const [read, list, study] = await Promise.all([Promise.all(refs.map((r) => (r.dataset ? readHome(r.dataset, r.key) : null))), maps().catch(() => []), readJson("/basin-study.json").catch(() => null)]);
  homes = read.filter(Boolean) as Home[];
  const gone = refs.filter((_, i) => !read[i]), bad = badSpeciesKeys(text), more = asked.length - refs.length;
  refs = refs.filter((_, i) => read[i]);
  if (gone.length || bad.length || more > 0) { // 2026-12-31: they were left out without a word
    const called = await Promise.all(gone.map((r) => nameOfKey(r.key)));
    leftOut = [called.length ? `${called.join(" and ")} ${called.length === 1 ? "is" : "are"} on none of our maps, so ${called.length === 1 ? "it is" : "they are"} left out here.` : "", bad.length ? `${bad.map((b) => `“${b}”`).join(", ")} ${bad.length === 1 ? "is no species ID" : "are no species IDs"} of the Catalogue of Life.` : "",
      more > 0 ? `This page compares at most ${MOST} species: ${more} more of the link ${more === 1 ? "is" : "are"} left out.` : ""].filter(Boolean).join(" ");
  }
  if (!homes.length) { drawStart(`${leftOut || "That link does not name species we know."} Search for them here.`); return; }
  titles = new Map(list.map((m) => [m.id, m.title]));
  const fine = study?.studied?.fine || {};
  studied = (id) => { for (const h of homes) { const e = h.env.get(id); if (e) return Number(fine[String(e[0])]) || 0; } return 0; };
  const wish = String(q.get("basins") || "") as ProfileSet;
  set = PROFILE_SETS.some((s) => s.id === wish) ? wish : commonSet(homes.map((h) => h.set));
  homes = homes.map((h) => withSet(h, set));
  drawPage();
  void readJson("/fish-traits.json").then((doc) => { traits.doc = doc; drawCards(); }).catch(() => undefined);
  await Promise.all(homes.map(async (h) => {
    quality.set(h.key, await askQuality(h));
    drawQuality();
    const json = isBlurred(h.row?.name) ? null : await gbif(searchUrl([...taxonParams(h.key, h.keyType), ["mediaType", "StillImage"], ["limit", "24"]])).catch(() => null), p = json && heroPhoto(photosFromSearch(json, false, 24));
    looked.add(h.key);
    if (!p) { drawCards(); return; }
    const who = p.creator || p.rightsHolder;
    photos.set(h.key, `<figure><img src="${esc(gbifImageCacheUrl(p.occurrenceKey, p.identifier, "400x"))}" alt="${esc(`${short(h)}, ${p.origin === "Museum specimen" ? "museum specimen" : "photo from a GBIF record"}`)}" /><figcaption>${who ? `Photo: ${esc(who)}` : "Photo"}, ${p.licence.url ? `<a href="${esc(p.licence.url)}" target="_blank" rel="noopener noreferrer license">${esc(p.licence.name)}</a>` : esc(p.licence.name)}, <a href="${esc(p.link)}" target="_blank" rel="noopener noreferrer">source</a></figcaption></figure>`);
    drawCards();
  }));
}

if (typeof document !== "undefined") {
  start().catch((e) => {
    $("cp-out").innerHTML = `<p class="rv-loading">${/HTTP 429/.test(String(e)) ? "The site has had too many visits for now. Wait a little and" : "This page could not be read. Check your connection and"} <a href="${esc(window.location.pathname + window.location.search)}">try again</a>.</p>`;
  });
}
