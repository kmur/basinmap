import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parsePlaceCounts, placeUrl } from "../src/frontend/allplaces.ts";
import { browsePlaces } from "../src/frontend/countrymulti.ts";
import { placeItems, speciesItems } from "../src/frontend/globalsearch.ts";
import { effortNote, samplingEffort } from "../src/frontend/effort.ts";
import { countsOneMap, overEveryMap } from "../src/frontend/richness.ts";
import { encodeView, parseView } from "../src/frontend/viewstate.ts";

const DATA = new URL("../src/frontend/data/", import.meta.url);
const file = JSON.parse(readFileSync(new URL("place-counts.json", DATA), "utf8"));
const doc = parsePlaceCounts(file)!;
const nameOf = (c: string) => new Intl.DisplayNames(["en"], { type: "region" }).of(c) || c;

test("places over all fishes: every country, and states once a name is typed", () => {
  const world = browsePlaces(doc, "", "", nameOf);
  assert.ok(world.length > 200);
  assert.equal(world[0].name, "Brazil");
  assert.ok(world[0].species_count > 3000, "all fishes, not one group");
  assert.ok(browsePlaces(doc, "EU", "", nameOf).every((c) => c.continent === "EU"));
  const found = browsePlaces(doc, "", "california", nameOf);
  assert.ok(found.some((c) => c.code === "US-CA" && c.countryName === "United States" && c.continent === "NA"));
  assert.equal(parsePlaceCounts({ schema: "other" }), null);
  assert.equal(placeUrl(["MX", "US-CA"]), "/place?in=MX,US-CA");
});

test("the counts were made from the maps the site has (run data-pipeline/place_counts.mts after new maps)", () => {
  const maps = JSON.parse(readFileSync(new URL("basin-maps.json", DATA), "utf8")).maps;
  assert.deepEqual(new Map(file.maps), new Map(maps.filter((m: string[]) => m[0] !== "siluriformes-base").map((m: string[]) => [m[0], m[1]])));
});

test("over all fishes the search names maps instead of saying this map", () => {
  const rows = [{ label: "Gambusia holbrooki", kind: "species", maps: [{ id: "default", title: "Killifish" }, { id: "invasive-watch", title: "Watch list" }] }];
  const link = () => "/?x";
  assert.equal(speciesItems(rows, "default", link, 5)[0].detail, "species · this map; also on Watch list");
  const every = speciesItems(rows, "default", link, 5, true)[0];
  assert.equal(every.detail, "species · on Killifish, Watch list");
  assert.deepEqual(every.act, { type: "taxon", label: "Gambusia holbrooki" });
  const mexico = [{ code: "MX", name: "Mexico", species_count: 643 }];
  assert.deepEqual(placeItems(mexico, 4, (c) => placeUrl([c]))[0], { group: "places", label: "Mexico", detail: "643 species of fish", act: { type: "url", url: "/place?in=MX" } });
  assert.match(placeItems(mexico, 4)[0].detail, /on this map$/);
});

test("one group's thin sampling is told apart from the river's", () => {
  const thin = samplingEffort({ species: [{ count: 2 }], temporal_histogram: { "2019": 1, "2020": 1 } });
  assert.match(effortNote(thin, 2026, true), /^This group has few records here/);
  assert.match(effortNote(thin, 2026), /^Sampled in very few years/);
});

test("rainfall over all fishes stays over all fishes in a link", () => {
  assert.ok(countsOneMap("species_count") && !countsOneMap("env_precip_mm") && !countsOneMap("none") && !countsOneMap("all_fishes"));
  assert.ok(overEveryMap("all_fishes"));
  const link = encodeView({ metric: "env_precip_mm", hide: ["records", "approved"], together: true });
  assert.match(link, /all=1/);
  assert.equal(parseView(`?${link.replace(/^\?/, "")}`).together, true);
  assert.equal(parseView("?m=env_precip_mm&hide=records").together, undefined);
});
