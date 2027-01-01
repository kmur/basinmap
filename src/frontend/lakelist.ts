// 2027-01-01: /lakes, every lake with a page: find one by any of its names, by country or by kind of lake.
import { fold } from "./globalsearch.ts";
import { readJson } from "./riverdata.ts";
import { lakeThumb, lakeUrl, type Lake, type LakePages } from "./lakedata.ts";

const esc = (s: any) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" } as any)[c]);
const num = (n: number) => n.toLocaleString("en-US");
export const country = (code: string) => { try { return new Intl.DisplayNames(["en"], { type: "region" }).of(code) || code; } catch (_err) { return code; } };

export const matches = (l: Lake, q: string) => { const w = fold(q).split(" ").filter(Boolean), text = fold([l.name, ...l.names, l.type, l.system, ...l.countries.map(country)].filter(Boolean).join(" ")); return w.every((x) => text.includes(x)); };

export function cardHtml(l: Lake): string {
  const area = l.facts.find((f) => f.what === "area"), deep = l.facts.find((f) => f.what === "maximum depth"), say = (f: any, t: string) => (f ? `${typeof f.value === "number" ? num(f.value) : esc(f.value)} ${f.unit}${t}` : "");
  return `<li><a class="lk-card" href="${lakeUrl(l)}">${lakeThumb(l)}<span><strong>${esc(l.name)}</strong><small>${esc([l.type, ...l.countries.map(country)].filter(Boolean).join(" · "))}</small>
    <span>${num(l.counts.species)} species recorded${l.counts.endemic ? `, ${num(l.counts.endemic)} of them only here` : ""}${l.counts.more > l.counts.species ? `, ${num(l.counts.more)} more on its list without a record` : ""}</span><small>${[say(area, ""), say(deep, " deep")].filter(Boolean).join(", ")}</small></span></a></li>`;
}

async function start(): Promise<void> {
  const list = document.getElementById("ll-list")!, q: any = document.getElementById("ll-q"), said = document.getElementById("ll-said")!;
  let doc: LakePages;
  try { doc = await readJson("/lake-pages.json"); if (!doc?.lakes) throw new Error("no lakes"); } catch (_err) { list.innerHTML = `<li class="banner">The lakes could not be read just now. Please try again in a moment.</li>`; return; }
  const draw = () => {
    const hits = doc.lakes.filter((l) => matches(l, q.value)).sort((a, b) => a.name.replace("Lake ", "").localeCompare(b.name.replace("Lake ", "")));
    list.innerHTML = hits.map(cardHtml).join("");
    said.innerHTML = hits.length ? `${hits.length} of ${doc.lakes.length} lakes` : `No lake with a page matches that yet. <a href="/river">Look for its rivers</a> instead.`;
  };
  q.value = new URLSearchParams(window.location.search).get("q") || "";
  q.addEventListener("input", draw);
  draw();
}

if (typeof document !== "undefined" && document.getElementById("ll-list")) void start();
