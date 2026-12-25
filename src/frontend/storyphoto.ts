// 2026-12-25: the photo of a step in a visitor's story: always a photo of a GBIF record, shown with its photographer and
// licence by the site's own rules (photos.ts). No other pictures: a link must not be able to put any image on this site.
import { escapeText } from "./storycode.ts";
import { gbifImageCacheUrl, photoCreditHtml, photosFromOccurrence } from "./photos.ts";
import type { Photo } from "./photos.ts";

const asked = new Map<string, Promise<Photo[] | null>>();

/** A record's photos; null when GBIF did not answer or has no such record. */
export function recordPhotos(record: string, onOtherSite: boolean): Promise<Photo[] | null> {
  const key = `${record}:${onOtherSite}`;
  if (!asked.has(key)) {
    asked.set(key, fetch(`https://api.gbif.org/v1/occurrence/${encodeURIComponent(record)}`)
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
