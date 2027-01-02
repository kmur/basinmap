// 2026-12-27: /illustrators?who=<id>, the people who drew the fishes. They stand in the one directory on /collector with
// collectors and authors; this is only the page of one person. A drawing is a historical document: it is never counted as a
// record, and today's name beside it says where that name comes from. Data: data-pipeline/illustrators.py.
// The drawings themselves are drawn by drawings.ts.
import { fetchWithin } from "./fetchwithin.ts";
import { pageUnder, peopleIndex } from "./people.ts";
import { connectionsHtml } from "./connections.ts";
import { askedKind, esc, figure, fillKinds, finding, fish, isKind, kindLists, many, plain, printed, sheets, speciesDrawn } from "./drawings.ts";
import type { Card, Drawing, Illustrator } from "./drawings.ts";
import { origins } from "./origins.ts";
import { bionomiaLink, bySurname, elsewhere, nationalities } from "./neighbours.ts";
import { portraitHtml } from "./personpictures.ts";
import { openPhotoViewer } from "./photoviewer.ts";

const FIRST = 24;

function draw(p: Illustrator, $: (id: string) => any): void {
  const drawn = speciesDrawn(p.drawings);
  const face = p.drawings.find((d) => d.id === p.face)!; // a large one at the top (Ken, 2026-12-27)
  $("col-out").innerHTML = `<section class="rv-sec ill-top">${figure(face, p, `/drawings/${p.id}/face.jpg`)}<div class="person-top">${portraitHtml(p, esc)}${bionomiaLink(p, esc)}<p class="rv-sub col-bio">${esc(p.bio)} <span class="rv-care">Sources: ${p.sources.map(([t, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(t)}</a>`).join(", ")}.</span>${elsewhere(p)}</p>
      <dl class="col-facts"><div><dt>Drawings here</dt><dd>${p.drawings.length}</dd></div><div><dt>Species on them</dt><dd>${drawn.length}</dd></div></dl><p><a class="btn btn-ghost" href="#drawings">See the drawings</a></p></div></section>
    <div class="bag-two">${connectionsHtml(p.ties, esc)}${p.with.length ? `<div class="rv-panel"><h3>${p.ties?.links ? "Also worked with" : "Worked with"}</h3><ul class="bag-places">${p.with.map(([t, u, what]) => `<li>${u ? `<a href="${esc(u)}">${esc(t)}</a>` : esc(t)} <span class="rv-care">${esc(what)}</span></li>`).join("")}</ul></div>` : ""}
      <div class="rv-panel"><h3>Where the drawings are</h3><p>${esc(p.holdings)}</p></div>
      ${drawn.length ? `<div class="rv-panel"><h3>Species drawn</h3><details class="col-more"><summary>All ${drawn.length} species</summary><ul class="bag-places">${drawn.map((x) => `<li>${fish(x.s, x.k)} <span class="rv-care">${many(x.n, "drawing")}</span></li>`).join("")}</ul></details></div>` : ""}</div>
    <section class="rv-sec" id="drawings"><h2>The drawings</h2>${kindLists}<div class="col-find"><input id="col-q" type="search" autocomplete="off" placeholder="Species, place or year" aria-label="Find in these drawings" /></div>
      <p class="rv-care" id="col-count" aria-live="polite"></p><div class="ills" id="col-rows"></div><button type="button" class="btn" id="col-all" hidden></button></section>
    <section class="rv-sec"><h2>What this can and cannot tell you</h2><p class="rv-sub">A drawing shows what an artist saw${p.grey ? ", here often a specimen from a jar, whose colors were gone" : p.keeper === "book" ? "" : ", often the colors of a living fish that a jar in a museum has lost"}. It is not a record of where a species lives, and none of our maps or numbers counts it. Which species it is, is the ${p.keeper || "library"}’s word, put into today’s names with the Catalogue of Life; we have not identified any animal anew. ${p.drawings.some((d) => d.place) ? `The place is the one the ${p.keeper || "library"} gives, and the date that of the sheet or of the fish.` : `The ${p.keeper || "library"} gives no place with the picture.`}${p.left && p.rest ? ` ${p.left} more sheets of this set, ${esc(p.rest)}, are ${printed(p.keeper) ? "left out here" : `only at the ${p.keeper || "library"}`}.` : ""} ${esc(p.note)}</p></section>`;
  let whole = false, found: Drawing[] = [];
  const pick = askedKind();
  const q = $("col-q"), fill = () => {
    fillKinds($, p.drawings.map((d) => d.fish), pick);
    const rows = finding(p.drawings, q.value).filter((d) => d.fish.some((x) => isKind(x, pick))), cut = !whole && rows.length > FIRST;
    found = rows;
    $("col-rows").innerHTML = (cut ? rows.slice(0, FIRST) : rows).map((d) => figure(d, p)).join("");
    $("col-count").textContent = rows.length ? `${many(rows.length, "drawing")}${cut ? `, the first ${FIRST} shown` : ""}, in the order of their dates; undated ones last` : "No drawing fits all of this.";
    $("col-all").hidden = !cut;
    $("col-all").textContent = `Show all ${rows.length}`;
  };
  q.value = new URLSearchParams(window.location.search).get("q") || "";
  q.addEventListener("input", () => { whole = false; fill(); });
  for (const list of ["family", "genus"] as const) $(`kin-${list}`).addEventListener("change", (e: any) => { pick[list] = e.target.value; whole = false; fill(); });
  $("col-all").addEventListener("click", () => { whole = true; fill(); });
  $("col-out").addEventListener("click", (e: any) => {
    const a = e.target.closest("[data-sheet]");
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
    e.preventDefault();
    const rows = a.closest(".ill-face") ? p.drawings : found;
    openPhotoViewer(sheets(rows, p), rows.findIndex((d) => d.id === a.dataset.sheet), [], a);
  });
  fill();
  if (q.value) $("drawings").scrollIntoView();
}

async function start(): Promise<void> {
  const $ = (id: string): any => document.getElementById(id);
  const read = async (file: string) => { const r = await fetchWithin(`/${file}.json`); if (!r.ok) throw new Error(String(r.status)); return (await r.json()) as any; };
  try {
    const { people }: { people: Card[] } = await read("illustrators");
    const who = plain(new URLSearchParams(window.location.search).get("who")), here = people.find((p) => p.id === who);
    if (!here) { window.location.replace((who && pageUnder(await peopleIndex(), who, "/illustrators")) || "/collector?role=illustrators"); return; }
    const p: Illustrator = await read(`illustrator-${here.id}`);
    document.title = `${p.name}, illustrator · basinmap.org`;
    $("col-title").textContent = p.name;
    $("col-lead").textContent = [nationalities(p.nation), p.from ? "illustrators" : "illustrator", p.years].filter(Boolean).join(", ").replace(/^i/, "I");
    $("col-people").innerHTML = `<a class="life-chip" href="/collector?role=illustrators">All illustrators and drawings</a>${bySurname(people).map((o) => `<a class="life-chip${o === here ? " on" : ""}" href="/illustrators?who=${esc(o.id)}"${o === here ? ' aria-current="page"' : ""}>${esc(o.short)}</a>`).join("")}`;
    $("col-data").textContent = `Drawings and their labels: ${p.holder}, through Wikimedia Commons. Read on ${new Date(`${p.read}T12:00:00Z`).toLocaleDateString("en-US", { day: "numeric", month: "long", year: "numeric" })}.`;
    $("col-data").insertAdjacentHTML("beforeend", origins("illustrator"));
    draw(p, $);
  } catch (_err) {
    $("col-out").innerHTML = `<p class="banner">The drawings could not be read just now. Please try again in a moment.</p>`;
  }
}

if (typeof document !== "undefined") void start();
