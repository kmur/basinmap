// 2026-12-14: the Stories page and the stories in Featured views.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CLOSE_STORIES, FEATURED_STORIES, STORY_GROUPS, fillStep, readerText, storyById, storyEmbedView, storyFullUrl, storyHeadline, storyIdFromPath, storyMailto, storyPlayUrl,
  storyReaderText, storyScript, storyShareUrl } from "../src/frontend/storydata.ts";
import { scrollToShow, storiesHtml } from "../src/frontend/stories.ts";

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

test("the Stories page is divided by kind of reader and links each story to its embed code", () => {
  const html = storiesHtml();
  for (const q of ["Getting started", "Conservationist", "Aquarium hobbyist", "Ichthyologist", "Historian", "Data nerd", "Cartographer"]) assert.ok(html.includes(`<h2>${q}</h2>`), q);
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
    // How do I…? tours explain the tools, sharing and embedding included; they still carry no link parameters
    const banned = (st as any).full ? /[a-z]=|\[basinmap|%20/i : /[a-z]=|\[basinmap|%20|WordPress|embed/i;
    assert.ok(!banned.test(t), `${st.id}: ${t}`);
  }
  assert.equal(readerText("Fish live here (m=env). Change v= to move it. In WordPress: [basinmap]. Warm all year."), "Fish live here. Warm all year.");
  const read = [...(storiesHtml() + storiesHtml("how")).matchAll(/<summary>Read the story<\/summary><p>([^<]*)<\/p>/g)].map((m) => m[1]);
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
  assert.equal(previewFits("https://d/releases/previews/cichlidae.png?v=1", true), "cover", "phones: no gray bands");
});

test("the downstream snakehead story keeps the basins its trace is drawn on (2026-12-14)", () => {
  assert.match(storyById("cons-risk")!.view, /[?&]lvl=06(&|$)/);
});

test("every story has its own script: places on the map, names in the story, words for the steps (2026-12-14)", () => {
  const ALLOWED: Record<string, string[]> = { gap: ["here", "records"], historic: ["records", "year"], threatened: ["name", "iucn"], downstream: ["steps"] };
  for (const g of STORY_GROUPS) for (const st of g.stories) {
    const script = storyScript(st.id);
    assert.ok(script.length >= 3 && script.length <= 8, `${st.id}: ${script.length} steps`);
    assert.ok(storyHeadline(st.id).length > 10, st.id);
    const ex = storyById(st.id)!;
    const view = decodeURIComponent(ex.view);
    script.forEach((sc, k) => {
      assert.ok(sc.say.length > 20 && sc.say.length < 330, `${st.id} step ${k + 1}`);
      if (sc.at) {
        const [lon, lat, z] = sc.at;
        assert.ok(lon >= -180 && lon <= 180 && lat >= -85 && lat <= 85 && z >= 1 && z <= 14, `${st.id} step ${k + 1}`);
      }
      const keys = [...sc.say.matchAll(/\{([a-z]+)\}/g)].map((m) => m[1]);
      if (sc.find) {
        for (const key of keys) assert.ok(ALLOWED[sc.find].includes(key), `${st.id}: {${key}} with find ${sc.find}`);
        assert.ok(sc.otherwise && !/\{/.test(sc.otherwise), `${st.id}: a find step says something when nothing is found`);
      } else assert.deepEqual(keys, [], `${st.id} step ${k + 1}`);
      // a name shown alone is one the story's link asks for, or a genus its text names
      for (const n of sc.only || []) assert.ok(view.includes(n) || ex.text.includes(n), `${st.id}: ${n}`);
    });
  }
});

test("a story plays its own script; filling the found values (2026-12-14)", () => {
  assert.match(storyPlayUrl("/?dataset=default&v=1,2,3", "cons-risk"), /&embed=1&demo=story&story=cons-risk$/);
  assert.match(storyPlayUrl("/?dataset=default", "bad id"), /&demo=story$/);
  assert.equal(fillStep("{steps} basins downstream", { steps: 4 }), "4 basins downstream");
  assert.equal(fillStep("{name}, listed as {iucn}", { name: "A b" }), "");
  assert.deepEqual(storyScript("no-such-story"), []);
  assert.match(storiesHtml(), /data-src="[^"]*&amp;story=club-species"/);
});

test("the Stories page can fill the window with a story when the map asks (2026-12-14)", async () => {
  const src = (await import("node:fs")).readFileSync(new URL("../src/frontend/stories.ts", import.meta.url), "utf8");
  assert.match(src, /basinmap:fullscreen"/);
  assert.match(src, /basinmap:fullscreen-state/);
  const html = (await import("node:fs")).readFileSync(new URL("../src/frontend/stories.html", import.meta.url), "utf8");
  assert.match(html, /\.story-frame\.expanded \{ position: fixed; inset: 0/);
});

test("sharing a story: its own address, an email, and embed code that plays its own tour (2026-12-14)", async () => {
  assert.equal(storyShareUrl("https://basinmap.org/", "cons-pupfish"), "https://basinmap.org/stories/cons-pupfish");
  assert.equal(storyIdFromPath("/stories/cons-pupfish"), "cons-pupfish");
  assert.equal(storyIdFromPath("/stories/cons-pupfish/"), "cons-pupfish");
  assert.equal(storyIdFromPath("/stories"), "");
  assert.equal(storyIdFromPath("/stories/../x"), "");
  assert.equal(storyEmbedView("/?dataset=default&demo=1&v=1,2,3", "club-species"), "/?dataset=default&v=1,2,3&demo=story&story=club-species");
  const mail = storyMailto("Three lakes", "Cichlids & more", "https://basinmap.org/stories/club-riftlakes");
  assert.match(mail, /^mailto:\?subject=Three%20lakes&body=/);
  assert.ok(decodeURIComponent(mail.split("body=")[1]).includes("https://basinmap.org/stories/club-riftlakes"));
  const { shareHtml } = await import("../src/frontend/stories.ts");
  const html = shareHtml("club-riftlakes", "https://basinmap.org");
  assert.match(html, /value="https:\/\/basinmap.org\/stories\/club-riftlakes"/);
  assert.match(html, /demo=story&amp;story=club-riftlakes/);
  assert.match(html, /\[basinmap view=/);
  assert.match(storiesHtml(), /class="linklike share-toggle"/);
});

test("a story is stopped when scrolled away, never because it went full screen (2026-12-14)", async () => {
  const { shouldStopOutOfView } = await import("../src/frontend/stories.ts");
  assert.equal(shouldStopOutOfView(10000, 0, false, true), true, "scrolled away");
  assert.equal(shouldStopOutOfView(10000, 0, true, true), false, "full screen");
  assert.equal(shouldStopOutOfView(10000, 8000, false, true), false, "just left full screen");
  assert.equal(shouldStopOutOfView(10000, 0, false, false), false, "back in view");
});

test("How do I…? tours: they play on the whole site and press only buttons that exist (2026-12-14)", async () => {
  const { readFileSync } = await import("node:fs");
  const { STORY_GROUPS, storyPlayUrl, storyIsFull, storyById } = await import("../src/frontend/storydata.ts");
  const html = readFileSync(new URL("../src/frontend/index.html", import.meta.url), "utf8");
  const app = readFileSync(new URL("../src/frontend/app.ts", import.meta.url), "utf8");
  const how = STORY_GROUPS.find((g) => g.id === "how")!;
  assert.equal(how.question, "How do I…?");
  for (const s of how.stories) {
    assert.ok(storyIsFull(s.id), s.id);
    const url = storyPlayUrl(storyById(s.id)!.view, s.id);
    assert.doesNotMatch(url, /embed=1/, `${s.id} plays on the whole site`);
    assert.match(url, new RegExp(`demo=story&story=${s.id}`));
    for (const sc of s.script || []) for (const a of sc.ui || []) {
      const sel = "click" in a ? a.click : "fill" in a ? a.fill : "select" in a ? a.select : "";
      if (!sel) continue;
      const id = /^#([\w-]+)$/.exec(sel);
      const data = /^\[data-trace="(\w+)"\]$/.exec(sel);
      assert.ok(id || data, `${s.id}: selector ${sel} is an id or a trace button`);
      if (id) assert.ok(new RegExp(`id="${id[1]}"`).test(html) || new RegExp(`id="${id[1]}"`).test(app), `${s.id}: #${id[1]} is on the page`);
      if (data) assert.match(app, new RegExp(`data-trace="${data[1]}"`), `${s.id}: trace ${data[1]} exists`);
    }
  }
  assert.ok(!storyIsFull("club-species"));
  assert.match(storyPlayUrl(storyById("club-species")!.view, "club-species"), /embed=1/);
});

test("a story's photo: credit and license from its GBIF record; a link when the license does not allow showing it", async () => {
  const { storyPhotoHtml } = await import("../src/frontend/stories.ts");
  const occ = { key: 6469796133, media: [{ type: "StillImage", identifier: "https://inaturalist-open-data.s3.amazonaws.com/photos/704028136/original.jpg",
    license: "http://creativecommons.org/licenses/by-nc/4.0/", creator: "H.Grenier", rightsHolder: "H.Grenier", references: "https://www.inaturalist.org/photos/704028136" }] };
  const h = storyPhotoHtml(occ, 0, "From Gabon.");
  assert.match(h, /api\.gbif\.org\/v1\/image\/cache\/500x\/occurrence\/6469796133\/media\//);
  assert.match(h, /© H\.Grenier/);
  assert.match(h, /CC BY-NC 4\.0/);
  assert.match(h, /inaturalist\.org\/photos\/704028136/);
  assert.match(h, /From Gabon\./);
  const nd = { ...occ, media: [{ ...occ.media[0], license: "http://creativecommons.org/licenses/by-nd/4.0/" }] };
  assert.doesNotMatch(storyPhotoHtml(nd, 0, ""), /<img/);
  assert.equal(storyPhotoHtml(occ, 3, ""), "");
  assert.match(storiesHtml(), /class="story-photo" data-occ="6469796133"/);
});

test("a playing frame is scrolled to where its step bar shows", () => {
  assert.equal(scrollToShow(211, 976, 900), 88, "just enough");
  assert.equal(scrollToShow(153, 773, 900), 0, "it fits already");
  assert.equal(scrollToShow(300, 1300, 600), 288, "taller than the window: its top stays");
  assert.equal(scrollToShow(-50, 700, 900), -62, "back up to its top");
});

test("the lead story: open at the top of the page, its pictures on the site, the same days in the map (2026-12-24)", async () => {
  const { existsSync } = await import("node:fs");
  const { LEAD_STORY } = await import("../src/frontend/storydata.ts");
  const { LAGOON_FRAMES, LAGOON_CORNERS, LAGOON_GREEN, lagoonImage, lagoonWaterText } = await import("../src/frontend/storylagoon.ts");
  const { lagoonChart } = await import("../src/frontend/storyfilm.ts");
  const html = storiesHtml();
  assert.ok(html.indexOf(`id="${LEAD_STORY}"`) < html.indexOf('class="toc"'), "above the questions");
  assert.equal(html.split(`id="${LEAD_STORY}"`).length, 2, "once");
  const days = LAGOON_FRAMES.map((f) => f.day);
  assert.deepEqual(days, [...days].sort());
  for (const f of LAGOON_FRAMES) {
    assert.ok(existsSync(new URL(`../src/frontend${lagoonImage(f.day)}`, import.meta.url)), f.day);
    assert.ok(LAGOON_GREEN.some(([d]) => d === f.day), `${f.day} is on the chart`);
  }
  assert.equal(lagoonWaterText(LAGOON_FRAMES[0]), "no open water seen");
  assert.equal(LAGOON_CORNERS.length, 4);
  assert.match(lagoonChart(480, 4), /72 ha/);
  assert.doesNotMatch(lagoonChart(480, 0), /NaN/);
  const { STORY_PICTURES } = await import("../src/frontend/storypictures.ts");
  for (const g of STORY_GROUPS) for (const st of g.stories) for (const sc of storyScript(st.id)) if (sc.picture) {
    const pic = STORY_PICTURES[sc.picture];
    assert.ok(pic && pic.corners.length === 4, sc.picture);
    assert.ok(existsSync(new URL(`../src/frontend${pic.url}`, import.meta.url)), pic.url);
    // the step looks at the picture's own place
    const [lon, lat] = sc.at!;
    assert.ok(lon > pic.corners[0][0] && lon < pic.corners[1][0] && lat < pic.corners[0][1] && lat > pic.corners[2][1], `${st.id}: ${sc.picture}`);
  }
});

test("every picture strip is whole, and names only a story there is (2026-12-25)", async () => {
  const { existsSync } = await import("node:fs");
  const { LEAD_STORY } = await import("../src/frontend/storydata.ts");
  const { FILMS, filmHtml } = await import("../src/frontend/storyfilm.ts");
  assert.ok(FILMS[LEAD_STORY], "the lead story has one");
  for (const [id, film] of Object.entries(FILMS)) {
    assert.ok(storyById(id), id);
    const days = film.frames.map((f) => f.day);
    assert.deepEqual(days, [...days].sort(), id);
    for (const url of [...days.map(film.image), film.extra.src]) assert.ok(existsSync(new URL(`../src/frontend${url}`, import.meta.url)), url);
    assert.ok(film.frames[film.extra.frame], `${id}: the outline's picture`);
    assert.equal(film.guesses.filter(([, answer]) => answer.startsWith("Yes")).length, 1, `${id}: one right guess`);
    for (let i = 0; i < days.length; i++) assert.doesNotMatch(film.chart(360, i) + film.tag(i), /NaN|undefined/, id);
    assert.ok(filmHtml(id).includes(film.play) && !filmHtml(id).includes("undefined"), id);
  }
});

test("years play forward, and only on a map colored by first records (2026-12-24)", () => {
  for (const g of STORY_GROUPS) for (const st of g.stories) for (const sc of storyScript(st.id)) if (sc.spread) {
    assert.ok(sc.spread[0] < sc.spread[1], st.id);
    assert.match(storyById(st.id)!.view, /[?&]sp=/, st.id);
  }
});

test("the dorado's before and after: both dams, in its own story once, with its sources and the firms' view (2026-12-25)", () => {
  const html = storiesHtml();
  assert.equal(html.split('data-film="dams"').length, 2);
  const card = html.slice(html.indexOf('id="cons-dorado"'), html.indexOf("</article>", html.indexOf('id="cons-dorado"')));
  for (const w of ['data-film="dams"', "Santo Antônio", "Jirau", "10.1111/conl.13046", "10.1590/1982-0224-20190118", "dispute", "story-frame"]) assert.ok(card.includes(w), w);
});

test("a card for every story, each with its question; the tours on a page of their own (2026-12-25)", async () => {
  const { readFileSync } = await import("node:fs");
  const { LEAD_STORY, storyPage } = await import("../src/frontend/storydata.ts");
  const { cardPhotoHtml } = await import("../src/frontend/stories.ts");
  const asks = new Set<string>();
  for (const g of STORY_GROUPS) for (const s of g.stories) {
    const how = g.id === "how";
    const [here, there] = how ? [storiesHtml("how"), storiesHtml()] : [storiesHtml(), storiesHtml("how")];
    assert.equal(storyPage(s.id), how ? "/how-to.html" : "/stories.html");
    assert.ok(!there.includes(`id="${s.id}"`), `${s.id} is on one page`);
    assert.equal(here.split(`<article class="story${how ? " story-how" : ""}" id="${s.id}"`).length, s.id === LEAD_STORY ? 1 : 2, s.id);
    if (s.id === LEAD_STORY) continue;
    // the card stands right before its story, which is shut, and says what it opens
    const card = here.slice(here.indexOf(`data-story="${s.id}"`), here.indexOf(` id="${s.id}"`));
    assert.match(card, new RegExp(`href="#${s.id}" aria-expanded="false" aria-controls="${s.id}"`));
    assert.match(card, /<li class="story-slot" hidden>/);
    if (how) continue;
    assert.ok(s.ask && s.ask.endsWith("?") && s.ask.length < 62, s.id);
    assert.ok(!asks.has(s.ask!), s.ask);
    asks.add(s.ask!);
    if (s.photo?.own) { // a file of this site: there, with its creator, licence and source on the card
      assert.ok(readFileSync(new URL(`../src/frontend${s.photo.own.src}`, import.meta.url)).length > 1000, s.id);
      assert.ok(card.includes(s.photo.own.creator) && card.includes(s.photo.own.licenceUrl) && card.includes(s.photo.own.source), s.id);
    } else assert.match(s.photo?.occurrence || "", /^\d+$/, `${s.id} has a photo`);
  }
  const occ = { key: 1, media: [{ type: "StillImage", identifier: "https://x.org/1.jpg", license: "http://creativecommons.org/licenses/by-nc/4.0/", creator: "A. B." }] };
  assert.match(cardPhotoHtml(occ, 0)!.credit, /A\. B\./);
  assert.doesNotMatch(cardPhotoHtml(occ, 0)!.img, /<a /, "the credit's links stay out of the card's link");
  assert.equal(cardPhotoHtml({ ...occ, media: [{ ...occ.media[0], license: "http://creativecommons.org/licenses/by-nd/4.0/" }] }, 0), null);
  assert.equal(cardPhotoHtml(null, 0), null);
  assert.match(readFileSync(new URL("../src/frontend/index.html", import.meta.url), "utf8"), /href="\/how-to\.html"/);
});

test("every story answers its card's question and leaves something to try (2026-12-25)", async () => {
  const { LEAD_STORY, storyItem, storyZoom } = await import("../src/frontend/storydata.ts");
  const html = storiesHtml();
  for (const g of STORY_GROUPS) for (const s of g.stories) {
    if (g.id === "how" || s.id === LEAD_STORY) continue;
    assert.ok(s.answer && s.answer.length > 60 && s.answer.length < 340, s.id);
    assert.match(s.turn || "", /^Your turn: /, s.id);
    assert.equal(storyItem(s.id), s);
  }
  assert.equal(html.split('class="story-answer"').length - 1, html.split('<article class="story" id=').length - 1);
  assert.equal(html.split('class="story-next"').length, html.split('class="story-answer"').length);
  const play = storyPlayUrl(storyById("club-species")!.view, "club-species");
  assert.match(play, /&caption=The%20lyretail%20killifish&/);
  assert.equal(play.split("caption=").length, 2);
  assert.equal(storyZoom(4.9, 1100), 4.9);
  assert.ok(storyZoom(4.9, 390) < 3.8 && storyZoom(4.9, 390) > 3.5);
  assert.equal(storyZoom(10, 390), 10, "close views stay");
});

test("a story's own outlines and places are on the site; a loose route has no line; the button after an answer (2026-12-25)", async () => {
  const { readFileSync } = await import("node:fs");
  const { STORY_SHAPES } = await import("../src/frontend/storydata.ts");
  const { routeGeoJSON } = await import("../src/frontend/storyroute.ts");
  for (const g of STORY_GROUPS) for (const st of g.stories) for (const sc of storyScript(st.id)) if (sc.shade) assert.ok(STORY_SHAPES[sc.shade], sc.shade);
  const read = (url: string) => JSON.parse(readFileSync(new URL(`../src/frontend${url}`, import.meta.url), "utf8")).features;
  assert.equal(read(STORY_SHAPES.schraetzer.url).length, 11, "the countries the story counts");
  const jars = read(STORY_SHAPES.thayer.url).reduce((n: number, f: any) => n + f.properties.n, 0);
  assert.ok(jars > 2100 && jars < 2200, String(jars));
  const stops = [{ at: [0, 0] as [number, number], label: "a" }, { at: [1, 1] as [number, number], label: "b" }];
  assert.equal(routeGeoJSON({ stops }).features.length, 3);
  assert.equal(routeGeoJSON({ stops, loose: true }).features.length, 2);
  assert.match(storiesHtml(), /class="story-go"><a class="btn" href="\/river">Find my river</);
});

test("the lagoon's story rests on openly licensed sources only (2026-12-25)", async () => {
  const { storyItem, storyScript } = await import("../src/frontend/storydata.ts");
  const { FILMS } = await import("../src/frontend/storyfilm.ts");
  assert.doesNotMatch(JSON.stringify([storyItem("club-lagoon"), storyById("club-lagoon"), storyScript("club-lagoon"), FILMS["club-lagoon"]]), /figshare|7017167/);
  assert.match(FILMS["club-lagoon"].sources, /occurrence\/1230405712.*CC BY 4\.0/);
});

// 2026-12-31, the owner's choice: only the stories named in CLOSE_STORIES show a threatened or traded fish closer than zoom 7
test("stories on threatened fishes stay at the scale of a river basin", () => {
  const doc = JSON.parse(readFileSync(new URL("../src/frontend/data/careful-species.json", import.meta.url), "utf-8"));
  const careful = new Set<string>(Object.values(doc.species)), genera = new Set([...careful].map((n) => n.split(" ")[0]));
  const isCareful = (n: string) => careful.has(n) || genera.has(n);
  assert.ok(isCareful("Cyprinodon diabolis") && isCareful("Nothobranchius") && !isCareful("Channa argus"));
  const tooClose = new Set<string>();
  let looked = 0;
  for (const { id } of STORY_GROUPS.flatMap((g) => g.stories)) {
    const view = decodeURIComponent(storyById(id)!.view);
    const shown = [...(/[?&]taxon=([^&]*)/.exec(view)?.[1] || "").matchAll(/(?:species|genus):([^,]+)/g)].map((m) => m[1]);
    if (shown.some(isCareful)) {
      looked++;
      if (Number(/[?&]v=[^,]+,[^,]+,([\d.]+)/.exec(view)?.[1] || 0) > 7) tooClose.add(id);
    }
    for (const s of storyScript(id)) {
      if (s.bare || !(s.only || shown).some(isCareful)) continue;
      if ((s.at && s.at[2] > 7) || s.open === "record") tooClose.add(id); // opening a record zooms in to it
    }
  }
  assert.ok(looked >= 10);
  assert.deepEqual([...tooClose].sort(), Object.keys(CLOSE_STORIES).sort());
  // the Tecopa pupfish is extinct: close up, only the years before that; its living relatives from further out
  for (const s of storyScript("cons-tecopa")) if (s.at![2] > 7 && !s.bare && s.only!.some(isCareful)) assert.ok(s.years![1] <= 1981);
});
