// 2026-12-14: original descriptions from the Catalogue of Life (species_refs.json)
import test from "node:test";
import assert from "node:assert/strict";
import { publishedInFor, publishedInHtml, publishedInLinkLabel, publishedInText, publishedInUrl } from "../src/frontend/speciesrefs.ts";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

test("best link: BHL page, then DOI, then the reference link; only http(s)", () => {
  assert.equal(publishedInUrl({ pageLink: "https://www.biodiversitylibrary.org/page/1", doi: "10.1/x" }), "https://www.biodiversitylibrary.org/page/1");
  assert.equal(publishedInUrl({ doi: "https://doi.org/10.1111/jfb.1" }), "https://doi.org/10.1111/jfb.1");
  assert.equal(publishedInUrl({ doi: "doi:10.1111/jfb.1" }), "https://doi.org/10.1111/jfb.1");
  assert.equal(publishedInUrl({ doi: "not a doi", link: "https://example.org/a" }), "https://example.org/a");
  assert.equal(publishedInUrl({ pageLink: "javascript:alert(1)" }), "");
  assert.equal(publishedInUrl(null), "");
  assert.equal(publishedInLinkLabel("https://www.biodiversitylibrary.org/page/1"), "Read it in the Biodiversity Heritage Library");
  assert.equal(publishedInLinkLabel("https://doi.org/10.1/x"), "DOI");
});

test("citation text with the page", () => {
  assert.equal(publishedInText({ citation: "Cuvier & Valenciennes (1846). Histoire naturelle des poissons 18.", page: "151" }),
    "Cuvier & Valenciennes (1846). Histoire naturelle des poissons 18: p. 151.");
  assert.equal(publishedInText({ citation: "Smith (1900), p. 12", page: "12" }), "Smith (1900), p. 12");
  assert.equal(publishedInText({ year: "1900" }), "Published 1900");
  assert.equal(publishedInText({}), "");
});

test("panel html is escaped and empty without data", () => {
  const html = publishedInHtml({ citation: "A <b>title</b>", pageLink: "https://www.biodiversitylibrary.org/page/2" }, esc);
  assert.match(html, /Original description:/);
  assert.match(html, /A &lt;b&gt;title&lt;\/b&gt;/);
  assert.match(html, /href="https:\/\/www.biodiversitylibrary.org\/page\/2"/);
  assert.equal(publishedInHtml({}, esc), "");
  assert.equal(publishedInHtml(null, esc), "");
});

test("lookup by key", () => {
  const doc = { species: { D559C: { citation: "x" } } };
  assert.deepEqual(publishedInFor(doc, "D559C"), { citation: "x" });
  assert.equal(publishedInFor(doc, "nope"), null);
  assert.equal(publishedInFor(null, "D559C"), null);
});
