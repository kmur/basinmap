// 2026-12-14: the Stories page and the stories in Featured views.
import { test } from "node:test";
import assert from "node:assert/strict";
import { FEATURED_STORIES, STORY_GROUPS, readerText, storyById, storyFullUrl, storyPlayUrl, storyReaderText } from "../src/frontend/storydata.ts";
import { storiesHtml } from "../src/frontend/stories.ts";

test("every story on the Stories page and in Featured views exists", () => {
  for (const g of STORY_GROUPS) for (const s of g.stories) assert.ok(storyById(s.id), s.id);
  for (const id of FEATURED_STORIES) assert.ok(storyById(id), id);
  assert.equal(new Set(STORY_GROUPS.flatMap((g) => g.stories.map((s) => s.id))).size, STORY_GROUPS.flatMap((g) => g.stories).length);
});

test("a story plays as an embed with its tour; the full map has no embed settings", () => {
  const v = "/?dataset=default&taxon=species:A%20b&controls=layers&v=1,2,3&caption=X&tb=1,2&tt=Here";
  assert.equal(storyPlayUrl(v), v + "&embed=1&demo=story");
  assert.equal(storyPlayUrl("/?dataset=cichlidae&demo=genus:Apistogramma"), "/?dataset=cichlidae&embed=1&demo=story");
  assert.equal(storyFullUrl(v), "/?dataset=default&taxon=species:A%20b&v=1,2,3");
});

test("the Stories page lists the four questions and links each story to its embed code", () => {
  const html = storiesHtml();
  for (const q of ["Where does it live?", "Where did it come from?", "What is at risk?", "Where should we look?"]) assert.ok(html.includes(q));
  assert.match(html, /href="\/embed\.html#ex-cons-pupfish"/);
  assert.ok(!/<script/i.test(html));
});

test("every story plays in the same wide frame (no tall frame on the Stories page)", () => {
  assert.ok(!/story-frame tall/.test(storiesHtml()));
});

test("Read the story has the story only: no link parameters or embed instructions (2026-12-14)", () => {
  for (const g of STORY_GROUPS) for (const st of g.stories) {
    const t = storyReaderText(st.id);
    assert.ok(t.length > 80, st.id);
    assert.ok(!/[a-z]=|\[basinmap|%20|WordPress|embed/i.test(t), `${st.id}: ${t}`);
  }
  assert.equal(readerText("Fish live here (m=env). Change v= to move it. In WordPress: [basinmap]. Warm all year."), "Fish live here. Warm all year.");
  const read = [...storiesHtml().matchAll(/<summary>Read the story<\/summary><p>([^<]*)<\/p>/g)].map((m) => m[1]);
  assert.equal(read.length, STORY_GROUPS.flatMap((g) => g.stories).length);
  for (const r of read) assert.ok(!/[a-z]=/.test(r), r);
});

test("a story's preview is its own picture, else its map's (2026-12-14)", async () => {
  const { previewFor } = await import("../src/frontend/stories.ts");
  const p = { base: "https://d", maps: { cichlidae: { updated: "T1" } }, stories: { "cons-pupfish": { updated: "T2" } } };
  assert.equal(previewFor(p, "cons-pupfish", "/?dataset=default"), "https://d/releases/previews/stories/cons-pupfish.png?v=T2");
  assert.equal(previewFor(p, "other", "/?dataset=cichlidae&embed=1"), "https://d/releases/previews/cichlidae.png?v=T1");
  assert.equal(previewFor(p, "other", "/?dataset=siluriformes"), "");
});

test("a story picture fills the frame; a map's wider link picture is shown whole (2026-12-14)", async () => {
  const { previewFits } = await import("../src/frontend/stories.ts");
  assert.equal(previewFits("https://d/releases/previews/stories/cons-risk.png?v=1"), "cover");
  assert.equal(previewFits("https://d/releases/previews/cichlidae.png?v=1"), "contain");
});

test("the downstream snakehead story keeps the basins its trace is drawn on (2026-12-14)", () => {
  assert.match(storyById("cons-risk")!.view, /[?&]lvl=06(&|$)/);
});
