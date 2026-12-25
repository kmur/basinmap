import { test } from "node:test";
import assert from "node:assert/strict";
import { FEATURED, availableFeatured, currentFeatured, featuredQuery } from "../src/frontend/featured.ts";
import { parseView } from "../src/frontend/viewstate.ts";

test("every featured view is a valid saved view", () => {
  const ids = new Set();
  for (const f of FEATURED) {
    assert.ok(!ids.has(f.id), `duplicate ${f.id}`);
    ids.add(f.id);
    assert.ok(f.title.length <= 60 && f.caption.length <= 140, f.id);
    const v = parseView(featuredQuery(f), "2026-12-11");
    assert.equal(v.dataset, f.dataset, f.id);
    if (f.taxon) assert.deepEqual(v.taxon, f.taxon, f.id);
    if (f.metric) assert.equal(v.metric, f.metric, f.id);
    if (f.hide) assert.deepEqual(v.hide, f.hide, f.id);
    if (f.place) assert.deepEqual(v.place, f.place, f.id);
    if (f.overlays) assert.deepEqual(v.overlays, f.overlays, f.id);
    assert.ok(v.camera, f.id);
    assert.equal(v.camera?.zoom, f.camera[2]);
  }
  assert.ok(FEATURED.length >= 6);
});

test("query", () => {
  const f = FEATURED.find((x) => x.id === "snakehead-us")!;
  assert.equal(featuredQuery(f), "dataset=invasive-watch&taxon=species:Channa%20argus&v=-77.2,38.9,6.2");
});

test("only views whose dataset is offered", () => {
  const some = availableFeatured(["default", "cichlidae"]);
  assert.ok(some.length > 0);
  assert.ok(some.every((f) => f.dataset === "default" || f.dataset === "cichlidae"));
  assert.ok(availableFeatured([]).every((f) => f.dataset === "default"));
  assert.deepEqual(availableFeatured(["nothing-here"]), []);
});

test("which featured view the address opens", () => {
  const list = FEATURED;
  const f = list.find((x) => x.id === "rainbowfish-richness")!;
  assert.equal(currentFeatured(`?${featuredQuery(f)}`, list), "rainbowfish-richness");
  assert.equal(currentFeatured("?dataset=cichlidae&taxon=genus:Maylandia&v=1,2,3", list), "malawi-mbuna", "camera may differ");
  assert.equal(currentFeatured("?dataset=cichlidae&taxon=genus:Tilapia", list), "");
  assert.equal(currentFeatured("", list), "");
});

test("place and overlay views (2026-12-12)", () => {
  const fl = FEATURED.find((x) => x.id === "florida-cichlids")!;
  assert.equal(featuredQuery(fl), "dataset=default&pl=US-FL&ov=cichlidae&v=-81.6,27.6,6.2");
  assert.ok(!availableFeatured(["default"]).some((f) => f.id === "florida-cichlids"), "needs the cichlid map too");
  assert.ok(availableFeatured(["default", "cichlidae"]).some((f) => f.id === "florida-cichlids"));
  assert.equal(currentFeatured("?dataset=default&pl=US-TX&v=1,2,3", FEATURED), "texas-killifish");
  assert.equal(currentFeatured("?pl=US-FL&ov=cichlidae", FEATURED), "florida-cichlids");
});

test("several groups, a month, springs and maps on top (2026-12-24)", () => {
  const of = (id: string) => FEATURED.find((x) => x.id === id)!;
  assert.equal(featuredQuery(of("rio-negro-community")).split("&v=")[0], "dataset=characiformes&ov=cichlidae,siluriformes");
  const annuals = parseView(featuredQuery(of("west-african-annuals")), "2026-12-24");
  assert.deepEqual([annuals.moreTaxa!.length, annuals.month, annuals.metric], [2, 7, "month_precip"]);
  assert.equal(parseView(featuredQuery(of("florida-springs")), "2026-12-24").springs, true);
  for (const f of FEATURED) assert.equal(currentFeatured(`?${featuredQuery(f)}`, FEATURED), f.id);
  assert.equal(currentFeatured("?dataset=characiformes", FEATURED), "", "the plain map is not the view");
});
