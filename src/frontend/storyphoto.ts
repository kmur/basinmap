// 2026-12-25: the photo of a step in a visitor's story: always a photo of a GBIF record, shown with its photographer and
// licence by the site's own rules (photos.ts). No other pictures: a link must not be able to put any image on this site.
import { fetchWithin } from "./fetchwithin.ts";
import { escapeText } from "./storycode.ts";
import { gbifImageCacheUrl, photoCreditHtml, photosFromOccurrence } from "./photos.ts";
import type { Photo } from "./photos.ts";

const asked = new Map<string, Promise<Photo[] | null>>();

/** A record's photos; null when GBIF did not answer or has no such record. */
export function recordPhotos(record: string, onOtherSite: boolean): Promise<Photo[] | null> {
  const key = `${record}:${onOtherSite}`;
  if (!asked.has(key)) {
    asked.set(key, fetchWithin(`https://api.gbif.org/v1/occurrence/${encodeURIComponent(record)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((occ) => (occ ? photosFromOccurrence(occ, onOtherSite) : null))
      .catch(() => { asked.delete(key); return null; }));
  }
  return asked.get(key)!;
}

export function stepPhotoHtml(p: Photo): string {
  if (!p.show) return `<figcaption><a href="${escapeText(p.link)}" target="_blank" rel="noopener noreferrer">Photo at its source</a> (${escapeText(p.reason)})</figcaption>`;
  return `<a href="${escapeText(p.link)}" target="_blank" rel="noopener noreferrer"><img src="${escapeText(gbifImageCacheUrl(p.occurrenceKey, p.identifier, "500x"))}" alt="${escapeText(p.creator ? `Photo by ${p.creator}` : "Photo")}" referrerpolicy="no-referrer" /></a><figcaption>${photoCreditHtml(p)}</figcaption>`;
}

export interface PhotoChoice { photo: Photo; n: number }

/** One photo from each record of a search that this site may show; `n` is its place among the record's photos. */
export function choicesOf(json: any): PhotoChoice[] {
  return (json && Array.isArray(json.results) ? json.results : []).flatMap((occ: any) => {
    const all = photosFromOccurrence(occ, false);
    const n = all.findIndex((p) => p.show && !p.document);
    return n < 0 ? [] : [{ photo: all[n], n }];
  });
}

/** Photos of a fish on GBIF, those of living animals first; null when GBIF did not answer. */
export async function findPhotos(name: string): Promise<PhotoChoice[] | null> {
  const ask = async (more: string): Promise<PhotoChoice[] | null> => {
    try {
      const r = await fetchWithin(`https://api.gbif.org/v1/occurrence/search?mediaType=StillImage&limit=40&scientificName=${encodeURIComponent(name)}${more}`);
      return r.ok ? choicesOf(await r.json()) : null;
    } catch (_err) { return null; }
  };
  const [alive, all] = await Promise.all([ask("&basisOfRecord=HUMAN_OBSERVATION"), ask("")]);
  if (!alive && !all) return null;
  const seen = new Set<string>();
  return [...(alive || []).slice(0, 18), ...(all || [])].filter((c) => !seen.has(c.photo.occurrenceKey) && Boolean(seen.add(c.photo.occurrenceKey))).slice(0, 24);
}
