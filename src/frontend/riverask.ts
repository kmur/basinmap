// 2026-12-24: "What lives in your river?": one search box, the visitor's own place, and a few rivers to start with. On
// the front of the site (app.ts) and on the river page when it is opened without a river (river.ts).
import { basinItems, nameOfBasin, nearNames, stemOf, type BasinNames } from "./basinnames.ts";
import { fold } from "./globalsearch.ts";

export interface AskOptions {
  names: () => Promise<BasinNames | null>; // loaded at the first key press
  towns?: () => Promise<any>; // river-towns.json: the basin of each larger town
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
    <p class="ask-lead">Type a river, a lake or a town to see its fishes, crayfish and mussels: what is wild, what people brought in, and how that changed through time.</p>
    <div class="ask-box" role="search"><input id="ask-input" type="search" autocomplete="off" spellcheck="false" placeholder="Danube, Potomac, Rio Negro…" aria-labelledby="ask-q" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="ask-list" />
      ${nearMe ? `<button type="button" id="ask-near" class="ask-near" title="Your browser asks first; basinmap.org does not store your location">Use my location</button>` : ""}</div>
    <div id="ask-list" class="ask-list" role="listbox" aria-label="Rivers" hidden></div>
    <p class="ask-note" id="ask-note" role="status"></p>
    <div class="ask-examples"><span>Or start with</span> ${EXAMPLE_RIVERS.map((r) => `<button type="button" class="life-chip" data-ask-id="${esc(r.id)}" title="${esc(r.why)}">${esc(r.name)}</button>`).join("")}</div>`;
}

/** Lakes, which the basins divide among the rivers that enter them: a page for each shore, by its town. [names, [basin, shore]…] */
const LAKES: [string[], ...[string, string][]][] = [
  [["victoria", "nyanza"], ["1061143550", "Kisumu, Kenya"], ["1061142140", "Kampala, Uganda"], ["1061192100", "Mwanza, Tanzania"]],
  [["tanganyika"], ["1061253300", "Kigoma, Tanzania"], ["1061229850", "Bujumbura, Burundi"]],
  [["malawi", "nyasa", "niassa"], ["1061378410", "Mzuzu, Malawi"]],
  [["titicaca"], ["6060628360", "Puno, Peru"]],
  [["geneva", "léman", "leman", "genf"], ["2060536370", "Geneva and Lausanne, Switzerland"]],
  [["michigan"], ["7060453930", "Milwaukee, Wisconsin"], ["7060481280", "Chicago, Illinois"]],
  [["superior"], ["7060346350", "Duluth, Minnesota"]],
  [["ontario"], ["7060453370", "Toronto, Ontario"]],
];

/** "Lake Victoria", "Lac Léman" or "Victoria lake": its shores. Only where a lake is asked for: Victoria is also a town. */
export function lakeHits(q: string): { id: string; label: string; detail: string }[] {
  const plain = q.trim().toLowerCase();
  const name = plain.replace(/^(lake|lac|lago|lagos?|see) (of )?/, "").replace(/ (lake|see)$/, "");
  if (name === plain && !/^(tanganyika|titicaca|nyasa|léman)$/.test(plain)) return [];
  const lake = LAKES.find((l) => l[0].includes(name));
  const title = lake ? lake[0][0][0].toUpperCase() + lake[0][0].slice(1) : "";
  return lake ? (lake.slice(1) as [string, string][]).map(([id, shore]) => ({ id, label: `Lake ${title} at ${shore.split(",")[0]}`, detail: `The shore and the streams around ${shore}` })) : [];
}

/** Great rivers as one basin (level 3), for search. */
export function wholeBasins(names: BasinNames | null, q: string, country: (cc: string) => string, limit = 2): any[] {
  const begins = (name: string) => `${fold(name)} `.startsWith(`${fold(q.trim())} `); // "Rhine and Meuse, with nearby coast" for the Rhine
  const one = (id: string) => { const b = names?.world.get(id); return b ? b.how === "a" || b.how === "b" : true; };
  return basinItems(names, q, "03", limit, country).filter((h) => one(String(h.act.id)) || begins(h.label))
    .map((h) => ({ ...h, label: one(String(h.act.id)) ? `${h.label}: the whole basin` : `${h.label}: all together`, detail: String(h.detail).split(" · ")[0] })); // it is in many countries
}

/** Towns of that name, the largest first, and towns that begin like it; each opens the basin it stands in. */
export function townHits(names: BasinNames | null, q: string, towns: any, country: (cc: string) => string): Record<"exact" | "begin", { id: string; label: string; detail: string }[]> {
  const out: Record<"exact" | "begin", { id: string; label: string; detail: string }[]> = { exact: [], begin: [] };
  const want = fold(q.trim());
  if (!towns || towns.schema !== "basinmap-river-towns/1" || want.length < 3) return out;
  for (const [name, others, cc, basin, people] of towns.towns as [string, string, string, number, number][]) {
    const own = fold(name);
    const same = own === want || (others && others.split("|").some((o) => fold(o) === want));
    const kind = same ? "exact" : own.startsWith(want) ? "begin" : "";
    if (!kind || out[kind].length >= 3) continue;
    const id = String(basin);
    const river = names ? nameOfBasin(names, { hybas_id: id, pfaf_id: names.world.get(id)?.pfaf || "" }) : null;
    void people;
    out[kind].push({ id, label: own === want || !same ? name : `${name} (${q.trim()})`, detail: [river ? `River basin: ${river.name}` : "", country(cc)].filter(Boolean).join(" · ") });
    if (out.exact.length >= 3 && out.begin.length >= 3) break;
  }
  return out;
}

/** Rivers for what was typed: a great river as a whole first, then its parts. */
export function askHits(names: BasinNames | null, q: string, country: (cc: string) => string, towns: any = null): { id: string; label: string; detail: string }[] {
  const whole = wholeBasins(names, q, country).map((h) => ({ id: String(h.act.id), label: h.label, detail: h.detail }));
  const rivers = [...whole, ...basinItems(names, q, "06", 8, country).map((h) => {
    // a US basin under its watershed's name, found by its river: "Mississippi at Natchez (Buffalo and Bayou Cocodrie)"
    const [river, ...rest] = String(h.detail).split(" · ");
    const byRiver = names?.huc.has(String(h.act.id)) && rest.length && fold(river).includes(fold(q.trim())) && !fold(h.label).includes(fold(q.trim()));
    return { id: String(h.act.id), label: byRiver ? `${river} (${h.label})` : h.label, detail: byRiver ? rest.join(" · ") : h.detail };
  })];
  const { exact, begin } = townHits(names, q, towns, country);
  // a river of that very name first, then the town, then what only resembles it: "Lyon" is not Lyons in Australia
  const named = (h: { id: string; label: string }) => fold(stemOf(String(h.label).replace(/^(Lower|Middle|Upper) /, "").replace(/: the whole basin$/, "")).replace(/(, part | (at|near|between|below|above) ).*$/, "")) === fold(q.trim());
  // "Murray and Darling: the whole basin" before the Murray's parts; a stretch of coast after the river's own basins
  const wide = (h: { label: string }) => fold(h.label).startsWith(`${fold(q.trim())} and `) ? (h.label.endsWith("whole basin") ? 0 : 2) : 1;
  const first = rivers.filter((h) => named(h) || wide(h) !== 1).sort((a, b) => wide(a) - wide(b));
  if (first.length > 4 && wide(first[first.length - 1]) === 2) first.splice(3, 0, first.pop()!);
  const seen = new Set<string>();
  return [...lakeHits(q), ...first, ...exact, ...rivers.filter((h) => !first.includes(h)), ...begin].filter((h) => !seen.has(h.id) && Boolean(seen.add(h.id))).slice(0, 10);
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
    const [names, towns] = await Promise.all([o.names().catch(() => null), o.towns ? o.towns().catch(() => null) : null]);
    clearTimeout(slow);
    if (mine !== seq) return;
    hits = askHits(names, q, o.country, towns);
    const near = hits.length ? "" : nearNames(names, q, 1)[0] || ""; // "colombia river"
    if (near) hits = askHits(names, near, o.country, towns);
    at = 0;
    note.textContent = !names ? "The river names could not be loaded. Check your connection and try again."
      : near ? `Nothing is called “${q}”. Showing ${near}.` : hits.length ? "" : `No river called “${q}” found. Try the larger river it flows into, or the nearest larger town. For a lake, try a town on its shore.`;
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
