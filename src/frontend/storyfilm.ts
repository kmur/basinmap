// 2026-12-24: the lead story of the Stories page: a year at one killifish pool, seen from space (storypool.ts). A guess, then a
// chart of greenness and open water in its place; a date slider, Play, and the words for each day. No map and no other service; the
// story also plays in the map (its embed, storydata.ts "club-pool").
import { POOL_CREDIT, POOL_FRAMES, POOL_GREEN, poolDate, poolDateText, poolImage, poolWaterText } from "./storypool.ts";

const FILM_STEP_MS = 4500;

function esc(s: unknown): string {
  return String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** The picture, controls and chart; the article around it (title, links, share) is the Stories page's. */
export function filmHtml(): string {
  const f = POOL_FRAMES[0];
  return `<div class="film" data-film="pool">
    <div class="film-left">
      <div class="film-view">
        <img class="film-pic on" src="${esc(poolImage(f.day))}" alt="Satellite picture of a savanna pan, ${esc(poolDateText(f.day))}" width="900" height="900" />
        <img class="film-water" src="/stories-media/pool/water.png" alt="" loading="lazy" hidden />
        <p class="film-tag"><strong data-film-date>${esc(poolDateText(f.day))}</strong><span data-film-water>${esc(poolWaterText(f))}</span></p>
      </div>
      <p class="film-note">A pan in southern Mozambique where the turquoise killifish, <i>Nothobranchius furzeri</i>, has been collected. The picture is 3 km across. ${esc(POOL_CREDIT)}.</p>
    </div>
    <div class="film-right">
      <div class="film-cap" aria-live="polite"><h4 data-film-title>${esc(f.title)}</h4><p data-film-text>${esc(f.text)}</p></div>
      <input type="range" class="film-range" min="0" max="${POOL_FRAMES.length - 1}" value="0" aria-label="Date of the satellite picture" aria-valuetext="${esc(poolDateText(f.day))}" />
      <div class="film-slot">
      <div class="film-ask"><h4>Killifish live in this pan. Where are they on this September day?</h4>
        <div class="film-row"><button type="button" class="film-btn" data-film-guess="0">In a deeper pool</button>
          <button type="button" class="film-btn" data-film-guess="1">In the clay</button>
          <button type="button" class="film-btn" data-film-guess="2">In a river nearby</button></div>
        <p data-film-answer aria-live="polite"></p></div>
      <svg class="film-chart" hidden role="img" aria-label="Greenness of the land and open water, September 2020 to December 2021. Open water shows on 28 January 2021 and is gone by late April."></svg></div>
      <div class="film-row"><button type="button" class="btn" data-film-do="play">▶ Play the year</button>
        <button type="button" class="film-btn" data-film-do="back">‹ Back</button>
        <button type="button" class="film-btn" data-film-do="next">Next ›</button>
        <button type="button" class="film-btn" data-film-do="water" aria-pressed="false">Show me the water</button></div>
    </div>
  </div>`;
}

/** The chart: greenness as a line, open water as bars, and who is alive: eggs, fish, eggs. */
export function filmChart(width: number, at: number): string {
  const t0 = poolDate("20200901").getTime();
  const t1 = poolDate("20211231").getTime();
  const x = (day: string) => Math.round(((poolDate(day).getTime() - t0) / (t1 - t0)) * width * 10) / 10;
  const green = (v: number) => Math.round((150 - ((v - 0.15) / 0.45) * 110) * 10) / 10;
  const water = (v: number) => Math.round((150 - (v / 24) * 110) * 10) / 10;
  const narrow = width < 420;
  const out = [`<text x="0" y="14">${narrow ? "Green land (line), open water (bars)" : "Greenness of the land (line), open water in hectares (bars)"}</text>`,
    `<line x1="0" x2="${width}" y1="150" y2="150" stroke="#ffffff55"/>`,
    `<polyline fill="none" stroke="#9fdc7c" stroke-width="3" points="${POOL_GREEN.map(([d, v]) => `${x(d)},${green(v)}`).join(" ")}"/>`];
  for (const f of POOL_FRAMES) if (f.ha) out.push(`<rect x="${x(f.day) - 6}" width="12" y="${water(f.ha)}" height="${150 - water(f.ha)}" fill="#4cc9f5"/>`);
  out.push(`<text x="${x("20210128") + 11}" y="34">24 ha</text>`);
  for (const [d, label] of [["20200901", "Sep 2020"], ["20210101", "Jan 2021"], ["20210501", "May"], ["20210901", "Sep"]]) out.push(`<text x="${x(d)}" y="168">${label}</text>`);
  for (const [a, b, label, fill] of [["20200901", "20210110", "eggs", "#d8a27a"], ["20210110", "20210425", "fish", "#4cc9f5"], ["20210425", "20211231", "eggs", "#d8a27a"]]) {
    out.push(`<rect x="${x(a)}" width="${Math.max(0, x(b) - x(a) - 2)}" y="178" height="24" fill="${fill}"/><text x="${x(a) + 6}" y="195" class="film-life">${label}</text>`);
  }
  const cur = x(POOL_FRAMES[Math.max(0, Math.min(POOL_FRAMES.length - 1, at))].day);
  out.push(`<line x1="${cur}" x2="${cur}" y1="24" y2="206" stroke="#fff" stroke-width="2"/>`);
  return out.join("");
}

/** Wires up the film in root; returns a function that plays it from the start (a shared link). */
export function initFilm(root: HTMLElement): (() => void) | null {
  const film = root.querySelector<HTMLElement>(".film");
  if (!film) return null;
  const q = <T extends Element>(s: string) => film.querySelector<T>(s)!;
  const view = q<HTMLElement>(".film-view");
  const water = q<HTMLElement>(".film-water");
  const range = q<HTMLInputElement>(".film-range");
  const chart = q<SVGElement>(".film-chart");
  const playBtn = q<HTMLButtonElement>('[data-film-do="play"]');
  const waterBtn = q<HTMLButtonElement>('[data-film-do="water"]');
  const wettest = POOL_FRAMES.findIndex((f) => f.ha === 24);
  const pics: (HTMLImageElement | null)[] = POOL_FRAMES.map((_f, i) => (i ? null : q<HTMLImageElement>(".film-pic")));
  let k = 0;
  let timer: any = null;
  let outline = false;
  // the other pictures load when they are first needed, not with the page
  const pic = (i: number): HTMLImageElement | null => {
    const f = POOL_FRAMES[i];
    if (!f) return null;
    if (!pics[i]) {
      const m = new Image(900, 900);
      m.className = "film-pic";
      m.alt = `Satellite picture of the same pan, ${poolDateText(f.day)}`;
      m.src = poolImage(f.day);
      view.insertBefore(m, water);
      pics[i] = m;
    }
    return pics[i];
  };
  const draw = () => { chart.innerHTML = filmChart(chart.clientWidth || 480, k); };
  const go = (n: number) => {
    k = Math.max(0, Math.min(POOL_FRAMES.length - 1, n));
    const f = POOL_FRAMES[k];
    const m = pic(k)!;
    // the day before stays until this one has loaded
    const show = () => { if (pics[k] === m) pics.forEach((p, i) => p && p.classList.toggle("on", i === k)); };
    if (m.complete) show(); else m.addEventListener("load", show, { once: true });
    if (k || timer) pic(k + 1);
    range.value = String(k);
    range.setAttribute("aria-valuetext", poolDateText(f.day));
    q("[data-film-date]").textContent = poolDateText(f.day);
    q("[data-film-water]").textContent = poolWaterText(f);
    q("[data-film-title]").textContent = f.title;
    q("[data-film-text]").textContent = f.text;
    // the question belongs to the first picture; the chart, which gives the answer away, takes its place after that
    q<HTMLElement>(".film-ask").hidden = k > 0;
    chart.toggleAttribute("hidden", k === 0);
    water.hidden = !(outline && k === wettest);
    waterBtn.textContent = water.hidden ? "Show me the water" : "Hide the outline";
    waterBtn.setAttribute("aria-pressed", String(!water.hidden));
    draw();
  };
  const stop = () => {
    clearInterval(timer);
    timer = null;
    playBtn.textContent = k === POOL_FRAMES.length - 1 ? "▶ Play again" : "▶ Play the year";
  };
  const play = () => {
    if (timer) { stop(); return; }
    timer = setInterval(() => { if (k < POOL_FRAMES.length - 1) go(k + 1); if (k >= POOL_FRAMES.length - 1) stop(); }, FILM_STEP_MS);
    go(k === POOL_FRAMES.length - 1 ? 0 : k);
    playBtn.textContent = "❚❚ Pause";
  };
  film.addEventListener("click", (e: any) => {
    const b = e.target && e.target.closest ? e.target.closest("[data-film-do], [data-film-guess]") : null;
    if (!b) return;
    const guess = b.getAttribute("data-film-guess");
    if (guess !== null) {
      q("[data-film-answer]").textContent = `${guess === "1" ? "Yes." : "Not quite."} They are eggs, buried in the clay. Press Play to see what they are waiting for.`;
      return;
    }
    const what = b.getAttribute("data-film-do");
    if (what === "play") { play(); return; }
    if (what === "water") { outline = water.hidden; stop(); go(wettest); stop(); return; }
    go(k + (what === "next" ? 1 : -1));
    stop();
  });
  range.addEventListener("input", () => { go(Number(range.value)); stop(); });
  draw();
  if (typeof ResizeObserver !== "undefined") new ResizeObserver(draw).observe(chart);
  return () => { if (!timer) play(); };
}
