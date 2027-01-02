// 2026-12-25: the dorado story's before and after: the Madeira at its two dams, Santo Antônio and Jirau, in July 2009
// (building begun, the river still open) and July 2018, with what two studies measured upstream. A slider wipes from one year to
// the other. Landsat 5 and 8 (30 m, 32 km across), courtesy of the U.S. Geological Survey; files of the site
// (stories-media/madeira/), so no other service is asked. The same pictures lie on the map in the story's own steps.
// Sources: Hauser et al. 2024 (doi 10.1111/conl.13046, CC BY): 66 of 84 dorado caught in the upper Madeira in 2005 to
// 2009 had hatched there, grown up in the estuary and come back; of 58 caught above the dams in 2015, 3 had, all before the
// river was closed in September 2011. Van Damme et al. 2019 (doi 10.1590/1982-0224-20190118, CC BY): kilograms a
// fisher caught in a day on the Ichilo in Bolivia, mean 0.78 in 1998 to 2007, under 0.13 each year in 2015 to 2017.
// The firms that run the dams dispute that the dams caused the fall (Mongabay, March 2019): the story says so.
import { markGuesses } from "./storyfilm.ts"; // 2027-01-02

export interface Dam { id: string; name: string; before: string; after: string; mark: [number, number]; corners: [number, number][] }

export const DAMS: Dam[] = [
  { id: "santo", name: "Santo Antônio", before: "July 15, 2009", after: "July 24, 2018", mark: [77, 38.5],
    corners: [[-64.17502, -8.68488], [-63.88418, -8.68567], [-63.88487, -8.97508], [-64.17594, -8.97426]] },
  { id: "jirau", name: "Jirau", before: "July 22, 2009", after: "July 15, 2018", mark: [75, 36],
    corners: [[-64.86486, -9.15463], [-64.57373, -9.15601], [-64.57502, -9.44534], [-64.86639, -9.44391]] },
];

export function damImage(id: string, year: 2009 | 2018): string {
  return `/stories-media/madeira/${DAMS.some((d) => d.id === id) ? id : DAMS[0].id}-${year}.jpg`;
}

function esc(s: unknown): string {
  return String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function bar(label: string, share: number, value: string): string {
  return `<div class="dams-bar"><span>${esc(label)}</span><u><i style="width:${Math.max(2, Math.round(share * 100))}%"></i></u><b>${esc(value)}</b></div>`;
}

export function damsHtml(): string {
  const d = DAMS[0];
  return `<div class="story-dark dams" data-film="dams"><div class="film">
    <div class="film-left">
      <div class="film-view dams-view">
        <img class="dams-before" src="${damImage(d.id, 2009)}" alt="The Madeira River at Santo Antônio in July 2009: a narrow brown river, with building begun on its banks" loading="lazy" width="1000" height="1000" />
        <img class="dams-after" src="${damImage(d.id, 2018)}" alt="The same place in July 2018: a dam across the river and a wide lake behind it" loading="lazy" width="1000" height="1000" style="clip-path:inset(0 0 0 50%)" />
        <span class="dams-line" style="left:50%" aria-hidden="true"></span>
        <span class="dams-mark" style="left:${d.mark[0]}%;top:${d.mark[1]}%" data-dams-mark>${esc(d.name)} dam</span>
      </div>
      <input type="range" class="film-range" min="0" max="100" value="50" aria-label="Wipe between 2009 and 2018" />
      <p class="dams-dates"><b data-dams-before>${esc(d.before)}</b><b data-dams-after>${esc(d.after)}</b></p>
      <div class="film-row" role="group" aria-label="Dam">${DAMS.map((x, i) => `<button type="button" class="film-btn" data-dam="${i}" aria-pressed="${i === 0}">${esc(x.name)}</button>`).join("")}</div>
      <p class="film-note">Drag across the picture. Each view is 32 km wide. Landsat pictures courtesy of the U.S. Geological Survey.</p>
    </div>
    <div class="film-right">
      <h4>Before the dams, 66 of 84 dorado caught upstream had hatched there, grown up near the Atlantic, and swum all the way back.</h4>
      <p>Their ear stones keep a chemical record of the waters they lived in. In 2015, with both dams closed, scientists checked 58 more. How many had made the journey?</p>
      <div class="film-row"><button type="button" class="film-btn" data-dams-guess="45">45 of 58</button>
        <button type="button" class="film-btn" data-dams-guess="20">20 of 58</button>
        <button type="button" class="film-btn" data-dams-guess="3">3 of 58</button></div>
      <div class="dams-answer" aria-live="polite" data-dams-answer hidden>
        <p><span data-dams-verdict></span> Three, and all three had come back before the river was closed in September 2011. The other 55 had never left the Madeira.</p>
        <p class="dams-head">Dorado that had made the full journey</p>
        ${bar("2005 to 2009", 0.79, "79%")}${bar("2015", 0.05, "5%")}
        <p class="dams-head">Dorado caught per fisher per day in Bolivia, some 1,500 km upstream</p>
        ${bar("1998 to 2007", 1, "0.78 kg")}${bar("2015 to 2017", 0.166, "under 0.13 kg")}
        <p class="film-note">The firms that run the dams dispute that the dams caused the fall. Sources: <a href="https://doi.org/10.1111/conl.13046">Hauser and others 2024</a>, <a href="https://doi.org/10.1590/1982-0224-20190118">Van Damme and others 2019</a>, <a href="https://news.mongabay.com/2019/03/brazil-madeira-river-dams-may-spell-doom-for-amazons-marathon-catfish-studies">the firms' view</a>.</p>
      </div>
    </div>
  </div></div>`;
}

export function initDams(root: HTMLElement): void {
  const box = root.querySelector<HTMLElement>(".dams");
  if (!box) return;
  const q = <T extends Element>(s: string) => box.querySelector<T>(s)!;
  const view = q<HTMLElement>(".dams-view");
  const before = q<HTMLImageElement>(".dams-before");
  const after = q<HTMLImageElement>(".dams-after");
  const line = q<HTMLElement>(".dams-line");
  const mark = q<HTMLElement>(".dams-mark");
  const range = q<HTMLInputElement>(".film-range");
  const wipe = (pc: number) => {
    const v = Math.max(0, Math.min(100, Math.round(pc)));
    range.value = String(v);
    range.setAttribute("aria-valuetext", v <= 5 ? "all 2018" : v >= 95 ? "all 2009" : `2009 on the left ${v}%, 2018 on the right`);
    after.style.clipPath = `inset(0 0 0 ${v}%)`;
    line.style.left = `${v}%`;
  };
  range.addEventListener("input", () => wipe(Number(range.value)));
  const drag = (e: PointerEvent) => { const r = view.getBoundingClientRect(); wipe(((e.clientX - r.left) / r.width) * 100); };
  view.addEventListener("pointerdown", (e) => { drag(e); try { view.setPointerCapture(e.pointerId); } catch (_err) { /* gone */ } });
  view.addEventListener("pointermove", (e) => { if (e.buttons) drag(e); });
  view.addEventListener("dragstart", (e) => e.preventDefault());
  box.addEventListener("click", (e: any) => {
    const b = e.target && e.target.closest ? e.target.closest("[data-dam], [data-dams-guess]") : null;
    if (!b) return;
    const guess = b.getAttribute("data-dams-guess");
    if (guess !== null) {
      q("[data-dams-verdict]").textContent = guess === "3" ? "Yes." : "Far fewer.";
      q<HTMLElement>("[data-dams-answer]").hidden = false;
      markGuesses([...box.querySelectorAll<HTMLElement>("[data-dams-guess]")], b, (x) => x.dataset.damsGuess === "3");
      return;
    }
    const d = DAMS[Number(b.getAttribute("data-dam"))] || DAMS[0];
    before.src = damImage(d.id, 2009);
    before.alt = `The Madeira River at ${d.name} on ${d.before}`;
    after.src = damImage(d.id, 2018);
    after.alt = `The same place on ${d.after}, with the dam`;
    mark.textContent = `${d.name} dam`;
    mark.style.left = `${d.mark[0]}%`;
    mark.style.top = `${d.mark[1]}%`;
    q("[data-dams-before]").textContent = d.before;
    q("[data-dams-after]").textContent = d.after;
    box.querySelectorAll("[data-dam]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
  });
}
