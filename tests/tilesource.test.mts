import { test } from "node:test";
import assert from "node:assert/strict";
import { addTileSources, sideBySideSource } from "../src/frontend/tilesource.ts";

test("tiles asked for together do not queue; the header and a lone tile use the browser's cache", async () => {
  const calls: any[] = [];
  class Fake {
    url: string; chromeWindowsNoCache = false;
    constructor(url: string) { this.url = url; }
    getBytes(offset: number) { return new Promise((done, fail) => calls.push({ offset, direct: this.chromeWindowsNoCache, done, fail })); }
  }
  const s = sideBySideSource(Fake, "https://x.example/a.pmtiles");
  assert.equal(s.getKey(), "https://x.example/a.pmtiles");
  const all = [s.getBytes(0, 9), s.getBytes(100, 9), s.getBytes(200, 9)];
  assert.deepEqual(calls.map((c) => c.direct), [false, true, true]);
  calls[0].fail(new Error("stopped")); calls[1].done("b"); calls[2].done("c");
  await assert.rejects(all[0]);
  assert.deepEqual(await Promise.all(all.slice(1)), ["b", "c"]);
  void s.getBytes(300, 9); // nothing before it: the cache again, also after a request that failed
  assert.equal(calls[3].direct, false);
});

test("each archive is added once, and an older library is left alone", () => {
  const added: any[] = [];
  const lib = { FetchSource: class {}, PMTiles: class { source: any; constructor(s: any) { this.source = s; } } };
  const sources = { a: { url: "pmtiles://https://x/1" }, b: { url: "pmtiles://https://x/1" }, c: { tiles: [] }, d: { url: "pmtiles://https://x/2" } };
  addTileSources({ add: (p: any) => added.push(p.source.getKey()) }, lib, sources);
  assert.deepEqual(added, ["https://x/1", "https://x/2"]);
  assert.doesNotThrow(() => addTileSources({}, {}, sources));
});
