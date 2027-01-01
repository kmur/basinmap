// 2027-01-01: a list from a paper stays with its own group of animals, and its steps say what a person still has to do.
import { test } from "node:test";
import assert from "node:assert/strict";
import { contextSays, oneMap, stepsHtml } from "../src/frontend/papersteps.ts";
import { mapGroups } from "../src/frontend/checklist.ts";

const f = (key: string, maps: string[], status = "accepted"): any => ({ written: key, name: key, qualifier: "", count: 1, contexts: [], status, keys: [key], accepted: [key], suggestion: "", flags: {}, maps: maps.map((id) => ({ id, title: id.toUpperCase(), records: 5, basins: 1 })) });
const none = { found: 3, toCheck: 0, basin: "", ticked: 0, cite: false, saved: false };

test("a list that one map covers opens that map; a mixed one opens none", () => {
  const one = (l: any[]) => oneMap(l, mapGroups(l))?.id ?? null;
  assert.equal(one([f("A", ["crayfish", "invasive-watch"]), f("B", ["crayfish"])]), "crayfish");
  assert.equal(one([f("A", ["crayfish"]), f("B", ["unionida"])]), null);
  assert.equal(one([f("A", ["crayfish"]), f("B", [], "unmapped")]), "crayfish", "a name on no map stands in the way of none");
  assert.equal(one([f("A", ["crayfish"]), f("B", ["unionida"], "several")]), null, "a name still to settle may belong to another map");
  assert.equal(one([f("A", ["invasive-watch"])]), null);
  assert.equal(one([]), null);
});

test("nothing is done before a person has ticked and cited", () => {
  const done = (h: string) => (h.match(/is-done/g) || []).length;
  assert.equal(done(stepsHtml({ ...none, found: 0 })), 0);
  assert.equal(done(stepsHtml(none)), 2);
  assert.match(stepsHtml(none), /aria-current="step"><strong>River basin/);
  assert.match(stepsHtml({ ...none, basin: "Lower Ohio" }), /aria-current="step"><strong>Checked by you/);
  assert.match(stepsHtml({ ...none, basin: "Lower Ohio", ticked: 2 }), /aria-current="step"><strong>Source/);
  assert.match(stepsHtml({ ...none, toCheck: 2 }), /2 for you to settle/);
  assert.equal(done(stepsHtml({ ...none, basin: "x", ticked: 1, cite: true, saved: true })), 6);
});

test("the text says which map stands behind the window", () => {
  const maps = [{ id: "crayfish", title: "Crayfish" }, { id: "unionida", title: "Mussels" }, { id: "invasive-watch", title: "Watch" }];
  assert.match(contextSays(maps, "Killifish"), /A mixed list: its species are on 2 maps\. .*which shows Killifish\.$/);
  assert.match(contextSays(maps.slice(0, 1), ""), /^The list is read against every map\.$/);
});
