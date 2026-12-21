// 2026-12-21: a host's PNG of the embedded map (src/frontend/imageexport.ts)
import { test } from "node:test";
import assert from "node:assert/strict";
import { EXPORT_MAX_SIDE, blockingStatus, exportFits, isGlyphError, parseExportRequest } from "../src/frontend/imageexport.ts";

test("options: scale 1 or 2, a plain-text title", () => {
  assert.deepEqual(parseExportRequest({}), { ok: true, req: { scale: 1, title: "basinmap.org map" } });
  assert.deepEqual(parseExportRequest({ scale: 2, title: "  Club   map\n2026 " }), { ok: true, req: { scale: 2, title: "Club map 2026" } });
  for (const bad of [{ scale: 3 }, { scale: "2" }, { scale: 1.5 }, { title: 5 }]) assert.equal(parseExportRequest(bad).ok, false);
  assert.equal((parseExportRequest({ title: "x".repeat(500) }) as any).req.title.length, 120);
});

test("size limits: each side and the whole picture", () => {
  assert.deepEqual(exportFits(900, 600, 150, 1), { ok: true, width: 900, height: 750 });
  assert.deepEqual(exportFits(900, 600, 150, 2), { ok: true, width: 1800, height: 1500 });
  assert.equal(exportFits(2200, 1400, 200, 2).ok, false, "a side over the limit");
  assert.equal(exportFits(EXPORT_MAX_SIDE, EXPORT_MAX_SIDE, 0, 1).ok, false, "too many pixels in all");
  assert.equal(exportFits(0, 600, 150, 1).ok, false, "a hidden frame has no size");
});

test("which tile failures make the picture incomplete", () => {
  for (const s of [404, 204]) assert.equal(blockingStatus(s), false);
  for (const s of [0, undefined, 403, 500, 503]) assert.equal(blockingStatus(s), true);
});

test("glyph failures are recognised", () => {
  assert.equal(isGlyphError({ error: { message: "Failed to load", url: "https://demotiles.maplibre.org/font/Open Sans Semibold/0-255.pbf" } }), true);
  assert.equal(isGlyphError({ error: { message: "Unable to load glyph range 1, 256-511" } }), true);
  assert.equal(isGlyphError({ error: { message: "AJAXError: Not Found (404)", url: "https://tiles.example/7/10/20.png" } }), false);
});
