// 2026-12-28: opens the Tools menu. Kept out of app.ts so that front.ts can open it while the map's own code is still on its
// way: a press on Tools, or a link to ?tool=menu, did nothing until the whole map was ready. A tool chosen that early waits in
// the browser's memory, and app.ts opens it when it can (tools.ts waitingTool).
import { toolsHtml, type ToolId } from "./tools.ts";

const esc = (s: any) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" } as any)[c]);

/** The menu's cards, drawn again: what the open map can do is known only once it is read. */
export function drawTools(has: (id: ToolId) => boolean): void {
  const list = document.getElementById("tools-list");
  if (list) list.innerHTML = toolsHtml(has, esc);
}

/** Opens the menu; nothing happens when it is open already. */
export function showTools(has: (id: ToolId) => boolean = () => true): void {
  const dialog: any = document.getElementById("tools-dialog");
  if (!dialog || dialog.open) return;
  drawTools(has);
  try { dialog.showModal(); } catch (_err) { dialog.setAttribute("open", ""); } // no modal dialogs here: shown all the same
}
