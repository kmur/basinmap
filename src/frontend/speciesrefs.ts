// 2026-12-14: where a species name was first published (the original description), from the Catalogue of Life.
//
// The release's ``species_refs.json`` (written by the data build from COL NameUsage publishedIn fields and
// Reference.tsv) maps each species key to {citation, page, pageLink, year, doi, link}. ``pageLink`` is often a
// Biodiversity Heritage Library page with the description itself. The file is loaded only when a species is
// opened, so the species index that every map loads stays small.

import { citedHtml } from "./people.ts";

export interface PublishedIn {
  citation?: string;
  page?: string;
  pageLink?: string;
  year?: string;
  doi?: string;
  link?: string;
}

/** Only http(s) links are used (the data come from many publishers). */
function safeUrl(url: string | undefined): string {
  const u = String(url || "").trim();
  return /^https?:\/\//i.test(u) ? u : "";
}

/** The best link to the description: the page itself, then the DOI, then the reference's own link. */
export function publishedInUrl(p: PublishedIn | null | undefined): string {
  if (!p) return "";
  const page = safeUrl(p.pageLink);
  if (page) return page;
  const doi = String(p.doi || "").trim().replace(/^https?:\/\/(dx\.)?doi\.org\//i, "").replace(/^doi:/i, "");
  if (/^10\.\S+\/\S+$/.test(doi)) return `https://doi.org/${doi}`;
  return safeUrl(p.link);
}

/** A short label for the link: "BHL page" for Biodiversity Heritage Library pages, "DOI" or "Link" otherwise. */
export function publishedInLinkLabel(url: string): string {
  if (!url) return "";
  if (/^https?:\/\/(www\.)?biodiversitylibrary\.org\//i.test(url)) return "Read it in the Biodiversity Heritage Library";
  if (/^https:\/\/doi\.org\//i.test(url)) return "DOI";
  return "Link";
}

/** The citation as plain text, with the page when COL gives one. Empty when there is nothing to show. */
export function publishedInText(p: PublishedIn | null | undefined): string {
  if (!p) return "";
  let text = String(p.citation || "").replace(/\s+/g, " ").trim();
  if (!text && p.year) text = `Published ${String(p.year).trim()}`;
  if (!text) return "";
  const page = String(p.page || "").trim();
  if (page && !text.includes(page)) text = `${text.replace(/\.$/, "")}: p. ${page}.`;
  return text;
}

/** The "Original description" line for the species panel. */
export function publishedInHtml(p: PublishedIn | null | undefined, esc: (s: string) => string, key = ""): string {
  const text = publishedInText(p);
  const url = publishedInUrl(p);
  if (!text && !url) return "";
  const link = url ? ` <a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(publishedInLinkLabel(url))} ↗</a>` : "";
  return `<span class="orig-desc-label">Original description:</span> ${text ? citedHtml(text, esc, key) : "see the link"}${link}`;
}

/** The entry for a species key in a ``species_refs.json`` document, or null. */
export function publishedInFor(doc: any, key: any): PublishedIn | null {
  if (!doc || typeof doc !== "object" || !doc.species || typeof doc.species !== "object") return null;
  const p = doc.species[String(key)];
  return p && typeof p === "object" ? (p as PublishedIn) : null;
}
