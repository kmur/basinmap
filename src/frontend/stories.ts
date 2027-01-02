// 2026-12-14: the Stories page (/stories): the map stories grouped by the question they answer, each played full
// size with its tour. One map plays at a time (browsers allow only a few live maps). Code to embed a story stays on
// /embed. Runs only in a browser (build_dist loads modules in Node).
// 2026-12-14: every story in the same wide frame (Florida's tall embed frame squeezed the map behind its panels); the
// preview stays behind the frame, with "Loading the map…", until the map says it has drawn (basinmap:drawn); a story
// scrolled out of view has its tour stopped (basinmap:stop-tour), the map left as it is.
import { fetchWithin } from "./fetchwithin.ts";
import { LEAD_STORY, STORY_GROUPS, storyById, storyEmbedView, storyFullUrl, storyHeadline, storyIdFromPath, storyIsFull, storyPage, storyMailto, storyPlayUrl, storyReaderText,
  storyShareUrl } from "./storydata.ts";
import type { OwnPhoto } from "./storydata.ts";
import { embedCode, wordpressShortcode } from "./embed.ts";
import { FILMS, filmHtml, initFilm } from "./storyfilm.ts";
import { damsHtml, initDams } from "./storydams.ts";
import { gbifImageCacheUrl, photoCreditHtml, photosFromOccurrence } from "./photos.ts";

function esc(s: unknown): string {
  return String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** The story that opens the page. 2026-12-25: ?lead=<id> shows the page with another that has a picture strip (storyfilm.ts FILMS). */
const LEAD = ((): string => {
  const asked = typeof location === "undefined" ? "" : new URLSearchParams(location.search).get("lead") || "";
  return Object.hasOwn(FILMS, asked) ? asked : LEAD_STORY;
})();

/** 2026-12-24: the lead story, open at the top of the page: its pictures, not a map behind a Play button. */
function leadHtml(): string {
  const s = STORY_GROUPS.flatMap((g) => g.stories).find((x) => x.id === LEAD);
  const ex = s ? storyById(s.id) : null;
  if (!s || !ex) return "";
  return `<article class="story story-lead" id="${esc(s.id)}">
      <h2>${esc(storyHeadline(s.id))}</h2>
      <p class="lede">${esc(s.lede)}</p>
      ${filmHtml(s.id)}
      ${s.photo ? `<figure class="story-photo" data-occ="${esc(s.photo.occurrence)}" data-media="${esc(s.photo.media || 0)}" data-caption="${esc(s.photo.caption || "")}" hidden></figure>` : ""}
      <details><summary>Read the story</summary><p>${esc(storyReaderText(s.id))}</p></details>
      <p class="film-source">${FILMS[s.id]?.sources || ""}</p>
      <p class="story-links"><button type="button" class="linklike share-toggle" aria-expanded="false">Share ⤴</button> <a href="${esc(storyFullUrl(ex.view))}">See it on the full map ↗</a> · <a href="/embed#ex-${esc(s.id)}">Put it on your site</a></p>
      <div class="story-share" hidden></div>
    </article>`;
}

type Story = (typeof STORY_GROUPS)[number]["stories"][number];

/** 2026-12-27: a photo kept on this site (OwnPhoto), and its credit in the form of photoCreditHtml. */
export function ownCreditHtml(p: OwnPhoto): string {
  return `Photo: © ${esc(p.creator)} · <a href="${esc(p.licenceUrl)}" target="_blank" rel="noopener noreferrer license">${esc(p.licence)}</a> · <a href="${esc(p.source)}" target="_blank" rel="noopener noreferrer">source</a> · ${esc(p.via)}`;
}
export function ownPhotoHtml(p: OwnPhoto, caption: string): string {
  return `<a href="${esc(p.source)}" target="_blank" rel="noopener noreferrer"><img src="${esc(p.src)}" alt="${esc(p.alt)}" loading="lazy" width="${esc(p.width)}" height="${esc(p.height)}" /></a><figcaption>${caption ? `${esc(caption)} ` : ""}${ownCreditHtml(p)}</figcaption>`;
}

/** 2026-12-25: a story's card: a picture of its fish (its map where it has no photo) and the question it answers. The
 * credit stands beside the link, not in it. */
function cardHtml(s: Story): string {
  const ex = storyById(s.id);
  if (!ex) return "";
  const photo = s.photo && /^\d+$/.test(s.photo.occurrence)
    ? ` data-occ="${esc(s.photo.occurrence)}" data-media="${esc(s.photo.media || 0)}"` : "";
  const own = s.photo?.own;
  return `<li class="card" data-story="${esc(s.id)}">
      <div class="card-pic${s.photo?.whole ? " whole" : ""}"${photo} data-src="${esc(ex.view)}">${own ? `<img src="${esc(own.src)}" alt="" loading="lazy" />` : ""}</div>
      <div class="card-text"><h3><a href="#${esc(s.id)}" aria-expanded="false" aria-controls="${esc(s.id)}">${esc(s.ask || storyHeadline(s.id))}</a></h3>
        <p>${esc(s.ask ? storyHeadline(s.id) : s.lede)}</p></div>
      <p class="card-credit">${own ? ownCreditHtml(own) : ""}</p>
    </li>`;
}

/** The next story on the same page, after the last one the first. */
function nextHtml(id: string): string {
  const page = storyPage(id);
  const list = STORY_GROUPS.flatMap((g) => g.stories).filter((x) => x.id !== LEAD && storyPage(x.id) === page);
  const next = list[(list.findIndex((x) => x.id === id) + 1) % list.length];
  return next ? `<p class="story-next">Next: <a href="#${esc(next.id)}">${esc(next.ask || storyHeadline(next.id))}</a></p>` : "";
}

/** The story itself, shut until its card is pressed. */
function articleHtml(s: Story): string {
  const ex = storyById(s.id);
  if (!ex) return "";
  // 2026-12-14: a How do I…? tour plays the whole site (its tools), in a taller frame; it is not an embed
  const full = Boolean(s.full);
  return `<li class="story-slot" hidden><article class="story${full ? " story-how" : ""}" id="${esc(s.id)}" tabindex="-1">
        <button type="button" class="card-close" aria-label="Close this ${full ? "guide" : "story"}">×</button>
        <h3>${esc(storyHeadline(s.id))}</h3>
        <p class="lede">${esc(s.lede)}</p>
        ${s.id === "cons-dorado" ? damsHtml() : ""}
        <div class="story-frame${full ? " full-site" : ""}" data-src="${esc(storyPlayUrl(ex.view, s.id))}" data-title="${esc(ex.name || ex.title)}">
          ${playButton(full)}
        </div>
        ${s.answer ? `<p class="story-answer"><strong>In short.</strong> ${esc(s.answer)}</p>` : ""}
        ${s.go ? `<p class="story-go"><a class="btn" href="${esc(s.go.href)}">${esc(s.go.label)}</a></p>` : ""}
        ${/* the card shows the fish; its caption comes after the map, so that a late photo does not push the map away */ ""}${s.photo?.own ? `<figure class="story-photo">${ownPhotoHtml(s.photo.own, s.photo.caption || "")}</figure>` : ""}${s.photo && /^\d+$/.test(s.photo.occurrence) ? `<figure class="story-photo" data-occ="${esc(s.photo.occurrence)}" data-media="${esc(s.photo.media || 0)}" data-caption="${esc(s.photo.caption || "")}" hidden></figure>` : ""}
        ${s.scan ? `<figure class="story-scan${s.scan.facing ? " story-spread" : ""}"><a href="${esc(s.scan.href)}"><img src="${esc(s.scan.src)}" alt="${esc(s.scan.alt)}" width="${esc(s.scan.width)}" height="${esc(s.scan.height)}" loading="lazy" />${s.scan.facing ? `<img src="${esc(s.scan.facing.src)}" alt="${esc(s.scan.facing.alt)}" width="${esc(s.scan.facing.width)}" height="${esc(s.scan.facing.height)}" loading="lazy" />` : ""}</a><figcaption>${esc(s.scan.caption)} <a href="${esc(s.scan.href)}">${esc(s.scan.credit)}</a>. ${esc(s.scan.from)}</figcaption></figure>` : ""}
        <details><summary>Read the story</summary><p>${esc(storyReaderText(s.id))}</p></details>
        <p class="story-links"><button type="button" class="linklike share-toggle" aria-expanded="false">Share ⤴</button> <a href="${esc(storyFullUrl(ex.view))}">${full ? "Try it yourself ↗" : "Open on the full map ↗"}</a>${full ? "" : ` · <a href="/embed#ex-${esc(s.id)}">Put it on your site</a>`}</p>
        <div class="story-share" hidden></div>
        ${nextHtml(s.id)}
      </article></li>`;
}

function playButton(full: boolean): string {
  return `<button type="button" class="btn play">▶ ${full ? "Show me" : "Play the story"}</button>`;
}

/** The Stories page, or (page "how") the How do I…? tours on their own page (build_dist.py makes how-to.html). */
export function storiesHtml(page: "stories" | "how" = "stories"): string {
  const groups = STORY_GROUPS.filter((g) => (g.id === "how") === (page === "how"));
  const grid = (all: Story[]) => {
    const stories = all.filter((s) => s.id !== LEAD);
    return `<ul class="cards${stories.length === 5 ? " cards-five" : ""}">${stories.map((s) => cardHtml(s) + articleHtml(s)).join("")}</ul>`;
  };
  if (page === "how") return groups.map((g) => `<section id="${esc(g.id)}">${grid(g.stories)}</section>`).join("");
  const toc = `<nav class="toc" id="kinds" aria-label="Jump to a kind of story"><p class="toc-say">Jump to</p><ul>${groups.map((g) => `<li><a href="#${g.id}">${esc(g.question)}</a></li>`).join("")}</ul></nav>`;
  return leadHtml() + toc
    + groups.map((g) => `<section id="${esc(g.id)}"><h2>${esc(g.question)}</h2><p class="lead">${esc(g.blurb)}</p>${grid(g.stories)}<p class="toc-back"><a href="#kinds">↑ All kinds of story</a></p></section>`).join("");
}

/** 2026-12-22: how far to scroll so that a playing frame, with the step bar at its foot, is on screen. Its top stays on
 *  screen too: 0 when it fits already, and less than the whole way when it is taller than the window. */
export function scrollToShow(top: number, bottom: number, windowHeight: number, gap = 12): number {
  if (top < gap) return Math.round(top - gap);
  return Math.max(0, Math.round(Math.min(bottom - windowHeight + gap, top - gap)));
}

/** Every playing map but this one goes back to its picture. */
function stopOthers(frame: HTMLElement | null): void {
  document.querySelectorAll<HTMLElement>(".story-frame.playing").forEach((f) => {
    if (f === frame) return;
    if (f.classList.contains("expanded")) setExpanded(f, false);
    f.classList.remove("playing");
    f.innerHTML = playButton(f.classList.contains("full-site"));
  });
}

let webgl: boolean | null = null;
/** Whether this browser can draw the map at all; asked once. */
function canDrawMaps(): boolean {
  if (webgl === null) {
    try { const c = document.createElement("canvas"); const gl = c.getContext("webgl2") || c.getContext("webgl"); webgl = Boolean(gl); (gl as any)?.getExtension("WEBGL_lose_context")?.loseContext(); }
    catch (_err) { webgl = false; }
  }
  return webgl;
}

/** 2027-01-02: without WebGL a story's moving map cannot play: its picture stays, the whole text opens below, and the map's address
 *  leads to the simple map, which works there. A How do I…? tour is the whole site and opens in its own page. */
function withoutMap(frame: HTMLElement): void {
  const art = frame.closest("article"), link = art?.querySelector<HTMLAnchorElement>(".story-links a[href]")?.getAttribute("href") || "/";
  frame.classList.add("still");
  frame.innerHTML = `<p class="story-nomap" role="status"><strong>This browser cannot play the moving map.</strong> It needs WebGL graphics. The story is written out below; <a href="${esc(link)}">a simple map of the same place</a> opens without it.</p>`;
  const text = art?.querySelector("details");
  if (text) text.open = true;
}

function play(frame: HTMLElement): void {
  stopOthers(frame); // one map at a time
  if (!canDrawMaps()) { withoutMap(frame); return; }
  const src = frame.getAttribute("data-src") || "";
  frame.classList.add("playing", "loading");
  frame.innerHTML = `<span class="story-loading" role="status">Loading the map…</span><iframe src="${esc(src)}" title="${esc(frame.getAttribute("data-title") || "basinmap.org story")}" loading="eager" allow="fullscreen" allowfullscreen></iframe>`;
  setTimeout(() => frame.classList.remove("loading"), 12000);
  watchOutOfView(frame);
  // 2026-12-15: on a phone a How do I…? tour (the whole site, with its panels and dialogs) opens filling the screen
  if (frame.classList.contains("full-site") && window.innerWidth <= 700) setExpanded(frame, true);
  else {
    const r = frame.getBoundingClientRect(); // playing, the frame is taller than its picture was
    const by = scrollToShow(r.top, r.bottom, window.innerHeight);
    const still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (by) window.scrollBy({ top: by, behavior: still ? "auto" : "smooth" });
  }
}

/** 2026-12-14: the Share panel under a story: its link (copy, or the phone's share sheet), an email, and code to
 * embed it with its own tour. */
export function shareHtml(id: string, origin: string): string {
  const ex = storyById(id);
  if (!ex) return "";
  const head = storyHeadline(id);
  const lede = (STORY_GROUPS.flatMap((g) => g.stories).find((x) => x.id === id) || { lede: "" }).lede;
  const url = storyShareUrl(origin, id);
  const view = `${String(origin).replace(/\/+$/, "")}${storyEmbedView(ex.view, id)}`;
  const full = Boolean(STORY_GROUPS.flatMap((g) => g.stories).find((x) => x.id === id)?.full);
  const code = embedCode(view, ex.name || head, "responsive", 520);
  const wp = wordpressShortcode(view, ex.name || head, "responsive", 520);
  return `<p class="share-row"><label>Link <input type="text" readonly value="${esc(url)}" /></label>
      <button type="button" class="btn btn-small" data-copy="${esc(url)}">Copy link</button>
      <a class="btn btn-small" href="${esc(storyMailto(head, lede, url))}">Email</a>
      <button type="button" class="btn btn-small native-share" hidden>Share…</button></p>
    <p class="share-note">The link opens this story and plays it; shared, it shows the story's own title and picture.</p>
    ${full ? "" : `<details><summary>Embed it on a website</summary>
      <p class="share-note">Plays this story's own tour. Any website (HTML):</p>
      <textarea readonly rows="4">${esc(code)}</textarea>
      <button type="button" class="btn btn-small" data-copy="${esc(code)}">Copy the code</button>
      <p class="share-note">WordPress, with the basinmap plugin:</p>
      <textarea readonly rows="2">${esc(wp)}</textarea>
      <button type="button" class="btn btn-small" data-copy="${esc(wp)}">Copy the shortcode</button>
    </details>`}`;
}

function toggleShare(btn: HTMLElement): void {
  const card = btn.closest("article.story") as HTMLElement | null;
  const box = card ? (card.querySelector(".story-share") as HTMLElement | null) : null;
  if (!card || !box) return;
  const open = box.hidden;
  if (open && !box.innerHTML) {
    box.innerHTML = shareHtml(card.id, location.origin);
    const nav: any = navigator;
    const native = box.querySelector(".native-share") as HTMLElement | null;
    if (native && typeof nav.share === "function") {
      native.hidden = false;
      native.addEventListener("click", () => {
        const h = card.querySelector("h3")?.textContent || "basinmap.org story";
        nav.share({ title: h, text: card.querySelector(".lede")?.textContent || "", url: storyShareUrl(location.origin, card.id) }).catch(() => undefined);
      });
    }
  }
  box.hidden = !open;
  btn.setAttribute("aria-expanded", String(open));
}

async function copyText(btn: HTMLElement, text: string): Promise<void> {
  const label = btn.textContent;
  try {
    await navigator.clipboard.writeText(text);
    btn.textContent = "Copied";
  } catch (_err) {
    const input = btn.parentElement?.querySelector("input, textarea") as HTMLInputElement | null;
    input?.select();
    btn.textContent = "Press Ctrl+C / ⌘C";
  }
  setTimeout(() => { btn.textContent = label; }, 1800);
}

/** 2026-12-14: the frame fills the screen (or goes back), with a Close button; the map is told either way. */
export function setExpanded(frame: HTMLElement, on: boolean): void {
  lastFullscreen = Date.now();
  frame.classList.toggle("expanded", on);
  document.documentElement.classList.toggle("story-expanded", on);
  frame.querySelector(".story-close")?.remove();
  if (on) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "story-close";
    b.textContent = "×";
    b.setAttribute("aria-label", "Close full screen");
    b.title = "Close full screen";
    b.addEventListener("click", () => setExpanded(frame, false));
    frame.appendChild(b);
  }
  const ifr = frame.querySelector("iframe");
  try { ifr?.contentWindow?.postMessage({ type: "basinmap:fullscreen-state", on }, location.origin); } catch (_err) { /* gone */ }
}

/** The frame a message came from. */
function frameOf(source: any): HTMLElement | null {
  for (const f of document.querySelectorAll<HTMLElement>(".story-frame.playing")) {
    const ifr = f.querySelector("iframe");
    if (ifr && ifr.contentWindow === source) return f;
  }
  return null;
}

let outObserver: any = null;
let lastFullscreen = 0;
let outTimer: any = null;
if (typeof document !== "undefined") {
  for (const ev of ["fullscreenchange", "webkitfullscreenchange"]) document.addEventListener(ev, () => { lastFullscreen = Date.now(); });
}

/** 2026-12-14: whether a story that has left the view should be stopped: not while anything is full screen or just
 * after it changed (going full screen takes the frame out of the page's layout), and only when it is still out of
 * view after a pause (a moment off screen while the page reflows is not scrolling away). */
export function shouldStopOutOfView(now: number, lastFullscreenAt: number, fullscreen: boolean, stillOut: boolean): boolean {
  return stillOut && !fullscreen && now - lastFullscreenAt >= 4000;
}

function anyFullscreen(): boolean {
  const d: any = document;
  return Boolean(d.fullscreenElement || d.webkitFullscreenElement || document.querySelector(".story-frame.expanded"));
}

function watchOutOfView(frame: HTMLElement): void {
  if (typeof IntersectionObserver === "undefined") return;
  if (!outObserver) {
    outObserver = new IntersectionObserver((entries: any[]) => {
      for (const e of entries) {
        const f = e.target as HTMLElement;
        clearTimeout(outTimer);
        if (e.isIntersecting) continue;
        outTimer = setTimeout(() => {
          const r = f.getBoundingClientRect();
          const stillOut = r.bottom <= 0 || r.top >= window.innerHeight;
          if (!shouldStopOutOfView(Date.now(), lastFullscreen, anyFullscreen(), stillOut)) return;
          const ifr = f.querySelector("iframe");
          try { ifr?.contentWindow?.postMessage({ type: "basinmap:stop-tour" }, location.origin); } catch (_err) { /* gone */ }
        }, 1500);
      }
    });
  }
  outObserver.disconnect();
  outObserver.observe(frame);
}

/** 2026-12-14: the story's own picture (its place, colouring and group), else its map's picture, else none. */
export function previewFor(p: { base: string; maps: any; stories: any }, storyId: string, src: string): string {
  const st = storyId && p.stories ? p.stories[storyId] : null;
  if (st) return `${p.base}/releases/previews/stories/${storyId}.png?v=${encodeURIComponent(st.updated || "")}`;
  const m = /[?&]dataset=([a-z0-9-]+)/.exec(src);
  const id = m ? m[1] : "default";
  const pv = p.maps ? p.maps[id] : null;
  return pv ? `${p.base}/releases/previews/${id}.png?v=${encodeURIComponent(pv.updated || "")}` : "";
}

/** 2026-12-14: a story's own picture has the frame's shape and fills it; a map's link picture (wider) is shown whole. */
export function previewFits(url: string, narrow = false): "cover" | "contain" {
  // 2026-12-14 (mobile review 3): on a phone a map's own picture also fills the frame (no grey bands above and below)
  return narrow || /\/releases\/previews\/stories\//.test(url) ? "cover" : "contain";
}

let previewList: Promise<any> | null = null;

/** The pictures made of the stories and maps ({ base, maps, stories }), asked for once. */
function previews(): Promise<any> {
  previewList = previewList || fetchWithin("/api/config", 8000).then((r) => (r.ok ? r.json() : {})).catch(() => ({}))
    .then((cfg: any) => {
      const base = String((cfg && cfg.public_data_url) || "").replace(/\/+$/, "");
      return fetchWithin(`${base}/releases/previews/index.json`).then((r) => (r.ok ? r.json() : {}))
        .then((ix: any) => ({ base, maps: (ix && ix.maps) || {}, stories: (ix && ix.stories) || {} }));
    })
    .catch(() => ({ base: "", maps: {}, stories: {} }));
  return previewList;
}

function framePreview(f: HTMLElement | null, p: any): void {
  if (!f) return;
  const url = previewFor(p, f.closest("article")?.id || "", f.getAttribute("data-src") || "");
  if (url) { f.style.backgroundImage = `url("${url}")`; f.style.backgroundSize = previewFits(url, window.innerWidth <= 700); }
}

/** 2026-12-15: a story's photo (StoryPhoto) from its GBIF record: shown with its credit when its licence allows it
 * on this site (photos.ts; not an embed, so non-commercial licences are allowed), else a link; nothing on failure. */
export function storyPhotoHtml(occ: any, media: number, caption: string): string {
  const p = photosFromOccurrence(occ, false)[media];
  if (!p) return "";
  const cap = caption ? `${esc(caption)} ` : "";
  if (!p.show) return `<figcaption>${cap}<a href="${esc(p.link)}" target="_blank" rel="noopener noreferrer">Photo at its source</a> (${esc(p.reason)})</figcaption>`;
  const alt = `Photo${p.creator ? ` by ${p.creator}` : ""}`;
  return `<a href="${esc(p.link)}" target="_blank" rel="noopener noreferrer"><img src="${esc(gbifImageCacheUrl(p.occurrenceKey, p.identifier, "500x"))}"
    alt="${esc(alt)}" loading="lazy" referrerpolicy="no-referrer" width="500" /></a><figcaption>${cap}${photoCreditHtml(p)}</figcaption>`;
}

const records = new Map<string, Promise<any>>();

/** A GBIF record, asked for once (a story's card and the story itself show the same photo). */
function record(key: string): Promise<any> {
  if (!records.has(key)) {
    records.set(key, fetchWithin(`https://api.gbif.org/v1/occurrence/${encodeURIComponent(key)}`)
      .then((r) => (r.ok ? r.json() : null)).catch(() => null));
  }
  return records.get(key)!;
}

function loadStoryPhotos(within: HTMLElement): void {
  within.querySelectorAll<HTMLElement>(".story-photo[data-occ][hidden]").forEach((fig) => {
    void record(fig.getAttribute("data-occ") || "").then((occ) => {
      const html = occ ? storyPhotoHtml(occ, Number(fig.getAttribute("data-media") || 0), fig.getAttribute("data-caption") || "") : "";
      if (html) { fig.innerHTML = html; fig.hidden = false; }
    });
  });
}

/** 2026-12-25: a card's photo and its credit; "" when the licence or the record does not allow showing it (the card then
 * shows the story's map). */
export function cardPhotoHtml(occ: any, media: number): { img: string; credit: string } | null {
  const p = occ ? photosFromOccurrence(occ, false)[media] : null;
  if (!p || !p.show) return null;
  return { img: `<img src="${esc(gbifImageCacheUrl(p.occurrenceKey, p.identifier, "500x"))}" alt="" referrerpolicy="no-referrer" />`, credit: photoCreditHtml(p) };
}

function loadCard(card: HTMLElement): void {
  const pic = card.querySelector<HTMLElement>(".card-pic");
  if (!pic || pic.querySelector("img")) return; // a photo of this site's own is there already
  const map = () => void previews().then((p) => {
    const url = previewFor(p, card.getAttribute("data-story") || "", pic.getAttribute("data-src") || "");
    if (url) pic.style.backgroundImage = `url("${url}")`;
    else pic.classList.add("none"); // 2027-01-02: no picture at all: words, not a gray field
  });
  const key = pic.getAttribute("data-occ");
  if (!key) { map(); return; }
  const late = setTimeout(map, 3000); // 2027-01-02: GBIF is slow: the story's map stands there until the photo comes
  void record(key).then((occ) => {
    clearTimeout(late);
    const got = cardPhotoHtml(occ, Number(pic.getAttribute("data-media") || 0));
    if (!got) { map(); return; }
    pic.innerHTML = got.img;
    pic.querySelector("img")?.addEventListener("error", () => { pic.innerHTML = ""; map(); }, { once: true });
    const credit = card.querySelector(".card-credit");
    if (credit) credit.innerHTML = got.credit;
  });
}

function loadCards(root: HTMLElement): void {
  const cards = [...root.querySelectorAll<HTMLElement>(".card")];
  if (typeof IntersectionObserver === "undefined") { cards.forEach(loadCard); return; }
  const near = new IntersectionObserver((entries: any[]) => {
    for (const e of entries) if (e.isIntersecting) { near.unobserve(e.target); loadCard(e.target as HTMLElement); }
  }, { rootMargin: "400px" });
  cards.forEach((c) => near.observe(c));
}

/** Shuts the open story, if any; returns its card. */
function shutStory(root: HTMLElement): HTMLElement | null {
  stopOthers(null);
  root.querySelectorAll<HTMLElement>(".story-slot:not([hidden])").forEach((slot) => { slot.hidden = true; });
  const card = root.querySelector<HTMLElement>(".card.open");
  card?.classList.remove("open");
  card?.querySelector("a")?.setAttribute("aria-expanded", "false");
  return card;
}

/** Opens a story under its card and plays it (a story that begins with pictures of its own starts with those). */
function openStory(root: HTMLElement, id: string): boolean {
  const art = [...root.querySelectorAll<HTMLElement>("article.story")].find((a) => a.id === id);
  const slot = art ? art.closest<HTMLElement>(".story-slot") : null;
  if (!art || !slot) return false;
  if (!slot.hidden) return true;
  shutStory(root);
  slot.hidden = false;
  const card = slot.previousElementSibling as HTMLElement | null;
  card?.classList.add("open");
  card?.querySelector("a")?.setAttribute("aria-expanded", "true");
  loadStoryPhotos(slot);
  void previews().then((p) => framePreview(art.querySelector(".story-frame"), p));
  art.scrollIntoView({ block: "start" });
  art.focus({ preventScroll: true });
  const f = art.querySelector<HTMLElement>(".story-frame");
  if (f && !art.querySelector(".dams")) play(f);
  return true;
}

if (typeof document !== "undefined") {
  const root = document.getElementById("stories");
  if (root) {
    const how = root.getAttribute("data-page") === "how";
    // a tour's old address on the Stories page (a shared link, a bookmark): its own page now
    const wanted = storyIdFromPath(location.pathname) || decodeURIComponent(location.hash.slice(1));
    if (!how && (wanted === "how" || storyIsFull(wanted))) location.replace(`/how-to${wanted === "how" ? "" : `#${wanted}`}`);
    root.innerHTML = storiesHtml(how ? "how" : "stories");
    const lead = root.querySelector<HTMLElement>(".story-lead");
    if (lead) loadStoryPhotos(lead);
    loadCards(root);
    const playFilm = initFilm(root);
    initDams(root);
    root.addEventListener("click", (e: any) => {
      const b = e.target && e.target.closest ? e.target.closest(".play") : null;
      if (b) play(b.closest(".story-frame"));
      // pressing the open story's card again shuts it, as does its ×; the address forgets it
      const link = e.target && e.target.closest ? e.target.closest(".card a[aria-controls]") : null;
      const shut = e.target && e.target.closest ? e.target.closest(".card-close") : null;
      if (shut || (link && link.getAttribute("aria-expanded") === "true")) {
        e.preventDefault();
        const card = shutStory(root);
        history.pushState(null, "", how ? "/how-to" : "/stories");
        card?.scrollIntoView({ block: "center" });
        card?.querySelector("a")?.focus({ preventScroll: true });
      }
      const sh = e.target && e.target.closest ? e.target.closest(".share-toggle") : null;
      if (sh) toggleShare(sh);
      const cp = e.target && e.target.closest ? e.target.closest("[data-copy]") : null;
      if (cp) void copyText(cp, cp.getAttribute("data-copy") || "");
    });
    window.addEventListener("message", (e: any) => {
      if (e.origin !== location.origin || !e.data) return;
      if (e.data.type === "basinmap:drawn") frameOf(e.source)?.classList.remove("loading");
      // 2026-12-14: a map that cannot go full screen itself (Safari on iPhone) asks the page to fill the screen with it
      if (e.data.type === "basinmap:fullscreen") { const f = frameOf(e.source); if (f) setExpanded(f, Boolean(e.data.on)); }
    });
    document.addEventListener("keydown", (e: any) => {
      if (e.key !== "Escape") return;
      const f = document.querySelector<HTMLElement>(".story-frame.expanded");
      if (f) setExpanded(f, false);
    });
    // a story's address: #<id> on the page, /stories/<id> when shared
    const fromHash = () => {
      const id = decodeURIComponent(location.hash.slice(1));
      if (!id) { shutStory(root); return; }
      if (!openStory(root, id)) document.getElementById(id)?.scrollIntoView();
    };
    window.addEventListener("hashchange", fromHash);
    window.addEventListener("popstate", () => { if (!location.hash) shutStory(root); });
    if (location.hash) fromHash();
    else {
      const shared = storyIdFromPath(location.pathname);
      if (shared && !openStory(root, shared) && shared === LEAD) {
        document.getElementById(shared)?.scrollIntoView({ block: "start" });
        if (playFilm) playFilm();
      }
    }
  }
}
