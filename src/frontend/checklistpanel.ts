// 2026-12-13: the "Paste a species list" dialog (search card). The matching is in checklist.ts; this file
// is the dialog: paste or type text, find the names, show each with its accepted name and the maps with records,
// links that open the list's species on a map, and a table to copy. Nothing typed here leaves the browser.
// 2026-12-24: a PDF or text file as well (its text layer, read here in the browser), and the comparison of the list with the
// GBIF records of one river basin (basinaudit.ts).

import { counted } from "./count.ts"; // 2027-01-02
import { LIST_KEY, takeListText } from "./checklisttext.js";
import { contextSays, oneMap, stepsHtml } from "./papersteps.ts"; // 2027-01-01
import { FINDING_NAMES, auditBasin, auditCsv, auditDwc, contextText } from "./basinaudit.ts";
import type { AuditSource, BasinAudit } from "./basinaudit.ts";
import { PAGE, fallbackIndex, findMentions, foundTable, generaOf, mapGroups, namesIndex, openNames, outsideNames, pageText, passedOver, withOtherFish, resolveMentions } from "./checklist.ts";
import type { FoundName, NameIndex } from "./checklist.ts";
import { loadPdfjs } from "./figurepanel.ts";
import { QUIET, type LifeSpecies } from "./riverlife.ts";
import { closePageView, openPageView, pageViewOpen, type Place } from "./pageview.ts";
import { findSites, sitesByBasin, sitesTable, type PaperSite } from "./papersites.ts";
import { MAX_LINK_SPECIES } from "./specieslink.ts";
import { colUrl } from "./taxonlinks.ts";

export interface ListBasin { id: string; name: string; level: string; species: LifeSpecies[]; dois: string[]; unread: number }

export interface ChecklistHooks {
  basin: (id: string) => Promise<ListBasin | null>; // a basin's species over every map; opens it when it is not open
  openBasin: () => { id: string; name: string } | null; // the one whose card is open
  findBasins: (q: string) => Promise<{ id: string; name: string; detail: string }[]>;
  basinsAt: (points: [number, number][]) => Promise<({ id: string; name: string } | null)[]>; // lon, lat -> the river basin of the open map
  showSites: ((table: string, label: string) => void) | null; // puts them in "Your localities"
  noMapChosen: () => boolean; // 2027-01-01: the page was opened without a map, as from /papers
  mapShown: () => string; // the title of the one map behind the window; "" when all are shown together
  loadMaps: () => Promise<any>; // species-maps.json or null
  loadNames: () => Promise<any>; // species-names.json or null
  loadOther: () => Promise<any>; // fish-names.json (fishes on no map) or null
  liveIds: () => string[];
  openMapNames: () => Map<string, string[]>; // the open map's names and synonyms (normalised) -> keys
  linkFor: (params: Record<string, string>) => string; // an address on this site with these parameters
}

let hooks: ChecklistHooks | null = null;
let last: FoundName[] = [];
let lastFallback = false;
let lastOpen: string[] = []; // "Betta sp." and the like
let lastOutside: string[] = []; // names of genera that no map here has
let passed: string[] = []; // lines of a pasted list in which no name was found
let doc: { name: string; text: string; pages: number; pdf?: any } | null = null; // the file opened, each page after a PAGE mark
let audit: BasinAudit | null = null;
let auditOf: ListBasin | null = null;
let ticked = new Set<string>(); // species a person says the text reports from the basin
let saved = false; // the ticked species were saved
let asking = 0;
let sites: PaperSite[] = [];
let placing = 0;
const MAX_PAGES = 1500;
const chosen = new Map<string, string>(); // name -> suggestion the user accepted (spelling)
const corrected = new Set<string>(); // names (as looked up) reached through such a correction

const esc = (s: any) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const $ = (id: string): any => (typeof document !== "undefined" ? document.getElementById(id) : null);
const cap = (n: string) => n.charAt(0).toUpperCase() + n.slice(1);

export function initChecklist(h: ChecklistHooks): void {
  hooks = h;
  $("checklist-open")?.addEventListener("click", openChecklist);
  $("checklist-close")?.addEventListener("click", closeChecklist);
  $("checklist-modal")?.addEventListener("click", (e: any) => { if (e.target && e.target.id === "checklist-modal") closeChecklist(); });
  $("checklist-find")?.addEventListener("click", () => { void findNames(); });
  $("checklist-copy")?.addEventListener("click", copyTable);
  $("checklist-file")?.addEventListener("change", (e: any) => { const f = e.target.files && e.target.files[0]; e.target.value = ""; if (f) void openFile(f); });
  const modal = $("checklist-modal");
  modal?.addEventListener("dragover", (e: any) => e.preventDefault());
  modal?.addEventListener("drop", (e: any) => { const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]; if (f) { e.preventDefault(); void openFile(f); } });
  $("checklist-doc")?.addEventListener("click", (e: any) => { if (e.target.closest("[data-doc-out]")) { dropDoc(); showDoc(""); } });
  $("checklist-results")?.addEventListener("click", (e: any) => {
    const jump = e.target.closest?.("[data-jump]");
    if (jump) document.querySelector(`#checklist-results ${jump.dataset.jump}`)?.scrollIntoView({ block: "start" });
    const at = e.target.closest?.("[data-page]");
    if (at && doc?.pdf) openAt(at);
    if (e.target.closest?.("[data-sites-map]") && hooks?.showSites) {
      closeChecklist();
      hooks.showSites(sitesTable(sites, doc ? doc.name : "pasted text"), `${sites.length} collecting site${sites.length === 1 ? "" : "s"} from ${doc ? doc.name : "the text"}`);
    }
  });
  $("checklist-results")?.addEventListener("click", (e: any) => auditClick(e));
  $("checklist-results")?.addEventListener("change", (e: any) => {
    const box = e.target.closest("[data-tick]");
    if (!box) return;
    if (box.checked) ticked.add(String(box.dataset.tick)); else ticked.delete(String(box.dataset.tick));
    syncDwc();
  });
  $("checklist-results")?.addEventListener("input", (e: any) => { if (e.target.id === "cl-cite") syncSteps(); if (e.target.id === "cl-basin") void suggestBasins(String(e.target.value)); });
  $("checklist-results")?.addEventListener("keydown", (e: any) => { // Enter takes the first river found
    if (e.key !== "Enter" || e.target.id !== "cl-basin") return;
    e.preventDefault();
    document.querySelector<HTMLElement>("#cl-basins [data-basin]")?.click();
  });
  $("checklist-results")?.addEventListener("click", (e: any) => {
    const b = e.target && e.target.closest ? e.target.closest("[data-use]") : null;
    if (!b) return;
    chosen.set(String(b.dataset.name), String(b.dataset.use));
    void findNames();
  });
}

export function openChecklist(): void {
  $("checklist-modal")?.classList.remove("hidden");
  setTimeout(() => $("checklist-text")?.focus(), 0);
  let store: Storage | null = null;
  try { store = window.sessionStorage; } catch (_e) { /* no storage */ }
  const given = takeListText(store); // 2026-12-26: from /papers
  const box = $("checklist-text");
  if (given && box) {
    box.value = given;
    void findNames().then(() => { // 2027-01-01: a list of crayfishes stood before the killifish map, the one that opens when none is chosen
      const one = hooks?.noMapChosen() ? oneMap(last, mapGroups(last)) : null;
      if (!one || !store || box.value !== given) return;
      try { store.setItem(LIST_KEY, given); } catch (_e) { return; }
      window.location.replace(hooks!.linkFor({ dataset: one.id, species: one.keys.slice(0, MAX_LINK_SPECIES).join(","), tool: "list" }));
    });
  }
}

export function closeChecklist(): void {
  if (pageViewOpen()) { closePageView(); return; } // Escape closes the page first
  $("checklist-modal")?.classList.add("hidden");
  $("checklist-open")?.focus();
}

export function checklistOpen(): boolean {
  const m = $("checklist-modal");
  return Boolean(m && !m.classList.contains("hidden"));
}

async function findNames(): Promise<void> {
  if (!hooks) return;
  const out = $("checklist-results");
  const text = `${($("checklist-text") || {}).value || ""}\n${doc ? doc.text : ""}`;
  if (!text.trim()) { if (out) out.innerHTML = `<p class="muted-note">Paste a species list or any text with species names first, or open a file.</p>`; return; }
  if (out) out.innerHTML = `<p class="muted-note">Looking up names…</p>`;
  const [mapsDoc, namesDoc, otherDoc] = await Promise.all([hooks.loadMaps(), hooks.loadNames(), hooks.loadOther()]);
  let main: NameIndex | null = namesIndex(namesDoc);
  lastFallback = !main;
  if (!main) main = fallbackIndex(mapsDoc, hooks.openMapNames());
  const { idx, other } = withOtherFish(main, otherDoc);
  // a misspelling the user confirmed is read as the name it was taken for
  const genera = generaOf(idx);
  const mentions = findMentions(text, idx, genera, main);
  lastOpen = openNames(text, genera);
  lastOutside = outsideNames(text, idx, genera);
  corrected.clear();
  for (const m of mentions) {
    const use = chosen.get(m.name);
    if (use && idx.has(use)) { m.name = use; corrected.add(use); }
  }
  const merged = new Map<string, typeof mentions[number]>();
  for (const m of mentions) {
    const cur = merged.get(m.name);
    if (cur) { cur.count += m.count; if (!m.refs) delete cur.refs; cur.contexts = [...cur.contexts, ...m.contexts].slice(0, 3); if (!m.qualifier) cur.qualifier = ""; } else merged.set(m.name, { ...m });
  }
  passed = doc ? [] : passedOver(String(($("checklist-text") || {}).value || ""), mentions.flatMap((m) => [m.written, m.name]));
  audit = null;
  ticked = new Set();
  sites = findSites(text);
  last = resolveMentions([...merged.values()], idx, mapsDoc, hooks.liveIds(), other);
  render();
}

function mapsHtml(f: FoundName): string {
  if (!f.maps.length) return "";
  return f.maps.map((h) => `<a href="${esc(hooks!.linkFor({ dataset: h.id, species: f.keys[0] }))}">${esc(h.title)}</a>
    <span class="muted">${counted(h.records, "record")}, ${h.basins} basin${h.basins === 1 ? "" : "s"}</span>`).join("<br/>");
}

/** A three-part name whose third word is a species today. */
const raised = (f: FoundName) => f.name.split(" ").length === 3 && f.suggestion === `${f.name.split(" ")[0]} ${f.name.split(" ")[2]}`;

function statusHtml(f: FoundName): string {
  if (corrected.has(f.name) && f.status !== "spelling") return `<span class="cl-chip cl-syn">as you chose</span>`;
  switch (f.status) {
    case "accepted": return f.qualifier ? `<span class="cl-chip cl-warn">source unsure (${esc(f.qualifier)})</span>` : `<span class="cl-chip cl-ok">accepted name</span>`;
    case "synonym": return `<span class="cl-chip cl-syn">synonym</span>`;
    case "several": return `<span class="cl-chip cl-warn">name of ${f.keys.length} species</span>`;
    case "unmapped": return `<span class="cl-chip">on no map here</span>`;
    case "spelling": return raised(f) ? `<span class="cl-chip cl-warn">now a species?</span>` : `<span class="cl-chip cl-warn">spelling?</span>`;
    default: return `<span class="cl-chip">not found</span>`;
  }
}

function acceptedHtml(f: FoundName): string {
  if (f.status === "spelling" && raised(f)) {
    return `Written as a subspecies; today's lists have a species <em>${esc(cap(f.suggestion))}</em>. <button type="button" class="link-btn" data-name="${esc(f.name)}" data-use="${esc(f.suggestion)}">Use it</button>
      or <button type="button" class="link-btn" data-name="${esc(f.name)}" data-use="${esc(f.name.split(" ").slice(0, 2).join(" "))}">keep <em>${esc(cap(f.name.split(" ").slice(0, 2).join(" ")))}</em></button>`;
  }
  if (f.status === "spelling") {
    return `Did you mean <em>${esc(cap(f.suggestion))}</em>? <button type="button" class="link-btn" data-name="${esc(f.name)}" data-use="${esc(f.suggestion)}">Use it</button>`;
  }
  if (f.status === "several") {
    return f.keys.map((k, i) => `<a href="${esc(hooks!.linkFor({ species: k }))}"><em>${esc(f.accepted[i] || k)}</em></a>`).join(" or ")
      + `<br/><span class="muted">Which one the source means depends on where and when; see the source.</span>`;
  }
  if (f.other) {
    const o = f.other, about = [o.family, o.sea ? "a fish of the sea" : "", o.extinct ? "extinct" : "", o.provisional ? "name provisional in the Catalogue of Life" : ""].filter(Boolean).join(", ");
    return `<a href="${esc(colUrl(f.keys[0]))}" target="_blank" rel="noopener"><em>${esc(o.name)}</em></a>${about ? `<br /><span class="muted">${esc(about)}</span>` : ""}`;
  }
  if (f.status === "unknown") return `<span class="muted">Genus known, but no species of this name in the Catalogue of Life</span>`;
  const flags = [f.flags.iucn ? `<span class="iucn-badge iucn-${esc(f.flags.iucn)}">${esc(f.flags.iucn)}</span>` : "",
    f.flags.sensitive ? `<span class="cl-chip cl-warn" title="Threatened, listed by CITES or targeted by collectors. Its public GBIF records stay on the map.">sensitive</span>` : ""].filter(Boolean).join(" ");
  return `<em>${esc(f.accepted[0] || "")}</em>${flags ? ` ${flags}` : ""}`;
}

const passedHtml = () => (passed.length ? `<p class="muted-note">Passed over, because only scientific names are read here: ${passed.slice(0, 20).map(esc).join(", ")}${passed.length > 20 ? ` and ${passed.length - 20} more` : ""}. The search on the map finds everyday names.</p>` : "");

function render(): void {
  const out = $("checklist-results");
  if (!out) return;
  if (!last.length) {
    out.innerHTML = `${sitesHtml()}<p class="muted-note">No species names found. Names are found when written as genus and species (or with an abbreviated genus, like <em>A. australe</em>) and known to a basinmap map.</p>${passedHtml()}`;
    void placeSites();
    return;
  }
  const n = (s: FoundName["status"]) => last.filter((f) => f.status === s).length;
  const onMaps = last.filter((f) => f.maps.length).length;
  const groups = mapGroups(last);
  const links = groups.map((g) => {
    const keys = g.keys.slice(0, MAX_LINK_SPECIES);
    return `<li><a class="btn btn-small" href="${esc(hooks!.linkFor({ dataset: g.id, species: keys.join(",") }))}">Open ${keys.length} on ${esc(g.title)}</a>${g.keys.length > keys.length ? ` <span class="muted">(first ${keys.length} of ${g.keys.length})</span>` : ""}</li>`;
  }).join("");
  const rows = last.map((f) => `<tr>
      <td><em>${esc(f.written)}</em>${f.qualifier && !f.written.includes(f.qualifier) ? ` <span class="muted">${esc(f.qualifier)}</span>` : ""}${f.count > 1 ? ` <span class="muted">×${f.count}</span>` : ""}${f.refs ? `<br /><span class="muted">only in the references</span>` : ""}${placesHtml(f.contexts, f.written)}</td>
      <td>${statusHtml(f)}</td><td>${acceptedHtml(f)}</td><td>${mapsHtml(f)}</td></tr>`).join("");
  saved = false;
  out.innerHTML = `<div id="cl-steps"></div>
    <p class="cl-summary">${last.length} name${last.length === 1 ? "" : "s"} found: ${onMaps} with records on basinmap maps${n("synonym") ? `, ${n("synonym")} written as a synonym` : ""}${n("unmapped") ? `, ${n("unmapped")} that no map here has records of` : ""}${n("several") + n("spelling") ? `, <strong>${n("several") + n("spelling")} to check</strong>` : ""}.</p>
    <p class="cl-jumps">${sites.length ? `<button type="button" class="link-btn" data-jump=".cl-sites">${sites.length} place${sites.length === 1 ? "" : "s"} with coordinates</button> · ` : ""}<button type="button" class="link-btn" data-jump=".cl-compare">Compare with a river basin</button></p>
    <p class="muted-note">${contextSays(groups, hooks!.mapShown())}</p>
    ${links ? `<ul class="cl-links">${links}</ul>` : ""}
    ${last.some((f) => f.qualifier) ? `<p class="muted-note">Names written with cf., aff. or gr. are listed but not opened on a map: the source was unsure of them.</p>` : ""}
    ${passedHtml()}
    ${lastOpen.length ? `<p class="muted-note">Not looked up, because no species is named: <em>${lastOpen.slice(0, 30).map(esc).join(", ")}</em>${lastOpen.length > 30 ? ` and ${lastOpen.length - 30} more` : ""}</p>` : ""}
    ${lastOutside.length ? `<p class="muted-note">Perhaps species too, but not fishes or amphibians that we know: <em>${lastOutside.slice(0, 30).map(esc).join(", ")}</em>${lastOutside.length > 30 ? ` and ${lastOutside.length - 30} more` : ""}.</p>` : ""}
    ${lastFallback ? `<p class="muted-note">Synonyms are checked for the open map only for now; the full names list (all maps) is published with the next map update.</p>` : ""}
    <div class="cl-table-wrap"><table class="cl-table">
      <thead><tr><th>As written</th><th>Status</th><th>Accepted name</th><th>Maps with records</th></tr></thead>
      <tbody>${rows}</tbody></table></div>
    ${sitesHtml()}
    <section class="cl-basin cl-compare"><h3>Compare with a river basin</h3>
      <p class="muted-note">Which of these species have GBIF records there, which names are old, which species are threatened or not seen for long, and what the text does not name.</p>
      <div class="btn-row">${hooks!.openBasin() ? `<button type="button" class="btn btn-small btn-primary" data-basin="${esc(hooks!.openBasin()!.id)}">${esc(hooks!.openBasin()!.name)}</button> or` : ""}
        <input id="cl-basin" type="search" autocomplete="off" placeholder="Name of a river, such as Rio Negro" aria-label="Find a river basin to compare with" /></div>
      <ul id="cl-basins" class="cl-basins"></ul>
      <div id="cl-audit" aria-live="polite"></div></section>`;
  const copy = $("checklist-copy");
  if (copy) copy.hidden = false;
  syncSteps();
  void placeSites();
}

function copyTable(): void {
  const text = foundTable(last);
  const note = $("checklist-copy-note");
  const done = (ok: boolean) => { if (note) note.textContent = ok ? "Copied: paste it into a spreadsheet." : "Could not copy here."; };
  try {
    (navigator as any).clipboard.writeText(text).then(() => done(true), () => done(false));
  } catch (_e) { done(false); }
}

// --- 2026-12-24: a file, and the comparison with a river basin -----------------------------------------------------------

/** Opens the page with the words marked; only for a PDF that is still open. */
const pageBtn = (page: number, hit: string, near: string, label: string): string => (doc?.pdf && page && hit
  ? ` <button type="button" class="link-btn" data-page="${page}" data-hit="${esc(hit)}" data-near="${esc(near)}" data-label="${esc(label)}">Show page ${page}</button>` : "");

/** The page of one place; the arrows go through the places listed beside it (all sites, or all places of one name). */
function openAt(b: any): void {
  const all = [...b.closest(".cl-places, .cl-sites").querySelectorAll("[data-page]")] as any[];
  openPageView(doc!.pdf, all.map((x): Place => ({ page: Number(x.dataset.page), hit: x.dataset.hit, near: x.dataset.near, label: x.dataset.label })), all.indexOf(b), b);
}

function dropDoc(): void {
  try { void doc?.pdf?.destroy?.(); } catch (_e) { /* already gone */ }
  doc = null;
}

const FEW_SITES = 12;

function sitesHtml(): string {
  if (!sites.length) return "";
  const row = (s: PaperSite, i: number) => `<tr><td>${s.code ? `<strong>${esc(s.code)}</strong> ` : ""}${s.name ? esc(s.name) : `<span class="muted">${esc(s.text)}</span>`}</td><td>${esc(s.written)}${pageBtn(s.page, s.written, s.text, [s.code, s.name].filter(Boolean).join(" ") || s.written)}</td><td data-site="${i}" class="muted">…</td></tr>`;
  const table = (list: string) => `<div class="cl-table-wrap"><table class="cl-table"><thead><tr><th>Place, as the text says</th><th>Coordinates</th><th>River basin</th></tr></thead><tbody>${list}</tbody></table></div>`;
  const rows = sites.map(row);
  return `<section class="cl-basin cl-sites"><h3>Collecting sites: ${sites.length} place${sites.length === 1 ? "" : "s"} with coordinates</h3>
    <p class="muted-note">Every pair of coordinates in the text. Most are collecting sites, some may be a dam, a town or a river mouth. Which species was caught at which site is not read.</p>
    ${hooks!.showSites ? `<div class="btn-row"><button type="button" class="btn btn-small btn-primary" data-sites-map>Show ${sites.length === 1 ? "it" : "them"} on the map</button></div>` : ""}
    <div id="cl-site-basins" aria-live="polite"><p class="muted-note">Looking up their river basins…</p></div>
    ${rows.length > FEW_SITES ? `<details><summary>All ${rows.length} places</summary>${table(rows.join(""))}</details>` : table(rows.join(""))}</section>`;
}

/** The basins of the sites, and a button to compare the list with each. */
async function placeSites(): Promise<void> {
  const mine = ++placing;
  if (!sites.length || !hooks) return;
  const of = await hooks.basinsAt(sites.map((s) => [s.lon, s.lat])).catch(() => []);
  const box = $("cl-site-basins");
  if (mine !== placing || !box) return;
  document.querySelectorAll("#checklist-results [data-site]").forEach((td: any) => { td.textContent = of[Number(td.dataset.site)]?.name || "none found"; });
  const groups = sitesByBasin(of), out = sites.length - groups.reduce((n, g) => n + g.sites, 0);
  box.innerHTML = !groups.length ? `<p class="muted-note">Their river basins could not be found.</p>` : `<p>${groups.length === 1 ? "They lie in one river basin" : `They lie in ${groups.length} river basins`}${out ? ` (${out} in none: at sea, or beyond this map)` : ""}.${last.length ? " Compare the species named with the records there:" : ""}</p>
    ${last.length ? `<ul class="cl-links">${groups.slice(0, 8).map((g) => `<li><button type="button" class="btn btn-small" data-basin="${esc(g.basin.id)}">${esc(g.basin.name)}</button> <span class="muted cl-count">${g.sites} site${g.sites === 1 ? "" : "s"}</span></li>`).join("")}</ul>` : ""}`;
}

const placesHtml = (list: FoundName["contexts"], of: string): string => (list.length ? `<details class="cl-places"><summary>where in the text</summary>${list.map((c) => `<p>${esc(contextText(c))}${pageBtn(c.page, c.hit || "", c.text, of)}</p>`).join("")}</details>` : "");

function showDoc(note: string): void {
  const el = $("checklist-doc");
  if (el) el.innerHTML = doc ? `${esc(doc.name)}: ${doc.pages} page${doc.pages === 1 ? "" : "s"} read. ${esc(note)} <button type="button" class="link-btn" data-doc-out>Remove</button>` : esc(note);
}

async function openFile(f: File): Promise<void> {
  dropDoc();
  if (f.size > 120 * 1024 * 1024) { showDoc("That file is over 120 MB."); return; }
  showDoc(`Reading ${f.name.slice(0, 80)}…`);
  try {
    if (!/\.pdf$/i.test(f.name) && f.type !== "application/pdf") doc = { name: f.name.slice(0, 80), text: await f.text(), pages: 1 };
    else {
      const lib = await loadPdfjs(); // the reader loads once, about 1 MB; the file stays here
      const pdf = await lib.getDocument({ data: new Uint8Array(await f.arrayBuffer()) }).promise;
      const pages: string[] = [], n = Math.min(pdf.numPages, MAX_PAGES);
      for (let i = 1; i <= n; i++) {
        const page = await pdf.getPage(i);
        pages.push(pageText((await page.getTextContent()).items));
        page.cleanup();
        if (i % 20 === 0) showDoc(`Reading page ${i} of ${n}…`);
      }
      const text = pages.map((x) => PAGE + x).join("\n");
      if (text.replace(/\s/g, "").length < 40 * Math.min(n, 5)) { showDoc("This PDF has no text in it, only pictures of pages. Run it through text recognition (OCR) first, or paste its text."); return; }
      doc = { name: f.name.slice(0, 80), text, pages: n, pdf };
    }
    showDoc("");
    await findNames();
  } catch (err: any) {
    showDoc(`The file could not be read${err && err.message ? `: ${String(err.message).slice(0, 120)}` : ""}.`);
  }
}

async function suggestBasins(q: string): Promise<void> {
  const mine = ++asking;
  const list = q.trim().length >= 3 ? await hooks!.findBasins(q.trim()) : [];
  const box = $("cl-basins");
  if (mine !== asking || !box) return;
  box.innerHTML = list.map((b) => `<li><button type="button" class="link-btn" data-basin="${esc(b.id)}">${esc(b.name)}</button> <span class="muted">${esc(b.detail)}</span></li>`).join("")
    || (q.trim().length >= 3 ? `<li class="muted">No river basin of that name. Try the larger river it joins or a town nearby, or open the basin on the map first.</li>` : "");
}

async function compare(id: string): Promise<void> {
  const box = $("cl-audit");
  if (!box) return;
  const mine = ++asking;
  $("cl-basins").innerHTML = "";
  box.innerHTML = `<p class="muted-note">Reading every map's records for this basin…</p>`;
  const basin = await hooks!.basin(id).catch(() => null);
  if (mine !== asking || $("cl-audit") !== box) return;
  if (!basin) { box.innerHTML = `<p class="muted-note">This basin's records could not be read. Try again.</p>`; return; }
  auditOf = basin;
  audit = auditBasin(last, basin.species, new Date().getUTCFullYear());
  ticked = new Set();
  saved = false;
  renderAudit(box);
  syncSteps();
  box.scrollIntoView({ block: "start", behavior: "smooth" });
}

function renderAudit(box: any): void {
  const a = audit!, b = auditOf!;
  const n = (f: string) => a.rows.filter((r) => r.findings.includes(f as any)).length;
  const on = a.rows.length - n("no-map");
  const say = [`${on - n("no-record")} of the ${on} species named that our maps cover have GBIF records in this basin`, n("no-record") ? `${n("no-record")} ${n("no-record") === 1 ? "has" : "have"} none` : "", n("old-name") ? `${n("old-name")} under an older name` : "",
    n("threatened") ? `${n("threatened")} threatened worldwide` : "", n("quiet") ? `${n("quiet")} without a record for ${QUIET} years or more` : ""].filter(Boolean).join(", ");
  const link = (key: string, name: string, col = false) => `<a href="${esc(col ? colUrl(key) : hooks!.linkFor({ species: key }))}" target="_blank" rel="noopener"><em>${esc(name)}</em></a>`;
  const none = n("no-record");
  box.innerHTML = `<h4>${esc(b.name)}</h4>
    <p class="cl-gap${none ? "" : " cl-gap-none"}">${none ? `<strong>${none}</strong> of ${on} species named in the text ${none === 1 ? "has" : "have"} no GBIF record in this basin.` : on ? `<strong>${on === 1 ? "The one species" : `All ${on} species`}</strong> named in the text that our maps cover ${on === 1 ? "has" : "have"} GBIF records in this basin.` : "Our maps cover none of the species named in the text."}${none ? ` <button type="button" class="link-btn" data-audit="gaps">Tick these</button> where the paper reports them from here, then save them as Darwin Core below.` : ""}</p>
    <p class="cl-summary">${esc(say)}.</p>
    ${a.unplaced.length ? `<p class="muted-note">Left out until you check them in the table above: ${a.unplaced.slice(0, 20).map((f) => `<em>${esc(f.written)}</em>`).join(", ")}${a.unplaced.length > 20 ? ` and ${a.unplaced.length - 20} more` : ""}.</p>` : ""}
    <p class="muted-note">This is one basin of the map, often one stretch of a longer river: a species missing here may have records just upstream or downstream.</p>
    <p class="muted-note">A name in the text does not say that the species lives here: read the words around it under “where in the text”. No record on GBIF often means that nobody has published one.${b.unread ? ` ${b.unread} maps could not be read.` : ""}</p>
    <div class="cl-table-wrap"><table class="cl-table"><thead><tr><th>Reported from here by the text</th><th>Species</th><th>GBIF records here</th><th>To look at</th></tr></thead><tbody>${a.rows.map((r) => `<tr>
      <td><input type="checkbox" data-tick="${esc(r.key)}" aria-label="The text reports ${esc(r.accepted)} from this basin" /></td>
      <td>${link(r.key, r.accepted, r.findings.includes("no-map"))}${r.findings.includes("old-name") ? `<br /><span class="muted">in the text: <em>${esc(r.written)}</em></span>` : ""}${r.qualifier ? ` <span class="muted">${esc(r.qualifier)}</span>` : ""}${placesHtml(r.contexts, r.written)}</td>
      <td>${r.here ? `${r.here.count.toLocaleString("en-US")}${r.here.last ? ` <span class="muted">${r.here.first === r.here.last ? r.here.first : `${r.here.first}–${r.here.last}`}</span>` : ""}` : r.findings.includes("no-map") ? "–" : `0 <span class="muted">(${r.elsewhere.toLocaleString("en-US")} elsewhere)</span>`}</td>
      <td>${r.findings.map((f) => `<span class="cl-chip ${f === "old-name" ? "cl-syn" : "cl-warn"}">${esc(FINDING_NAMES[f])}${f === "threatened" ? ` (${esc(r.iucn)})` : ""}</span>`).join(" ")}</td></tr>`).join("")}</tbody></table></div>
    ${a.missing.length ? `<details class="cl-missing"><summary>${a.missing.length} species of the same families recorded here, not found in the text</summary><p>${a.missing.slice(0, 200).map((s) => `${link(s.key, s.name)} <span class="muted">(${s.count.toLocaleString("en-US")})</span>`).join(", ")}</p></details>` : ""}
    <label for="cl-cite">Source of the text, for the export</label>
    <input id="cl-cite" type="text" placeholder="Author, year, title, DOI" />
    <div class="btn-row"><button type="button" class="btn btn-small btn-ghost" data-audit="all">Tick all, except absent ones and references</button>
      <button type="button" class="btn btn-small btn-primary" data-audit="dwc" disabled>Save ticked species as Darwin Core (CSV)</button>
      <button type="button" class="btn btn-small btn-ghost" data-audit="csv">Whole comparison (CSV)</button><span id="cl-export-note" class="muted-note" role="status"></span></div>
    <dl class="cl-four"><div><dt>Named</dt><dd>It stands in the text. No more is known.</dd></div><div><dt>Reported from here</dt><dd>You read the passage and ticked the species. Only these are saved.</dd></div>
      <div><dt>Recorded here</dt><dd>GBIF has records from this basin. They are evidence of their own, not from your text.</dd></div><div><dt>Still missing</dt><dd>The place, its coordinates and the date are left empty. Add them from the paper before a GBIF publisher can use the file.</dd></div></dl>
    <p class="muted-note">The Darwin Core file has one MaterialCitation row for each species you tick, with your source and the words of the text.</p>`;
}

function syncDwc(): void {
  const b = document.querySelector('#cl-audit [data-audit="dwc"]') as HTMLButtonElement | null;
  if (b) b.disabled = !ticked.size;
  syncSteps();
}

/** Where the reader is between a name in the text and a saved row. */
function syncSteps(): void {
  const box = $("cl-steps");
  if (box) box.innerHTML = stepsHtml({ found: last.length, toCheck: last.filter((f) => f.status === "several" || f.status === "spelling" || f.status === "unknown").length, basin: audit && auditOf ? auditOf.name : "", ticked: ticked.size, cite: Boolean(String($("cl-cite")?.value || "").trim()), saved });
}

function auditClick(e: any): void {
  const pick = e.target.closest("[data-basin]");
  if (pick) { void compare(String(pick.dataset.basin)); return; }
  const what = e.target.closest("[data-audit]")?.dataset.audit;
  if (!what || !audit || !auditOf) return;
  if (what === "all") {
    const sure = audit.rows.filter((r) => !r.findings.includes("not-here") && !r.findings.includes("refs")).map((r) => r.key);
    ticked = new Set(sure.some((k) => !ticked.has(k)) ? sure : []);
    document.querySelectorAll("#cl-audit [data-tick]").forEach((x: any) => { x.checked = ticked.has(String(x.dataset.tick)); });
    syncDwc();
    return;
  }
  if (what === "gaps") { // the species without a record here; what the text calls absent or only cites stays out
    ticked = new Set(audit.rows.filter((r) => r.findings.includes("no-record") && !r.findings.includes("not-here") && !r.findings.includes("refs")).map((r) => r.key));
    document.querySelectorAll("#cl-audit [data-tick]").forEach((x: any) => { x.checked = ticked.has(String(x.dataset.tick)); });
    syncDwc();
    $("cl-cite")?.focus();
    return;
  }
  const cite = String($("cl-cite")?.value || "").trim();
  const note = $("cl-export-note");
  if (what === "dwc" && !cite) {
    if (note) note.textContent = "Say first where the text comes from: a record needs its source.";
    $("cl-cite")?.focus();
    return;
  }
  const o: AuditSource = { basin: auditOf.name, hybas: auditOf.id, level: auditOf.level, cite, file: doc ? doc.name : "", dois: [...new Set(auditOf.dois)], made: new Date().toISOString().slice(0, 10) };
  const text = what === "dwc" ? auditDwc(audit.rows.filter((r) => ticked.has(r.key)), o) : auditCsv(audit, o);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  a.download = `basinmap-${what === "dwc" ? "darwin-core" : "comparison"}-${auditOf.id}-${o.made}.csv`;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  if (note) note.textContent = "Saved. Check your downloads.";
  if (what === "dwc") { saved = true; syncSteps(); }
}
