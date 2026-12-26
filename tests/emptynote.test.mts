import { test } from "node:test";
import assert from "node:assert/strict";
import { EMPTY_COUNTED, emptyNoteHtml } from "../src/frontend/emptynote.ts";

test("the note on empty basins stays short, folded, and says what its figures cover", () => {
  const html = emptyNoteHtml(), words = html.replace(/<[^>]+>/g, " ").trim().split(/\s+/).length;
  assert.match(html, /^<details class="empty-note"><summary>/);
  assert.ok(words <= 180, String(words));
  assert.ok(html.includes('href="/stories#data-who"'));
  assert.ok(html.includes("19 mostly freshwater fish families") && html.includes(EMPTY_COUNTED));
});
