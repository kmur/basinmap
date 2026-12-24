// 2026-12-24: "What lives in your river?": one search box, the visitor's own place, and a few rivers to start with. On
// the front of the site (app.ts) and on the river page when it is opened without a river (river.ts).
import { basinItems, type BasinNames } from "./basinnames.ts";

export interface AskOptions {
  names: () => Promise<BasinNames | null>; // loaded at the first key press
  open: (id: string, parent?: string) => void;
  nearMe?: () => void;
  country: (code: string) => string;
}

/** Well recorded rivers of five continents. */
export const EXAMPLE_RIVERS: { id: string; name: string; why: string }[] = [
  { id: "7060041400", name: "Potomac", why: "Washington's river: darters, sunfishes and the northern snakehead" },
  { id: "7060638810", name: "Tennessee", why: "One of the richest temperate rivers for fishes and mussels" },
  { id: "2060053790", name: "Thames", why: "London's river" },
  { id: "2060023010", name: "Rhine", why: "Among the best recorded rivers anywhere" },
  { id: "6060280400", name: "Rio Negro", why: "Tetras, cichlids and catfishes of the Amazon's black water" },
  { id: "1061251800", name: "Congo", why: "The rapids below Kinshasa" },
  { id: "4061100360", name: "Mekong", why: "Catfishes, carps and loaches" },
  { id: "5060603240", name: "Murray", why: "Native perches and introduced trout" },
];

const esc = (s: any) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" } as any)[c]);

export function askHtml(heading = "h1", nearMe = true): string {
  return `<${heading} class="ask-q" id="ask-q">What lives in your river?</${heading}>
    <p class="ask-lead">Type a river to see its fishes, crayfish and mussels: what is wild, what people brought in, and how that changed through time.</p>
    <div class="ask-box" role="search"><input id="ask-input" type="search" autocomplete="off" spellcheck="false" placeholder="Danube, Potomac, Rio Negro…" aria-labelledby="ask-q" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="ask-list" />
      ${nearMe ? `<button type="button" id="ask-near" class="ask-near" title="Your browser asks first; basinmap.org does not store your location">Use my location</button>` : ""}</div>
    <div id="ask-list" class="ask-list" role="listbox" aria-label="Rivers" hidden></div>
    <p class="ask-note" id="ask-note" role="status"></p>
    <div class="ask-examples"><span>Or start with</span> ${EXAMPLE_RIVERS.map((r) => `<button type="button" class="life-chip" data-ask-id="${esc(r.id)}" title="${esc(r.why)}">${esc(r.name)}</button>`).join("")}</div>`;
}

/** Great rivers as one basin (level 3), for search. */
export function wholeBasins(names: BasinNames | null, q: string, country: (cc: string) => string, limit = 2): any[] {
  return basinItems(names, q, "03", limit, country).filter((h) => { const b = names?.world.get(String(h.act.id)); return b ? b.how === "a" || b.how === "b" : true; })
    .map((h) => ({ ...h, label: `${h.label}: the whole basin` }));
}

/** Rivers for what was typed: a great river as a whole first, then its parts. */
export function askHits(names: BasinNames | null, q: string, country: (cc: string) => string): { id: string; label: string; detail: string }[] {
  const whole = wholeBasins(names, q, country).map((h) => ({ id: String(h.act.id), label: h.label, detail: h.detail }));
  return [...whole, ...basinItems(names, q, "06", 8, country).map((h) => ({ id: String(h.act.id), label: h.label, detail: h.detail }))];
}

export function bindAsk(root: any, o: AskOptions): void {
  const input: any = root.querySelector("#ask-input");
  const list: any = root.querySelector("#ask-list");
  const note: any = root.querySelector("#ask-note");
  let hits: { id: string; label: string; detail: string }[] = [];
  let at = 0;
  let seq = 0;
  const draw = () => {
    list.hidden = !hits.length;
    input.setAttribute("aria-expanded", String(Boolean(hits.length)));
    if (hits.length) input.setAttribute("aria-activedescendant", `ask-o${at}`);
    else input.removeAttribute("aria-activedescendant");
    list.innerHTML = hits.map((h, i) => `<div role="option" id="ask-o${i}" class="ask-hit${i === at ? " on" : ""}" aria-selected="${i === at}" data-i="${i}"><strong>${esc(h.label)}</strong><span>${esc(h.detail)}</span></div>`).join("");
  };
  const search = async () => {
    const mine = ++seq;
    const q = String(input.value || "").trim();
    if (q.length < 3 && !/^(ob|po|об|обь)$/i.test(q)) { hits = []; note.textContent = ""; draw(); return; }
    const slow = setTimeout(() => { if (mine === seq) note.textContent = "Loading the river names…"; }, 250);
    const names = await o.names().catch(() => null);
    clearTimeout(slow);
    if (mine !== seq) return;
    hits = askHits(names, q, o.country);
    at = 0;
    note.textContent = !names ? "The river names could not be loaded. Check your connection and try again."
      : hits.length ? "" : `No river called “${q}” found. Try the larger river it flows into, or a town on it.`;
    draw();
  };
  input.addEventListener("input", () => void search());
  input.addEventListener("keydown", (e: any) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { if (!hits.length) return; e.preventDefault(); at = (at + (e.key === "ArrowDown" ? 1 : hits.length - 1)) % hits.length; draw(); }
    else if (e.key === "Enter" && hits[at]) { e.preventDefault(); o.open(hits[at].id); }
    else if (e.key === "Escape" && hits.length) { e.stopPropagation(); hits = []; draw(); }
  });
  list.addEventListener("mousedown", (e: any) => { const el = e.target.closest("[data-i]"); if (el) { e.preventDefault(); o.open(hits[Number(el.dataset.i)].id); } });
  root.querySelectorAll("[data-ask-id]").forEach((b: any) => b.addEventListener("click", () => o.open(String(b.dataset.askId))));
  root.querySelector("#ask-near")?.addEventListener("click", () => o.nearMe?.());
}
