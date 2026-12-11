import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { CONFIDENCE_LEVELS, confidenceClause, confidenceExpression, confidenceOf } from "../src/frontend/confidence.ts";

const require = createRequire(import.meta.url);
const spec = require("@maplibre/maplibre-gl-style-spec");

function evalExpr(expr: any, props: any): any {
  const e = spec.expression.createExpression(expr);
  assert.equal(e.result, "success", JSON.stringify(e.value));
  return e.value.evaluate({ zoom: 10 }, { properties: props });
}

test("labels and reasons", () => {
  assert.deepEqual(confidenceOf({ year: 2019, coordinateUncertaintyInMeters: 30 }), { level: "high", reasons: [] });
  assert.deepEqual(confidenceOf({ year: 2019, coordinateUncertaintyInMeters: 3000 }), { level: "medium", reasons: ["location uncertain by 3 km"] });
  assert.equal(confidenceOf({ year: 2019, coordinateUncertaintyInMeters: 25000 }).level, "low");
  assert.equal(confidenceOf({ year: 2019, snap_m: 800 }).level, "medium");
  assert.deepEqual(confidenceOf({ year: 2019, snap_m: 7200, issues: "tf" }), { level: "low", reasons: ["moved 7.2 km into the nearest basin", "fuzzy name match"] });
  assert.deepEqual(confidenceOf({ year: 2019, issues: "cm,du" }), { level: "low", reasons: ["coordinates outside the stated country", "unlikely date"] });
  assert.deepEqual(confidenceOf({ year: 0 }), { level: "medium", reasons: ["undated"] });
  assert.deepEqual(confidenceOf({ year: 1912 }), { level: "medium", reasons: ["recorded in 1912 with no stated location uncertainty"] });
  assert.equal(confidenceOf({ year: 1912, coordinateUncertaintyInMeters: 500 }).level, "high");
  assert.equal(confidenceOf({ year: 1790, issues: "dp" }).level, "low");
  assert.equal(confidenceOf({}).level, "medium", "no year means undated");
});

test("the map expression gives the same level as the written rules", () => {
  const expr = confidenceExpression();
  const flags = ["", "cm", "tn", "th", "dp", "tf", "ui", "pi", "di", "du", "dm", "cm,tf", "tf,du", "xx"];
  let n = 0;
  for (const year of [0, 1790, 1912, 1949, 1950, 2020, "", "2015"]) {
    for (const unc of [0, "", 1, 1000, 1001, 9999, 10000, 10001, 50000, "250"]) {
      for (const snap of [0, "", 500, 501, 5000, 5001]) {
        for (const issues of flags) {
          const p: any = { year, coordinateUncertaintyInMeters: unc, snap_m: snap, issues };
          for (const k of Object.keys(p)) if (p[k] === "") delete p[k];
          assert.equal(evalExpr(expr, p), CONFIDENCE_LEVELS.indexOf(confidenceOf(p).level), JSON.stringify(p));
          n++;
        }
      }
    }
  }
  assert.ok(n > 5000);
});

test("filter clause", () => {
  assert.equal(confidenceClause(""), null);
  assert.equal(confidenceClause("low"), null);
  assert.equal(evalExpr(confidenceClause("high"), { year: 2020 }), true);
  assert.equal(evalExpr(confidenceClause("high"), { year: 2020, coordinateUncertaintyInMeters: 2000 }), false);
  assert.equal(evalExpr(confidenceClause("medium"), { year: 2020, coordinateUncertaintyInMeters: 2000 }), true);
  assert.equal(evalExpr(confidenceClause("medium"), { year: 2020, issues: "cm" }), false);
});
