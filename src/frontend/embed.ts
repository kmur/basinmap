// Stage 19 part 1: embeddable maps for partner organisations (societies, angling groups, invasive-species
// programmes). A view link with embed=1 opens the map alone: no header, layer panel or tools; the basin and
// record details open as a panel over the map; a credit bar keeps the dataset, the GBIF download DOI and a
// link to the full map in view (the DOI and data credits must stay with any shared map). Scroll-zoom needs
// Ctrl/⌘ (two fingers on touch screens), so the host page still scrolls. Pure helpers (tests/embed.test.mts).

export const EMBED_HEIGHTS = [400, 500, 650, 800];
export const EMBED_DEFAULT_HEIGHT = 500;

function escAttr(s: string): string {
  return String(s).replace(/&/g, "&amp;").split(String.fromCharCode(34)).join("&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** A whole number of pixels from 250 to 1200 (the default when not a number). */
export function embedHeight(h: any): number {
  const n = Math.round(Number(h));
  if (!Number.isFinite(n) || n <= 0) return EMBED_DEFAULT_HEIGHT;
  return Math.min(1200, Math.max(250, n));
}

/** Address split at "?" and "#", with every embed= parameter taken out of the query (other parameters untouched). */
function withoutEmbed(viewUrl: string): string[] {
  const hashAt = viewUrl.indexOf("#");
  const hash = hashAt >= 0 ? viewUrl.slice(hashAt) : "";
  const rest = hashAt >= 0 ? viewUrl.slice(0, hashAt) : viewUrl;
  const q = rest.indexOf("?");
  const base = q >= 0 ? rest.slice(0, q) : rest;
  const params = q >= 0 ? rest.slice(q + 1).split("&").filter((x) => x && x.split("=")[0] !== "embed") : [];
  return [base, params.join("&"), hash];
}

/** The view address with embed=1 added (or kept), for the iframe. */
export function embedUrl(viewUrl: string): string {
  const parts = withoutEmbed(viewUrl);
  return `${parts[0]}?${parts[1] ? `${parts[1]}&` : ""}embed=1${parts[2]}`;
}

/** The view address without embed=1: what "Open full map" links to. */
export function fullMapUrl(viewUrl: string): string {
  const parts = withoutEmbed(viewUrl);
  return `${parts[0]}${parts[1] ? `?${parts[1]}` : ""}${parts[2]}`;
}

/**
 * HTML to paste into a web page: the iframe, and under it a credit line with the link to the full map and,
 * when known, the GBIF download DOI (kept outside the frame too, for readers and search engines).
 */
export function embedSnippet(viewUrl: string, title: string, height: any, doi?: string): string {
  const h = embedHeight(height);
  const t = title && title.trim() ? title.trim() : "basinmap.org map";
  const frame = `<iframe src="${escAttr(embedUrl(viewUrl))}" title="${escAttr(`${t} (basinmap.org)`)}" width="100%" height="${h}"`
    + ` style="border:0;max-width:100%" loading="lazy" allow="fullscreen" referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
  const doiPart = doi && /^10\.\d{4,9}\/\S+$/.test(doi)
    ? ` · Occurrence data: <a href="https://doi.org/${escAttr(doi)}">GBIF.org, DOI ${escAttr(doi)}</a>` : "";
  const credit = `<p style="font-size:12px;margin:4px 0 0">Map: <a href="${escAttr(fullMapUrl(viewUrl))}">${escAttr(t)} on basinmap.org</a>${doiPart}</p>`;
  return `${frame}\n${credit}`;
}
