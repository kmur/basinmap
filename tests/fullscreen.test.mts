// 2026-12-14: full screen on phones and in embeds (src/frontend/fullscreen.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
import { HOST_ANSWER_MS, fullscreenPlan } from "../src/frontend/fullscreen.ts";

const env = { canNative: true, embed: false, framed: false, narrow: false, hostAnswered: false };

test("a browser that can: the whole page in an embed or on a phone, the map alone on the full site's desktop", () => {
  assert.equal(fullscreenPlan({ ...env, embed: true, framed: true }), "native-page", "the story's caption and buttons stay");
  assert.equal(fullscreenPlan({ ...env, narrow: true }), "native-page");
  assert.equal(fullscreenPlan(env), "native-map", "desktop full site as before");
});

test("a browser that cannot (iPhone): ask the holding page, else a new tab; the full site stretches the map", () => {
  const no = { ...env, canNative: false };
  assert.equal(fullscreenPlan({ ...no, embed: true, framed: true }), "ask-host");
  assert.equal(fullscreenPlan({ ...no, embed: true }), "new-tab");
  assert.equal(fullscreenPlan({ ...no, narrow: true }), "stretch");
  assert.ok(HOST_ANSWER_MS >= 200 && HOST_ANSWER_MS <= 1000);
});
