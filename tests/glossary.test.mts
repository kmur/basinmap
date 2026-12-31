import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ALL_TERMS, TERMS, glossHtml } from "../src/frontend/glossary.ts";
test("short, plain, and a native fold that keyboards and screen readers know", () => {
  for (const t of Object.values(TERMS)) assert.ok(t.text.length < 200, t.name);
  const html = glossHtml(["hydrobasins", "nope", "gbif"]);
  assert.match(html, /^<details class="gloss"><summary>What the words mean<\/summary>/);
  assert.equal((html.match(/<dt>/g) || []).length, 2);
  assert.ok(["gbif", "hydrobasins", "basinatlas"].every((t) => ALL_TERMS.includes(t)));
  for (const page of ["river", "habitat", "compare", "genus", "place"]) assert.match(readFileSync(new URL(`../src/frontend/${page}.html`, import.meta.url), "utf8"), /data-gloss=""[\s\S]*assets\/glossary\.js/);
});
