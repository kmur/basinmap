// 2026-12-24: time limits that count only on screen (src/frontend/visibletime.ts), and the guide that states them.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MAP_READY_LIMIT_MS, MAX_STEP_MS, START_LIMIT_MS, STYLE_LIMIT_MS, VIEW_DRAWN_LIMIT_MS, startVisibleClock } from "../src/frontend/visibletime.ts";

/** A page whose animation frames the test runs by hand. */
function page() {
  let time = 0;
  let next: (() => void) | null = null;
  return {
    frame: (fn: () => void) => { next = fn; },
    now: () => time,
    wait: (ms: number) => { time += ms; },
    paint: () => { const fn = next; next = null; fn?.(); },
    waiting: () => next !== null,
  };
}

test("time without animation frames does not count", () => {
  const p = page();
  const clock = startVisibleClock(p.frame, p.now);
  p.wait(45000);
  assert.equal(clock.elapsed(), 0, "never seen");
  p.paint();
  assert.equal(clock.elapsed(), 0, "the first frame only starts it");
  for (let i = 0; i < 60; i++) { p.wait(16); p.paint(); }
  assert.equal(clock.elapsed(), 960);
  p.wait(30000); // scrolled away, and back
  p.paint();
  assert.equal(clock.elapsed(), 960 + MAX_STEP_MS, "a pause counts one step at most");
});

test("slow frames count in full, and a stopped clock asks for no more", () => {
  const p = page();
  const clock = startVisibleClock(p.frame, p.now);
  p.paint();
  for (let i = 0; i < 10; i++) { p.wait(400); p.paint(); }
  assert.equal(clock.elapsed(), 4000);
  clock.stop();
  p.wait(16);
  p.paint();
  assert.equal(clock.elapsed(), 4000);
  assert.equal(p.waiting(), false);
});

test("the embed guide states the limits the code has", () => {
  const guide = readFileSync(new URL("../src/frontend/embed.html", import.meta.url), "utf8");
  const s = (ms: number) => `${ms / 1000} seconds`;
  assert.ok(guide.includes(`with what there is, ${s(VIEW_DRAWN_LIMIT_MS)} after the start`));
  assert.ok(guide.includes(`and at ${s(START_LIMIT_MS)} in any case`));
  assert.ok(guide.includes(`no picture after ${s(START_LIMIT_MS)}`));
  assert.ok(guide.includes(`during the first ${s(MAP_READY_LIMIT_MS)} on screen after`));
  assert.ok(VIEW_DRAWN_LIMIT_MS < STYLE_LIMIT_MS && STYLE_LIMIT_MS < START_LIMIT_MS);
});
