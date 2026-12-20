// 2026-12-19: /api/resolve (src/worker/resolve.ts)
import { test } from "node:test";
import assert from "node:assert/strict";
import { nameTries, normalizeName, resolveName, resolveResponse } from "../src/worker/resolve.ts";
import { resetPreviewCache } from "../src/worker/linkpreview.ts";

const NAMES = { schema: "basinmap-species-names/1", names: {
  "lucania goodei": ["LUC1"], "chriopeops goodei": ["LUC1"],
  "cyprinodon nevadensis": ["NEV1"], "aphyosemion batesii": ["BAT1"], "aphyosemion kunzi": ["BAT1"],
  "split name": ["A1", "A2"],
} };
const MAPS = { maps: [{ id: "default", title: "Killifish" }, { id: "old", title: "Retired" }],
  species: { LUC1: ["Lucania goodei", [[0, 1234, 40], [1, 5, 1]], { family: "Fundulidae" }], NEV1: ["Cyprinodon nevadensis", [[0, 900, 12]]],
    BAT1: ["Aphyosemion batesii", [[0, 50, 3]]], A1: ["Split one", [[0, 1, 1]]], A2: ["Split two", [[0, 2, 1]]] } };
const O = "https://basinmap.org";

test("written names are tidied before lookup", () => {
  assert.equal(normalizeName("  Aphyosémion   BATESII "), "aphyosemion batesii");
  assert.deepEqual(nameTries("Lucania goodei Jordan, 1880").map((t) => [t.norm, t.rule]),
    [["lucania goodei jordan 1880", "exact"], ["lucania goodei", "without author"]]);
  assert.deepEqual(nameTries("Cyprinodon nevadensis amargosae").map((t) => t.rule), ["exact", "species level"]);
  assert.deepEqual(nameTries("Aphyosemion (Chromaphyosemion) cf. batesii?").map((t) => t.norm), ["aphyosemion batesii"]);
  assert.deepEqual(nameTries("Rivulus"), []);
});

test("a name resolves to its species, maps and links", () => {
  const r = resolveName("Chriopeops goodei", NAMES, MAPS, ["default"], O);
  assert.equal(r.status, "found");
  assert.equal(r.match, "exact");
  const m = r.matches[0];
  assert.equal(m.key, "LUC1");
  assert.equal(m.accepted_name, "Lucania goodei");
  assert.equal(m.matched_as, "synonym");
  assert.equal(m.family, "Fundulidae");
  assert.deepEqual(m.maps, [{ id: "default", title: "Killifish", records: 1234 }]); // retired maps left out
  assert.equal(m.map_url, "https://basinmap.org/?dataset=default&taxon=species%3ALucania%20goodei");
  assert.equal(m.embed_url, `${m.map_url}&embed=1`);
  const sub = resolveName("Cyprinodon nevadensis amargosae", NAMES, MAPS, ["default"], O);
  assert.equal(sub.match, "species level");
  assert.equal(sub.matches[0].matched_as, "accepted name");
  assert.equal(resolveName("Split name", NAMES, MAPS, [], O).status, "several");
  assert.equal(resolveName("Nothing here", NAMES, MAPS, [], O).status, "not_found");
  assert.equal(resolveName("Lucania goodei", null, MAPS, [], O).status, "unavailable");
});

test("GET /api/resolve answers any site", async () => {
  resetPreviewCache();
  const files: Record<string, unknown> = { "releases/species-names.json": NAMES, "releases/species-maps.json": MAPS,
    "releases/datasets.json": { datasets: [{ id: "default" }] } };
  const env = { PUBLIC_BUCKET: { get: async (k: string) => (k in files ? { text: async () => JSON.stringify(files[k]) } : null) } };
  const r = await resolveResponse(new URL("https://basinmap.org/api/resolve?name=Aphyosemion%20kunzi"), env);
  assert.equal(r.status, 200);
  assert.equal(r.headers.get("access-control-allow-origin"), "*");
  const body: any = await r.json();
  assert.equal(body.matches[0].accepted_name, "Aphyosemion batesii");
  assert.equal((await resolveResponse(new URL("https://basinmap.org/api/resolve"), env)).status, 400);
  resetPreviewCache();
});
