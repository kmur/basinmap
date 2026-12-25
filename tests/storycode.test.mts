import { test } from "node:test";
import assert from "node:assert/strict";
import * as S from "../src/frontend/storycode.ts";
import { choicesOf } from "../src/frontend/storyphoto.ts";
import * as T from "../src/frontend/storytemplates.ts";
import { prompt, readDrafts } from "../src/frontend/storymaker.ts";

const DAY = "2026-12-25";
const story = () => S.cleanStory({ title: "Fish of the Ōkavango 🐟", author: "Ana", intro: "Hello.\n\nTwo parts", sources: "Smith 2020 https://doi.org/10.1/x.", steps: [
  { heading: "One", text: "First\nline", view: "?dataset=cichlidae&taxon=genus:Tilapia&m=month_precip&mo=2&v=22,-19,6", size: [900, 600], basin: [22.1, -19.2], layers: ["rivers", "nonsense"], off: ["ABC", "<b>"], photo: { record: "https://www.gbif.org/occurrence/123", n: 1 } },
  { heading: "Two", text: "", view: "dataset=cichlidae&taxon=genus:Tilapia&v=23,-20,7.5" }] }, DAY)!;

test("a story comes back from its link as it was", async () => {
  const s = story();
  const code = await S.encodeStory(s);
  assert.match(code, /^1[\w-]+$/);
  assert.deepEqual(await S.decodeStory(`#s=${code}`, DAY), s);
  assert.deepEqual(s.steps[0].layers, ["rivers"]);
  assert.deepEqual(s.steps[0].off, ["ABC"]);
  assert.equal(s.steps[0].photo!.record, "123");
  assert.ok(S.storyLink("https://basinmap.org/", code).startsWith("https://basinmap.org/story#s=1"));
});

test("a browser that cannot pack still makes a link that every browser reads", async () => {
  const g = globalThis as any, had = g.CompressionStream;
  g.CompressionStream = undefined;
  try {
    const code = await S.encodeStory(story());
    assert.equal(code[0], "0");
    assert.deepEqual(await S.decodeStory(code, DAY), story());
  } finally { g.CompressionStream = had; }
});

test("a cut, foreign or oversized link is refused", async () => {
  const code = await S.encodeStory(story());
  assert.equal(await S.decodeStory(code.slice(0, code.length / 2), DAY), null);
  assert.equal(await S.decodeStory("#s=1notastory!!", DAY), null);
  assert.equal(await S.decodeStory("", DAY), null);
  assert.equal(await S.decodeStory(`0${Buffer.from('{"v":1}').toString("base64url")}`, DAY), null);
  // a small link that unpacks into something huge
  const big = new Blob([JSON.stringify({ v: 1, t: "a".repeat(5_000_000), s: [] })]).stream().pipeThrough(new CompressionStream("deflate-raw"));
  const bomb = `1${Buffer.from(await new Response(big).arrayBuffer()).toString("base64url")}`;
  assert.ok(bomb.length < 60_000);
  assert.equal(await S.decodeStory(bomb, DAY), null);
});

test("what a link says is cut to size, and is text", () => {
  const s = S.cleanStory({ title: "x".repeat(500), steps: Array.from({ length: 50 }, () => ({ heading: "a\u202eb\nc", text: "<img src=x onerror=alert(1)>", view: "v=1,2,3" })) }, DAY)!;
  assert.equal(s.title.length, S.MAX_TITLE);
  assert.equal(s.steps.length, S.MAX_STEPS);
  assert.equal(s.steps[0].heading, "a b c");
  assert.equal(S.paragraphs(s.steps[0].text), "<p>&lt;img src=x onerror=alert(1)&gt;</p>");
  assert.equal(S.cleanStory({ title: "x" }, DAY), null);
});

test("sources: web addresses become links that show themselves; nothing else does", () => {
  assert.equal(S.sourcesHtml("See https://a.org/b?c=1&d=2.\njavascript:alert(1)\n<b>"),
    '<ul><li>See <a href="https://a.org/b?c=1&amp;d=2" target="_blank" rel="noopener noreferrer nofollow ugc">https://a.org/b?c=1&amp;d=2</a>.</li><li>javascript:alert(1)</li><li>&lt;b&gt;</li></ul>');
  assert.equal(S.sourcesHtml(" \n"), "");
});

test("a view keeps the site's own settings only, and always names its colouring", () => {
  assert.equal(S.cleanView("v=10,5,4&embed=1&caption=Hi&report=basin&evil=1", DAY), "dataset=default&m=none&v=10,5,4");
  assert.equal(S.cleanView("dataset=cichlidae", DAY), "", "no place");
  assert.equal(S.cleanView(7, DAY), "");
  assert.match(S.frameUrl("m=none&v=1,2,3"), /^\/\?m=none&v=1,2,3&embed=1&/);
});

test("steps share a map unless the fish or the map changes", () => {
  const a = "dataset=default&taxon=genus:Nothobranchius&m=none&v=1,2,3";
  assert.ok(S.sameMap(a, "dataset=default&taxon=genus:Nothobranchius&m=month_precip&mo=4&bg=satellite&y=1900-1950&v=9,9,9"));
  assert.ok(!S.sameMap(a, a.replace("Nothobranchius", "Aphyosemion")));
  assert.ok(!S.sameMap(a, `${a}&ov=cichlidae`));
  assert.ok(!S.sameMap(`${a}&bg=gibs&cmp=1`, `${a}&bg=gibs&cmp=1&d2=2020-01-01`));
});

test("a smaller map moves out so that the scene still fits", () => {
  assert.equal(S.zoomShift([1000, 600], [500, 300]), -1);
  assert.equal(S.zoomShift([1000, 600], [8000, 8000]), 1);
  assert.equal(S.zoomShift(undefined, [500, 300]), 0);
  assert.equal(S.zoomShift([1000, 600], [0, 0]), 0);
  assert.equal(S.shiftZoom("m=none&v=1,2,5,10,30", -1.25), "m=none&v=1,2,3.75,10,30");
  assert.equal(S.shiftZoom("v=1,2,0.5", -2), "v=1,2,0");
});

test("GBIF records by address or number", () => {
  for (const t of ["123", "https://www.gbif.org/occurrence/123", "gbif.org/occurrence/123?x=1", "https://api.gbif.org/v1/occurrence/123"]) assert.equal(S.recordOf(t), "123", t);
  for (const t of ["", "https://evil.org/occurrence/123", "https://www.gbif.org/species/123", "x123"]) assert.equal(S.recordOf(t), "", t);
});

test("what a story still needs before it is shared", () => {
  assert.equal(S.missing(S.emptyStory()).length, 2);
  assert.deepEqual(S.missing(story()), []);
  assert.deepEqual(S.missing({ ...story(), steps: [{ heading: "", text: "", view: "" }] }), ["Add at least one step."]);
  const [a] = story().steps, blank = { heading: "", text: " ", view: "" };
  assert.deepEqual(S.missing({ ...story(), steps: [a, blank, { ...blank, heading: "Words" }, { ...a, heading: "", text: "" }] }), ["Step 3 has no map yet.", "Step 4 has no words yet."]);
});

test("templates: whole, short, and their buttons change an open map only", () => {
  const at = "dataset=default&taxon=genus:Nothobranchius&m=season_dry&th=40&mo=3&y=1900-1950&v=1,2,3";
  assert.equal(new Set(T.TEMPLATES.map((t) => t.id)).size, T.TEMPLATES.length);
  for (const t of T.TEMPLATES) {
    const steps = T.templateSteps(t);
    assert.ok(steps.length >= 3 && steps.length <= 6);
    steps.forEach((s, i) => {
      assert.ok(S.isBlank(s));
      assert.equal(T.guideOf(s.guide)!.name, t.steps[i].name);
      const set = t.steps[i].set;
      if (!set) return;
      const v = S.cleanView(T.withSettings(at, set.view, 2026), DAY);
      assert.ok(S.sameMap(at, v), t.id);
      assert.ok(v.includes(`m=${set.view.m}`) && !v.includes("th=40") && v.includes("v=1,2,3"), v);
    });
  }
  assert.equal(T.withSettings(at, { m: "none", y: "2000-NOW" }, 2026), "dataset=default&taxon=genus:Nothobranchius&v=1,2,3&m=none&y=2000-2026");
  assert.ok(!T.withSettings(at, { m: "none", y: "" }, 2026).includes("y="));
  for (const k of ["fish.9", "nope.0", "constructor.0", 3, null]) assert.equal(T.guideOf(k), null);
});

test("a template's guide stays in the draft and never reaches the link", async () => {
  const steps = T.templateSteps(T.TEMPLATES[0]);
  const got = readDrafts(JSON.stringify([{ id: "a", updated: 1, story: { ...story(), steps: [...steps, { ...steps[0], guide: "<b>" }] } }]), DAY)[0].story;
  assert.equal(got.steps[1].guide, "fish.1");
  assert.equal(got.steps[4].guide, undefined);
  const back = await S.decodeStory(await S.encodeStory(got), DAY);
  assert.ok(back!.steps.every((s) => !("guide" in s)));
});

test("the example is a whole story within the limits", () => {
  const e = S.cleanStory(S.EXAMPLE, DAY)!;
  assert.deepEqual(S.missing(e), []);
  e.steps.forEach((s, i) => { assert.equal(s.text, S.EXAMPLE.steps[i].text); assert.ok(s.view.includes("Lucania")); });
});

test("a story file is read back; another file is not", () => {
  assert.deepEqual(S.readStoryFile(S.storyFile(story()), DAY), story());
  assert.equal(S.readStoryFile("{}", DAY), null);
  assert.equal(S.readStoryFile("nope", DAY), null);
  assert.equal(S.fileName("Fish: of/the Nile!"), "fish-ofthe-nile.basinmap-story.json");
});

test("drafts: broken ones are left out, pictures are only small JPEGs", () => {
  const good = `data:image/jpeg;base64,${"A".repeat(200)}`;
  const s: any = story();
  s.steps[0].thumb = good;
  s.steps[1].thumb = "x');background:url(https://evil.org";
  const got = readDrafts(JSON.stringify([{ id: "a", updated: 5, story: s }, { id: 3 }, null]), DAY);
  assert.equal(got.length, 1);
  assert.equal(got[0].story.steps[0].thumb, good);
  assert.equal(got[0].story.steps[1].thumb, undefined);
  assert.deepEqual(readDrafts("{", DAY), []);
  assert.ok(prompt(0) && prompt(19));
});

test("whether the map still shows a step", () => {
  const a = "dataset=default&taxon=species:Lucania goodei&m=none&v=-83.5,29.2,5.6";
  assert.ok(S.sameScene(a, "dataset=default&taxon=species:Lucania%20goodei&lvl=06&v=-83.51,29.2,5.62"));
  for (const b of [a.replace("5.6", "6"), a.replace("-83.5", "-84.5"), a.replace("goodei", "parva"), a.replace("m=none", "m=all_fishes"), `${a}&y=1900-1950`]) assert.ok(!S.sameScene(a, b), b);
  assert.ok(!S.sameScene(`${a}&lvl=06`, `${a}&lvl=08`));
});

test("photos: the fish of a view, and one showable photo of each record with its place in the record", () => {
  assert.equal(S.fishOf("taxon=species:Lucania goodei&v=1,2,3"), "Lucania goodei");
  assert.equal(S.fishOf("v=1,2,3"), "");
  const pic = (license: string, x: string) => ({ type: "StillImage", identifier: `https://x.org/${x}.jpg`, license, creator: "Ana" });
  const by = "http://creativecommons.org/licenses/by/4.0/";
  const got = choicesOf({ results: [{ key: 1, media: [pic("all rights reserved", "a"), pic(by, "b"), pic(by, "c")] }, { key: 2, media: [pic("all rights reserved", "d")] }, { key: 3 }] });
  assert.deepEqual(got.map((c) => [c.photo.occurrenceKey, c.n, c.photo.identifier]), [["1", 1, "https://x.org/b.jpg"]]);
  assert.deepEqual(choicesOf(null), []);
});
