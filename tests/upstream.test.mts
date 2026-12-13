import { test } from "node:test";
import assert from "node:assert/strict";
import { distanceText, upstreamCalloutHtml, upstreamNotHere, upstreamSummary } from "../src/frontend/upstream.ts";
import { addNetwork, traceUp } from "../src/frontend/network.ts";

const esc = (s: any) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// A river: 1000000005 (headwater) -> 1000000004 -> 1000000003 -> 1000000002 (here) -> 1000000001 (outlet);
// a tributary 1000000009 -> 1000000002; a separate river 2000000001.
const net = addNetwork(null, { basins: [
  ["1000000001", "0", "1000000001", 900, 0, 0, 0, 0],
  ["1000000002", "1000000001", "1000000001", 800, 40, 0, 0, 0],
  ["1000000003", "1000000002", "1000000001", 500, 95, 0, 0, 0],
  ["1000000004", "1000000003", "1000000001", 300, 150, 0, 0, 0],
  ["1000000005", "1000000004", "1000000001", 100, 230, 0, 0, 0],
  ["1000000009", "1000000002", "1000000001", 200, 70, 0, 0, 0],
  ["2000000001", "0", "2000000001", 50, 0, 0, 0, 0],
] });
const here = "1000000002";
const species = {
  CARP: [["1000000004", 1990, 30, 25], ["1000000005", 1985, 5, 0]],
  SNAKE: [["1000000009", 2015, 3, 0]],
  HERE: [["1000000002", 2001, 4, 0], ["1000000005", 1999, 2, 0]],
  DOWN: [["1000000001", 2010, 9, 9]],
  OTHER: [["2000000001", 2010, 9, 0]],
};
const dist = (id: string) => { const b = net.byId.get(id); return b ? b.distMain : null; };

test("species upstream, not here, nearest first, with hops and river km", () => {
  const hits = upstreamNotHere(traceUp(net, here), species, here, dist);
  assert.deepEqual(hits.map((h) => [h.key, h.hops, h.nearest, h.km, h.basins, h.records, h.introducedRecords]), [
    ["SNAKE", 1, "1000000009", 30, 1, 3, 0],
    ["CARP", 2, "1000000004", 110, 2, 35, 25],
  ]);
  assert.deepEqual(hits[1].ids, ["1000000004", "1000000005"]);
  assert.equal(distanceText(hits[0]), "the next basin upstream (about 30 km by river)");
  assert.equal(upstreamSummary(hits[1], "Cyprinus carpio"), "Cyprinus carpio: recorded in 2 basins upstream, nearest 2 basins upstream (about 110 km by river)");
  assert.equal(upstreamNotHere(traceUp(net, "1000000005"), species, "1000000005").length, 0, "a headwater has nothing upstream");
  assert.deepEqual(upstreamNotHere(new Map(), null as any, here), []);
});

test("the callout lists near species, counts far ones, stays neutral", () => {
  const hits = upstreamNotHere(traceUp(net, here), species, here, dist);
  const names: any = { CARP: "Cyprinus carpio", SNAKE: "Channa <argus>" };
  const html = upstreamCalloutHtml(hits, (k) => names[k], esc, 8, 1);
  assert.match(html, /1 watch-list species recorded upstream, not yet here/);
  assert.match(html, /data-upsp="SNAKE"/);
  assert.doesNotMatch(html, /data-upsp="CARP"/);
  assert.match(html, /1 more only farther upstream \(more than 1 basins away\)/);
  assert.match(html, /Channa &lt;argus&gt;/);
  assert.doesNotMatch(html, /invasive/i);
  const all = upstreamCalloutHtml(hits, (k) => names[k], esc);
  assert.match(all, /stated introduced upstream/);
  assert.match(upstreamCalloutHtml([], (k) => k, esc), /No watch-list species are recorded upstream/);
  assert.match(upstreamCalloutHtml(hits, (k) => names[k], esc, 8, 0), /No watch-list species within 0 basins upstream/);
});

test("connected: species recorded up- or downstream, not here, listed once at the nearer side (2026-12-13)", async () => {
  const U = await import("../src/frontend/upstream.ts");
  const up = new Map([["H", 0], ["U1", 1], ["U2", 2]]);
  const down = U.downstreamDepth(["H", "D1", "D2", "D3"]);
  assert.equal(down.get("D2"), 2);
  const species = { up: [["U2", 2000, 3, 0]], down: [["D1", 2000, 4, 0]], both: [["U2", 1, 1, 0], ["D1", 1, 2, 0], ["D3", 1, 1, 0]], here: [["H", 1, 1, 0], ["U1", 1, 1, 0]] };
  const dist: any = { H: 100, U1: 120, U2: 150, D1: 80, D2: 50, D3: 10 };
  const hits = U.connectedNotHere(up, down, species, "H", (id: string) => dist[id] ?? null);
  const by = Object.fromEntries(hits.map((h: any) => [h.key, h]));
  assert.ok(!by.here, "recorded here: not listed");
  assert.equal(by.up.dir, "up"); assert.equal(by.up.hops, 2); assert.equal(by.up.km, 50);
  assert.equal(by.down.dir, "down"); assert.equal(by.down.km, 20);
  assert.equal(by.both.dir, "down"); assert.equal(by.both.both, true);
  assert.match(U.nearText(by.both), /^the next basin downstream \(about 20 km by river\); also upstream$/);
  assert.match(U.connectedCalloutHtml(hits, (k: string) => k, (x: any) => String(x)), /3 species recorded up- or downstream, not yet here/);
});
