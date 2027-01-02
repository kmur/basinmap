// 2026-12-25: /story-maker: a visitor makes a map story. The full site stands in a frame; "Add this view" keeps what it
// shows as a step (app.ts storyView), and the visitor writes a few words to it. Nothing is sent anywhere: drafts stay in
// this browser (localStorage), and a finished story travels in its link (storycode.ts).
import { EXAMPLE, LONG_LINK, MAX_STEPS, MAX_TEXT, cleanStory, decodeStory, emptyStory, encodeStory, escapeText, fileName, fishOf, isBlank, missing, readStoryFile, recordOf, sameMap, sameScene,
  storyFile, storyLink } from "./storycode.ts";
import type { StoryStep, UserStory } from "./storycode.ts";
import { findPhotos, recordPhotos, stepPhotoHtml } from "./storyphoto.ts";
import { gbifImageCacheUrl } from "./photos.ts";
import { TEMPLATES, guideOf, templateSteps, withSettings } from "./storytemplates.ts";

type Step = StoryStep & { thumb?: string; guide?: string };
type Mine = Omit<UserStory, "steps"> & { steps: Step[] };
interface Draft { id: string; updated: number; story: Mine }

const KEY = "bm.myStories";
const KEEP = 40;
const SITE_WIDTH = 1200;
const SLOW_MS = 45000;
const SLOW = "The map takes long to open. Your words are safe.";
const NO_WEBGL = "This browser cannot open the full map, which needs WebGL graphics, so no view can be added here. You can read and edit the words of your stories; to add map views, use another browser.";
const THUMB = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]{100,30000}$/;

const today = () => new Date().toISOString().slice(0, 10);
const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

/** What a new step's text box suggests, by its place in the story. */
export function prompt(i: number): string {
  return ["Where are we, and which fish or river is this about?", "What should readers notice here?", "What changed, or what is different here?", "Why does it matter?"][Math.min(i, 3)];
}

/** Drafts from storage: anything malformed is left out. */
export function readDrafts(raw: string | null, day: string): Draft[] {
  try {
    const list = JSON.parse(raw || "[]");
    return (Array.isArray(list) ? list : []).flatMap((d: any) => {
      const story = d && typeof d.id === "string" ? cleanStory(d.story, day) : null;
      if (!story) return [];
      if (story.steps.length === d.story.steps.length) story.steps.forEach((s: Step, i) => { 
        const { thumb, guide } = d.story.steps[i] || {};
        if (typeof thumb === "string" && THUMB.test(thumb)) s.thumb = thumb;
        if (guideOf(guide)) s.guide = guide;
      });
      return [{ id: d.id, updated: Number(d.updated) || 0, story }];
    });
  } catch (_err) {
    return [];
  }
}

function isEmpty(s: UserStory): boolean {
  return s.steps.every(isBlank) && !s.title && !s.intro && !s.sources;
}

function start(): void {
  const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
  const frame = $<HTMLIFrameElement>("mk-frame");
  const dialog = $<HTMLDialogElement>("mk-dialog");
  let drafts: Draft[] = [];
  let draft: Draft = { id: newId(), updated: 0, story: emptyStory() };
  let open = -1; // the step being edited
  let saveTimer: any = null;
  let linkRun = 0;

  // --- drafts -----------------------------------------------------------------------------------------------------
  const stored = () => { try { return readDrafts(localStorage.getItem(KEY), today()); } catch (_err) { return []; } };
  function save(): void {
    clearTimeout(saveTimer);
    const note = $("mk-saved");
    // read again first: another tab may have saved a story of its own meanwhile
    drafts = stored().filter((d) => d.id !== draft.id);
    if (!isEmpty(draft.story)) { draft.updated = Date.now(); drafts.unshift(draft); }
    try {
      localStorage.setItem(KEY, JSON.stringify(drafts.slice(0, KEEP)));
      note.textContent = isEmpty(draft.story) ? "" : "Saved in this browser only. Share it, or save it as a file, to keep it elsewhere.";
    } catch (_err) {
      note.textContent = "This browser cannot save your story. Share it or save it as a file before you leave.";
    }
  }
  function changed(): void {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(save, 400);
    void refreshPreview();
  }
  window.addEventListener("pagehide", save);

  async function refreshPreview(): Promise<void> {
    const a = $<HTMLAnchorElement>("mk-preview");
    const run = ++linkRun;
    if (!draft.story.steps.some((s) => s.view)) { a.removeAttribute("href"); a.setAttribute("aria-disabled", "true"); return; }
    const code = await encodeStory(tidy());
    if (run !== linkRun) return;
    a.href = storyLink(location.origin, code);
    a.setAttribute("aria-disabled", "false");
  }
  /** The story as readers get it. */
  function tidy(): UserStory {
    const s = cleanStory(draft.story, today())!;
    return { ...s, steps: s.steps.filter((x) => !isBlank(x)) };
  }

  function use(story: Mine, id = newId(), updated = 0): void {
    save();
    draft = { id, updated, story };
    open = -1;
    fill();
    save();
    void refreshPreview();
  }

  // --- the map ----------------------------------------------------------------------------------------------------
  const site = (): any => { try { return (frame.contentWindow as any).basinmapStory || null; } catch (_err) { return null; } };
  const quick = (): any => { try { return site()?.view(true) || null; } catch (_err) { return null; } };
  const viewNow = (): any => { try { return site()?.view() || null; } catch (_err) { return null; } };
  let wanted: StoryStep | null = null; // a step whose map is loading
  let hintText = "";
  /** The step whose map is still to be set: the open one, or the first of a template's. -1: "Add this view" makes a new step. */
  function waiting(): number {
    const steps = draft.story.steps;
    return open >= 0 && steps[open] && !steps[open].view ? open : steps.findIndex((s) => !s.view);
  }
  let putRun = 0;
  // 2027-01-02: why there is no view to add. Without WebGL the site shows a simplified map, whose view a story cannot keep;
  // the button said "Opening the map…" for good.
  const noMap = (): boolean => { try { return frame.contentDocument!.body.classList.contains("simple-map-on"); } catch (_err) { return false; } };
  let waitingSince = Date.now();
  let last = ""; // the last view of the map, to come back to from another page of the site
  let differs = 0; // how long the map has shown something else than the open step
  /** The open step, when it has a map of its own and the map now shows something else. */
  const moved = (v: any): boolean => { const s = draft.story.steps[open]; return Boolean(v && !wanted && s?.view && !sameScene(v.view, s.view)); };
  function put(s: Step, move: boolean): void {
    const run = ++putRun;
    void Promise.resolve(site().show({ view: s.view, basin: s.basin, layers: s.layers, off: s.off }, move)).then(() => {
      if (s.thumb) return; // a story from a link has no pictures in its list: made as its steps are looked at
      setTimeout(() => { if (run === putRun && !wanted) void picture().then((t) => { if (t && run === putRun && !s.thumb) { s.thumb = t; list(); changed(); } }); }, 2500);
    });
  }
  setInterval(() => {
    const v = quick();
    if (v) { last = v.view; waitingSince = Date.now(); }
    differs = moved(v) ? differs + 1 : 0;
    const update = $("mk-update");
    update.hidden = differs < 9; // the map may still be on its way to the step
    if (!update.hidden) update.textContent = `Update step ${open + 1}`;
    const to = waiting();
    const full = to < 0 && draft.story.steps.length >= MAX_STEPS;
    const guide = to < 0 ? null : guideOf(draft.story.steps[to].guide);
    const label = to < 0 ? "+ Add this view" : `Use for step ${to + 1}`;
    if ($("mk-add").textContent !== label) $("mk-add").textContent = label;
    ($("mk-add") as HTMLButtonElement).disabled = !v || full || Boolean(wanted);
    document.querySelectorAll<HTMLButtonElement>("[data-do=retake]").forEach((b) => { b.disabled = !v || Boolean(wanted); });
    let away = false;
    try { away = frame.contentDocument!.readyState === "complete" && !/^\/(index\.html)?$/.test(frame.contentWindow!.location.pathname); } catch (_err) { away = true; }
    const text = away ? "This is not the map." : full ? `A story holds up to ${MAX_STEPS} steps.` : !v && noMap() ? NO_WEBGL
      : !v || wanted ? (Date.now() - waitingSince > SLOW_MS ? SLOW : "Opening the map…")
      : guide ? `${guide.name}. ${guide.map}` : to >= 0 ? `Set the map for step ${to + 1}.`
      : draft.story.steps.length ? "Change the map for the next part of your story, then add it." : "Find a fish or a place, move and zoom. When the map shows your first point, add it.";
    if (text !== hintText) {
      hintText = text;
      $("mk-hint").innerHTML = away ? `${escapeText(text)} <button type="button" class="sp-link" style="color:var(--go);font-weight:600" id="mk-back">Back to the map</button>`
        : text === SLOW ? `${escapeText(text)} <button type="button" class="sp-link" style="color:var(--go);font-weight:600" id="mk-again">Load the map again</button>`
        : guide && text.startsWith(guide.name) ? `<strong>${escapeText(guide.name)}.</strong> ${escapeText(guide.map)}${guide.set ? ` <button type="button" class="mk-set" id="mk-set">${escapeText(guide.set.label)}</button>` : ""}` : escapeText(text);
    }
    if (v && wanted) { const s = wanted; wanted = null; put(s, false); }
  }, 400);
  // beside the story the site gets less than the 1,100 px its side panels need: it is laid out wider and drawn smaller
  const room = frame.parentElement!;
  const bar = document.querySelector<HTMLElement>(".mk-bar")!;
  new ResizeObserver(() => {
    const w = room.clientWidth, h = room.clientHeight - bar.offsetHeight;
    const by = window.innerWidth > 860 ? Math.max(0.7, Math.min(1, w / SITE_WIDTH)) : 1;
    frame.style.cssText = by < 1 ? `flex:none;width:${Math.ceil(w / by)}px;height:${Math.ceil(h / by)}px;transform:scale(${by});transform-origin:0 0` : "";
  }).observe(room);
  function showOnMap(s: StoryStep): void {
    if (!s.view) return; // nothing chosen yet: the map stays where it is
    const now = viewNow();
    if (now && !wanted && sameMap(now.view, s.view)) { put(s, true); return; }
    wanted = s;
    try { delete (frame.contentWindow as any).basinmapStory; } catch (_err) { /* a new page comes anyway */ } // the old map must not answer for the new one
    frame.contentWindow!.location.replace(`/?${s.view}`);
  }
  /** A small picture of the map, for the list of steps only. */
  function picture(): Promise<string> {
    return new Promise((done) => {
      const giveUp = setTimeout(() => done(""), 1500);
      try {
        const map = (frame.contentWindow as any).basinmap.map;
        map.once("render", () => {
          clearTimeout(giveUp);
          try {
            const from: HTMLCanvasElement = map.getCanvas();
            const c = document.createElement("canvas");
            c.width = 168; c.height = 116;
            const r = Math.max(c.width / from.width, c.height / from.height);
            c.getContext("2d")!.drawImage(from, (c.width - from.width * r) / 2, (c.height - from.height * r) / 2, from.width * r, from.height * r);
            const url = c.toDataURL("image/jpeg", 0.7);
            done(THUMB.test(url) ? url : "");
          } catch (_err) { done(""); }
        });
        map.triggerRepaint();
      } catch (_err) { clearTimeout(giveUp); done(""); }
    });
  }
  function take(into: Step): boolean {
    const v = viewNow();
    if (!v) return false;
    const [clean] = cleanStory({ steps: [{ view: v.view, size: v.size, basin: v.basin, layers: v.layers, off: v.off }] }, today())!.steps;
    if (!clean.view) return false;
    for (const k of ["view", "size", "basin", "layers", "off"] as const) { delete into[k]; if (clean[k]) (into as any)[k] = clean[k]; }
    void picture().then((t) => { if (t) into.thumb = t; else delete into.thumb; list(); changed(); });
    return true;
  }

  /** What a step is called in the list: its own words, else its template's. */
  function nameOf(s: Step): string {
    return s.heading || s.text.split("\n")[0].slice(0, 80) || guideOf(s.guide)?.name || "No words yet";
  }

  // --- the list of steps ------------------------------------------------------------------------------------------
  function list(): void {
    const steps = draft.story.steps;
    const ready = steps.filter((s) => s.view).length;
    $("mk-count").textContent = steps.length ? `(${ready < steps.length ? `${ready} of ` : ""}${steps.length})` : "";
    const active = document.activeElement as HTMLInputElement | null;
    const kept = active && $("mk-steps").contains(active) ? { sel: active.dataset.f ? `[data-f="${active.dataset.f}"]` : active.dataset.do ? `[data-do="${active.dataset.do}"][data-i="${active.dataset.i}"]` : "", a: active.selectionStart, b: active.selectionEnd } : null;
    const used = guideOf(steps.find((s) => s.guide)?.guide)?.template;
    $<HTMLInputElement>("mk-title").placeholder = used ? used.title : "What is your story about?";
    $("mk-start").innerHTML = !steps.length ? `<div class="mk-start"><p><strong>Start from a template</strong></p>
      <p class="mk-note">Each asks you a few questions, and tells you what to show on the map.</p>
      <div class="mk-templates">${TEMPLATES.map((t) => `<button type="button" data-do="template" data-id="${t.id}"><strong>${escapeText(t.name)}</strong><span>${escapeText(t.about)}</span></button>`).join("")}</div>
      <p><strong>Or start free</strong></p>
      <p class="mk-note">Set the map, press “Add this view”, and write a sentence or two. Then go on to the next view.</p>
      <div class="mk-row"><button type="button" class="sp-btn" data-do="example">Show me an example</button></div></div>`
      : used && steps.every(isBlank) ? `<p class="mk-from">Template: <strong>${escapeText(used.name)}</strong> <button type="button" data-do="templates">Choose another</button></p>` : "";
    $("mk-steps").innerHTML = steps.map((s, i) => {
      const on = i === open;
      const guide = guideOf(s.guide);
      const last = i === steps.length - 1;
      return `<li class="mk-step${on ? " on" : ""}">
        <button type="button" class="mk-head" data-do="open" data-i="${i}" aria-expanded="${on}"><span class="mk-thumb"${s.thumb ? ` style="background-image:url('${s.thumb}')"` : ""}></span>
          <span class="mk-name"><small>Step ${i + 1}</small><span class="mk-n">${escapeText(nameOf(s))}</span></span></button>
        ${on ? `<div class="mk-edit">
          ${guide ? `<p class="mk-ask">${escapeText(guide.ask)}</p>` : ""}
          ${s.view ? "" : `<p class="mk-nomap">${escapeText(guide ? guide.map : "This step has no map yet.")} <button type="button" data-do="tomap">Go to the map</button></p>`}
          <label class="mk-field"><span>Heading <small>optional</small></span><input type="text" data-f="heading" maxlength="90" value="${escapeText(s.heading)}" autocomplete="off" /></label>
          <label class="mk-field"><span>Text <small id="mk-left"></small></span><textarea rows="5" data-f="text" maxlength="${MAX_TEXT}" placeholder="${escapeText(guide ? "Your answer, in a sentence or two" : prompt(i))}">${escapeText(s.text)}</textarea></label>
          <div class="mk-photo" id="mk-photo"></div>
          <div class="mk-row mk-photo-row"><button type="button" class="sp-btn" data-do="photos">${s.photo ? "Another photo" : "Add a photo"}</button>${s.photo ? `<button type="button" class="sp-btn" data-do="nophoto">Take the photo away</button>` : ""}</div>
          ${guide && !last ? `<div class="mk-row mk-onward"><button type="button" class="sp-btn sp-primary" data-do="next" data-i="${i}">Next step</button></div>` : ""}
          <div class="mk-row"><button type="button" class="sp-btn" data-do="retake" data-i="${i}">Use the map as it is now</button>
            <button type="button" class="sp-btn" data-do="up" data-i="${i}" aria-label="Move step ${i + 1} up"${i ? "" : " disabled"}>↑</button>
            <button type="button" class="sp-btn" data-do="down" data-i="${i}" aria-label="Move step ${i + 1} down"${last ? " disabled" : ""}>↓</button>
            <button type="button" class="sp-btn" data-do="remove" data-i="${i}">Remove</button></div>
        </div>` : ""}</li>`;
    }).join("");
    if (open >= 0 && steps[open]) { left(); void photo(steps[open]); }
    if (kept && kept.sel) {
      const el = $("mk-steps").querySelector<HTMLInputElement>(kept.sel);
      el?.focus({ preventScroll: true });
      if (el && kept.a !== null && kept.a !== undefined) try { el.setSelectionRange(kept.a, kept.b); } catch (_err) { /* a button */ }
    }
  }
  function left(): void {
    const n = MAX_TEXT - draft.story.steps[open].text.length;
    const el = document.getElementById("mk-left");
    if (el) el.textContent = n < 150 ? `${n} characters left` : "";
  }
  async function photo(s: Step): Promise<void> {
    const box = $("mk-photo");
    if (!s.photo) { box.innerHTML = ""; return; }
    const at = s.photo;
    const photos = await recordPhotos(at.record, false);
    if (!box.isConnected || s.photo !== at) return;
    if (!photos) box.innerHTML = "<p>GBIF did not answer, or has no such record.</p>";
    else if (!photos.length) box.innerHTML = "<p>This record has no photo.</p>";
    else {
      const p = photos[at.n] || photos[0];
      box.innerHTML = `<figure style="margin:0">${stepPhotoHtml(p)}</figure>${p.show ? "" : "<p>It cannot be shown here, so readers get this link.</p>"}
        ${photos.length > 1 ? `<div class="mk-row"><button type="button" class="sp-btn" data-do="photo">Next of ${photos.length} photos</button></div>` : ""}`;
    }
  }
  function fill(): void {
    const s = draft.story;
    $<HTMLInputElement>("mk-title").value = s.title;
    $<HTMLInputElement>("mk-author").value = s.author;
    $<HTMLTextAreaElement>("mk-intro").value = s.intro;
    $<HTMLTextAreaElement>("mk-sources").value = s.sources;
    list();
  }

  // --- small messages ---------------------------------------------------------------------------------------------
  let toastTimer: any = null;
  function toast(text: string, undo?: () => void): void {
    const t = $("mk-toast");
    t.innerHTML = `<span>${escapeText(text)}</span>${undo ? "<button type=\"button\">Undo</button>" : ""}`;
    t.querySelector("button")?.addEventListener("click", () => { t.hidden = true; undo!(); });
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, undo ? 9000 : 3500);
  }
  const showTab = (story: boolean) => {
    document.body.classList.toggle("show-story", story);
    $("mk-tab-story").setAttribute("aria-pressed", String(story));
    $("mk-tab-map").setAttribute("aria-pressed", String(!story));
  };
  $("mk-tab-story").addEventListener("click", () => showTab(true));
  $("mk-tab-map").addEventListener("click", () => showTab(false));

  // --- what the buttons do ----------------------------------------------------------------------------------------
  const editStep = (i: number) => {
    list();
    const li = $("mk-steps").children[i] as HTMLElement | undefined;
    li?.scrollIntoView({ block: "nearest" });
    return li;
  };
  $("mk-add").addEventListener("click", () => {
    const to = waiting();
    const step: Step = to < 0 ? { heading: "", text: "", view: "" } : draft.story.steps[to];
    if (!take(step)) { toast("The map is still opening. Try again in a moment."); return; }
    if (to < 0) draft.story.steps.push(step);
    open = to < 0 ? draft.story.steps.length - 1 : to;
    showTab(true);
    editStep(open)?.querySelector<HTMLElement>('[data-f="heading"]')?.focus();
    changed();
  });
  /** The open step takes the map as it is now. */
  function retake(i: number): void {
    const step = draft.story.steps[i];
    const before = { ...step };
    if (!take(step)) { toast("The map is still opening. Try again in a moment."); return; }
    changed();
    list();
    toast(`Step ${i + 1} now shows this map.`, () => {
      for (const k of ["view", "size", "basin", "layers", "off", "thumb"] as const) { delete step[k]; if (before[k]) (step as any)[k] = before[k]; }
      list(); changed(); showOnMap(step);
    });
  }
  $("mk-update").addEventListener("click", () => { $("mk-update").hidden = true; differs = 0; if (draft.story.steps[open]) retake(open); });
  document.querySelector(".mk-scroll")!.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>("[data-do]");
    if (!b) return;
    const steps = draft.story.steps;
    const i = Number(b.dataset.i);
    const what = b.dataset.do;
    if (what === "example") {
      use(cleanStory(EXAMPLE, today())!);
      open = 0;
      list();
      showOnMap(draft.story.steps[0]);
      toast("An example to look at or change. Your own story: New story.");
    } else if (what === "template") {
      const t = TEMPLATES.find((x) => x.id === b.dataset.id)!;
      // a title or name typed before choosing stays
      draft.story.steps = templateSteps(t);
      open = 0;
      list();
      changed();
      if (window.innerWidth <= 860) showTab(false); // the first thing to do is on the map
      $("mk-add").focus({ preventScroll: true });
    } else if (what === "templates") {
      draft.story.steps = [];
      open = -1;
      list();
      changed();
    } else if (what === "tomap") {
      showTab(false);
      $("mk-add").focus({ preventScroll: true });
    } else if (what === "next") {
      open = i + 1;
      editStep(open);
      if (steps[open].view) showOnMap(steps[open]); else { showTab(false); $("mk-add").focus({ preventScroll: true }); }
    } else if (what === "open") {
      open = open === i ? -1 : i;
      editStep(i);
      if (open === i) showOnMap(steps[i]);
    } else if (what === "retake") {
      retake(i);
    } else if (what === "up" || what === "down") {
      const to = i + (what === "up" ? -1 : 1);
      if (to < 0 || to >= steps.length) return;
      [steps[i], steps[to]] = [steps[to], steps[i]];
      open = to;
      editStep(to)?.querySelector<HTMLElement>(`[data-do="${what}"]:not(:disabled), [data-do="retake"]`)?.focus();
      changed();
    } else if (what === "remove") {
      const story = draft.story;
      const [gone] = steps.splice(i, 1);
      open = -1;
      list();
      changed();
      toast(`Step ${i + 1} removed.`, () => { if (draft.story !== story) return; story.steps.splice(i, 0, gone); open = i; editStep(i); changed(); });
    } else if (what === "photos") {
      choosePhoto(steps[open]);
    } else if (what === "nophoto") {
      const step = steps[open], gone = step.photo;
      delete step.photo;
      list();
      changed();
      toast("Photo taken away.", () => { step.photo = gone; list(); changed(); });
    } else if (what === "photo") {
      const s = steps[open];
      const now = s.photo!;
      void recordPhotos(now.record, false).then((l) => { if (l && l.length) { s.photo = { record: now.record, n: (now.n + 1) % l.length }; void photo(s); changed(); } });
    }
  });
  $("mk-hint").addEventListener("click", (e) => {
    const id = (e.target as HTMLElement).id;
    if (id === "mk-again") { waitingSince = Date.now(); frame.contentWindow!.location.reload(); }
    if (id === "mk-back") frame.contentWindow!.location.replace(last ? `/?${last}` : "/?map=1");
    const set = id === "mk-set" ? guideOf(draft.story.steps[waiting()]?.guide)?.set : null;
    const v = set ? viewNow() : null;
    if (v) void site().show({ view: withSettings(v.view, set!.view, new Date().getFullYear()), basin: v.basin, layers: v.layers, off: v.off }, true);
  });
  $("mk-steps").addEventListener("input", (e) => {
    const el = e.target as HTMLInputElement;
    const s = draft.story.steps[open];
    if (!s || !el.dataset.f) return;
    (s as any)[el.dataset.f] = el.value;
    const name = $("mk-steps").children[open]?.querySelector(".mk-n");
    if (name) name.textContent = nameOf(s);
    left();
    changed();
  });
  for (const f of ["title", "author", "intro", "sources"] as const) {
    $(`mk-${f}`).addEventListener("input", (e) => { draft.story[f] = (e.target as HTMLInputElement).value; changed(); });
  }

  // --- photos -----------------------------------------------------------------------------------------------------
  /** The fish a step is about: the one on its map, or on the map now, or in the steps before it. */
  function fishFor(s: Step): string {
    const at = draft.story.steps.indexOf(s);
    const now = quick();
    return fishOf(s.view) || (now && (fishOf(now.view) || now.fish)) || [...draft.story.steps.slice(0, Math.max(0, at)).reverse()].map((x) => fishOf(x.view)).find(Boolean) || "";
  }
  function choosePhoto(s: Step): void {
    const fish = fishFor(s);
    show(`<h2 id="mk-dialog-title">Add a photo</h2>
      <p>These photos belong to records on GBIF, the collection the map is made from. The photographer's name is shown with the photo.</p>
      <form id="mk-find" class="mk-find"><label class="mk-field"><span>Scientific name of the fish</span><input type="text" id="mk-fish" value="${escapeText(fish)}" placeholder="Poecilia reticulata" autocomplete="off" spellcheck="false" /></label><button class="sp-btn">Find photos</button></form>
      <p class="mk-note" id="mk-found" role="status"></p><div class="mk-grid" id="mk-grid"></div>
      <details class="mk-more"><summary>I have the link of a GBIF record</summary><label class="mk-field"><span>Link</span><input type="text" id="mk-record" placeholder="https://www.gbif.org/occurrence/…" autocomplete="off" /></label>
        <button type="button" class="sp-btn" id="mk-use-record">Use this record's photo</button></details>
      <button type="button" class="sp-btn" data-close>Close</button>`);
    const use = (record: string, n: number) => { s.photo = { record, n }; dialog.close(); list(); changed(); $("mk-photo").scrollIntoView({ block: "nearest" }); };
    const note = $("mk-found"), grid = $("mk-grid");
    let run = 0;
    const find = async (name: string) => {
      const mine = ++run;
      grid.innerHTML = "";
      if (!name) { note.textContent = "Type a name, or search for the fish on the map first."; return; }
      note.textContent = `Looking for photos of ${name}…`;
      const got = await findPhotos(name);
      if (mine !== run || !grid.isConnected) return;
      note.textContent = !got ? "GBIF did not answer. Try again in a moment." : got.length ? `${name}: choose one.` : `No photo of ${name} that may be shown here. Check the spelling, or try the genus alone.`;
      grid.innerHTML = (got || []).map((c, i) => `<button type="button" data-n="${i}" aria-label="Photo ${i + 1}${c.photo.creator ? ` by ${escapeText(c.photo.creator)}` : ""}"><img src="${escapeText(gbifImageCacheUrl(c.photo.occurrenceKey, c.photo.identifier, "200x"))}" alt="" loading="lazy" referrerpolicy="no-referrer" /></button>`).join("");
      grid.querySelectorAll<HTMLElement>("button").forEach((b) => {
        b.querySelector("img")!.addEventListener("error", () => b.remove());
        b.addEventListener("click", () => { const c = got![Number(b.dataset.n)]; use(c.photo.occurrenceKey, c.n); });
      });
    };
    $("mk-find").addEventListener("submit", (e) => { e.preventDefault(); void find($<HTMLInputElement>("mk-fish").value.trim()); });
    $("mk-use-record").addEventListener("click", () => {
      const record = recordOf($<HTMLInputElement>("mk-record").value);
      if (record) use(record, 0); else note.textContent = "That is not the link of a GBIF record. It looks like https://www.gbif.org/occurrence/ and a number.";
    });
    void find(fish);
  }

  // --- my stories, files ------------------------------------------------------------------------------------------
  const show = (html: string) => { dialog.innerHTML = html; if (!dialog.open) dialog.showModal(); };
  dialog.addEventListener("click", (e) => { if (e.target === dialog || (e.target as HTMLElement).closest("[data-close]")) dialog.close(); });
  $("mk-new").addEventListener("click", () => {
    const had = !isEmpty(draft.story);
    if (!had && !draft.story.steps.length) { showTab(true); toast("This is a new story already."); return; }
    use(emptyStory());
    showTab(true); // the templates are there
    if (had) toast("The one before is under My stories.");
  });
  function mine(): void {
    save();
    show(`<h2 id="mk-dialog-title">My stories</h2>
      ${drafts.length ? `<ul class="mk-list">${drafts.map((d) => `<li><button type="button" class="mk-open" data-id="${escapeText(d.id)}">${escapeText(d.story.title || "Untitled story")}<small>${d.story.steps.length} step${d.story.steps.length === 1 ? "" : "s"}, ${escapeText(new Date(d.updated).toLocaleDateString())}${d.id === draft.id ? ", open now" : ""}</small></button>
        <button type="button" class="sp-btn" data-del="${escapeText(d.id)}" aria-label="Delete ${escapeText(d.story.title || "Untitled story")}">Delete</button></li>`).join("")}</ul>` : "<p>No stories in this browser yet.</p>"}
      <p>Stories stay in this browser. To move one to another device, open its link there, or save it as a file under Share.</p>
      <div class="mk-row"><label class="sp-btn">Open a story file<input type="file" id="mk-file" accept=".json,application/json" hidden /></label><button type="button" class="sp-btn" data-close>Close</button></div>`);
    dialog.querySelectorAll<HTMLElement>("[data-id]").forEach((b) => b.addEventListener("click", () => {
      const d = drafts.find((x) => x.id === b.dataset.id);
      dialog.close();
      if (d && d.id !== draft.id) { use(d.story, d.id, d.updated); if (d.story.steps[0]) showOnMap(d.story.steps[0]); }
    }));
    dialog.querySelectorAll<HTMLElement>("[data-del]").forEach((b) => b.addEventListener("click", () => {
      const d = drafts.find((x) => x.id === b.dataset.del);
      if (!d) return;
      if (d.id === draft.id) { draft = { id: newId(), updated: 0, story: emptyStory() }; open = -1; fill(); void refreshPreview(); }
      const put = (l: Draft[]) => { try { localStorage.setItem(KEY, JSON.stringify(l)); } catch (_err) { /* no storage */ } };
      put(stored().filter((x) => x.id !== d.id));
      mine();
      dialog.querySelector<HTMLElement>("[data-close]")?.insertAdjacentHTML("beforebegin", `<button type="button" class="sp-btn" id="mk-undel">Undo delete</button>`);
      $("mk-undel").addEventListener("click", () => { put([d, ...stored()]); mine(); });
    }));
    $("mk-file").addEventListener("change", async (e) => {
      const f = (e.target as HTMLInputElement).files?.[0];
      const s = f ? readStoryFile(await f.text(), today()) : null;
      dialog.close();
      if (!s) { toast("That file is not a basinmap story."); return; }
      use(s);
      if (s.steps[0]) showOnMap(s.steps[0]);
    });
  }
  $("mk-mine").addEventListener("click", mine);

  // --- sharing ----------------------------------------------------------------------------------------------------
  const copy = async (b: HTMLElement, field: HTMLInputElement | HTMLTextAreaElement) => {
    const was = b.textContent;
    try { await navigator.clipboard.writeText(field.value); b.textContent = "Copied"; } catch (_err) { field.focus(); field.select(); b.textContent = "Selected: copy it"; }
    setTimeout(() => { b.textContent = was; }, 2000);
  };
  $("mk-share").addEventListener("click", async () => {
    const story = tidy();
    const gaps = missing(cleanStory(draft.story, today())!); // numbered as in the list, with the empty ones
    const unused = draft.story.steps.length - story.steps.length;
    if (gaps.length) {
      show(`<h2 id="mk-dialog-title">Almost ready to share</h2><ul>${gaps.map((g) => `<li>${escapeText(g)}</li>`).join("")}</ul><button type="button" class="sp-btn sp-primary" data-close>Back to the story</button>`);
      dialog.querySelector("[data-close]")!.addEventListener("click", () => setTimeout(() => { // to what is missing
        showTab(true);
        const at = draft.story.steps.findIndex((s) => !isBlank(s) && (!s.view || (!s.heading.trim() && !s.text.trim())));
        if (story.title && at >= 0) { open = at; editStep(at); }
        const el = !story.title ? $("mk-title") : at >= 0 ? $("mk-steps").querySelector<HTMLElement>('[data-f="text"]') : null;
        el?.scrollIntoView({ block: "center" });
        el?.focus({ preventScroll: true });
      }));
      return;
    }
    const link = storyLink(location.origin, await encodeStory(story));
    const embed = `<iframe src="${escapeText(link)}" title="${escapeText(story.title)} (basinmap.org)" width="100%" height="620" style="border:0" loading="lazy" allow="fullscreen"></iframe>`;
    show(`<h2 id="mk-dialog-title">Share your story</h2>
      ${unused ? `<p>${unused === 1 ? "One step is still empty and is" : `${unused} steps are still empty and are`} left out.</p>` : ""}
      <p>Anyone with this link can read it. The whole story is inside the link; basinmap.org keeps no copy and does not list it.</p>
      <input type="text" readonly id="mk-link" aria-label="Link to your story" value="${escapeText(link)}" />
      <div class="mk-row"><button type="button" class="sp-btn sp-primary" id="mk-copy">Copy link</button>
        <button type="button" class="sp-btn" id="mk-native" hidden>Send…</button><a class="sp-btn" href="${escapeText(link)}" target="_blank">Open it</a></div>
      ${link.length > LONG_LINK ? `<p class="mk-note" style="margin-top:.8rem">This link is long (${link.length.toLocaleString("en-US")} characters), and some mail and chat programs cut long links. Try it once before you send it widely, or send the story as a file.</p>` : ""}
      <p class="mk-note" style="margin-top:.8rem">A link does not change after you sent it. If you edit the story, share it again.</p>
      <h3>Other ways</h3>
      <div class="mk-row"><button type="button" class="sp-btn" id="mk-save">Save as a file</button></div>
      <details class="mk-more"><summary>Put it on a website</summary><textarea readonly rows="4" id="mk-embed" aria-label="Code for a website">${escapeText(embed)}</textarea><button type="button" class="sp-btn" id="mk-copy-embed">Copy the code</button></details>
      <button type="button" class="sp-btn" data-close>Close</button>`);
    $("mk-copy").addEventListener("click", () => void copy($("mk-copy"), $<HTMLInputElement>("mk-link")));
    $("mk-copy-embed").addEventListener("click", () => void copy($("mk-copy-embed"), $<HTMLTextAreaElement>("mk-embed")));
    if (typeof navigator.share === "function") {
      $("mk-native").hidden = false;
      $("mk-native").addEventListener("click", () => { navigator.share({ title: story.title, url: link }).catch(() => undefined); });
    }
    $("mk-save").addEventListener("click", () => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([storyFile(story)], { type: "application/json" }));
      a.download = fileName(story.title);
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    });
  });

  // --- how the page was opened: with a story to change, with a view of the map, or on the last draft --------------
  void (async () => {
    drafts = stored();
    const hash = location.hash;
    const from = /^#s=/.test(hash) ? await decodeStory(hash, today()) : null;
    const view = /^#view=/.test(hash) ? cleanStory({ steps: [{ view: decodeHash(hash.slice(6)) }] }, today())!.steps[0].view : "";
    if (hash) history.replaceState(null, "", location.pathname);
    let first = "/?map=1";
    if (from) {
      draft = { id: newId(), updated: 0, story: from };
      toast("This is your own copy. The story you opened stays as it is.");
    } else if (/^#s=/.test(hash)) toast("The link did not hold a whole story.");
    else if (drafts.length && !view) draft = drafts[0];
    if (view) first = `/?${view}`;
    else if (draft.story.steps[0]?.view) { wanted = draft.story.steps[0]; first = `/?${wanted.view}`; }
    fill();
    if (!view && !draft.story.steps.length) showTab(true); // on a phone: the templates before the map
    void refreshPreview();
    frame.src = first;
  })();
}

function decodeHash(s: string): string {
  try { return decodeURIComponent(s); } catch (_err) { return ""; }
}

if (typeof document !== "undefined" && document.getElementById("mk-frame")) start();
