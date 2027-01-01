// 2027-01-01: the description of sending an observation collects nothing and keeps our map and GBIF apart.
import { test } from "node:test";
import assert from "node:assert/strict";
import { previewHtml } from "../src/frontend/contribpreview.ts";

test("it has nothing to fill in and nothing that sends", () => {
  assert.doesNotMatch(previewHtml({}), /<(input|form|button|textarea|select|a|img|script)\b/);
});

test("it names every part of a submission", () => {
  const t = previewHtml({ max_upload_bytes: 15 * 1048576, max_media_per_observation: 10, supported_licenses: ["CC-BY 4.0", "CC0 1.0"] });
  for (const w of ["Species", "Date", "Place", "How exact the place is", "up to 10 photos of 15 mb", "License", "CC-BY 4.0 or CC0 1.0", "reviews it", "0.1 degree", "ORCID", "credited"]) assert.ok(t.toLowerCase().includes(w.toLowerCase()), w);
});

test("GBIF is a later step, whether or not the dataset is registered", () => {
  for (const on of [true, false]) assert.match(previewHtml({ gbif_publishing: on }), /does not put it on GBIF/);
  assert.match(previewHtml({ gbif_publishing: false }), /not registered with GBIF yet/);
  assert.doesNotMatch(previewHtml({ gbif_publishing: true }), /not registered/);
});
