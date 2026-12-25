// 2026-12-25: /story: plays a visitor's map story, which is read from the link itself (storycode.ts). The words stand beside
// the map, one step at a time. Steps that differ only in place, colours, years or background are shown on the same map,
// which flies there; a step with another fish or another map gets a new frame, made ready behind the one on show.
import { decodeStory, escapeText, frameUrl, paragraphs, readingMs, sameMap, shiftZoom, sourcesHtml, zoomShift } from "./storycode.ts";
import type { StoryStep, UserStory } from "./storycode.ts";
import { recordPhotos, stepPhotoHtml } from "./storyphoto.ts";

interface MapFrame { el: HTMLIFrameElement; view: string; ready: boolean; step: number; failed?: boolean }

const DRAWN_LIMIT_MS = 30000;

/** Whether this page stands in a frame on another site (photos with a non-commercial licence are then only linked). */
function onOtherSite(): boolean {
  if (window.parent === window) return false;
  try { return window.parent.location.origin !== window.location.origin; } catch (_err) { return true; }
}

function startPlayer(root: HTMLElement, story: UserStory): void {
  const steps = story.steps;
  const foreign = onOtherSite();
  document.title = `${story.title || "A map story"} · basinmap.org`;
  root.innerHTML = `
    <section class="play-words" aria-label="The story">
      <div class="play-scroll" id="play-scroll">
        <h1></h1><p class="play-by"></p><div class="play-intro"></div>
        <div aria-live="polite"><p class="play-count"></p><h2></h2><div class="play-text"></div></div>
        <figure class="play-photo" hidden></figure>
        <div class="play-end" hidden>
          ${story.sources ? `<h3>Sources given by the author</h3>${sourcesHtml(story.sources)}` : ""}
          <div class="play-end-row"><a class="sp-btn" id="play-full" target="_blank" rel="noopener">Explore the full map</a>
          <a class="sp-btn" id="play-copy" target="_blank" rel="noopener">Make a story from this one</a></div>
        </div>
      </div>
      <div class="play-foot">
        <div class="play-bar" aria-hidden="true"><i></i></div>
        <div class="play-nav"><button type="button" class="sp-btn" id="play-back">Back</button>
          <button type="button" class="sp-btn sp-primary" id="play-next">Next</button>
          <button type="button" class="sp-btn" id="play-auto" aria-pressed="false" title="Go through the story by itself">▶ Play</button></div>
        <p class="play-who">Made by a visitor. basinmap.org has not checked the words; the records on the map are GBIF's.</p>
      </div>
    </section>
    <section class="play-stage" aria-label="Map"><p class="play-wait" role="status">Loading the map…</p></section>`;
  const q = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const stage = q(".play-stage");
  q("h1").textContent = story.title || "A map story";
  q(".play-by").textContent = story.author ? `by ${story.author}` : "";
  q(".play-intro").innerHTML = paragraphs(story.intro);
  q<HTMLAnchorElement>("#play-copy").href = `/story-maker#s=${location.hash.replace(/^#/, "").replace(/^s=/, "")}`;

  let at = -1;
  let shown: MapFrame | null = null;
  let next: MapFrame | null = null;
  let auto = false;
  let autoTimer: any = null;
  let photoFor = 0;
  const wait = (on: boolean) => { q(".play-wait").hidden = !on; };
  const forStage = (s: StoryStep) => shiftZoom(s.view, zoomShift(s.size, [stage.clientWidth, stage.clientHeight]));
  const site = (f: MapFrame): any => { try { return (f.el.contentWindow as any).basinmapStory; } catch (_err) { return null; } };

  const open = (i: number): MapFrame => {
    const el = document.createElement("iframe");
    el.title = `Map of step ${i + 1}`;
    el.setAttribute("allow", "fullscreen");
    el.src = frameUrl(forStage(steps[i]));
    el.tabIndex = -1;
    const f: MapFrame = { el, view: steps[i].view, ready: false, step: i };
    stage.appendChild(el);
    setTimeout(() => arrived(f), DRAWN_LIMIT_MS); // shown as it is rather than never
    return f;
  };
  const drop = (f: MapFrame | null) => f?.el.remove();

  function arrived(f: MapFrame): void {
    if (f.ready || !f.el.isConnected) return;
    f.ready = true;
    if (f === next && f.step === at) present(f);
    if (f === shown) settle(f);
  }
  /** The frame made ready behind comes to the front. */
  function present(f: MapFrame): void {
    const old = shown;
    shown = f;
    if (next === f) next = null;
    f.el.classList.add("on");
    f.el.removeAttribute("tabindex");
    if (old && old !== f) setTimeout(() => drop(old), 450);
    settle(f);
  }
  function settle(f: MapFrame): void {
    wait(false);
    f.el.classList.add("on");
    const s = steps[f.step];
    if (s.basin || s.layers || s.off) void site(f)?.show({ view: s.view, basin: s.basin, layers: s.layers, off: s.off }, false);
    prepare();
    queueAuto();
  }
  /** Where the screen is large enough for two maps, the next step's is loaded ahead when it needs one of its own. */
  function prepare(): void {
    const s = steps[at + 1];
    if (!s || next || !shown || window.innerWidth <= 760 || sameMap(steps[at].view, s.view)) return;
    next = open(at + 1);
  }
  function queueAuto(): void {
    clearTimeout(autoTimer);
    if (!auto || !shown || shown.step !== at) return;
    autoTimer = setTimeout(() => { if (at < steps.length - 1) go(at + 1); else setAuto(false); }, readingMs(steps[at]));
  }
  function setAuto(on: boolean): void {
    auto = on;
    const b = q("#play-auto");
    b.textContent = on ? "❚❚ Pause" : "▶ Play";
    b.setAttribute("aria-pressed", String(on));
    if (on && at === steps.length - 1) go(0); else queueAuto();
  }

  function words(i: number): void {
    const s = steps[i];
    q(".play-count").textContent = `${i + 1} of ${steps.length}`;
    q("h2").textContent = s.heading;
    q("h2").hidden = !s.heading;
    q(".play-text").innerHTML = paragraphs(s.text);
    q(".play-intro").hidden = i > 0 || !story.intro;
    q(".play-end").hidden = i < steps.length - 1;
    q(".play-bar i").style.width = `${((i + 1) / steps.length) * 100}%`;
    q<HTMLButtonElement>("#play-back").disabled = i === 0;
    q("#play-next").textContent = i === steps.length - 1 ? "Restart" : "Next";
    q<HTMLAnchorElement>("#play-full").href = `/?${s.view}`;
    q("#play-scroll").scrollTop = 0;
    const fig = q(".play-photo");
    fig.hidden = true;
    fig.innerHTML = "";
    const mine = ++photoFor;
    if (s.photo) void recordPhotos(s.photo.record, foreign).then((list) => {
      const p = list && (list[s.photo!.n] || list[0]);
      if (mine !== photoFor || !p) return;
      fig.innerHTML = stepPhotoHtml(p);
      fig.querySelector("img")?.addEventListener("error", () => { fig.hidden = true; }, { once: true });
      fig.hidden = false;
    });
  }

  function go(i: number): void {
    if (i < 0 || i >= steps.length || i === at) return;
    clearTimeout(autoTimer);
    at = i;
    words(i);
    const s = steps[i];
    if (next && next.step === i) { // already on its way
      if (next.ready) present(next); else wait(true);
      return;
    }
    if (shown && shown.ready && sameMap(shown.view, s.view) && site(shown)) {
      if (next) { drop(next); next = null; }
      shown.view = s.view;
      shown.step = i;
      const f = shown;
      wait(false);
      void Promise.resolve(site(f).show({ view: forStage(s), basin: s.basin, layers: s.layers, off: s.off }, true)).then(() => { if (f === shown && f.step === at) { prepare(); queueAuto(); } });
      return;
    }
    drop(next);
    next = open(i);
    wait(true);
  }

  window.addEventListener("message", (e: MessageEvent) => {
    if (e.origin !== location.origin || !e.data) return;
    if (e.data.type !== "basinmap:drawn" && e.data.type !== "basinmap:mapUnavailable") return;
    for (const f of [next, shown]) if (f && f.el.contentWindow === e.source) arrived(f);
  });
  q("#play-next").addEventListener("click", () => { setAuto(false); go(at === steps.length - 1 ? 0 : at + 1); });
  q("#play-back").addEventListener("click", () => { setAuto(false); go(at - 1); });
  q("#play-auto").addEventListener("click", () => setAuto(!auto));
  document.addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || (e.target as HTMLElement).closest?.("input, textarea")) return;
    if (e.key === "ArrowRight" && at < steps.length - 1) { setAuto(false); go(at + 1); }
    if (e.key === "ArrowLeft") { setAuto(false); go(at - 1); }
  });
  go(0);
}

if (typeof document !== "undefined") {
  const root = document.getElementById("story");
  if (root) {
    if (window.parent !== window) document.documentElement.classList.add("framed");
    const read = async () => {
      const story = await decodeStory(location.hash, new Date().toISOString().slice(0, 10));
      if (story) story.steps = story.steps.filter((s) => s.view);
      if (story && story.steps.length) { startPlayer(root, story); return; }
      const none = !location.hash;
      root.innerHTML = `<div class="play-broken"><h1>${none ? "No story in this link" : "This link does not hold a whole story"}</h1>
        <p>${none ? "A story's link carries the story after the # sign." : escapeText("The link may have been cut short on its way: some mail and chat programs shorten long links. Ask for it again, or for the story as a file, which the story maker can open.")}</p>
        <p><a class="sp-btn sp-primary" href="/story-maker">Make a map story</a> <a class="sp-btn" href="/stories.html">See the map stories</a></p></div>`;
    };
    void read();
    window.addEventListener("hashchange", () => location.reload()); // another story pasted into the address
  }
}
