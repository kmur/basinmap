import { test } from "node:test";
import assert from "node:assert/strict";
import { addNetwork, bucketOf, outletText, riverSystem, traceBounds, traceDown, traceExpression, traceSummary, traceUp } from "../src/frontend/network.ts";
import { encodeView, parseView } from "../src/frontend/viewstate.ts";

// 1000001 -> 1000002 -> 1000003 (outlet, 500 km2 upstream); 1000004 -> 1000002; 2000005 inland sink with 2000006 into it.
const rows = [
  ["1000001", "1000002", "1000003", 50, 120.5, 0, 10, 1],
  ["1000002", "1000003", "1000003", 300, 60, 0, 11, 1],
  ["1000003", "0", "1000003", 500, 0, 0, 12, 0],
  ["1000004", "1000002", "1000003", 40, 90, 0, 11, 2],
  ["2000005", "0", "2000005", 80, 0, 3, 30, 20],
  ["2000006", "2000005", "2000005", 20, 15, 2, 31, 21],
  ["bad", "x"],
];

test("network tables and traces", () => {
  const net = addNetwork(null, { basins: rows });
  assert.equal(net.byId.size, 6);
  assert.deepEqual(traceDown(net, "1000001"), ["1000001", "1000002", "1000003"]);
  assert.deepEqual([...traceUp(net, "1000002").entries()], [["1000002", 0], ["1000001", 1], ["1000004", 1]]);
  assert.deepEqual(riverSystem(net, "1000004").sort(), ["1000001", "1000002", "1000003", "1000004"]);
  assert.equal(outletText(net, traceDown(net, "2000006")), "an inland sink (no outflow to the sea)");
  assert.equal(outletText(net, traceDown(net, "1000001")), "the sea");
  const loop = addNetwork(null, { basins: [["1000010", "1000011", "1"], ["1000011", "1000010", "1"]] });
  assert.equal(traceDown(loop, "1000010").length, 2);
  // a second file extends the same network
  addNetwork(net, { basins: [["3000007", "0", "3000007", 1, 0, 1, 0, 0]] });
  assert.equal(net.byId.size, 7);
});

test("summaries, colours and bounds", () => {
  const net = addNetwork(null, { basins: rows });
  assert.equal(traceSummary(net, "down", traceDown(net, "1000001"), "1000001"), "2 basins downstream to the sea, about 121 km along the river network.");
  assert.equal(traceSummary(net, "down", ["1000003"], "1000003"), "This basin is the outlet: its water goes straight to the sea.");
  assert.match(traceSummary(net, "up", [...traceUp(net, "1000002").keys()], "1000002"), /^2 basins drain into this one; upstream area 300 km²/);
  assert.match(traceSummary(net, "system", riverSystem(net, "1000001"), "1000001"), /4 basins at this level and drains 500 km² to the sea/);
  const up = traceUp(net, "1000002");
  const expr = traceExpression("up", [...up.keys()], up, "1000002");
  assert.equal(expr[0], "match");
  assert.equal(expr[3], "#111827", "the start basin is dark");
  assert.equal(traceExpression("down", [], null, "x"), "rgba(0,0,0,0)");
  assert.deepEqual(traceBounds(net, ["1000001", "1000003"]), [9.7, -0.3, 12.3, 1.3]);
});

test("level 8 bucket and link round trip", () => {
  assert.equal(bucketOf("7080884610", 512), 7080884610 % 512);
  assert.equal(bucketOf("", 512), 0);
  const q = encodeView({ trace: { kind: "up", level: "08", id: "7080884610", main: "7080020240" } });
  assert.match(q, /tr=up:08:7080884610:7080020240/);
  assert.deepEqual(parseView("?" + q.split("?").pop()).trace, { kind: "up", level: "08", id: "7080884610", main: "7080020240" });
  assert.equal(parseView("?tr=sideways:06:7060000001").trace, undefined);
});
