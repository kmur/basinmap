import { test } from "node:test";
import assert from "node:assert/strict";
import { analyse, findAll, findLike, groupLabel, likeness, notMarked, pieceAt, shapeOf } from "../src/frontend/figuredetect.ts";

// A tiny raster to draw synthetic figures on: white paper, black or coloured ink.
function canvas(w: number, h: number) {
  const px = new Uint8ClampedArray(w * h * 4).fill(255);
  const set = (x: number, y: number, c = [0, 0, 0]) => {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const i = (y * w + x) * 4; px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; px[i + 3] = 255;
  };
  const square = (cx: number, cy: number, s: number, c?: number[], open = false) => {
    for (let y = -s; y <= s; y++) for (let x = -s; x <= s; x++) if (!open || Math.abs(x) >= s - 1 || Math.abs(y) >= s - 1) set(cx + x, cy + y, c);
  };
  const circle = (cx: number, cy: number, r: number, c?: number[], open = false) => {
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { const d = Math.hypot(x, y); if (d <= r && (!open || d >= r - 1.6)) set(cx + x, cy + y, c); }
  };
  const triangle = (cx: number, cy: number, s: number, c?: number[], down = false, open = false) => {
    for (let y = -s; y <= s; y++) {
      const t = (y + s) / (2 * s); // 0 at the apex row
      const half = s * (down ? 1 - t : t);
      for (let x = -half; x <= half; x++) {
        const edge = Math.abs(Math.abs(x) - half) < 1.5 || (down ? y <= -s + 1 : y >= s - 1);
        if (!open || edge) set(cx + x, cy + y, c);
      }
    }
  };
  const line = (x0: number, y0: number, x1: number, y1: number, c?: number[]) => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let i = 0; i <= n; i++) set(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, c);
  };
  const word = (x: number, y: number, letters: number) => { // letters about 9 px high: rings, bars, hooks
    for (let k = 0; k < letters; k++) {
      const lx = x + k * 8;
      if (k % 3 === 0) circle(lx + 3, y + 5, 4, [20, 20, 20], true);
      else if (k % 3 === 1) line(lx + 2, y, lx + 2, y + 9, [20, 20, 20]);
      else { line(lx, y + 9, lx + 5, y + 9); line(lx, y + 3, lx, y + 9); line(lx, y + 3, lx + 5, y + 3); }
    }
  };
  return { px, w, h, square, circle, triangle, line, word };
}

function figure() {
  const f = canvas(600, 400);
  // map furniture: border, grid, a river crossing everything, a scale bar
  f.line(0, 0, 599, 0); f.line(0, 399, 599, 399); f.line(0, 0, 0, 399); f.line(599, 0, 599, 399);
  for (let x = 100; x < 600; x += 100) f.line(x, 0, x, 399, [170, 170, 170]);
  f.line(20, 380, 140, 380); f.line(20, 376, 20, 384); f.line(140, 376, 140, 384);
  f.line(30, 30, 570, 300, [40, 90, 200]);
  // 6 black squares, 3 black triangles, 2 white squares, 2 white circles, 2 red circles
  [[60, 80], [150, 60], [230, 120], [320, 90], [420, 200], [510, 340]].forEach(([x, y]) => f.square(x, y, 5));
  [[80, 250], [200, 300], [300, 330]].forEach(([x, y]) => f.triangle(x, y, 6));
  [[450, 60], [530, 120]].forEach(([x, y]) => f.square(x, y, 5, [0, 0, 0], true));
  [[360, 260], [260, 220]].forEach(([x, y]) => f.circle(x, y, 6, [0, 0, 0], true));
  [[140, 160], [400, 330]].forEach(([x, y]) => f.circle(x, y, 6, [210, 30, 30]));
  // two black squares touching: one piece twice as wide
  f.square(470, 140, 5); f.square(481, 140, 5);
  // labels: words next to two symbols and one on their own
  f.word(73, 76, 5); f.word(248, 115, 6); f.word(330, 20, 7); // labels a little further out than letter spacing, as printed
  return f;
}

test("shapes by how much of their box they fill", () => {
  assert.equal(shapeOf(0.97, 0.5), "square");
  assert.equal(shapeOf(0.79, 0.5), "circle");
  assert.equal(shapeOf(0.5, 0.66), "triangle");
  assert.equal(shapeOf(0.5, 0.34), "triangle-down");
  assert.equal(shapeOf(0.5, 0.5), "diamond");
  assert.equal(shapeOf(0.2, 0.5), "other");
});

test("find all: symbols sorted into kinds, map furniture and words left out", () => {
  const f = figure();
  const descs = analyse(f.px, f.w, f.h);
  const { found, groups } = findAll(descs);
  const byLabel: Record<string, number> = {};
  for (const g of groups) byLabel[g.label] = (byLabel[g.label] || 0) + g.count;
  assert.equal(byLabel["black squares"], 8, JSON.stringify(groups)); // 6 + the touching pair split in two
  assert.equal(byLabel["black triangles"], 3, JSON.stringify(groups));
  assert.equal(byLabel["white squares"], 2, JSON.stringify(groups));
  assert.equal(byLabel["white circles"], 2, JSON.stringify(groups));
  assert.equal(byLabel["red circles"], 2, JSON.stringify(groups));
  assert.equal(found.length, 17, "no letters, grid, river or scale bar");
  const pair = found.filter((x) => x.why === "two touching symbols?");
  assert.equal(pair.length, 2);
  assert.ok(pair.every((p) => p.doubt));
  const sq = found.find((x) => Math.hypot(x.x - 230, x.y - 120) < 2)!;
  assert.ok(sq && sq.doubt && sq.why === "next to text", "a symbol with a label beside it is checked");
  const lone = found.find((x) => Math.hypot(x.x - 150, x.y - 60) < 2)!;
  assert.ok(lone && !lone.doubt);
});

test("find like this: the clicked kind only", () => {
  const f = figure();
  const descs = analyse(f.px, f.w, f.h);
  const t = pieceAt(descs, 81, 251)!; // a black triangle
  assert.equal(t.shape, "triangle");
  assert.equal(groupLabel(t), "black triangles");
  const like = findLike(t, descs, 3);
  assert.equal(like.length, 3);
  assert.ok(like.every((m) => m.group === 3));
  const white = pieceAt(descs, 450, 60)!;
  assert.equal(white.filled, false);
  assert.equal(findLike(white, descs, 1).length, 2, "white squares only, not black ones");
  assert.equal(likeness(white, t).match, false);
  assert.equal(notMarked(like, [{ x: 80, y: 250 }]).length, 2, "symbols already marked are skipped");
  assert.equal(pieceAt(descs, 5, 200), null);
});

test("two touching circles become two doubtful circle marks", () => {
  const f = canvas(300, 200);
  [[40, 40], [120, 50], [200, 60], [60, 150]].forEach(([x, y]) => f.circle(x, y, 6));
  f.circle(150, 140, 6); f.circle(162, 140, 6);
  const { found, groups } = findAll(analyse(f.px, f.w, f.h));
  assert.equal(groups[0].label, "black circles");
  assert.equal(found.length, 6);
  assert.equal(found.filter((x) => x.doubt && x.why === "two touching symbols?").length, 2);
});

test("a full-size scan is analysed in reasonable time", () => {
  const f = canvas(4000, 3000);
  for (let i = 0; i < 400; i++) f.square(50 + (i % 40) * 95, 50 + Math.floor(i / 40) * 290, 6);
  for (let y = 200; y < 3000; y += 250) f.line(0, y, 3999, y, [150, 150, 150]); // off the symbols: a symbol on a line merges with it
  const t0 = Date.now();
  const { found } = findAll(analyse(f.px, f.w, f.h));
  const ms = Date.now() - t0;
  assert.equal(found.length, 400);
  assert.ok(ms < 8000, `${ms} ms`);
});

test("legend entries name the kinds they match, and labels beside marks are boxed (phase 3)", async () => {
  const { readFileSync, existsSync } = await import("node:fs");
  const { cleanLabel, labelBox } = await import("../src/frontend/figuredetect.ts");
  assert.equal(cleanLabel("  | T. quadratus_\n\nnoise"), "T. quadratus");
  assert.equal(cleanLabel("\n— Salem Creek ."), "Salem Creek");
  assert.equal(cleanLabel(""), "");
  assert.equal(cleanLabel("« Étang de Thau »"), "Étang de Thau");
  assert.equal(cleanLabel("—Rivière Sèvre-Niortaise,"), "Rivière Sèvre-Niortaise");
  // synthetic: a framed legend with two kinds, plus symbols on the map, one with a place label
  const { px, square, circle, line, word } = canvas(500, 300);
  for (const [x, y] of [[60, 60], [120, 90], [200, 70], [90, 160]]) square(x, y, 5);
  for (const [x, y] of [[300, 60], [260, 150], [330, 120]]) circle(x, y, 6, [200, 30, 30]);
  word(214, 65, 6); // a place label right of the square at 200,70
  line(340, 200, 480, 200); line(340, 290, 480, 290); line(340, 200, 340, 290); line(480, 200, 480, 290); // legend frame
  square(360, 225, 5); word(374, 220, 7);
  circle(360, 265, 6, [200, 30, 30]); word(374, 260, 5);
  const r = findAll(analyse(px, 500, 300));
  assert.equal(r.entries.length, 2);
  const sq = r.groups.findIndex((g) => /square/.test(g.label)) + 1, ci = r.groups.findIndex((g) => /circle/.test(g.label)) + 1;
  assert.deepEqual(r.entries.map((e) => e.group).sort(), [sq, ci].sort());
  const top = r.entries.find((e) => e.box[1] < 240)!;
  assert.equal(top.group, sq);
  assert.ok(top.label[0] >= 366 && top.label[2] >= 374 + 6 * 8 - 4 && top.label[2] < 480, JSON.stringify(top.label));
  const lab = r.found.filter((f) => f.label);
  assert.equal(lab.length, 1);
  assert.ok(Math.abs(lab[0].x - 200) < 2 && lab[0].label![0] > 205 && lab[0].label![2] < 270, JSON.stringify(lab[0]));
  assert.equal(typeof labelBox, "function");
  // the realistic figure, if it is around (made by the phase 2 browser test)
  if (existsSync("/tmp/f2.raw")) {
    const f2 = findAll(analyse(new Uint8ClampedArray(readFileSync("/tmp/f2.raw")), 1200, 960));
    assert.equal(f2.entries.length, 4);
    assert.ok(f2.entries.every((e) => e.group >= 1));
  }
});

test("symbols touching a river, a border or their label are peeled off as doubtful finds (phase 4)", () => {
  const { px, square, circle, line, word } = canvas(500, 320);
  const thick = (x0: number, y0: number, x1: number, y1: number, c?: number[]) => { for (let k = -1; k <= 0; k++) line(x0, y0 + k, x1, y1 + k, c); };
  // free symbols, so each kind is known
  for (const [x, y] of [[40, 40], [120, 260], [460, 40]]) square(x, y, 6);
  for (const [x, y] of [[40, 200], [460, 280]]) circle(x, y, 7, [0, 0, 0], true);
  // a river (2 px, blue) with a square and an open circle on it; a grid crossing and a T junction (no symbols there)
  thick(0, 120, 499, 150, [40, 90, 210]);
  square(150, 129, 6); circle(330, 140, 7, [0, 0, 0], true);
  line(250, 0, 250, 319, [150, 150, 150]); line(0, 230, 499, 230, [150, 150, 150]); line(400, 230, 400, 319, [150, 150, 150]);
  // a square pressed against its label
  square(200, 60, 6); word(207, 55, 6);
  const descs = analyse(px, 500, 320);
  const r = findAll(descs);
  const at = (x: number, y: number) => r.found.find((f) => Math.abs(f.x - x) <= 3 && Math.abs(f.y - y) <= 3);
  for (const [x, y] of [[150, 129], [330, 140]]) {
    const f = at(x, y);
    assert.ok(f, `symbol on the river at ${x},${y} found`);
    assert.ok(f!.doubt && /touching/.test(f!.why), f!.why);
  }
  assert.ok(at(200, 60), "square touching its label found");
  assert.equal(r.found.filter((f) => !at(40, 40) || true).length, 8, JSON.stringify(r.found.map((f) => [Math.round(f.x), Math.round(f.y), f.why])));
  assert.ok(!r.found.some((f) => (Math.abs(f.x - 250) < 4 && Math.abs(f.y - 230) < 4) || (Math.abs(f.x - 400) < 4 && Math.abs(f.y - 230) < 4)), "no marks at line crossings");
  // the square on the river is matched to the squares, the circle to the open circles
  const sqGroup = at(40, 40)!.group, ciGroup = at(40, 200)!.group;
  assert.equal(at(150, 129)!.group, sqGroup);
  assert.equal(at(330, 140)!.group, ciGroup);
  // Find like this from a peeled symbol works too
  const t = pieceAt(descs, 150, 129)!;
  assert.ok(t && t.peeled);
  assert.ok(findLike(t, descs, 1).length >= 4);
});

test("place labels are found left of, below and above symbols, and each label goes to one symbol (phase 4)", () => {
  const { px, square, word } = canvas(600, 400);
  square(60, 40, 6); square(560, 380, 6); // free squares, no labels
  square(200, 100, 6); word(130, 95, 7);   // label to the left (ends 8 px before the square)
  square(400, 100, 6); word(380, 116, 6);  // label below, across the symbol
  square(250, 250, 6); word(230, 225, 5);  // label above
  square(480, 250, 6);                      // no label: the text above-left is too far
  word(380, 200, 4);
  const r = findAll(analyse(px, 600, 400));
  const at = (x: number, y: number) => r.found.find((f) => Math.abs(f.x - x) <= 3 && Math.abs(f.y - y) <= 3)!;
  const left = at(200, 100).label!, below = at(400, 100).label!, above = at(250, 250).label!;
  assert.ok(left && left[0] < 132 && left[2] > 180 && left[2] < 196, `left ${left}`);
  assert.ok(below && below[1] > 106 && below[1] < 118 && below[0] < 384, `below ${below}`);
  assert.ok(above && above[3] < 245 && above[3] > 230, `above ${above}`);
  assert.ok(!at(60, 40).label && !at(560, 380).label && !at(480, 250).label);
  assert.equal(r.found.length, 6);
});

test("closed letters in run-together text are not peeled out as symbols (phase 4)", () => {
  const { px, circle, line } = canvas(400, 200);
  for (const [x, y] of [[40, 40], [360, 160], [200, 170]]) circle(x, y, 5, [0, 0, 0], true); // open circles, a known kind
  // a title whose letters touch: rings and bars run together (a ring at either end would look like a symbol
  // pressed against its label, which is found on purpose, so this word starts and ends with a bar)
  for (let k = 1; k < 10; k++) {
    const x = 60 + k * 5;
    if (k % 2 === 0) circle(x + 3, 75, 5, [0, 0, 0], true); else for (let dx = 1; dx <= 3; dx++) line(x + dx, 69, x + dx, 81);
  }
  const r = findAll(analyse(px, 400, 200));
  assert.deepEqual(r.found.map((f) => [Math.round(f.x), Math.round(f.y)]).sort(), [[200, 170], [360, 160], [40, 40]].sort(),
    JSON.stringify(r.found));
});
