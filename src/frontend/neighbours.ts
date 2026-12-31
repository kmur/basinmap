// What the pages of /collector and /ichthyologists share: the row of people above a page, and nationalities.
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** What a person is sorted by: "de Rham" under R, "C. H. Eigenmann" under E, "the Thayer Expedition" under T. */
export const surname = (short: string) => short.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/^(?:(?:the|de|van|von) |[a-z]\. ?)+/, "");
export const bySurname = <T extends { short: string }>(people: T[]): T[] => [...people].sort((a, b) => surname(a.short).localeCompare(surname(b.short)) || a.short.localeCompare(b.short));

/** The way to everybody, and the few who stand before and after this person in the list: there are too many for one row. */
export function neighbours(people: { id: string; short: string }[], here: { id: string; short: string }, page: string): string {
  people = bySurname(people);
  const at = people.indexOf(here), from = Math.max(0, Math.min(at - 2, people.length - 5));
  return `<a class="life-chip" href="/collector">All people</a>${people.slice(from, from + 5).map((o) => `<a class="life-chip${o === here ? " on" : ""}" href="${page}?who=${esc(o.id)}"${o === here ? ' aria-current="page"' : ""}>${esc(o.short)}</a>`).join("")}`;
}

const ADJECTIVES: Record<string, string> = { AR: "Argentine", AT: "Austrian", AU: "Australian", BE: "Belgian", BR: "Brazilian", CA: "Canadian", CH: "Swiss", CN: "Chinese", DE: "German", DK: "Danish", FR: "French", GB: "British", HU: "Hungarian", IN: "Indian", IT: "Italian", JP: "Japanese", NL: "Dutch", PY: "Paraguayan", RU: "Russian", SE: "Swedish", US: "American", ZA: "South African" };
export const nationality = (code: string) => ADJECTIVES[code] || code;
export const nationalities = (codes: string[] = []) => codes.map(nationality).join(" and ");

/** Wikidata, only where the person is surely the same (killi_collectors.json, ichthyologists.json). */
export const elsewhere = (p: { wikidata?: string }): string => (/^Q\d+$/.test(p.wikidata || "") ? ` <span class="rv-care">Also on <a href="https://www.wikidata.org/wiki/${p.wikidata}" target="_blank" rel="noopener noreferrer">Wikidata</a>.</span>` : "");

/** The way to a person's specimens on Bionomia, at the top of the page: only where there is a public page (bionomia_links.py checks). A link and no more; nothing is asked of Bionomia. */
export const bionomiaLink = (p: { wikidata?: string; bionomia?: 1; bionomia_of?: [string, string]; short: string }, esc: (text: string) => string): string => {
  const [who, number] = p.bionomia_of || [p.short, p.bionomia ? p.wikidata : ""]; // a page for two people names the one Bionomia has
  return /^Q\d+$/.test(number || "")
    ? `<p class="rv-actions col-bionomia"><a class="btn" href="https://bionomia.net/${number}" target="_blank" rel="noopener noreferrer">Specimens on Bionomia</a> <span class="rv-care">Bionomia links people to the museum specimens they collected or identified, of all animals and plants. This is its page for ${esc(who)}.</span></p>` : "";
};
