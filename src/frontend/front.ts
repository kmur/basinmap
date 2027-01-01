// 2026-12-24: the opening question, drawn as soon as the page is read: the map's own code is some 200 kB and arrives
// seconds later on a phone. Loaded on its own by index.html. app.ts (askRiver) takes the box over: until then the example
// rivers and the way to the map work, and a press on anything else is kept in data-want and done by app.ts.
import { glossHtml } from "./glossary.ts";
import { atlasHtml, cardsHtml, drawnHtml, frontCards, SCOPE, TAGLINE } from "./frontcards.ts";
import { askHtml, pageOfHit } from "./riverask.ts";
import { TOOL_KEY, asksForMenu, waitingText, type ToolId } from "./tools.ts";
import { showTools } from "./toolsmenu.ts";

export const ASKED_KEY = "bm.asked";

/** The question's box, on the page. `mine`: a line about the rivers this visitor follows, once known. */
export function questionBox(mine = ""): HTMLElement {
  const box = document.createElement("section");
  box.id = "river-ask";
  box.className = "river-ask";
  box.setAttribute("aria-labelledby", "ask-q");
  box.innerHTML = `<button type="button" class="ask-close" id="ask-close" aria-label="Close and go to the map" title="Close and go to the map">×</button><div class="ask-in"><p class="ask-brand">${TAGLINE}</p>${askHtml("h2", Boolean(navigator.geolocation), true)}
    <div class="ask-new"><span>New here?</span> <button type="button" class="btn btn-small" id="ask-tour">Take the tour</button> ${glossHtml()}</div>
    <div id="ask-mine-row">${mine}</div>
    <p class="ask-scope">${SCOPE}</p>
    ${cardsHtml(frontCards(Date.now() / 86400000))}
    ${atlasHtml()}
    <div class="ask-other"><button type="button" class="btn btn-ghost" id="ask-map">Explore the world map</button><a class="btn btn-ghost" href="/stories.html">Map stories</a></div>
    ${drawnHtml()}</div>`;
  const header = document.querySelector(".top-bar");
  const below = () => { if (header) document.documentElement.style.setProperty("--header-bottom", `${Math.round(header.getBoundingClientRect().bottom)}px`); };
  below();
  if (header && typeof ResizeObserver === "function") { // the sign-in buttons arrive later and can make it taller
    const watch = new ResizeObserver(() => { if (box.isConnected) below(); else watch.disconnect(); });
    watch.observe(header);
  }
  document.body.appendChild(box);
  const typing = /^(input|textarea|select)$/i.test(document.activeElement?.tagName || ""); // in the search at the top already: leave them there
  if (!typing && !window.matchMedia("(pointer: coarse)").matches) (document.getElementById("ask-input") as any)?.focus({ preventScroll: true });
  return box;
}

function early(): void {
  const box = questionBox();
  box.addEventListener("click", (e: any) => {
    if (box.dataset.ready) return; // app.ts has it now
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.askId) { window.location.assign(pageOfHit({ id: String(b.dataset.askId), label: "", detail: "", whole: b.dataset.whole === "1" })); return; }
    if (b.id === "ask-map" || b.id === "ask-close") {
      try { window.sessionStorage.setItem(ASKED_KEY, "1"); } catch (_err) { /* asked again next time */ }
      document.documentElement.classList.remove("asking");
      box.remove();
      return;
    }
    if (b.id === "ask-tools") return; // earlyTools opens the menu
    box.dataset.want = b.id;
    const note = document.getElementById("ask-note");
    if (note) note.textContent = "One moment…";
  });
}

/** 2026-12-28: the Tools menu before app.ts is here (toolsmenu.ts). app.ts marks the menu as its own (data-ready). */
function earlyTools(): void {
  const dialog: any = document.getElementById("tools-dialog");
  if (!dialog || document.body.classList.contains("embed")) return;
  const mine = () => !dialog.dataset.ready;
  document.addEventListener("click", (e: any) => { if (mine() && e.target.closest?.("#btn-tools, #btn-tools-phone, #ask-tools")) showTools(); });
  dialog.addEventListener("click", (e: any) => {
    if (!mine()) return;
    const card = e.target.closest("[data-tool]");
    if (card) {
      try { window.sessionStorage.setItem(TOOL_KEY, waitingText(card.dataset.tool as ToolId, Date.now())); } catch (_err) { return; }
      dialog.close();
      document.getElementById("river-ask")?.querySelector<HTMLElement>("#ask-close")?.click();
    } else if (e.target === dialog || e.target.closest("#tools-close")) dialog.close();
  });
  if (asksForMenu(window.location.search)) { dialog.dataset.shown = "1"; showTools(); }
}
if (typeof document !== "undefined") earlyTools();

// Enter pressed in the search at the top before app.ts is here: kept, and done by it
if (typeof document !== "undefined") {
  const top: any = document.getElementById("gsearch-q");
  top?.addEventListener("keydown", (e: any) => { if (e.key === "Enter" && !top.dataset.ready) top.dataset.enter = top.value; });
}

if (typeof document !== "undefined" && document.documentElement.classList.contains("asking")) early();
