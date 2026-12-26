// 2026-12-11: resizable and hideable side panels. Drag the edge of the left panel, the right panel or an
// open drawer (report, Your localities, contribute) to change its width; the tabs on the map's edges hide
// and show the side panels. Widths and hidden state are remembered in this browser (localStorage).
// Wide screens only: under 1025 px the panels stack below the map and none of this applies.
// Pure helpers are unit-tested in tests/panels.test.mts.

export const PANEL_LIMITS: any = {
  left: { min: 200, max: 560, def: 280 },
  right: { min: 260, max: 720, def: 360 },
  drawer: { min: 320, max: 1100, def: 0 }, // def 0 = the drawer's own CSS width
};
export const MIN_MAP_WIDTH = 320;
const STORE_KEY = "bm.panels";
let reveal: any = null; // set by setupPanels
let makeRoom: any = null; // set by setupPanels
let aside = false; // 2026-12-26: the controls panel stepped aside for a report; not the visitor's choice, so not saved
const STEP = 16;

/** A panel width kept within its limits and leaving the map at least MIN_MAP_WIDTH. */
export function clampWidth(kind: string, want: number, viewport: number, others: number): number {
  const lim = PANEL_LIMITS[kind] || PANEL_LIMITS.drawer;
  const room = Math.max(lim.min, viewport - others - MIN_MAP_WIDTH);
  return Math.round(Math.max(lim.min, Math.min(lim.max, room, Number(want) || lim.def || lim.min)));
}

/** Saved settings, checked field by field (anything odd falls back to the defaults). */
export function readSettings(raw: any): any {
  let d: any = null;
  try { d = typeof raw === "string" ? JSON.parse(raw) : raw; } catch (_e) { d = null; }
  const num = (v: any, kind: string) => {
    const n = Number(v);
    const lim = PANEL_LIMITS[kind];
    return Number.isFinite(n) && n >= lim.min && n <= lim.max ? Math.round(n) : 0;
  };
  const drawers: any = {};
  if (d && d.drawers && typeof d.drawers === "object") {
    for (const k of Object.keys(d.drawers)) if (/^[a-z-]{1,40}$/.test(k) && num(d.drawers[k], "drawer")) drawers[k] = num(d.drawers[k], "drawer");
  }
  return {
    left: d ? num(d.left, "left") : 0,
    right: d ? num(d.right, "right") : 0,
    hideLeft: Boolean(d && d.hideLeft === true),
    hideRight: Boolean(d && d.hideRight === true),
    drawers,
  };
}

function load(): any {
  try { return readSettings(window.localStorage.getItem(STORE_KEY)); } catch (_e) { return readSettings(null); }
}

export const ONE_PANEL_BELOW = 1400;
export const ROOM_FOR_ALL = 1700; // from this width the controls, the map and a report stand side by side

let remember = true; // 2026-12-15: a tour in a frame changes the panels without saving them

function save(s: any): void {
  if (!remember) return;
  try { window.localStorage.setItem(STORE_KEY, JSON.stringify(aside ? { ...s, hideLeft: false } : s)); } catch (_e) { /* private mode: not remembered */ }
}

function wide(): boolean {
  return window.innerWidth > 1024;
}

/**
 * Set up handles and tabs. ``onLayout`` is called after any change (the map needs map.resize()).
 */
export function setupPanels(onLayout: any, opts: { hideLeft?: boolean; onePanel?: boolean; remember?: boolean } = {}): void {
  const root = document.documentElement;
  const workspace = document.querySelector(".workspace") as any;
  const sidebar = document.querySelector(".sidebar") as any;
  const inspector = document.querySelector(".inspector") as any;
  const viewport = document.querySelector(".map-viewport") as any;
  if (!workspace || !sidebar || !inspector || !viewport) return;
  const s = load();
  // 2026-12-15: a How do I…? tour in a story frame starts with the controls panel hidden, so the map gets the room
  // (the tour shows the panel again when a step uses it), and never changes what this browser remembers.
  if (opts.remember === false) remember = false;
  if (opts.hideLeft) s.hideLeft = true;
  // 2026-12-22: the details panel starts closed on every visit and opens with the first basin, record or species, so
  // the map gets its room (2026-12-15: a tour in a frame did so already)
  s.hideRight = true;
  let raf = 0;
  const notify = () => {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      try { onLayout(); } catch (_e) { /* map not ready */ }
    });
  };

  const widthOf = (kind: string) => (kind === "left" ? (s.left || PANEL_LIMITS.left.def) : (s.right || PANEL_LIMITS.right.def));
  const apply = () => {
    const vw = window.innerWidth;
    const lw = s.hideLeft ? 0 : clampWidth("left", widthOf("left"), vw, s.hideRight ? 0 : widthOf("right"));
    const rw = s.hideRight ? 0 : clampWidth("right", widthOf("right"), vw, lw);
    root.style.setProperty("--left-w", `${lw}px`);
    root.style.setProperty("--right-w", `${rw}px`);
    document.body.classList.toggle("hide-left", s.hideLeft);
    document.body.classList.toggle("hide-right", s.hideRight);
    leftHandle.setAttribute("aria-valuenow", String(lw));
    rightHandle.setAttribute("aria-valuenow", String(rw));
    leftTab.setAttribute("aria-expanded", String(!s.hideLeft));
    rightTab.setAttribute("aria-expanded", String(!s.hideRight));
    leftTab.textContent = s.hideLeft ? "›" : "‹";
    rightTab.textContent = s.hideRight ? "‹" : "›";
    leftTab.title = s.hideLeft ? "Show the controls panel" : "Hide the controls panel";
    rightTab.title = s.hideRight ? "Show the details panel" : "Hide the details panel";
    leftTab.setAttribute("aria-label", leftTab.title);
    rightTab.setAttribute("aria-label", rightTab.title);
    notify();
  };

  const makeHandle = (kind: string, label: string) => {
    const h = document.createElement("div");
    h.className = `panel-resizer panel-resizer-${kind}`;
    h.setAttribute("role", "separator");
    h.setAttribute("aria-orientation", "vertical");
    h.setAttribute("aria-label", label);
    h.setAttribute("aria-valuemin", String(PANEL_LIMITS[kind].min));
    h.setAttribute("aria-valuemax", String(PANEL_LIMITS[kind].max));
    h.title = `${label}. Drag, or use the arrow keys; double-click to reset.`;
    h.tabIndex = 0;
    workspace.appendChild(h);
    return h;
  };
  const leftHandle = makeHandle("left", "Resize the controls panel");
  const rightHandle = makeHandle("right", "Resize the details panel");

  const makeTab = (side: string) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = `panel-tab panel-tab-${side}`;
    b.setAttribute("aria-controls", side === "left" ? "sidebar" : "inspector");
    viewport.appendChild(b);
    return b;
  };
  if (!sidebar.id) sidebar.id = "sidebar";
  if (!inspector.id) inspector.id = "inspector";
  const leftTab = makeTab("left");
  const rightTab = makeTab("right");
  leftTab.addEventListener("click", () => { aside = false; s.hideLeft = !s.hideLeft; save(s); apply(); });
  rightTab.addEventListener("click", () => { s.hideRight = !s.hideRight; save(s); apply(); });

  const drag = (handle: any, kind: string, setWidth: any, getWidth: any) => {
    handle.addEventListener("pointerdown", (e: any) => {
      if (!wide() || e.button !== 0) return;
      e.preventDefault();
      handle.setPointerCapture(e.pointerId);
      const startX = e.clientX;
      const startW = getWidth();
      document.body.classList.add("panel-resizing");
      const move = (ev: any) => setWidth(kind === "left" ? startW + (ev.clientX - startX) : startW - (ev.clientX - startX));
      const up = () => {
        document.body.classList.remove("panel-resizing");
        handle.removeEventListener("pointermove", move);
        handle.removeEventListener("pointerup", up);
        handle.removeEventListener("pointercancel", up);
        save(s);
      };
      handle.addEventListener("pointermove", move);
      handle.addEventListener("pointerup", up);
      handle.addEventListener("pointercancel", up);
    });
    handle.addEventListener("keydown", (e: any) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      const grow = (e.key === "ArrowRight") === (kind === "left");
      setWidth(getWidth() + (grow ? STEP : -STEP));
      save(s);
    });
  };

  drag(leftHandle, "left", (w: number) => { s.hideLeft = false; s.left = clampWidth("left", w, window.innerWidth, s.hideRight ? 0 : widthOf("right")); apply(); },
    () => (s.hideLeft ? 0 : widthOf("left")));
  drag(rightHandle, "right", (w: number) => { s.hideRight = false; s.right = clampWidth("right", w, window.innerWidth, s.hideLeft ? 0 : widthOf("left")); apply(); },
    () => (s.hideRight ? 0 : widthOf("right")));
  leftHandle.addEventListener("dblclick", () => { s.left = 0; s.hideLeft = false; save(s); apply(); });
  rightHandle.addEventListener("dblclick", () => { s.right = 0; s.hideRight = false; save(s); apply(); });

  // Drawers float over the map on the right: a handle on each one's left edge.
  document.querySelectorAll(".drawer").forEach((d: any) => {
    const id = String(d.id || "drawer");
    const h = document.createElement("div");
    h.className = "panel-resizer drawer-resizer";
    h.setAttribute("role", "separator");
    h.setAttribute("aria-orientation", "vertical");
    h.setAttribute("aria-label", "Resize this panel");
    h.setAttribute("aria-valuemin", String(PANEL_LIMITS.drawer.min));
    h.setAttribute("aria-valuemax", String(PANEL_LIMITS.drawer.max));
    h.setAttribute("aria-valuenow", String(Math.round(s.drawers[id] || d.getBoundingClientRect().width || PANEL_LIMITS.drawer.min)));
    h.title = "Resize this panel. Drag, or use the arrow keys; double-click to reset.";
    h.tabIndex = 0;
    d.insertBefore(h, d.firstChild);
    const setW = (w: number) => {
      const v = clampWidth("drawer", w, window.innerWidth, 0);
      s.drawers[id] = v;
      h.setAttribute("aria-valuenow", String(Math.round(v)));
      d.style.width = `${v}px`;
    };
    if (s.drawers[id] && wide()) d.style.width = `${clampWidth("drawer", s.drawers[id], window.innerWidth, 0)}px`;
    drag(h, "drawer", setW, () => d.getBoundingClientRect().width);
    h.addEventListener("dblclick", () => { delete s.drawers[id]; d.style.width = ""; save(s); });
  });

  // 2026-12-22: at once, not in the next frame: a fit that follows needs the map's new size
  const now = () => { try { onLayout(); } catch (_e) { /* map not ready */ } };
  reveal = (side: string) => {
    // 2026-12-15: onePanel (a How do I…? tour in a story frame): showing one side panel hides the other below 1400 px,
    // so the map keeps room for its legends
    const one = Boolean(opts.onePanel) && window.innerWidth < ONE_PANEL_BELOW;
    if (side === "right" && (s.hideRight || (one && !s.hideLeft))) { s.hideRight = false; if (one) s.hideLeft = true; save(s); apply(); now(); }
    if (side === "left") aside = false;
    if (side === "left" && (s.hideLeft || (one && !s.hideRight))) { s.hideLeft = false; if (one) s.hideRight = true; save(s); apply(); now(); }
  };

  // 2026-12-26: beside an open report the map was 600 px wide on a laptop: the controls panel gives it its room
  makeRoom = (open: boolean) => {
    if (open ? s.hideLeft || !wide() || window.innerWidth >= ROOM_FOR_ALL : !aside) return;
    aside = open;
    s.hideLeft = open;
    apply();
    now();
  };

  window.addEventListener("resize", () => {
    if (wide()) {
      document.querySelectorAll(".drawer").forEach((d: any) => {
        const w = s.drawers[String(d.id || "drawer")];
        d.style.width = w ? `${clampWidth("drawer", w, window.innerWidth, 0)}px` : "";
      });
      apply();
    }
    else {
      document.querySelectorAll(".drawer").forEach((d: any) => { d.style.width = ""; });
      notify();
    }
  });
  apply();
}

/** Show a hidden side panel (the details panel when a basin or record is clicked). */
export function revealPanel(side: string): void {
  if (reveal && wide()) reveal(side);
}


/** The controls panel steps aside while a report is open, and comes back with its closing (2026-12-26). */
export function roomForReport(open: boolean): void {
  if (makeRoom) makeRoom(open);
}
