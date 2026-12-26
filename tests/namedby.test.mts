import test from "node:test";
import assert from "node:assert/strict";
import { namedByHtml, whoNamed } from "../src/frontend/namedby.ts";

test("only by the species' key, and in the order of the authors", () => {
  const doc = { people: [["Ralf Britz", "/ichthyologists?who=britz", "K1 K22"], ["Sven O. Kullander", "/ichthyologists?who=kullander", "K22 K3"]] as [string, string, string][] };
  assert.deepEqual(whoNamed(doc, "K22", "Kullander & Britz, 2002").map((p) => p.name), ["Sven O. Kullander", "Ralf Britz"]);
  assert.deepEqual(whoNamed(doc, "K2", "Britz, 2002"), []);
  assert.equal(namedByHtml([], String), "");
});
