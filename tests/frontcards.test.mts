import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { SPECIES_OF_THE_DAY, atlasHtml, cardsHtml, dayInWords, frontCards, roughly, DRAWN, drawnHtml } from "../src/frontend/frontcards.ts";

const media = new URL("../src/frontend/stories-media/front/", import.meta.url);

test("four ways in, each with a picture that is there and a place to go", () => {
  for (let day = 0; day < SPECIES_OF_THE_DAY.length; day++) {
    const cards = frontCards(day);
    assert.deepEqual(cards.map((c) => c.id), ["river", "species", "tools", "papers"]);
    for (const c of cards) assert.ok(existsSync(new URL(c.img.split("/").pop()!, media)), c.img);
  }
  const html = cardsHtml(frontCards(0));
  assert.ok(html.includes('id="ask-tools"'), "opened by the page itself");
  assert.equal((html.match(/<a class="fc-go"/g) || []).length, 3);
});

test("the species changes with the day and is always credited", () => {
  assert.notEqual(frontCards(1)[1].href, frontCards(2)[1].href);
  const notices = readFileSync(new URL("../THIRD_PARTY_NOTICES.md", import.meta.url), "utf8");
  for (const s of SPECIES_OF_THE_DAY) {
    assert.ok(notices.includes(s.source) && notices.includes(s.by), s.name);
    assert.ok(cardsHtml(frontCards(SPECIES_OF_THE_DAY.indexOf(s))).includes(s.by));
  }
});

test("figures in words", () => {
  assert.equal(roughly(29_232_012), "29.2 million");
  assert.equal(roughly(31_667_943), "31.7 million"); // 2027-01-02: it was cut off at 31.6
  assert.equal(roughly(18_103), "18,103");
  assert.equal(dayInWords("2026-12-24"), "December 24, 2026");
  assert.match(atlasHtml({ species: 10, fishes: 7, records: 5, maps: 2, basins: 3, oldest: "2026-12-11", newest: "2026-12-24" }), /7 fishes; 3 crayfishes/);
});

test("the drawings on the opening page are ones we have, with their artist, loaded only when seen", () => {
  for (const d of DRAWN) assert.ok(existsSync(new URL(`../src/frontend/drawings/${d.who}/${d.id}.jpg`, import.meta.url)), d.id);
  assert.equal((drawnHtml().match(/loading="lazy"/g) || []).length, DRAWN.length);
  assert.ok(drawnHtml().includes('href="/collector?role=illustrators"'));
});
