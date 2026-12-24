import { test } from "node:test";
import assert from "node:assert/strict";
import { addNetwork } from "../src/frontend/network.ts";
import { csvCell, damPopupHtml, damsOnTheWay, damsSummary, downstreamAtRisk, riskColor, riskCsv, riskLayer, riskSummary, RISK_COLORS, RISK_RECORDED, RISK_SOURCE } from "../src/frontend/risk.ts";
import { encodeView, parseView } from "../src/frontend/viewstate.ts";

// a(1) -> b(2) -> c(3) -> d(4, outlet); e(5) -> c ; f(6) separate outlet
const net = addNetwork(null, { basins: [
  ["1000001", "1000002", "1000004", 10, 0, 0, 1, 1], ["1000002", "1000003", "1000004", 20, 0, 0, 2, 1],
  ["1000003", "1000004", "1000004", 40, 0, 0, 3, 1], ["1000004", "0", "1000004", 90, 0, 0, 4, 1],
  ["1000005", "1000003", "1000004", 5, 0, 0, 3, 2], ["1000006", "0", "1000006", 5, 0, 0, 9, 9],
] });

test("downstream from introduced basins, nearest first, recorded ones apart", () => {
  const res = downstreamAtRisk(net, new Set(["1000001", "1000003", "1000005"]), ["1000001", "1000005"]);
  assert.deepEqual(res.atRisk.map((r) => [r.id, r.steps, r.from]), [["1000002", 1, "1000001"], ["1000004", 2, "1000005"]]);
  assert.deepEqual(res.recordedDownstream, ["1000003"]);
  assert.equal(res.outlets, 1, "both reach the same outlet");
  assert.deepEqual(res.sources, ["1000001", "1000005"]);
});

test("a source further down stops the walk; unknown sources ignored", () => {
  const res = downstreamAtRisk(net, new Set(["1000001", "1000003"]), ["1000001", "1000003", "9999999"]);
  assert.deepEqual(res.atRisk.map((r) => r.id), ["1000002", "1000004"]);
  assert.deepEqual(res.sources, ["1000001", "1000003"]);
});

test("layer colours, summary and CSV", () => {
  const res = downstreamAtRisk(net, new Set(["1000001", "1000003"]), ["1000001"]);
  const layer = riskLayer(res);
  assert.deepEqual(layer.ids, ["1000001", "1000003", "1000002", "1000004"]);
  assert.deepEqual(layer.color.slice(2, 6), ["1000001", RISK_SOURCE, "1000003", RISK_RECORDED]);
  assert.equal(riskColor(1), RISK_COLORS[0]);
  assert.equal(riskColor(40), RISK_COLORS[5]);
  assert.equal(riskSummary(res, "intro"), "From 1 source basin (the basins with records stated as introduced): 2 basins downstream have no record yet; 1 downstream already have records.");
  assert.match(riskSummary({ sources: [], atRisk: [], recordedDownstream: [], outlets: 0 }, "intro"), /Try starting from every basin/);
  const csv = riskCsv(res, net, "Gambusia, sp.");
  assert.equal(csv.split("\n")[1], '"Gambusia, sp.",1000002,1,1000001,20,2,1,"downstream, not yet recorded"');
  assert.equal(csvCell('a"b'), '"a""b"');
  assert.equal(riskLayer({ sources: [], atRisk: [], recordedDownstream: [], outlets: 0 }).color, "rgba(0,0,0,0)");
});

test("dams on the way: the source's own and the last basin's do not stand before a basin", () => {
  const res = downstreamAtRisk(net, new Set(["1000001"]), ["1000001"]);
  const dams = { "1000001": [["Own", 1, 1]], "1000002": [["Upper", 2, 1.2], ["", 2, 1.1]], "1000004": [["Last", 4, 1]], "1000006": [["Elsewhere", 9, 9]] };
  const d = damsOnTheWay(net, res, dams);
  assert.deepEqual([...d.before], [["1000002", 0], ["1000003", 2], ["1000004", 2]]);
  assert.deepEqual(d.dams.map((x) => [x.name, x.steps, x.beyond]), [["Upper", 1, 2], ["", 1, 2], ["Last", 3, 0]]);
  assert.equal(damsSummary(res, d), "3 dams stand on these rivers. 2 of the 3 basins without a record lie beyond at least one.");
  assert.match(damsSummary(res, damsOnTheWay(net, res, {})), /^No dam/);
  const csv = riskCsv(res, net, "x", d).split("\n");
  assert.match(csv[0], /status,dams_on_the_way$/);
  assert.match(csv[2], /,2$/);
  assert.match(csv[4], /source,$/);
});

test("dams on the way: the route with the fewest counts", () => {
  const res = downstreamAtRisk(net, new Set(["1000001", "1000005"]), ["1000001", "1000005"]);
  const d = damsOnTheWay(net, res, { "1000002": [["Upper", 2, 1]] });
  assert.equal(d.before.get("1000003"), 0, "from basin 5 no dam is passed");
  assert.equal(d.behind, 0);
  assert.match(damsSummary(res, d), /None stands before/);
});

test("risk travels in links", () => {
  assert.match(encodeView({ risk: "intro" }), /rk=intro/);
  assert.equal(parseView("?rk=all").risk, "all");
  assert.equal(parseView("?rk=maybe").risk, undefined);
});

test("a dam's dot says what it is", () => {
  const d = { name: "Glen Canyon", lon: 0, lat: 0, basin: "7", steps: 2, beyond: 1 };
  assert.match(damPopupHtml(d, "Colorado", String), /Glen Canyon.*Colorado[^]*2 basins downstream[^]*1 basin further down the river has no record/);
  assert.match(damPopupHtml({ ...d, name: "", beyond: 0 }, "Colorado", String), /without a name/);
});
