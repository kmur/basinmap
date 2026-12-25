// 2026-12-24: how much of a basin's fish life has been recorded (src/frontend/completeness.ts)
import { test } from "node:test";
import assert from "node:assert/strict";
import { completeness, completenessHtml, completenessMethod, completenessText, newPerHundred } from "../src/frontend/completeness.ts";

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);
const list = (once: number, twice: number, more: number, each = 20) => [...Array(once).fill(1), ...Array(twice).fill(2), ...Array(more).fill(each)];
const esc = (s: any) => String(s);

test("Chao1 and coverage, by hand", () => {
  const c = completeness(list(10, 5, 10))!; // 25 species, 220 records
  assert.deepEqual([c.species, c.records, c.once, c.twice], [25, 220, 10, 5]);
  near(c.likely, 25 + (219 / 220) * 10);
  near(c.coverage, 1 - (10 / 220) * (2190 / 2200));
  assert.ok(c.low > 25 && c.low < c.likely && c.likely < c.high);
  // Chao 1987 by hand: variance 5 (k/2 4 + k^2 8 + k^2/4 16)
  const k = 219 / 220, t = k * 10, v = 5 * (2 * k + 8 * k * k + 4 * k * k);
  near(c.high, 25 + t * Math.exp(1.96 * Math.sqrt(Math.log(1 + v / t ** 2))));
});

test("no species recorded twice, and none recorded once", () => {
  near(completeness(list(4, 0, 6))!.likely, 10 + (123 / 124) * 6);
  const all = completeness(list(0, 3, 10))!;
  assert.deepEqual([all.coverage, all.low, all.high], [1, 13, 13]);
  const one = completeness(list(1, 0, 10))!; // f1 (f1 - 1) = 0
  assert.equal(one.likely, 11);
  assert.ok([one.low, one.high, one.coverage].every(Number.isFinite));
});

test("nothing is estimated from very little", () => {
  assert.equal(completeness([]), null);
  assert.equal(completeness([200, 300]), null, "two species");
  assert.equal(completeness(list(20, 5, 0)), null, "30 records");
  assert.equal(completeness([NaN, 0, -3] as number[]), null);
  assert.match(completenessText(null), /^Too few records/);
  assert.equal(completenessMethod(null), "");
});

test("the words follow the coverage", () => {
  const potomac = completeness(list(18, 4, 116, 86))!; // about its numbers on 2026-12-24
  assert.match(completenessText(potomac), /^Well studied: the next 100 records would probably show nothing new\. Over many more records, an estimated 12 to 141 rare species could still turn up\.$/);
  assert.match(completenessText(completeness(list(24, 24, 87, 13))), /^Fairly well studied: 100 more records would likely add about 2 new species\./);
  assert.match(completenessText(completeness(list(13, 13, 24, 7))), /^Little studied: .* about 6 new species.*may only mean little searching\.$/);
  assert.equal(completenessText(completeness(list(0, 3, 10))), "Well studied: the next 100 records would probably show nothing new.");
  assert.equal(newPerHundred(potomac), "fewer than 1");
});

test("the method names its sources and limits", () => {
  const html = completenessHtml(completeness(list(10, 5, 20)), esc);
  assert.match(html, /Chao1 estimate at least 45 species, 95% interval \d+ to \d+ \(Chao/);
  assert.match(html, /<details>/);
  assert.doesNotMatch(completenessHtml(null, esc), /<details>/);
});
