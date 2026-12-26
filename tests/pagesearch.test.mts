import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeAlias } from "../src/frontend/explore.ts";
import { offeredMaps, pageResults } from "../src/frontend/pagesearch.ts";

const entry = (kind: string, label: string) => ({ kind, label, detail: "", speciesKeys: [1], norm: normalizeAlias(label) });
const datasets = [
  { id: "default", title: "Killifish (Cyprinodontiformes): worldwide", theme: "Fishes", description: "Killifishes worldwide." },
  { id: "invasive-watch", title: "Invasive freshwater fishes: watch list", theme: "Invasive species", description: "Carp, tilapias and snakeheads." },
];
const groups = [
  { id: "invasive-watch", title: "Invasive freshwater fishes: watch list", entries: [entry("species", "Channa argus"), entry("genus", "Channa")] },
  { id: "gouramis", title: "Gouramis and snakeheads", entries: [entry("species", "Channa argus")] },
];

test("stories page: stories first and scroll in place; species open their map; maps open", () => {
  const killi = pageResults("killifish", datasets, null, true, "https://basinmap.org");
  assert.equal(killi[0].group, "stories");
  assert.equal(killi[0].act.type, "story");
  assert.ok(killi[0].act.id.length > 0);
  const map = killi.find((i) => i.group === "maps")!;
  assert.deepEqual(map.act, { type: "url", url: "/" });
  const ch = pageResults("Channa argus", datasets, groups, true, "https://basinmap.org");
  const sp = ch.find((i) => i.group === "species")!;
  assert.equal(sp.detail, "species · on Invasive freshwater fishes: watch list, Gouramis and snakeheads");
  assert.equal(sp.act.type, "url");
  assert.match(sp.act.url, /^https:\/\/basinmap\.org\/\?dataset=invasive-watch&taxon=species%3AChanna\+argus$/);
  const inv = pageResults("snakeheads", datasets, null, false, "https://basinmap.org").find((i) => i.group === "maps")!;
  assert.deepEqual(inv.act, { type: "url", url: "/?dataset=invasive-watch" });
});

test("embed page: stories link to the Stories page; short queries give nothing", () => {
  const r = pageResults("killifish", datasets, null, false, "https://basinmap.org");
  assert.match(r[0].act.url, /^\/stories\.html#/);
  assert.deepEqual(pageResults("k", datasets, groups, true, "https://basinmap.org"), []);
  // two letters: stories and maps, no species search yet
  assert.ok(pageResults("ch", datasets, groups, true, "https://basinmap.org").every((i) => i.group !== "species"));
});

test("the test copy of the catfish map is not offered, for a number or a name", () => {
  const datasets = offeredMaps({ datasets: [{ id: "siluriformes-base", title: "Catfishes (shared base test)" }, { id: "siluriformes", title: "Catfishes (Siluriformes)" }] });
  assert.deepEqual(datasets.map((d) => d.id), ["siluriformes"]);
  assert.deepEqual(offeredMaps(null), []);
});
