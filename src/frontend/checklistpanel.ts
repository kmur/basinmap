// 2026-12-13: the "Paste a species list" dialog (search card). The matching is in checklist.ts; this file
// is the dialog: paste or type text, find the names, show each with its accepted name and the maps with records,
// links that open the list's species on a map, and a table to copy. Nothing typed here leaves the browser.

import { fallbackIndex, findMentions, foundTable, mapGroups, namesIndex, resolveMentions } from "./checklist.ts";
import type { FoundName, NameIndex } from "./checklist.ts";
import { MAX_LINK_SPECIES } from "./specieslink.ts";

export interface ChecklistHooks {
  loadMaps: () => Promise<any>; // species-maps.json or null
  loadNames: () => Promise<any>; // species-names.json or null
  liveIds: () => string[];
  openMapNames: () => Map<string, string[]>; // the open map's names and synonyms (normalised) -> keys
  linkFor: (params: Record<string, string>) => string; // an address on this site with these parameters
}

let hooks: ChecklistHooks | null = null;
let last: FoundName[] = [];
let lastFallback = false;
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
}

export function closeChecklist(): void {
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
  const text = String(($("checklist-text") || {}).value || "");
  if (!text.trim()) { if (out) out.innerHTML = `<p class="muted-note">Paste a species list or any text with species names first.</p>`; return; }
  if (out) out.innerHTML = `<p class="muted-note">Looking up names…</p>`;
  const [mapsDoc, namesDoc] = await Promise.all([hooks.loadMaps(), hooks.loadNames()]);
  let idx: NameIndex | null = namesIndex(namesDoc);
  lastFallback = !idx;
  if (!idx) idx = fallbackIndex(mapsDoc, hooks.openMapNames());
  // a misspelling the user confirmed is read as the name it was taken for
  const mentions = findMentions(text, idx);
  corrected.clear();
  for (const m of mentions) {
    const use = chosen.get(m.name);
    if (use && idx.has(use)) { m.name = use; corrected.add(use); }
  }
  const merged = new Map<string, typeof mentions[number]>();
  for (const m of mentions) {
    const cur = merged.get(m.name);
    if (cur) { cur.count += m.count; if (!m.qualifier) cur.qualifier = ""; } else merged.set(m.name, { ...m });
  }
  last = resolveMentions([...merged.values()], idx, mapsDoc, hooks.liveIds());
  render();
}

function mapsHtml(f: FoundName): string {
  if (!f.maps.length) return "";
  return f.maps.map((h) => `<a href="${esc(hooks!.linkFor({ dataset: h.id, species: f.keys[0] }))}">${esc(h.title)}</a>
    <span class="muted">${h.records.toLocaleString("en-US")} records, ${h.basins} basin${h.basins === 1 ? "" : "s"}</span>`).join("<br/>");
}

function statusHtml(f: FoundName): string {
  if (corrected.has(f.name) && f.status !== "spelling") return `<span class="cl-chip cl-syn">spelling corrected</span>`;
  switch (f.status) {
    case "accepted": return `<span class="cl-chip cl-ok">accepted name</span>`;
    case "synonym": return `<span class="cl-chip cl-syn">synonym</span>`;
    case "several": return `<span class="cl-chip cl-warn">name of ${f.keys.length} species</span>`;
    case "spelling": return `<span class="cl-chip cl-warn">spelling?</span>`;
    default: return `<span class="cl-chip">not on basinmap</span>`;
  }
}

function acceptedHtml(f: FoundName): string {
  if (f.status === "spelling") {
    return `Did you mean <em>${esc(cap(f.suggestion))}</em>? <button type="button" class="link-btn" data-name="${esc(f.name)}" data-use="${esc(f.suggestion)}">Use it</button>`;
  }
  if (f.status === "several") {
    return f.keys.map((k, i) => `<a href="${esc(hooks!.linkFor({ species: k }))}"><em>${esc(f.accepted[i] || k)}</em></a>`).join(" or ")
      + `<br/><span class="muted">Which one the source means depends on where and when; see the source.</span>`;
  }
  if (f.status === "unknown") return `<span class="muted">Genus known, species not on any basinmap map</span>`;
  const flags = [f.flags.iucn ? `<span class="iucn-badge iucn-${esc(f.flags.iucn)}">${esc(f.flags.iucn)}</span>` : "",
    f.flags.sensitive ? `<span class="cl-chip cl-warn" title="Shown at basin level only on basinmap.org">sensitive</span>` : ""].filter(Boolean).join(" ");
  return `<em>${esc(f.accepted[0] || "")}</em>${flags ? ` ${flags}` : ""}`;
}

function render(): void {
  const out = $("checklist-results");
  if (!out) return;
  if (!last.length) {
    out.innerHTML = `<p class="muted-note">No species names found. Names are found when written as genus and species (or with an abbreviated genus, like <em>A. australe</em>) and known to a basinmap map.</p>`;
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
      <td><em>${esc(f.written)}</em>${f.qualifier && !f.written.includes(f.qualifier) ? ` <span class="muted">${esc(f.qualifier)}</span>` : ""}${f.count > 1 ? ` <span class="muted">×${f.count}</span>` : ""}</td>
      <td>${statusHtml(f)}</td><td>${acceptedHtml(f)}</td><td>${mapsHtml(f)}</td></tr>`).join("");
  out.innerHTML = `
    <p class="cl-summary">${last.length} name${last.length === 1 ? "" : "s"} found: ${onMaps} with records on basinmap maps${n("synonym") ? `, ${n("synonym")} written as a synonym` : ""}${n("several") + n("spelling") ? `, <strong>${n("several") + n("spelling")} to check</strong>` : ""}.</p>
    ${links ? `<ul class="cl-links">${links}</ul>` : ""}
    ${last.some((f) => f.qualifier) ? `<p class="muted-note">Names written with cf. or aff. are listed but not opened on a map: the source was unsure of them.</p>` : ""}
    ${lastFallback ? `<p class="muted-note">Synonyms are checked for the open map only for now; the full names list (all maps) is published with the next map update.</p>` : ""}
    <div class="cl-table-wrap"><table class="cl-table">
      <thead><tr><th>As written</th><th>Status</th><th>Accepted name</th><th>Maps with records</th></tr></thead>
      <tbody>${rows}</tbody></table></div>`;
  const copy = $("checklist-copy");
  if (copy) copy.hidden = false;
}

function copyTable(): void {
  const text = foundTable(last);
  const note = $("checklist-copy-note");
  const done = (ok: boolean) => { if (note) note.textContent = ok ? "Copied: paste it into a spreadsheet." : "Could not copy here."; };
  try {
    (navigator as any).clipboard.writeText(text).then(() => done(true), () => done(false));
  } catch (_e) { done(false); }
}
