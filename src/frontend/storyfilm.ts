// 2026-12-24: the lead story of the Stories page: a year at one killifish lagoon, seen from space (storylagoon.ts). A guess, then a
// chart of greenness and open water in its place; a date slider, Play, and the words for each day. No map and no other service; the
// story also plays in the map (its embed, storydata.ts "club-lagoon").
import { LAGOON_CREDIT, LAGOON_FRAMES, LAGOON_GREEN, LAGOON_RECORD, filmDate, filmDateText, lagoonImage, lagoonWaterText } from "./storylagoon.ts";
import { SEA_CREDIT, SEA_FRAMES, seaImage } from "./storysea.ts";

const FILM_STEP_MS = 4500;

function esc(s: unknown): string {
  return String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** 2026-12-25: what differs from one picture strip to another. extra: a button that shows an outline over one of the pictures. */
export interface Film {
  frames: { day: string; title: string; text: string }[]; image: (day: string) => string; tag: (i: number) => string; alt: string; note: string;
  question: string; guesses: [string, string][]; play: string; extra: { src: string; frame: number; label: string };
  chart: (width: number, at: number) => string; chartLabel: string; sources: string;
}

const LAGOON_ANSWER = "They are eggs, buried in the clay. Press Play to see what they are waiting for.";
const SEA_ANSWER = "The north is still a sea, with fish and fishing boats. Press Play to see what saved it.";

/** The strips by the story they belong to; the Stories page opens with the one of its lead story (storydata.ts LEAD_STORY). */
export const FILMS: Record<string, Film> = {
  "club-lagoon": {
    frames: LAGOON_FRAMES, image: lagoonImage, tag: (i) => lagoonWaterText(LAGOON_FRAMES[i]), alt: "Satellite picture of a seasonal stream in the savanna",
    note: `A seasonal stream in southern Mozambique, and in the middle of the picture a lagoon where the turquoise killifish, <i>Nothobranchius furzeri</i>, <a href="${LAGOON_RECORD}">was caught in 2005</a>. The picture is 3 km across. ${LAGOON_CREDIT}.`,
    question: "Killifish live here. Where are they on this September day?",
    guesses: [["In a deeper pool", `Not quite. ${LAGOON_ANSWER}`], ["In the clay", `Yes. ${LAGOON_ANSWER}`], ["In a river nearby", `Not quite. ${LAGOON_ANSWER}`]],
    play: "Play the year", extra: { src: "/stories-media/lagoon/here.png", frame: LAGOON_FRAMES.findIndex((f) => f.day === "20230403"), label: "Show me the lagoon" },
    chart: lagoonChart, chartLabel: "Greenness of the land and open water, September 2022 to December 2023. The bed is dry until early February; then clouds hide it. Open water shows on March 19, 2023, 72 hectares, and is gone by late April.",
    sources: `The life of the fish: <a href="https://elifesciences.org/articles/41548">Reichard and Polačik 2019</a>. Where it was caught: <a href="${LAGOON_RECORD}">South African Institute for Aquatic Biodiversity, fish voucher 75976, via GBIF</a> (CC BY 4.0). Pictures: <a href="https://dataspace.copernicus.eu">Copernicus Sentinel-2</a>.`,
  },
  "cons-aral": {
    frames: SEA_FRAMES, image: seaImage, tag: (i) => `water: north ${SEA_FRAMES[i].north.toLocaleString("en-US")}, south ${SEA_FRAMES[i].south.toLocaleString("en-US")} km²`,
    alt: "Satellite picture of the northern Aral Sea",
    note: `The northern part of the Aral Sea, in Kazakhstan. The picture is 104 km across. ${SEA_CREDIT}.`,
    question: "This sea is drying out. How much of it will be left in 2021?",
    guesses: [["All of it", `Not quite. ${SEA_ANSWER}`], ["Only the north", `Yes. ${SEA_ANSWER}`], ["Nothing", `Not quite. ${SEA_ANSWER}`]],
    play: "Play the years", extra: { src: "/stories-media/aral/dam.png", frame: SEA_FRAMES.findIndex((f) => f.title === "The dam"), label: "Show me the dam" },
    chart: seaChart, chartLabel: "Water in the picture, 1973 to 2021. In the south it falls from 5,250 to 250 square kilometers. In the north it holds at about 2,300 from 1987.",
    sources: `Dam, salt and fishes: <a href="https://www.nationalgeographic.com/science/article/north-aral-sea-restoration-fish-kazakhstan">National Geographic 2018</a>. Water: measured in these pictures. Pictures: <a href="https://www.usgs.gov/landsat-missions">Landsat</a>.`,
  },
};

/** 2027-01-02: the buttons of a question after an answer: the chosen one stays pressed, and both it and the right one say in words
 *  and by a sign what they are, so that no one has to tell two colors apart. */
export function guessLabel(label: string, chosen: boolean, right: boolean): string {
  return right ? `✓ ${label}${chosen ? " (your answer, right)" : " (right answer)"}` : chosen ? `✗ ${label} (your answer)` : label;
}
export function markGuesses(buttons: HTMLElement[], chosen: HTMLElement, isRight: (b: HTMLElement) => boolean): void {
  for (const b of buttons) {
    const label = (b.dataset.label ??= b.textContent || "");
    b.textContent = guessLabel(label, b === chosen, isRight(b));
    b.setAttribute("aria-pressed", String(b === chosen));
    b.classList.toggle("right", isRight(b));
    b.classList.toggle("wrong", b === chosen && !isRight(b));
  }
}

/** The picture, controls and chart; the article around it (title, links, share) is the Stories page's. */
export function filmHtml(id = "club-lagoon"): string {
  const film = FILMS[id] || FILMS["club-lagoon"];
  const f = film.frames[0];
  return `<div class="film" data-film="${esc(FILMS[id] ? id : "club-lagoon")}">
    <div class="film-left">
      <div class="film-view">
        <img class="film-pic on" src="${esc(film.image(f.day))}" alt="${esc(film.alt)}, ${esc(filmDateText(f.day))}" width="900" height="900" />
        <img class="film-water" src="${esc(film.extra.src)}" alt="" loading="lazy" hidden />
        <p class="film-tag"><strong data-film-date>${esc(filmDateText(f.day))}</strong><span data-film-water>${esc(film.tag(0))}</span></p>
      </div>
      <p class="film-note">${film.note}</p>
    </div>
    <div class="film-right">
      <div class="film-cap" aria-live="polite"><h4 data-film-title>${esc(f.title)}</h4><p data-film-text>${esc(f.text)}</p></div>
      <input type="range" class="film-range" min="0" max="${film.frames.length - 1}" value="0" aria-label="Date of the satellite picture" aria-valuetext="${esc(filmDateText(f.day))}" />
      <div class="film-slot">
      <div class="film-ask"><h4>${esc(film.question)}</h4>
        <div class="film-row">${film.guesses.map(([label], i) => `<button type="button" class="film-btn" data-film-guess="${i}">${esc(label)}</button>`).join("\n          ")}</div>
        <p data-film-answer aria-live="polite"></p></div>
      <svg class="film-chart" hidden role="img" aria-label="${esc(film.chartLabel)}"></svg></div>
      <div class="film-row"><button type="button" class="btn" data-film-do="play">▶ ${esc(film.play)}</button>
        <button type="button" class="film-btn" data-film-do="back">‹ Back</button>
        <button type="button" class="film-btn" data-film-do="next">Next ›</button>
        <button type="button" class="film-btn" data-film-do="water" aria-pressed="false">${esc(film.extra.label)}</button></div>
    </div>
  </div>`;
}

/** The lagoon's chart: greenness as a line, open water as bars, and what the pictures saw: clouds hid the weeks in which the water came. */
export function lagoonChart(width: number, at: number): string {
  return seasonChart(width, LAGOON_GREEN, LAGOON_FRAMES, at, ["20220901", "20231231"], 72, "20230319",
    [["20220901", "Sep 2022"], ["20230101", "Jan 2023"], ["20230501", "May"], ["20230901", "Sep"]],
    [["20220901", "20230202", "dry", "#d8a27a"], ["20230202", "20230319", "?", "#b9c4c9"], ["20230319", "20230425", width < 420 ? "" : "wet", "#4cc9f5"], ["20230425", "20231231", "drying, then dry", "#d8a27a"]]);
}

/** Greenness as a line, open water as bars (top: the most hectares), and the seasons under the dates. */
function seasonChart(width: number, greens: [string, number][], frames: { day: string; ha?: number }[], at: number, span: [string, string], top: number, peak: string,
  dates: [string, string][], seasons: [string, string, string, string][]): string {
  const t0 = filmDate(span[0]).getTime();
  const t1 = filmDate(span[1]).getTime();
  const x = (day: string) => Math.round(((filmDate(day).getTime() - t0) / (t1 - t0)) * width * 10) / 10;
  const green = (v: number) => Math.round((150 - ((v - 0.15) / 0.45) * 110) * 10) / 10;
  const water = (v: number) => Math.round((150 - (v / top) * 110) * 10) / 10;
  const narrow = width < 420;
  const out = [`<text x="0" y="14">${narrow ? "Green land (line), open water (bars)" : "Greenness of the land (line), open water in hectares (bars)"}</text>`,
    `<line x1="0" x2="${width}" y1="150" y2="150" stroke="#ffffff55"/>`,
    `<polyline fill="none" stroke="#9fdc7c" stroke-width="3" points="${greens.map(([d, v]) => `${x(d)},${green(v)}`).join(" ")}"/>`];
  for (const f of frames) if (f.ha) out.push(`<rect x="${x(f.day) - 6}" width="12" y="${water(f.ha)}" height="${150 - water(f.ha)}" fill="#4cc9f5"/>`);
  out.push(`<text x="${x(peak) + 11}" y="34">${top} ha</text>`);
  for (const [d, label] of dates) out.push(`<text x="${x(d)}" y="168">${label}</text>`);
  for (const [a, b, label, fill] of seasons) {
    out.push(`<rect x="${x(a)}" width="${Math.max(0, x(b) - x(a) - 2)}" y="178" height="24" fill="${fill}"/><text x="${x(a) + 6}" y="195" class="film-life">${label}</text>`);
  }
  const cur = x(frames[Math.max(0, Math.min(frames.length - 1, at))].day);
  out.push(`<line x1="${cur}" x2="${cur}" y1="24" y2="206" stroke="#fff" stroke-width="2"/>`);
  return out.join("");
}

/** The sea's chart: water in the picture north and south of the peninsula, by year. */
export function seaChart(width: number, at: number): string {
  const year = (day: string) => Number(day.slice(0, 4)) + (Number(day.slice(4, 6)) - 1) / 12;
  const x = (y: number) => Math.round(((y - 1973) / 49) * width * 10) / 10;
  const h = (v: number) => Math.round((150 - (v / 5400) * 110) * 10) / 10;
  const line = (side: "north" | "south", colour: string) =>
    `<polyline fill="none" stroke="${colour}" stroke-width="3" points="${SEA_FRAMES.map((f) => `${x(year(f.day))},${h(f[side])}`).join(" ")}"/>`;
  const out = [`<text x="0" y="14">${width < 420 ? "Water in the picture, km²" : "Water in the picture, square kilometers"}</text>`,
    `<line x1="0" x2="${width}" y1="150" y2="150" stroke="#ffffff55"/>`, line("south", "#e0a26d"), line("north", "#4cc9f5"),
    `<text x="${x(1976)}" y="${h(5300)}">south</text>`, `<text x="${x(2012)}" y="${h(2900)}">north</text>`];
  for (const y of [1973, 1987, 2005, 2021]) out.push(`<text x="${Math.min(x(y), width - 32)}" y="168">${y}</text>`);
  for (const [a, b, label, fill] of [[1973, 1987, "one sea", "#4cc9f5"], [1987, 2005.6, "two seas", "#e0a26d"], [2005.6, 2022, "a dam", "#4cc9f5"]] as [number, number, string, string][]) {
    out.push(`<rect x="${x(a)}" width="${Math.max(0, x(b) - x(a) - 2)}" y="178" height="24" fill="${fill}"/><text x="${x(a) + 6}" y="195" class="film-life">${label}</text>`);
  }
  const cur = x(year(SEA_FRAMES[Math.max(0, Math.min(SEA_FRAMES.length - 1, at))].day));
  out.push(`<line x1="${cur}" x2="${cur}" y1="24" y2="206" stroke="#fff" stroke-width="2"/>`);
  return out.join("");
}

/** Wires up the film in root; returns a function that plays it from the start (a shared link). */
export function initFilm(root: HTMLElement): (() => void) | null {
  const film = root.querySelector<HTMLElement>(".film");
  if (!film) return null;
  const spec = FILMS[film.getAttribute("data-film") || ""] || FILMS["club-lagoon"];
  const frames = spec.frames;
  const q = <T extends Element>(s: string) => film.querySelector<T>(s)!;
  const view = q<HTMLElement>(".film-view");
  const water = q<HTMLElement>(".film-water");
  const range = q<HTMLInputElement>(".film-range");
  const chart = q<SVGElement>(".film-chart");
  const playBtn = q<HTMLButtonElement>('[data-film-do="play"]');
  const waterBtn = q<HTMLButtonElement>('[data-film-do="water"]');
  const wettest = spec.extra.frame;
  const pics: (HTMLImageElement | null)[] = frames.map((_f, i) => (i ? null : q<HTMLImageElement>(".film-pic")));
  let k = 0;
  let timer: any = null;
  let outline = false;
  // the other pictures load when they are first needed, not with the page
  const pic = (i: number): HTMLImageElement | null => {
    const f = frames[i];
    if (!f) return null;
    if (!pics[i]) {
      const m = new Image(900, 900);
      m.className = "film-pic";
      m.alt = `${spec.alt}, ${filmDateText(f.day)}`;
      m.src = spec.image(f.day);
      view.insertBefore(m, water);
      pics[i] = m;
    }
    return pics[i];
  };
  const draw = () => { chart.innerHTML = spec.chart(chart.clientWidth || 480, k); };
  const go = (n: number) => {
    k = Math.max(0, Math.min(frames.length - 1, n));
    const f = frames[k];
    const m = pic(k)!;
    // the day before stays until this one has loaded
    const show = () => { if (pics[k] === m) pics.forEach((p, i) => p && p.classList.toggle("on", i === k)); };
    if (m.complete) show(); else m.addEventListener("load", show, { once: true });
    if (k || timer) pic(k + 1);
    range.value = String(k);
    range.setAttribute("aria-valuetext", filmDateText(f.day));
    q("[data-film-date]").textContent = filmDateText(f.day);
    q("[data-film-water]").textContent = spec.tag(k);
    q("[data-film-title]").textContent = f.title;
    q("[data-film-text]").textContent = f.text;
    // the question belongs to the first picture; the chart, which gives the answer away, takes its place after that
    q<HTMLElement>(".film-ask").hidden = k > 0;
    chart.toggleAttribute("hidden", k === 0);
    water.hidden = !(outline && k === wettest);
    waterBtn.textContent = water.hidden ? spec.extra.label : "Hide the outline";
    waterBtn.setAttribute("aria-pressed", String(!water.hidden));
    draw();
  };
  const stop = () => {
    clearInterval(timer);
    timer = null;
    playBtn.textContent = k === frames.length - 1 ? "▶ Play again" : `▶ ${spec.play}`;
  };
  const play = () => {
    if (timer) { stop(); return; }
    timer = setInterval(() => { if (k < frames.length - 1) go(k + 1); if (k >= frames.length - 1) stop(); }, FILM_STEP_MS);
    go(k === frames.length - 1 ? 0 : k);
    playBtn.textContent = "❚❚ Pause";
  };
  film.addEventListener("click", (e: any) => {
    const b = e.target && e.target.closest ? e.target.closest("[data-film-do], [data-film-guess]") : null;
    if (!b) return;
    const guess = b.getAttribute("data-film-guess");
    if (guess !== null) {
      q("[data-film-answer]").textContent = spec.guesses[Number(guess)]?.[1] || "";
      markGuesses([...film.querySelectorAll<HTMLElement>("[data-film-guess]")], b, (x) => /^Yes\b/.test(spec.guesses[Number(x.dataset.filmGuess)]?.[1] || ""));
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
