import { test } from "node:test";
import assert from "node:assert/strict";
import { EMBED_DEFAULT_HEIGHT, embedHeight, embedSnippet, embedUrl, fullMapUrl } from "../src/frontend/embed.ts";
import { encodeView, parseView } from "../src/frontend/viewstate.ts";

const VIEW = "https://basinmap.org/?dataset=cichlidae&taxon=genus:Oreochromis&v=-155.5,19.6,7";

test("embed and full-map addresses", () => {
  assert.equal(embedUrl(VIEW), `${VIEW}&embed=1`);
  assert.equal(embedUrl("https://basinmap.org/"), "https://basinmap.org/?embed=1");
  assert.equal(embedUrl(`${VIEW}&embed=1`), `${VIEW}&embed=1`, "not added twice");
  assert.equal(new URL(fullMapUrl(`${VIEW}&embed=1`)).searchParams.get("embed"), null);
  assert.equal(new URL(fullMapUrl(`${VIEW}&embed=1`)).searchParams.get("taxon"), "genus:Oreochromis");
});

test("heights", () => {
  assert.equal(embedHeight(650), 650);
  assert.equal(embedHeight("80"), 250);
  assert.equal(embedHeight(5000), 1200);
  assert.equal(embedHeight("x"), EMBED_DEFAULT_HEIGHT);
  assert.equal(embedHeight(undefined), EMBED_DEFAULT_HEIGHT);
});

test("snippet: iframe and credit line, attributes escaped", () => {
  const html = embedSnippet(VIEW, 'Tilapias "watch" <list>', 500, "10.15468/dl.fk8gth");
  assert.match(html, /^<iframe src="https:\/\/basinmap\.org\/\?dataset=cichlidae&amp;taxon=genus:Oreochromis&amp;v=-155\.5,19\.6,7&amp;embed=1"/);
  assert.match(html, /title="Tilapias &quot;watch&quot; &lt;list&gt; \(basinmap\.org\)"/);
  assert.match(html, /height="500"/);
  assert.match(html, /loading="lazy"/);
  assert.ok(!html.includes("<list>"));
  assert.match(html, /<a href="https:\/\/doi\.org\/10\.15468\/dl\.fk8gth">GBIF\.org, DOI 10\.15468\/dl\.fk8gth<\/a>/);
  assert.match(html, /on basinmap\.org<\/a>/);
  assert.ok(!/embed=1[^"]*">Tilapias/.test(html), "the credit link opens the full map");
  const plain = embedSnippet(VIEW, "", 99999, "not a doi");
  assert.match(plain, /height="1200"/);
  assert.match(plain, /basinmap\.org map on basinmap\.org/);
  assert.ok(!plain.includes("doi.org"));
});

test("view state keeps embed", () => {
  const v = parseView("?dataset=cichlidae&embed=1&v=1,2,3", "2026-12-11");
  assert.equal(v.embed, true);
  assert.match(encodeView(v), /embed=1/);
  assert.equal(parseView("?dataset=cichlidae", "2026-12-11").embed, undefined);
  assert.ok(!encodeView({ dataset: "x" }).includes("embed"));
});
