// 2026-12-27: what an order, family, genus or species is, in a few plain sentences (owner): in the family tree beside a photograph
// and the map, on /genus and on a species' page. The texts are our own and kept apart from the taxonomy: data-pipeline/descriptions,
// joined by descriptions.py, cut by build_dist.py into /descriptions/<first two letters>.json. A species or genus without a text
// has that of its genus or family, and says so. What is not in the browser is pure; tests/descriptions.test.mts.
import { searchUrl, taxonParams } from "./gbifrecords.ts";
import { gbifImageCacheUrl, heroPhoto, photosFromOccurrence, photosFromSearch, type Photo } from "./photos.ts";
import { readJson } from "./riverdata.ts";

export type Rank = "order" | "family" | "subfamily" | "genus" | "species";
export interface Entry { rank: Rank; name: string; common?: string; text: string; /** species key and name, and the chosen photograph: GBIF record and which of its pictures */ photo?: [string, string, string?, number?]; /** a picture kept on the site, where GBIF has no good one */ picture?: Picture; status: "draft" | "reviewed"; reviewer?: string; reviewed?: string; written: string; sources: { t: string; u: string }[] }
/** A picture from Wikimedia Commons in /taxon-pictures, with the credit its licence asks for. */
export interface Picture { src: string; species: string; note?: string; by: string; licence: string; licenceUrl: string; page: string }
/** `of`: the rank the text is about, which may be above the one asked for */
export interface About { entry: Entry; of: Rank }

const escape = (s: any) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** `*Rivulus*` in italics. */
export const words = (text: string): string => escape(text).replace(/\*([^*]+)\*/g, "<em>$1</em>");
export const plain = (text: string): string => text.replace(/\*/g, "");
const latin = (rank: Rank, name: string) => (rank === "genus" || rank === "species" ? `<em>${escape(name)}</em>` : escape(name));

/** The addresses to look under, nearest first. */
export function chainOf(rank: Rank, name: string, family = ""): string[] {
  const genus = name.split(" ")[0], up = family ? [`family:${family}`] : [];
  return rank === "species" ? [`species:${name}`, `genus:${genus}`, ...up] : rank === "genus" ? [`genus:${genus}`, ...up] : [`${rank}:${name}`];
}
/** "South Pacific flounders", "Labyrinth fishes" inside a sentence: names of places keep their capital. */
export const lowerCommon = (name: string) => name.replace(/[A-Z][a-z]+/g, (w) => (/^(South|North|New|Old|Middle|World|Aba|Asiatic|Baikal|Chiapas|Lates|Valencia|Pacific|Atlantic|Asian|African|American|Australian|Eurasian|European|Indian|Chinese|Japanese|Malagasy|Madagascar|Mexican|Patagonian)$/.test(w) ? w : w.toLowerCase()));
export const fileOf = (id: string) => `/descriptions/${id.split(":")[1].slice(0, 2).toLowerCase()}.json`;

const files = new Map<string, Promise<any>>();
const read = (url: string): Promise<any> => {
  if (!files.has(url)) { const p = readJson(url); files.set(url, p); p.catch(() => files.delete(url)); }
  return files.get(url)!;
};
/** The text on a taxon, or on the nearest one above it that has one; null when nothing is known or readable. */
export async function readAbout(rank: Rank, name: string, family = ""): Promise<About | null> {
  for (const id of chainOf(rank, name, family)) {
    if (!/^\w+:[A-Z][a-z]/.test(id)) continue;
    const entry = (await read(fileOf(id)).catch(() => null))?.[id];
    if (entry) return { entry, of: entry.rank };
  }
  return null;
}

/** Where the words come from and who has read them: always with the text. */
export function statusHtml(e: Entry): string {
  return `<details class="ab-src"><summary>${e.status === "reviewed" ? "Sources, reviewed text" : "Sources, text not yet reviewed"}</summary>
    ${e.rank === "species" ? "" : `<p>For the text about the ${e.rank} ${escape(e.name)}, which can rest on several of its species.</p>`}
    <p>${e.status === "reviewed" ? `Reviewed by ${escape(e.reviewer)}, ${escape(e.reviewed)}.` : "Drafted by Claude, an AI, from the sources below and general knowledge. No ichthyologist or other specialist has reviewed it yet."}</p>
    <ul>${e.sources.map((s) => `<li><a href="${escape(s.u)}" target="_blank" rel="noopener noreferrer">${escape(s.t)}</a></li>`).join("")}</ul></details>`;
}

/** `asked`: the taxon the reader looks at; when the text is about a wider group, the heading says so. */
export function aboutHtml(a: About, o: { asked: string; head?: boolean }): string {
  const e = a.entry, wider = e.name !== o.asked;
  const head = wider ? `<p class="ab-head">About the ${a.of} ${latin(a.of, e.name)}${e.common ? `, ${escape(lowerCommon(e.common))}` : ""}</p>`
    : o.head ? `<p class="ab-head">${latin(a.of, e.name)}${e.common ? ` <span>${escape(e.common)}</span>` : ""}</p>` : "";
  return `<div class="ab">${head}<p class="ab-text">${words(e.text)}</p>${statusHtml(e)}</div>`;
}

/** The photograph with what it shows and its credit. */
export function photoHtml(p: Photo, species: string): string {
  const who = p.creator || p.rightsHolder.replace(/^\s*©\s*/, "");
  return `<figure class="ab-photo"><img src="${escape(gbifImageCacheUrl(p.occurrenceKey, p.identifier, "400x"))}" alt="${escape(`${species}, ${p.origin === "Museum specimen" ? "museum specimen" : "photo from a GBIF record"}`)}" referrerpolicy="no-referrer" />
    <figcaption><em>${escape(species)}</em>${p.origin === "Museum specimen" ? ", museum specimen" : ""}. ${who ? `Photo: ${escape(who)}` : "Photo"}, ${p.licence.url ? `<a href="${escape(p.licence.url)}" target="_blank" rel="noopener noreferrer license">${escape(p.licence.name)}</a>` : escape(p.licence.name)}, <a href="${escape(p.link)}" target="_blank" rel="noopener noreferrer">source</a></figcaption></figure>`;
}

/** The same for a picture kept on the site. */
export const pictureHtml = (p: Picture): string => `<figure class="ab-photo"><img src="/taxon-pictures/${escape(p.src)}" alt="${escape(`${p.species}${p.note ? `, ${p.note}` : ""}`)}" />
    <figcaption><em>${escape(p.species)}</em>${p.note ? `, ${escape(p.note)}` : ""}. Photo: ${escape(p.by)}, <a href="${escape(p.licenceUrl)}" target="_blank" rel="noopener noreferrer license">${escape(p.licence)}</a>, reduced in size, <a href="${escape(p.page)}" target="_blank" rel="noopener noreferrer">source</a></figcaption></figure>`;

/** The fish that may be shown for a taxon. Never one of another genus (owner, 2026-12-31: a Nothobranchius stood for Epiplatys when
 *  the text was the family's): a species has its own photograph, a genus without a text one of its own species (`stands` in its file). */
export function shownFor(rank: Rank, name: string, key: string, a: About | null, genus: { photo?: Entry["photo"]; picture?: Picture } | null): { photo?: Entry["photo"]; picture?: Picture } {
  if (rank === "species") return /^[A-Z0-9]{2,8}$/.test(key) ? { photo: [key, name] } : {};
  if (rank === "genus") return a?.of === "genus" ? a.entry : genus || {};
  return a?.entry || {};
}

const shots = new Map<string, Promise<Photo | null>>();
/** One photograph of a species from GBIF: the chosen record's, or one seen in the wild if there is one; in an embed only what any
 *  site may show. The record is read again each time, so credit, licence and a withdrawal are today's. */
const shotOf = ([key, , record, at]: NonNullable<Entry["photo"]>, embed: boolean): Promise<Photo | null> => {
  const id = `${key} ${record || ""} ${embed}`;
  const find = async () => {
    const picked = record && photosFromOccurrence(await readJson(`https://api.gbif.org/v1/occurrence/${record}`).catch(() => null), embed)[at || 0];
    return picked && picked.show ? picked : heroPhoto(photosFromSearch(await readJson(searchUrl([...taxonParams(key, "col"), ["mediaType", "StillImage"], ["limit", "24"]])), embed, 24));
  };
  if (!shots.has(id)) shots.set(id, find().catch(() => { shots.delete(id); return null; }));
  return shots.get(id)!;
};

const turns = new WeakMap<HTMLElement, number>();
/** Text and photograph of a taxon in the box; empty when there is neither. The last one asked for wins. */
export async function fillAbout(box: HTMLElement, rank: Rank, name: string, o: { family?: string; key?: string; photo?: boolean; embed?: boolean; /** the page is headed with the name already */ headed?: boolean } = {}): Promise<void> {
  const turn = (turns.get(box) || 0) + 1, late = () => turns.get(box) !== turn;
  turns.set(box, turn);
  const a = await readAbout(rank, name, o.family);
  if (late()) return;
  const plainName = o.photo && !o.headed ? `<p class="ab-head">${latin(rank, name)}</p>` : "";
  const wider = a && a.entry.name !== name;
  box.innerHTML = a ? `${o.photo && wider ? plainName : ""}${aboutHtml(a, { asked: name, head: o.photo && !o.headed })}` : plainName;
  if (!o.photo) return;
  const stand = rank === "genus" && a?.of !== "genus" ? (await read(fileOf(`genus:${name}`)).catch(() => null))?.[`stands:${name}`] : null;
  const { photo, picture } = shownFor(rank, name, o.key || "", a, stand ? { photo: stand } : null);
  const shot = !picture && photo ? await shotOf(photo, Boolean(o.embed)) : null;
  if (late() || !(picture || (shot && photo))) return;
  box.insertAdjacentHTML("afterbegin", picture ? pictureHtml(picture) : photoHtml(shot!, photo![1]));
  box.querySelector("img")?.addEventListener("error", () => box.querySelector(".ab-photo")?.remove(), { once: true });
}
