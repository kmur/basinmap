// 2026-12-14: a shared story's own address, /stories/<id>. The Worker serves the Stories page (which scrolls to the
// story and plays it) with that story's link preview: its title, one-line summary and its own picture
// (releases/previews/stories/<id>.png from "Make link preview pictures", else its map's picture, else the site's).
// The stories come from the site's /stories.json (scripts/build_dist.py). Anything wrong: the plain Stories page.
import { applyMeta, type PreviewMeta } from "./linkpreview.ts";

const SITE_IMAGE = "https://basinmap.org/og-image.jpg";
export const STORY_PATH = /^\/stories\/([a-z0-9][a-z0-9-]{0,63})\/?$/;

function clean(s: unknown, max: number): string {
  const t = String(s ?? "").replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}

/** The preview for one story; null when the site does not have it. */
export function storyPreviewMeta(stories: any, previews: any, id: string, origin: string, dataUrl: string): PreviewMeta | null {
  const list = stories && Array.isArray(stories.stories) ? stories.stories : [];
  const st = list.find((x: any) => x && x.id === id);
  if (!st) return null;
  const base = String(dataUrl || "").replace(/\/+$/, "");
  const own = previews && previews.stories ? previews.stories[id] : null;
  const mapId = (/[?&]dataset=([a-z0-9-]+)/.exec(String(st.view || "")) || [])[1] || "default";
  const map = previews && previews.maps ? previews.maps[mapId] : null;
  const v = (p: any) => (p && p.updated ? `?v=${encodeURIComponent(String(p.updated))}` : "");
  // 2026-12-24: a story told with pictures of its own is shared with one of them
  const media = /^\/stories-media\/[a-z0-9-]+\/[a-z0-9-]+\.(jpg|png)$/.test(String(st.image || "")) ? `${String(origin).replace(/\/+$/, "")}${st.image}` : "";
  const image = media ? media : base && own ? `${base}/releases/previews/stories/${id}.png${v(own)}`
    : base && map ? `${base}/releases/previews/${mapId}.png${v(map)}` : SITE_IMAGE;
  const headline = clean(st.headline || st.title || id, 120);
  return {
    title: `${headline} · basinmap.org`,
    description: clean(st.lede ? `${st.lede} A one-minute map story from GBIF records.` : "A one-minute map story from GBIF records and river basins.", 300),
    image,
    imageAlt: `${media ? "Satellite picture" : "Map"} for the story: ${headline}`,
    url: `${String(origin).replace(/\/+$/, "")}/stories/${id}`,
  };
}

const cache = new Map<string, { at: number; value: any }>();
const TTL_MS = 5 * 60 * 1000;

async function cached(key: string, load: () => Promise<any>): Promise<any> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value;
  let value: any = null;
  try { value = await load(); } catch (_err) { value = null; }
  cache.set(key, { at: Date.now(), value });
  return value;
}

export function resetStoryCache(): void {
  cache.clear();
}

/** The Stories page for /stories/<id>, with the story's own preview tags. */
export async function storyPage(request: Request, env: any, id: string): Promise<Response> {
  const url = new URL(request.url);
  const page = await env.ASSETS.fetch(new Request(new URL("/stories.html", url.origin).toString(), { method: "GET", headers: request.headers }));
  try {
    const type = page.headers.get("content-type") || "";
    if (!page.ok || !type.includes("text/html")) return page;
    const [stories, previews] = await Promise.all([
      cached("stories.json", async () => {
        const r = await env.ASSETS.fetch(new Request(new URL("/stories.json", url.origin).toString()));
        return r.ok && (r.headers.get("content-type") || "").includes("json") ? r.json() : null;
      }),
      cached("previews", async () => {
        const o = env.PUBLIC_BUCKET ? await env.PUBLIC_BUCKET.get("releases/previews/index.json") : null;
        return o ? JSON.parse(await o.text()) : null;
      }),
    ]);
    const meta = storyPreviewMeta(stories, previews, id, url.origin, env.PUBLIC_DATA_URL || `${url.origin}/api/r2`);
    const headers = new Headers(page.headers);
    headers.delete("content-length");
    headers.delete("etag");
    headers.set("cache-control", "public, max-age=300");
    const html = await page.text();
    return new Response(meta ? applyMeta(html, meta) : html, { status: 200, headers });
  } catch (_err) {
    return page;
  }
}
