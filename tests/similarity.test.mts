// 2026-12-24: how alike two basins' fishes are (src/frontend/similarity.ts)
import { test } from "node:test";
import assert from "node:assert/strict";
import { faunaHtml, faunaRows, readingOf, samplingCaution, similarity, similarityNote, type Fauna } from "../src/frontend/similarity.ts";

const fauna = (name: string, wild: string, records = 100, more: [string, string][] = []): Fauna => ({ name, records, unread: 0, downloads: ["10.15468/dl.x", `10.15468/dl.${name}`],
  species: [...[...wild].map((n) => ({ name: n, standing: "wild", iucn: n === "a" ? "EN" : "LC", count: 1 })),
    ...more.map(([n, standing]) => ({ name: n, standing, iucn: "VU", count: 1 }))] });
const esc = (s: any) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");

test("the scores, by hand", () => {
  const s = similarity(fauna("A", "abcd"), fauna("B", "cdefgh"), "wild"); // 2 shared, 2 and 4 alone
  assert.deepEqual([s.both.length, s.onlyA.length, s.onlyB.length], [2, 2, 4]);
  assert.equal(s.jaccard, 2 / 8);
  assert.equal(s.sorensen, 4 / 10);
  assert.equal(s.simpson, 2 / 4);
  assert.ok(Math.abs(s.replaced! + s.poorer! - (1 - s.sorensen!)) < 1e-12, "Baselga's two parts add up to the Sørensen dissimilarity");
});

test("a poorer list inside a richer one is not replacement; two different lists of one length are", () => {
  const inside = similarity(fauna("A", "ab"), fauna("B", "abcdef"), "wild");
  assert.equal(inside.replaced, 0);
  assert.match(readingOf(inside, fauna("A", "ab"), fauna("B", "abcdef"), "wild"), /that A has fewer recorded species/);
  const other = similarity(fauna("A", "abc"), fauna("B", "cde"), "wild");
  assert.equal(other.poorer, 0);
  assert.match(readingOf(other, fauna("A", "abc"), fauna("B", "cde"), "wild"), /^1 of 5 native species are recorded in both \(20%\)\. Most of the difference is replacement/);
});

test("nothing shared, all shared, nothing at all", () => {
  const say = (a: Fauna, b: Fauna) => readingOf(similarity(a, b, "wild"), a, b, "wild");
  assert.match(say(fauna("A", "ab"), fauna("B", "cd")), /share none/);
  assert.match(say(fauna("A", "ab"), fauna("B", "ab")), /the same/);
  assert.match(say(fauna("A", "ab"), fauna("B", "")), /No native species recorded in B/);
  assert.equal(similarity(fauna("A", ""), fauna("B", ""), "wild").jaccard, null);
});

test("stocked fishes count only when asked for, doubtful and sea fishes never", () => {
  const a = fauna("A", "ab", 100, [["carp", "introduced"], ["shark", "sea"], ["stray", "doubtful"]]);
  const b = fauna("B", "bc", 100, [["carp", "maybe"], ["shark", "sea"], ["stray", "doubtful"]]);
  assert.equal(similarity(a, b, "wild").both.length, 1);
  assert.deepEqual(similarity(a, b, "all").both.map((s) => s.name), ["b", "carp"]);
  const rows = Object.fromEntries(faunaRows(a, b).map((r) => [r.key, r]));
  assert.equal(rows.species.a, "3");
  assert.equal(rows.introduced.b, "1");
  assert.equal(rows.threatened.a, "1", "wild species only");
  assert.equal(rows.shared.diff, "2 shared");
  assert.equal(rows.jaccard.diff, "0.33 / 0.50 / 0.50");
});

test("unequal records are said", () => {
  assert.equal(samplingCaution(fauna("A", "a", 100), fauna("B", "a", 250)), "");
  assert.match(samplingCaution(fauna("A", "a", 100), fauna("B", "a", 1200)), /^B has about 12 times as many records as A,/);
  assert.match(samplingCaution(fauna("A", "", 0), fauna("B", "a", 50)), /there are none for A/);
  assert.match(samplingCaution({ ...fauna("A", "a"), unread: 1 }, fauna("B", "a")), /^Some maps could not be read/);
});

test("the section escapes names and the note names its source", () => {
  const html = faunaHtml(fauna("<b>", "ab"), fauna("B", "bc"), "wild", esc);
  assert.ok(!html.includes("<b>"));
  assert.match(html, /aria-pressed="true">Native species/);
  assert.match(similarityNote(fauna("A", "ab"), fauna("B", "bc")), /Baselga 2010/);
  assert.match(similarityNote(fauna("A", "ab"), fauna("B", "bc")), /counted: doi:10\.15468\/dl\.x, doi:10\.15468\/dl\.A, doi:10\.15468\/dl\.B\.$/);
});
