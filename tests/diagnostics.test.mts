import { test } from "node:test";
import assert from "node:assert/strict";
import { geometryNote, hitText } from "../src/frontend/diagnostics.ts";

test("diagnostics say what was hit by kind only, and whether size and scale agree", () => {
  assert.equal(hitText("BUTTON", "Zoom in", []), 'button "Zoom in"');
  assert.equal(hitText("CANVAS", "", ["embed-host-points", "basins-fill", "basins-l03-fill-0"]), "map: a point of the page, basin");
  assert.equal(hitText("CANVAS", "", ["basemap"]), "map: nothing to open");
  assert.equal(geometryNote(1230, 2460, 2), "agree");
  assert.equal(geometryNote(1230, 1845, 1.5), "agree");
  assert.match(geometryNote(1230, 2460, 1), /do not agree/);
});
