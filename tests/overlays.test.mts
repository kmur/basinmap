import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_OVERLAYS, OVERLAY_COLOURS, overlayColour, overlayCredit, overlayPopupHtml, overlaySwatch, OVERLAY_EXAMPLES, overlayExamplesHtml, parseOverlayIds, recordsInView } from "../src/frontend/overlays.ts";
import { encodeView, parseView } from "../src/frontend/viewstate.ts";

const esc = (s: any) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

test("map ids from a link", () => {
  assert.deepEqual(parseOverlayIds("cichlidae, dendrobatidae,cichlidae,<x>,default", "default"), ["cichlidae", "dendrobatidae"]);
  assert.equal(parseOverlayIds("a,b,c,d,e,f", "z").length, MAX_OVERLAYS);
  assert.deepEqual(parseOverlayIds("", "default"), []);
});

test("colours, counts and credits", () => {
  assert.equal(overlayColour(0), OVERLAY_COLOURS[0]);
  assert.equal(overlayColour(OVERLAY_COLOURS.length), OVERLAY_COLOURS[0]);
  assert.ok(!OVERLAY_COLOURS.includes("#f97316"), "orange marks approved observations");
  assert.match(overlaySwatch("#7c3aed", esc), /overlay-ring.*border-color:#7c3aed/);
  assert.equal(recordsInView([{ properties: { count: 3 } }, { properties: {} }, null]), 4);
  assert.equal(overlayCredit("Cichlids", "10.15468/dl.kevvh9"), "Also shown: Cichlids, GBIF.org occurrence download doi:10.15468/dl.kevvh9");
});

test("popup names the map and escapes record text", () => {
  const html = overlayPopupHtml({ scientificName: "Oreochromis <b>", year: 2001, gbifID: 123, count: 2, basisOfRecord: "HUMAN_OBSERVATION" },
    { id: "cichlidae", title: "Cichlids", colour: "#7c3aed" }, esc);
  assert.match(html, /<strong>Cichlids<\/strong>/);
  assert.match(html, /Oreochromis &lt;b&gt;/);
  assert.match(html, /2 records at this spot/);
  assert.match(html, /human observation/);
  assert.match(html, /gbif\.org\/occurrence\/123/);
  assert.match(html, /\?dataset=cichlidae/);
});

test("overlays in the page address", () => {
  assert.equal(encodeView({ overlays: ["cichlidae", "dendrobatidae"] }), "ov=cichlidae,dendrobatidae");
  assert.deepEqual(parseView("?ov=cichlidae,dendrobatidae,cichlidae", "2026-12-12").overlays, ["cichlidae", "dendrobatidae"]);
  assert.equal(parseView("?ov=<script>", "2026-12-12").overlays, undefined);
});

test("the examples of overlaid maps open: known shape, the main map first, and only with maps the site has", () => {
  for (const x of OVERLAY_EXAMPLES) {
    const p = new URLSearchParams(x.href);
    assert.deepEqual([p.get("dataset"), ...parseOverlayIds(p.get("ov"), String(p.get("dataset")))], x.maps);
    assert.match(String(p.get("v")), /^-?[\d.]+,-?[\d.]+,[\d.]+$/);
  }
  assert.equal(overlayExamplesHtml(["unionida"], String), "");
  assert.match(overlayExamplesHtml(["unionida", "centrarchidae", "percidae"], String), /Mussels and the fishes/);
});
