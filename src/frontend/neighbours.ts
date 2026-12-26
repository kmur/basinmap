// The row of people above a page of /collector and /ichthyologists.
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** The way to everybody, and the few who stand before and after this person in the list: there are too many for one row. */
export function neighbours(people: { id: string; short: string }[], here: { id: string; short: string }, page: string): string {
  const at = people.indexOf(here), from = Math.max(0, Math.min(at - 2, people.length - 5));
  return `<a class="life-chip" href="/collector">All people</a>${people.slice(from, from + 5).map((o) => `<a class="life-chip${o === here ? " on" : ""}" href="${page}?who=${esc(o.id)}"${o === here ? ' aria-current="page"' : ""}>${esc(o.short)}</a>`).join("")}`;
}
