// 2026-12-31: what a person's page shows beside the text: a portrait, the books and papers to read, and the historical drawings
// of the species the person named, or that are named after the person. The portraits and books are chosen by hand
// (data-pipeline/people-pictures.json); the drawings are those of /illustrators, put together by build_dist.py: there is no second
// collection of pictures. Unit-tested in tests/personpictures.test.mts.
import { fishThumb, type Card } from "./drawings.ts";
import type { Journey, Plates } from "./namingflow.ts";

export interface Portrait { img: string; w: number; h: number; what: string; from?: string; rights: string; rightsUrl: string; url: string }
/** One species in the drawings: who drew it, the row of that illustrator's card, and 1 if the species has the person's name. */
export interface DrawnFish { who: Pick<Card, "id" | "name" | "short" | "from">; f: Card["fishes"][number]; a?: 1 }
export interface Pictures { portrait?: Portrait; works?: [string, string][]; drawn?: DrawnFish[]; journeys?: Journey[]; plates?: Plates }
type Esc = (s: any) => string;
const FEW = 6;

export function portraitHtml(p: Pictures & { name: string }, esc: Esc): string {
  const o = p.portrait;
  return o ? `<figure class="portrait"><img src="${esc(o.img)}" width="${o.w}" height="${o.h}" alt="${esc(p.name)}: ${esc(o.what)}" />
    <figcaption>${esc(o.what)}${o.from ? `. ${esc(o.from)}` : ""}. <a href="${esc(o.rightsUrl)}" target="_blank" rel="noopener noreferrer">${esc(o.rights)}</a>, <a href="${esc(o.url)}" target="_blank" rel="noopener noreferrer">Wikimedia Commons</a></figcaption></figure>` : "";
}

/** `short` wrote them; free to read unless the row says otherwise. */
export function worksHtml(p: Pictures & { short: string }, esc: Esc): string {
  return p.works?.length ? `<div class="rv-panel" id="works"><h3>Read ${esc(p.short)}’s own words</h3><ul class="bag-places">${p.works.map(([title, url]) => `<li><a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(title)}</a></li>`).join("")}</ul>${p.works.some(([, u]) => u.includes("biodiversitylibrary.org")) ? `<p class="rv-care">Scanned and free to read at the Biodiversity Heritage Library.</p>` : ""}</div>` : "";
}

/** Species with the person's name first, then those the person named; the rest folds away and is loaded only when opened. */
export function drawnHtml(p: Pictures & { short: string }, esc: Esc): string {
  const rows = p.drawn || [], after = rows.filter((r) => r.a).length, named = rows.length - after;
  if (!rows.length) return "";
  const one = (r: DrawnFish) => fishThumb({ who: r.who as Card, f: r.f });
  const what = [after ? `named after ${esc(p.short)}` : "", named ? `named by ${esc(p.short)}` : ""].filter(Boolean).join(" or ");
  return `<section class="rv-sec" id="drawn"><h2>In historical drawings</h2><p class="rv-sub">${rows.length === 1 ? "One species" : `${rows.length} species`} ${what}, as artists drew ${rows.length === 1 ? "it" : "them"} before color photographs. Press a picture for the whole sheet, its artist, source and rights.</p>
    <div class="ills-small">${rows.slice(0, FEW).map(one).join("")}</div>${rows.length > FEW ? `<details class="col-more"><summary>${rows.length - FEW} more species</summary><div class="ills-small">${rows.slice(FEW).map(one).join("")}</div></details>` : ""}
    <p class="rv-care">A drawing shows the species, not always the specimen ${esc(p.short)} had. Which species it shows is the word of the library, museum or book.</p></section>`;
}
