// 2026-12-21: a host's PNG of the embedded map (basinmap:exportImage, embed.html#image-export). Pure checks here
// (tests/imageexport.test.mts); app.ts captures the canvas with the site's own Export map code and composes the
// picture with its legend, scale and credits. Nothing leaves the browser except the answer to the host.

export const IMAGE_SCHEMA = 1;
export const EXPORT_MAX_SIDE = 4096; // px, either side of the finished picture
export const EXPORT_MAX_PIXELS = 12_000_000; // about 48 MB of canvas memory
export const EXPORT_SCALES = [1, 2];

export interface ExportRequest { scale: number; title: string }

/** The host's options: `scale` 1 (the map's own pixels) or 2; `title` plain text for the picture's heading. */
export function parseExportRequest(data: any): { ok: true; req: ExportRequest } | { ok: false; code: "invalid_request"; message: string } {
  const scale = data && data.scale !== undefined ? data.scale : 1;
  if (!EXPORT_SCALES.includes(scale)) return { ok: false, code: "invalid_request", message: `scale must be ${EXPORT_SCALES.join(" or ")}` };
  let title = "basinmap.org map";
  if (data && data.title !== undefined) {
    if (typeof data.title !== "string") return { ok: false, code: "invalid_request", message: "title must be text" };
    const t = data.title.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 120);
    if (t) title = t;
  }
  return { ok: true, req: { scale, title } };
}

/** Will the picture fit the limits? `extraCssHeight`: heading, legend and credits added under the map (CSS px). */
export function exportFits(cssW: number, cssH: number, extraCssHeight: number, pixelRatio: number): { ok: boolean; width: number; height: number } {
  const width = Math.round(cssW * pixelRatio);
  const height = Math.round((cssH + extraCssHeight) * pixelRatio);
  return { ok: width > 0 && height > 0 && width <= EXPORT_MAX_SIDE && height <= EXPORT_MAX_SIDE && width * height <= EXPORT_MAX_PIXELS, width, height };
}

/** Did a tile fail in a way that leaves a gap? A 404 or 204 is a tile with nothing in it (seas, beyond the data):
 * fine. Anything else (blocked, refused across origins: status 0 or none, 403, 5xx) means the picture would lie. */
export function blockingStatus(status: unknown): boolean {
  return !(status === 404 || status === 204);
}

/** A failed glyph (font) request: the error's text or address names a glyph range. */
export function isGlyphError(e: any): boolean {
  const text = `${e?.error?.message || ""} ${e?.error?.url || ""} ${e?.url || ""}`;
  return /glyph|\/fonts?\/|\d+-\d+\.pbf/i.test(text);
}
