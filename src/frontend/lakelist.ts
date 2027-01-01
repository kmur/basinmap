// 2027-01-01: /lakes, every lake and reservoir with a page: find one by any of its names, by region, by what kind of lake it is, or by a
// collection. The choices stand in the address, so a list can be linked to. Kinds and filters: lakekinds.ts.
import { readJson } from "./riverdata.ts";
import { lakeThumb, lakeUrl, type LakeCard, type LakeList } from "./lakedata.ts";
import { collections, country, FILTERS, optionsOf, pick } from "./lakekinds.ts";

const esc = (s: any) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" } as any)[c]);
const num = (n: number) => n.toLocaleString("en-US");

export function cardHtml(l: LakeCard): string {
  const area = l.facts.find((f) => f.what === "area"), deep = l.facts.find((f) => f.what === "maximum depth"), say = (f: any, t: string) => (f ? `${typeof f.value === "number" ? num(f.value) : esc(f.value)} ${f.unit}${t}` : "");
  return `<li><a class="lk-card" href="${lakeUrl(l)}">${lakeThumb(l)}<span><strong>${esc(l.name)}</strong><small>${esc([l.type, ...l.countries.map(country)].filter(Boolean).join(" · "))}</small>
    <span>${num(l.counts.species)} species recorded${l.counts.endemic ? `, ${num(l.counts.endemic)} of them only here` : ""}${l.counts.more > l.counts.species ? `, ${num(l.counts.more)} more on its list without a record` : ""}</span><small>${[say(area, ""), say(deep, " deep"), l.counts.data === "few" ? "few records" : ""].filter(Boolean).join(", ")}</small></span></a></li>`;
}

export function selectHtml(f: (typeof FILTERS)[number], lakes: LakeCard[], chosen: string): string {
  return `<label>${esc(f.ask)} <select data-filter="${f.id}"><option value="">Any</option>${optionsOf(f, lakes).map(([v, t, n]) => `<option value="${esc(v)}"${v === chosen ? " selected" : ""}>${esc(t)} (${n})</option>`).join("")}</select></label>`;
}

async function start(): Promise<void> {
  const $ = (id: string): any => document.getElementById(id), list = $("ll-list"), q = $("ll-q"), said = $("ll-said");
  let doc: LakeList;
  try { doc = await readJson("/lake-pages.json"); if (!doc?.lakes) throw new Error("no lakes"); } catch (_err) { list.innerHTML = `<li class="banner">The lakes could not be read just now. Please try again in a moment.</li>`; return; }
  const ask = new URLSearchParams(window.location.search), all = collections(doc), later = FILTERS.filter((f) => f.more);
  const draw = () => {
    const hits = pick(doc, ask), group = all.find((g) => g.slug === ask.get("group")), more = later.filter((f) => ask.get(f.id)).length, chosen = FILTERS.filter((f) => ask.get(f.id)).length;
    $("ll-groups").innerHTML = all.map((g) => `<a class="life-chip${g === group ? " on" : ""}" href="/lakes${g === group ? "" : `?group=${g.slug}`}" data-group="${g === group ? "" : g.slug}"${g === group ? ` aria-current="true"` : ""}>${esc(g.name)} <span>${doc.lakes.filter(g.has).length}</span></a>`).join("");
    $("ll-note").innerHTML = group ? `<strong>${esc(group.name)}.</strong> ${esc(group.note)}` : "";
    $("ll-note").hidden = !group;
    $("ll-more").querySelector("summary").textContent = `More filters${more ? ` (${more} in use)` : ""}`;
    list.innerHTML = hits.map(cardHtml).join("");
    said.innerHTML = `${hits.length ? `${hits.length} of ${doc.lakes.length} lakes` : `No lake with a page fits that. <a href="/river">Look for its rivers</a> instead.`}${chosen || group || ask.get("q") ? ` <a href="/lakes" data-clear="1">Show all</a>` : ""}`;
  };
  const controls = () => {
    q.value = ask.get("q") || "";
    $("ll-first").innerHTML = FILTERS.filter((f) => !f.more).map((f) => selectHtml(f, doc.lakes, ask.get(f.id) || "")).join("");
    $("ll-later").innerHTML = later.map((f) => selectHtml(f, doc.lakes, ask.get(f.id) || "")).join("");
    $("ll-more").hidden = false;
    if (later.some((f) => ask.get(f.id))) $("ll-more").open = true;
  };
  const set = (k: string, v: string) => { if (v) ask.set(k, v); else ask.delete(k); window.history.replaceState(null, "", `/lakes${ask.size ? `?${ask}` : ""}`); draw(); };
  q.addEventListener("input", () => set("q", q.value.trim()));
  document.addEventListener("change", (e: any) => { if (e.target.dataset?.filter) set(e.target.dataset.filter, e.target.value); });
  document.addEventListener("click", (e: any) => {
    const a = e.target.closest("[data-group], [data-clear]");
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    if (a.dataset.clear) { [...ask.keys()].forEach((k) => ask.delete(k)); controls(); set("q", ""); q.focus(); } else { const at = [...$("ll-groups").children].indexOf(a); set("group", a.dataset.group); $("ll-groups").children[at]?.focus(); }
  });
  controls(); draw();
}

if (typeof document !== "undefined" && document.getElementById("ll-list")) void start();
