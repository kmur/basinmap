import { test } from "node:test";
import assert from "node:assert/strict";
import { hostFitBounds } from "../src/frontend/embed-overlay.ts";

test("a host fit takes in the taxon's records as well as the host's points", () => {
  const florida = [[-82.4, 28.5], [-81.6, 29.1], [-80.9, 26.2]];
  assert.deepEqual(hostFitBounds(florida, null), [[-82.4, 26.2], [-80.9, 29.1]]);
  // records reach Texas and California: the view widens to them
  assert.deepEqual(hostFitBounds(florida, [-118.2, 25.1, -80.1, 34.0]), [[-118.2, 25.1], [-80.1, 34.0]]);
});

test("bad record boxes are ignored and a single point gets a small box", () => {
  assert.deepEqual(hostFitBounds([[10, 20]], [5, 5, 1, 1]), [[9.5, 19.5], [10.5, 20.5]]);
  assert.deepEqual(hostFitBounds([[10, 20]], [NaN, 0, 1, 1]), [[9.5, 19.5], [10.5, 20.5]]);
  assert.equal(hostFitBounds([], [0, 0, 1, 1]), null);
});

test("host longitudes are unwrapped around the first point", () => {
  assert.deepEqual(hostFitBounds([[179, 0], [-179, 1]], null), [[179, 0], [181, 1]]);
});
