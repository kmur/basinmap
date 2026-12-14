// 2026-12-14: maps built on the shared base (src/frontend/basemerge.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
import { HIDE_ALL, baseLevelParts, baseShardPath, excludeMapBasins, isBaseBasin, manifestBase } from "../src/frontend/basemerge.ts";

const base = {
  id: "hb-v1c-ha-v10-1", schema: "basinmap-base/1", manifest: "/base/hb-v1c-ha-v10-1/base_manifest.json", primary_level: 6,
  records_only: true,
  levels: {
    "06": { level: 6, primary: true, pmtiles: [{ path: "/base/hb-v1c-ha-v10-1/basins_l06-p01.pmtiles" }, { path: "/base/hb-v1c-ha-v10-1/basins_l06-p02.pmtiles" }],
      min_zoom: 0, max_zoom: 10, shards_template: "/base/hb-v1c-ha-v10-1/basins_l06/{hybas_id}.json", shard_grouping: "basin" },
    "08": { level: 8, primary: false, pmtiles: [{ path: "/base/hb-v1c-ha-v10-1/basins_l08.pmtiles" }],
      min_zoom: 5, max_zoom: 9, shards_template: "/base/hb-v1c-ha-v10-1/basins_l08/{parent_hybas_id}.json", shard_grouping: "parent_level_06" },
  },
};
const thin: any = { current_version: "v1", layers: { base } };
const old: any = { current_version: "v1", layers: {} };

test("a manifest names its base; old manifests have none", () => {
  assert.equal(manifestBase(thin)!.id, "hb-v1c-ha-v10-1");
  assert.equal(manifestBase(old), null);
  assert.equal(manifestBase(null), null);
  assert.equal(baseLevelParts(manifestBase(thin)!, "06").length, 2);
  assert.deepEqual(baseLevelParts(manifestBase(thin)!, "03"), []);
});

test("the base leaves out the map's own basins, by a lookup", () => {
  assert.equal(excludeMapBasins([]), null);
  assert.equal(excludeMapBasins(undefined), null);
  const f = excludeMapBasins(["7060000010", "7060000010", "1990600001"]);
  assert.deepEqual(f, ["match", ["to-string", ["get", "hybas_id"]], ["7060000010", "1990600001"], false, true]);
  assert.equal(HIDE_ALL[0], "==");
});

test("a basin without records is opened from the base's files", () => {
  assert.equal(isBaseBasin(thin, { occurrence_count: 0 }), true);
  assert.equal(isBaseBasin(thin, { occurrence_count: 12 }), false);
  assert.equal(isBaseBasin(old, { occurrence_count: 0 }), false, "maps without a base unchanged");
  assert.equal(baseShardPath(base, "basins_l08/7060000010.json"), "/base/hb-v1c-ha-v10-1/basins_l08/7060000010.json");
  assert.equal(baseShardPath(base, "/basins_l06/1990600001.json"), "/base/hb-v1c-ha-v10-1/basins_l06/1990600001.json");
});
