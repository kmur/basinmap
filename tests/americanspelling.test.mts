// 2026-12-28 (owner): the site speaks American English. Finds British spellings in the words visitors read: string literals of
// the front end and the Worker, the pages' HTML, and our own descriptions. Comments and code names may keep theirs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import ts from "typescript";

const BRITISH = new RegExp("(?<![\\w-])(?:\\w*colour(?:s|ed|ful|ing|ings)?|(?:kilo|centi|milli)?metres?|litres?|tonnes?|licen[c]e[sd]?|grey(?:er|ish)?|centres?|centred|catalogue[sd]?"
  + "|(?:neighb|fav|behavi|harb|arm|rum)our\\w*|programmes?|defence|(?:mis)?(?:modell|labell|travell)(?:ed|ing|er|ers)|(?:mis)?spelt|judgement|ageing|towards"
  + "|(?:digit|general|recogn|natural|organ|summar|normal|fertil|colon)is(?:e|es|ed|ing|ation|ations)|analys(?:e|ed|ing))(?![\\w-])", "gi");
// A name, an address, a value in code, or a word that people search by.
const KEPT = [/https?:\/\/[^\s"'<>)]+/g, /Catalogue(?=(?:<\/a>)? of |’s own)/g, /\b(?:id|class|for|href|name|value|data-[\w-]+)="[^"]*(?:"|$)/g, /\bdata-[\w-]+/g,
  /tool=digitise/g, /<code>colour<\/code>/g, /Flathead grey mullet/g, /multicolour/g, /Catalog of Fishes catalogue/g, /watercolour watercolor/g, /armoured catfish\|armored catfish/g, /Airbus Defence and Space/g];
const british = (s: string) => KEPT.reduce((t, re) => t.replace(re, " "), s).match(BRITISH) || [];
const front = new URL("../src/frontend/", import.meta.url), worker = new URL("../src/worker/", import.meta.url);
const CODE = new Set(["digitise", "naturalised", "grey", "licences"]); // whole strings that are values, not words on the page

test("no British spelling in the words of the site", () => {
  const found: string[] = [];
  for (const dir of [front, worker]) for (const file of readdirSync(dir)) {
    const text = /\.(ts|html)$/.test(file) ? readFileSync(new URL(file, dir), "utf8") : "";
    if (file.endsWith(".html")) found.push(...british(text.replace(/<!--[\s\S]*?-->/g, "")).map((w) => `${file}: ${w}`));
    if (!file.endsWith(".ts")) continue;
    const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
    const visit = (n: ts.Node): void => {
      const words = ts.isStringLiteralLike(n) || n.kind === ts.SyntaxKind.TemplateHead || n.kind === ts.SyntaxKind.TemplateMiddle || n.kind === ts.SyntaxKind.TemplateTail
        ? (n as ts.LiteralLikeNode).text : "";
      if (words && !CODE.has(words) && !words.startsWith("./")) found.push(...british(words).map((w) => `${file}:${source.getLineAndCharacterOfPosition(n.getStart()).line + 1}: ${w}`));
      ts.forEachChild(n, visit);
    };
    visit(source);
  }
  const about = JSON.parse(readFileSync(new URL("data/descriptions.json", front), "utf8"));
  for (const e of about.entries) found.push(...british(e.text).map((w) => `${e.id}: ${w}`));
  assert.deepEqual(found, []);
});

test("the check itself sees what it should, and leaves names alone", () => {
  assert.deepEqual(british("Colour the neighbours, 5 metres away"), ["Colour", "neighbours", "metres"]);
  assert.deepEqual(british('Color it. <a href="/?tool=digitise">Catalogue</a> of Life, Flathead grey mullet'), []);
});
