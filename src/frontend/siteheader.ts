// 2026-12-28: the header of the pages without a map (siteheader.css): the site's search, the ☰ menu on phones, and who is
// signed in. Its links stand in each page's own file and work without this code (tests/sitenav.test.mts keeps them the same).
import { initPageSearch } from "./pagesearch.ts";
import { SIGNED_KEY } from "./signedkey.ts";

/** Where signing in leads back to: this page, never another site. */
export function signInUrl(path: string, search: string): string {
  return `/api/auth/login?return_to=${encodeURIComponent(`${/^\/(?!\/)/.test(path) ? path : "/"}${search}`)}`;
}

async function showWho(box: HTMLElement): Promise<void> {
  try { if (!window.localStorage.getItem(SIGNED_KEY)) return; } catch (_err) { return; }
  const user = await fetch("/api/auth/me").then((r) => (r.ok ? r.json() : null)).then((d: any) => d?.user || null).catch(() => null);
  if (!user) return;
  const name = document.createElement("span"), out = document.createElement("button");
  name.className = "st-name";
  name.textContent = name.title = String(user.display_name || "Signed in");
  out.className = "st-btn";
  out.type = "button";
  out.textContent = "Sign out";
  out.addEventListener("click", () => {
    void fetch("/api/auth/logout", { method: "POST" }).then((r) => {
      if (!r.ok) return;
      try { window.localStorage.removeItem(SIGNED_KEY); } catch (_err) { /* asked again next time */ }
      window.location.reload();
    }).catch(() => undefined);
  });
  box.querySelector(".st-sign")?.replaceWith(name, out);
}

function start(top: HTMLElement): void {
  initPageSearch({ storiesPage: Boolean(document.getElementById("stories")) });
  const you = document.getElementById("st-you");
  if (you) {
    you.querySelector(".st-sign")?.setAttribute("href", signInUrl(window.location.pathname, window.location.search));
    void showWho(you);
  }
  const more = document.createElement("button");
  more.type = "button";
  more.className = "st-more";
  more.textContent = "☰";
  more.setAttribute("aria-expanded", "false");
  more.setAttribute("aria-label", "Menu: map, rivers, tools, papers, stories, collectors, killifish and sign in");
  const open = (on: boolean) => { top.classList.toggle("open", on); more.setAttribute("aria-expanded", String(on)); };
  more.addEventListener("click", () => open(!top.classList.contains("open")));
  top.insertBefore(more, top.querySelector("nav"));
  top.classList.add("folds");
  const killi: any = top.querySelector(".killi-menu");
  document.addEventListener("click", (e: any) => { if (killi?.open && !killi.contains(e.target)) killi.open = false; });
  document.addEventListener("keydown", (e) => { if (e.key !== "Escape") return; if (killi?.open) { killi.open = false; killi.querySelector("summary").focus(); } else if (top.classList.contains("open")) { open(false); more.focus(); } });
}

if (typeof document !== "undefined") {
  const top = document.getElementById("site-top");
  if (top && top.getClientRects().length) start(top); // not in the family tree's embed, which hides it
}
