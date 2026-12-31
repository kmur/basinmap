// 2026-12-26: /papers, the way from a paper to Darwin Core. The page hands its text to the tool on the map (checklistpanel.ts)
// through this tab's storage: it is read there and never sent anywhere.
import { LIST_KEY } from "./checklisttext.ts";

const EXAMPLE = "Cheirodon axelrodi, Nannostomus eques, Apistogramma paucisquamis, Poecilocharax weitzmani, Hyphessobrycon epicharis, Hemigrammus bleheri, Dicrossus filamentosus, Tilapia zillii";
const $ = (id: string): any => document.getElementById(id);

if (typeof document !== "undefined") { // the build opens every module once outside a browser
  $("pp-example").addEventListener("click", () => {
    $("pp-text").value = EXAMPLE;
    $("pp-said").textContent = "Our example is filled in. Press “Find its species”, then choose the Rio Negro at Manaus.";
    $("pp-text").focus();
  });
  // 2026-12-31: /papers?text=…, or #text=… which never leaves the browser, fills the box in; the reader presses the button
  const given = new URLSearchParams(window.location.search).get("text") || new URLSearchParams(window.location.hash.slice(1)).get("text") || "";
  if (given.trim()) {
    $("pp-text").value = given.slice(0, 200_000);
    $("pp-said").textContent = "The text of the link is filled in. Press “Find its species”.";
    $("pp-text").focus();
  }
  $("pp-form").addEventListener("submit", (e: any) => {
    e.preventDefault();
    const text = String($("pp-text").value || "").trim();
    if (!text) { $("pp-said").textContent = "Paste a text with species names first, or use our example."; $("pp-text").focus(); return; }
    try { sessionStorage.setItem(LIST_KEY, text); } catch (_err) {
      $("pp-said").textContent = "This text is too long to hand over, or your browser keeps nothing. Open the tool with “Open a PDF” and paste it there.";
      return;
    }
    window.location.assign("/?map=1&tool=list");
  });
}
