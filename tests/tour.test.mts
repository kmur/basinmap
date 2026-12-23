import { test } from "node:test";
import assert from "node:assert/strict";
import { TOUR_STEPS, activeSteps, placePopover, shouldOfferTour } from "../src/frontend/tour.ts";

const VIEW = { width: 1400, height: 900 };
const POP = { width: 320, height: 180 };

test("steps: unique, short, each with a target", () => {
  const ids = new Set(TOUR_STEPS.map((s) => s.id));
  assert.equal(ids.size, TOUR_STEPS.length);
  for (const s of TOUR_STEPS) {
    assert.ok(s.target && s.title && s.text, s.id);
    assert.ok(s.text.length <= 220, `${s.id}: ${s.text.length} characters`);
  }
  assert.ok(TOUR_STEPS.length >= 8);
});

test("only steps whose part of the page is visible", () => {
  const shown = new Set([".map-viewport", "#btn-share-view"]);
  assert.deepEqual(activeSteps(TOUR_STEPS, (sel: string) => shown.has(sel)).map((s) => s.id), ["map", "share"]);
  assert.deepEqual(activeSteps(TOUR_STEPS, () => false), []);
});

test("popover placement", () => {
  // A sidebar control: room on the right.
  let p = placePopover({ left: 20, top: 300, width: 240, height: 40 }, POP, VIEW);
  assert.equal(p.side, "right");
  assert.equal(p.left, 20 + 240 + 12);
  assert.equal(p.top, 300 + 20 - 90);
  // Near the right edge: on the left.
  p = placePopover({ left: 1200, top: 300, width: 180, height: 40 }, POP, VIEW);
  assert.equal(p.side, "left");
  assert.equal(p.left, 1200 - 12 - 320);
  // Full width: below, kept on screen.
  p = placePopover({ left: 0, top: 10, width: 1400, height: 40 }, POP, VIEW);
  assert.equal(p.side, "below");
  assert.equal(p.top, 62);
  assert.ok(p.left >= 8 && p.left + 320 <= 1400 - 8);
  // Full width at the bottom: above.
  assert.equal(placePopover({ left: 0, top: 850, width: 1400, height: 40 }, POP, VIEW).side, "above");
  // Fills the screen: over it.
  assert.equal(placePopover({ left: 0, top: 0, width: 1400, height: 900 }, POP, VIEW).side, "over");
  // Top clamped: a target at the very top keeps the popover inside.
  p = placePopover({ left: 20, top: 0, width: 100, height: 10 }, POP, VIEW);
  assert.equal(p.top, 8);
  // Phone: a sheet at the bottom.
  p = placePopover({ left: 10, top: 100, width: 50, height: 20 }, POP, { width: 390, height: 800 });
  assert.equal(p.side, "sheet");
  assert.equal(p.top, 800 - 180 - 8);
  assert.equal(p.left, 35);
});

test("when to offer the tour", () => {
  assert.equal(shouldOfferTour("", false), true);
  assert.equal(shouldOfferTour("?dataset=cichlidae", false), true);
  assert.equal(shouldOfferTour("", true), false, "seen");
  assert.equal(shouldOfferTour("?embed=1", false), false);
  assert.equal(shouldOfferTour("?v=1,2,3", false), false, "a shared view");
  assert.equal(shouldOfferTour("?report=basin&basin=1", false), false);
  assert.equal(shouldOfferTour("?dataset=default&v=1,2,3", false, "?dataset=default&v=1,2,3"), true, "reloaded with the note open");
  assert.equal(shouldOfferTour("?dataset=default&v=4,5,6", false, "?dataset=default&v=1,2,3"), false, "somebody's link");
  assert.equal(shouldOfferTour("?v=1,2,3", true, "?v=1,2,3"), false, "closed");
});
