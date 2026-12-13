import { test } from "node:test";
import assert from "node:assert/strict";
import { clampPan, clampZoom, countText, largeUrl, swipeDirection, viewerCaptionHtml, wrapIndex } from "../src/frontend/photoviewer.ts";
import { photosFromOccurrence } from "../src/frontend/photos.ts";

const occ = { key: 2005380410, datasetName: "iNaturalist <research>", media: [
  { type: "StillImage", identifier: "https://example.org/a.jpg", license: "http://creativecommons.org/licenses/by-nc/4.0/", creator: "Ann Lee", references: "https://example.org/obs/1" },
  { type: "StillImage", identifier: "https://example.org/b.jpg", license: "http://creativecommons.org/licenses/by-nd/4.0/", creator: "Bo" },
] };

test("stepping wraps around", () => {
  assert.equal(wrapIndex(-1, 4), 3);
  assert.equal(wrapIndex(4, 4), 0);
  assert.equal(wrapIndex(2, 0), 0);
  assert.equal(countText(0, 4), "1 / 4");
  assert.equal(countText(0, 0), "");
});

test("zoom limits and panning stays on the photo", () => {
  assert.equal(clampZoom(0.2), 1);
  assert.equal(clampZoom(99), 6);
  assert.equal(clampZoom(NaN), 1);
  assert.deepEqual(clampPan(500, -500, 1, 800, 600, 1000, 800), [0, 0], "not zoomed: no pan");
  assert.deepEqual(clampPan(500, -500, 2, 800, 600, 1000, 800), [300, -200]);
  assert.deepEqual(clampPan(10, 5, 2, 800, 600, 1000, 800), [10, 5]);
});

test("swipes: mostly sideways and long enough", () => {
  assert.equal(swipeDirection(-80, 10), 1);
  assert.equal(swipeDirection(80, -5), -1);
  assert.equal(swipeDirection(30, 0), 0);
  assert.equal(swipeDirection(80, 70), 0);
});

test("large copy and caption keep the credit", () => {
  const [a, b] = photosFromOccurrence(occ);
  assert.equal(b.show, false, "no-derivatives photos are never enlarged (they are not shown at all)");
  assert.match(a.thumb, /\/image\/cache\/200x\/occurrence\/2005380410\/media\//);
  assert.equal(largeUrl(a), a.thumb.replace("/200x/", "/"));
  const cap = viewerCaptionHtml(a, "Lamprichthys <tanganicanus>");
  assert.match(cap, /<strong><em>Lamprichthys &lt;tanganicanus&gt;<\/em><\/strong>/);
  assert.match(cap, /© Ann Lee/);
  assert.match(cap, /CC BY-NC 4.0/);
  assert.match(cap, /iNaturalist &lt;research&gt;/);
  assert.match(cap, /gbif.org\/occurrence\/2005380410/);
  assert.doesNotMatch(viewerCaptionHtml(a, ""), /<strong>/);
});
