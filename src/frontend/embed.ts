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
  const params = q >= 0 ? rest.slice(q + 1).split("&").filter((x) => x && !["embed", "compact"].includes(x.split("=")[0])) : [];
  return [base, params.join("&"), hash];
}

/** The view address with embed=1 added (or kept), for the iframe. */
export function embedUrl(viewUrl: string): string {
  const parts = withoutEmbed(viewUrl);
  return `${parts[0]}?${parts[1] ? `${parts[1]}&` : ""}embed=1${parts[2]}`;
}

/**
 * 2026-12-13: the compact embed (embed=1&compact=1), for a narrow side panel (an extension's, about 360-400 px wide):
 * the map with its dot key, a link to the full map and the data credit; no title bar or details panel.
 */
export function compactEmbedUrl(viewUrl: string): string {
  const parts = withoutEmbed(viewUrl);
  return `${parts[0]}?${parts[1] ? `${parts[1]}&` : ""}embed=1&compact=1${parts[2]}`;
}

/**
 * 2026-12-13: an embed address with visitor controls: controls=layers gives the frame a Layers button (how basins are
 * coloured, the background map). The parameter is added or kept once; other parameters and the "#" part are untouched.
 */
export function withLayerControls(viewUrl: string, on: boolean): string {
  const hashAt = viewUrl.indexOf("#");
  const hash = hashAt >= 0 ? viewUrl.slice(hashAt) : "";
  const rest = hashAt >= 0 ? viewUrl.slice(0, hashAt) : viewUrl;
  const q = rest.indexOf("?");
  const base = q >= 0 ? rest.slice(0, q) : rest;
  const params = q >= 0 ? rest.slice(q + 1).split("&").filter((x) => x && x.split("=")[0] !== "controls") : [];
  if (on) params.push("controls=layers");
  return `${base}${params.length ? `?${params.join("&")}` : ""}${hash}`;
}

export const MAX_CAPTION = 80;

/** 2026-12-13: a club's caption for an embed (caption=...): plain text, one line, at most 80 characters; "" when none. */
export function cleanCaption(text: any): string {
  const t = String(text ?? "").replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim();
  return t.length > MAX_CAPTION ? `${t.slice(0, MAX_CAPTION - 1).trimEnd()}…` : t;
}

/** The caption an embed address carries. */
export function embedCaption(search: string): string {
  return cleanCaption(new URLSearchParams(search || "").get("caption"));
}

/** An address with its caption set (or removed when empty); other parameters and the "#" part are untouched. */
export function withCaption(viewUrl: string, text: string): string {
  const hashAt = viewUrl.indexOf("#");
  const hash = hashAt >= 0 ? viewUrl.slice(hashAt) : "";
  const rest = hashAt >= 0 ? viewUrl.slice(0, hashAt) : viewUrl;
  const q = rest.indexOf("?");
  const base = q >= 0 ? rest.slice(0, q) : rest;
  const params = q >= 0 ? rest.slice(q + 1).split("&").filter((x) => x && x.split("=")[0] !== "caption") : [];
  const c = cleanCaption(text);
  if (c) params.push(`caption=${encodeURIComponent(c)}`);
  return `${base}${params.length ? `?${params.join("&")}` : ""}${hash}`;
}

/** Whether an embed address asks for the Layers button. */
export function hasLayerControls(search: string): boolean {
  const p = new URLSearchParams(search || "");
  return String(p.get("controls") || "").split(",").includes("layers");
}

/** Whether an address asks for the compact embed (compact only counts inside an embed). */
export function isCompactEmbed(search: string): boolean {
  const p = new URLSearchParams(search || "");
  const on = (v: string | null) => v !== null && ["1", "true", "yes"].includes(v.toLowerCase());
  return on(p.get("embed")) && on(p.get("compact"));
}

/** The view address without embed=1 (or compact=1): what "Open full map" links to. */
export function fullMapUrl(viewUrl: string): string {
  const parts = withoutEmbed(viewUrl);
  return `${parts[0]}${parts[1] ? `?${parts[1]}` : ""}${parts[2]}`;
}

/**
 * HTML to paste into a web page: the iframe, and under it a credit line with the link to the full map and,
 * when known, the GBIF download DOI (kept outside the frame too, for readers and search engines).
 */
export function embedSnippet(viewUrl: string, title: string, height: any, doi?: string): string { // kept: fixed layout
  const h = embedHeight(height);
  const t = title && title.trim() ? title.trim() : "basinmap.org map";
  const frame = `<iframe src="${escAttr(embedUrl(viewUrl))}" title="${escAttr(`${t} (basinmap.org)`)}" width="100%" height="${h}"`
    + ` style="border:0;max-width:100%" loading="lazy" allow="fullscreen" referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
  const doiPart = doi && /^10\.\d{4,9}\/\S+$/.test(doi)
    ? ` · Occurrence data: <a href="https://doi.org/${escAttr(doi)}">GBIF.org, DOI ${escAttr(doi)}</a>` : "";
  const credit = `<p style="font-size:12px;margin:4px 0 0">Map: <a href="${escAttr(fullMapUrl(viewUrl))}">${escAttr(t)} on basinmap.org</a>${doiPart}</p>`;
  return `${frame}\n${credit}`;
}

// --- 2026-12-11: embeds for several platforms -----------------------------------------------------------

/** Fixed height, or responsive: the frame fills the width and keeps a 16:10 shape (with a sensible minimum). */
export const EMBED_LAYOUTS = ["responsive", "fixed", "compact"];
export const COMPACT_HEIGHT = 420;

function creditLine(viewUrl: string, title: string, doi?: string): string {
  const t = title && title.trim() ? title.trim() : "basinmap.org map";
  const doiPart = doi && /^10\.\d{4,9}\/\S+$/.test(doi)
    ? ` · Occurrence data: <a href="https://doi.org/${escAttr(doi)}">GBIF.org, DOI ${escAttr(doi)}</a>` : "";
  return `<p style="font-size:12px;margin:4px 0 0">Map: <a href="${escAttr(fullMapUrl(viewUrl))}">${escAttr(t)} on basinmap.org</a>${doiPart}</p>`;
}

function frameTag(viewUrl: string, title: string, style: string, height: string, compact = false): string {
  const t = title && title.trim() ? title.trim() : "basinmap.org map";
  return `<iframe src="${escAttr(compact ? compactEmbedUrl(viewUrl) : embedUrl(viewUrl))}" title="${escAttr(`${t} (basinmap.org)`)}"${height}`
    + ` style="${style}" loading="lazy" allow="fullscreen" referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
}

/**
 * HTML for any website. "responsive" wraps the frame in a box that fills the width with a 16:10 shape (at least
 * 400 px tall), so it suits phones and wide pages alike; "fixed" is the frame at a set height.
 */
export function embedCode(viewUrl: string, title: string, layout: string, height: any, doi?: string): string {
  if (layout === "compact") { // 2026-12-13: a side panel; the credit stays inside the frame too
    return `${frameTag(viewUrl, title, "border:0;width:100%;max-width:400px", ` height="${COMPACT_HEIGHT}"`, true)}\n${creditLine(viewUrl, title, doi)}`;
  }
  if (layout === "responsive") {
    const box = `<div style="position:relative;width:100%;aspect-ratio:16/10;min-height:400px">`
      + frameTag(viewUrl, title, "position:absolute;inset:0;width:100%;height:100%;border:0", "")
      + `</div>`;
    return `${box}\n${creditLine(viewUrl, title, doi)}`;
  }
  return `${frameTag(viewUrl, title, "border:0;max-width:100%", ` width="100%" height="${embedHeight(height)}"`)}\n${creditLine(viewUrl, title, doi)}`;
}

/** The WordPress shortcode for the basinmap.org plugin (the plugin adds the credit line itself). */
export function wordpressShortcode(viewUrl: string, title: string, layout: string, height: any): string {
  const t = String(title || "").replace(/[\[\]]/g, "").split(String.fromCharCode(34)).join("'").trim();
  const size = layout === "responsive" ? ` layout="responsive"` : ` height="${layout === "compact" ? COMPACT_HEIGHT : embedHeight(height)}"`; // the plugin has no compact layout: its height
  return `[basinmap view="${fullMapUrl(viewUrl)}"${size}${t ? ` title="${t}"` : ""}]`;
}

// --- 2026-12-11: messages between an embedded map and the page around it (window.postMessage) --------------
// The map sends: {type: "basinmap:ready", ...}, {type: "basinmap:basin", ...} when a basin is clicked, and
// {type: "basinmap:view", lng, lat, zoom} after the view changes. The page may send {type: "basinmap:setView",
// lng, lat, zoom}. Only public map data is sent; commands are accepted only from the page that holds the frame.

export const EMBED_API_VERSION = 1;

/** A command from the host page, checked; null when it is not one (or out of range). */
export function parseEmbedCommand(data: any): any {
  if (!data || typeof data !== "object" || data.type !== "basinmap:setView") return null;
  const lng = Number(data.lng);
  const lat = Number(data.lat);
  const zoom = data.zoom === undefined ? null : Number(data.zoom);
  if (!Number.isFinite(lng) || !Number.isFinite(lat) || lng < -180 || lng > 180 || lat < -85 || lat > 85) return null;
  if (zoom !== null && (!Number.isFinite(zoom) || zoom < 0 || zoom > 18)) return null;
  return { kind: "setView", lng, lat, zoom };
}

/** The message sent when a basin is clicked: identifiers and counts only. */
export function basinMessage(props: any, level: string): any {
  const n = (v: any) => (Number.isFinite(Number(v)) ? Number(v) : 0);
  return {
    type: "basinmap:basin", version: EMBED_API_VERSION, level: String(level || ""),
    hybas_id: String(props && props.hybas_id || ""), name: String(props && props.basin_name || ""),
    records: n(props && props.occurrence_count), species: n(props && props.species_count),
    threatened_records: n(props && props.threatened_count), stand_in: props && props.stand_in ? String(props.stand_in) : "",
  };
}

