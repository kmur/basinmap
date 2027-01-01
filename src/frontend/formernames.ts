// 2026-12-31: the names a river, a lake or a town had before, or has in the next country, where one of them lives on in the
// name of a fish: Benitochromis, on the page of the Mbini, once the Benito. The rows are "former" in basin-names.json,
// each name and each fish with a source that was read. Shown at the top of the river page (river.ts).
import type { FormerName } from "./basinnames.ts";

export interface FishHere { name: string; url: string }

/** The names, then the fishes that carry them. `here`: the species recorded in this river, with their pages; `whole`: every map could be read, so a missing fish is said to be missing. */
export function formerHtml(rows: FormerName[], here: FishHere[], whole: boolean, esc: (s: any) => string): string {
  const link = ([label, url]: [string, string]) => `<a href="${esc(url)}">${esc(label)}</a>`;
  return rows.map((r) => `<div class="rv-former"><p>${esc(r.said)} <span class="rv-former-src">(${link(r.source)})</span></p>${r.fish.length ? `<ul>${r.fish.map(([name, key, map, text, source]) => {
    const genus = !key;
    const found = here.filter((s) => (genus ? s.name.startsWith(`${name} `) : s.name === name));
    const url = genus ? `/genus?name=${encodeURIComponent(name)}` : `/?dataset=${encodeURIComponent(map)}&report=species&species=${encodeURIComponent(key)}`;
    const also = !found.length ? (whole ? " No record here on our maps." : "") : genus ? ` Recorded here: ${found.map((s) => `<a href="${esc(s.url)}"><em>${esc(s.name)}</em></a>`).join(", ")}.` : " Recorded here.";
    return `<li><a href="${esc(url)}"><em>${esc(name)}</em></a> ${esc(text)}${also} <span class="rv-former-src">(${link(source)})</span></li>`;
  }).join("")}</ul>` : ""}</div>`).join("");
}

/** 2027-01-01: the smaller rivers of a basin, and a word for a reader who looked for one of them (small-rivers.json). */
export function smallHereHtml(rivers: string[], asked: string, basin: string, esc: (v: any) => string): string {
  const sorted = [...new Set(rivers)].sort((a, b) => a.localeCompare(b));
  if (!sorted.length) return "";
  const line = sorted.map((n) => (n === asked ? `<strong>${esc(n)}</strong>` : esc(n))).join(", ");
  return `<div class="rv-former">${sorted.includes(asked) ? `<p><strong>${esc(asked)}</strong> is a river in this basin. This page covers the whole basin, ${esc(basin)}, so the species and records here are not from the ${esc(asked)} alone.</p>` : ""}
    ${sorted.length > 12 ? `<details class="col-more"><summary>${sorted.length} other rivers and streams in this basin</summary><p>${line}</p></details>` : `<p>Other rivers in this basin: ${line}</p>`}</div>`;
}
