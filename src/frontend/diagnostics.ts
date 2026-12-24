// 2026-12-23: a small panel for people who put the map on their own site: ?diag=1 in the frame's address. A page cannot
// see the size, scale or clicks of a frame from another site, so the frame shows its own. Loaded only when asked for;
// nothing is sent or stored, and no point of the host's is shown: only how many there are.

export interface DiagSources { build: string; map(): any; level(): string; overlayCount(): number; onPoint(x: number, y: number): boolean }

const px = (w: number, h: number) => `${Math.round(w)} × ${Math.round(h)}`;

/** What a click hit, in words: a control by its label, or the kinds of map layers under it (no ids, names or places). */
export function hitText(tag: string, label: string, layers: string[]): string {
  if (tag !== "CANVAS") return `${tag.toLowerCase()}${label ? ` "${label.slice(0, 24)}"` : ""}`;
  const kinds = [...new Set(layers.map((id) => /^embed-host/.test(id) ? "a point of the page" : /^(occurrence|species-bins|group-bins|approved)/.test(id) ? "record dot"
    : /fill/.test(id) ? "basin" : ""))].filter(Boolean);
  return `map: ${kinds.join(", ") || "nothing to open"}`;
}

/** The frame draws in the screen's own pixels when its picture is as many times larger as the scale says. */
export function geometryNote(css: number, buffer: number, scale: number): string {
  if (!css || !buffer) return "";
  return Math.abs(buffer / css - scale) < 0.06 ? "agree" : `do not agree (picture ${(buffer / css).toFixed(2)} times the size, scale ${scale})`;
}

export function startDiagnostics(src: DiagSources, lib: any): void {
  const box = document.createElement("pre");
  box.id = "bm-diag";
  box.style.cssText = "position:fixed;left:8px;bottom:8px;z-index:99999;margin:0;padding:8px 10px;max-width:min(94vw,430px);background:rgba(11,37,56,.9);color:#fff;font:11px/1.45 ui-monospace,monospace;white-space:pre-wrap;border-radius:6px;pointer-events:none";
  document.documentElement.appendChild(box); // beside the body, which stays hidden until the map is drawn
  const marks: string[] = [];
  const got: Record<string, number> = {};
  let lastMessage = "none";
  let input = "none yet";
  const seen: Record<string, number> = {};
  let asked = 0, dropped = 0;

  const proto = lib?.FetchSource?.prototype;
  if (proto && !proto.bmCounted) {
    const get = proto.getBytes;
    proto.bmCounted = true;
    proto.getBytes = async function (...args: any[]) {
      asked++;
      try { return await get.apply(this, args); } catch (err: any) { if (err?.name === "AbortError") dropped++; throw err; }
    };
  }
  const post = window.parent;
  addEventListener("message", (e) => {
    const type = String((e.data && e.data.type) || "");
    if (e.source !== post || !/^basinmap:[a-zA-Z]{1,40}$/.test(type)) return;
    lastMessage = type.slice(9);
    got[lastMessage] = (got[lastMessage] || 0) + 1;
  }, true);
  for (const kind of ["pointerdown", "pointerup", "pointercancel", "click", "touchstart", "wheel"]) {
    addEventListener(kind, (e: any) => {
      seen[kind] = (seen[kind] || 0) + 1;
      if (kind !== "pointerdown" && kind !== "click") return;
      const el = e.target as HTMLElement;
      const map = src.map();
      let layers: string[] = [], coming = false;
      if (el.tagName === "CANVAS" && map) {
        const r = el.getBoundingClientRect(), x = e.clientX - r.x, y = e.clientY - r.y;
        let onPoint = false;
        try { onPoint = src.onPoint(x, y); } catch { /* not ready */ }
        try { layers = map.queryRenderedFeatures([[x - 4, y - 4], [x + 4, y + 4]]).map((f: any) => f.layer.id); } catch { /* the style is still loading */ }
        if (onPoint) layers.unshift("embed-host-points"); // the map's own check: a search of the drawing misses points just put there
        try { coming = !map.areTilesLoaded(); } catch { coming = true; }
      }
      const button = el.closest?.("button, a, select, input, label") as HTMLElement | null;
      input = `${kind} (${e.pointerType || "mouse"}${e.isTrusted ? "" : ", made by a script"}) at ${Math.round(e.clientX)}, ${Math.round(e.clientY)} on ${hitText(el.tagName === "CANVAS" ? "CANVAS" : button?.tagName || el.tagName, (button?.getAttribute("aria-label") || button?.innerText || "").trim(), layers)}${coming ? " (tiles still loading)" : ""}`;
      draw();
    }, { capture: true, passive: true });
  }
  let made = false, shown = false;
  const mark = (name: string) => marks.push(`${name} ${Math.round(performance.now())}`);
  const draw = () => {
    const map = src.map();
    if (map && !made) { made = true; mark("map made"); }
    if (!shown && !document.documentElement.classList.contains("embed-boot")) { shown = true; mark("shown"); }
    const lines = [`frame ${px(innerWidth, innerHeight)}, scale ${devicePixelRatio}`, `build ${src.build}`];
    if (visualViewport && Math.abs(visualViewport.scale - 1) > 0.01) lines.push(`pinch zoom ${visualViewport.scale.toFixed(2)}`);
    if (map) {
      const c = map.getCanvas(), r = c.getBoundingClientRect(), p = map.getCenter();
      lines.push(`map ${px(r.width, r.height)}, picture ${px(c.width, c.height)}: ${geometryNote(r.width, c.width, map.getPixelRatio?.() ?? devicePixelRatio)}`);
      lines.push(`view ${p.lng.toFixed(1)}, ${p.lat.toFixed(1)}, zoom ${map.getZoom().toFixed(2)}, basin level ${src.level() || "?"}`);
    }
    lines.push(`tiles asked for ${asked}, dropped ${dropped}`);
    lines.push(`from the page: ${Object.entries(got).map(([k, n]) => `${k} ${n}`).join(", ") || "no messages"}; last ${lastMessage}; points ${src.overlayCount()}`);
    lines.push(`input: ${input}`, `  ${Object.entries(seen).map(([k, n]) => `${k} ${n}`).join(", ")}`, `ms: ${marks.join(", ")}`);
    box.textContent = lines.join("\n");
  };
  setInterval(draw, 100);
  draw();
}
