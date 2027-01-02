// 2026-12-26: "Why a basin can look empty": the one text on what the GBIF map shows besides fishes, folded in wherever few
// or no records are on screen (river page, basin card and report, the list of few records, "About the data"). Counted at
// GBIF on the day named; how to count again: AGENTS.md. Figures are rounded, since GBIF grows every day.
export const EMPTY_TITLE = "Why a basin can look empty";
export const EMPTY_COUNTED = "December 26, 2026";
/** heading, text */
export const EMPTY_REASONS: [string, string][] = [
  ["Where people collected.", "In DR Congo nearly three in four fish records are published from Belgium, and more than half of those with a date are from before 1961. Other countries differ: in Gabon hardly any dated record is that old, and more than half are from 2000 or later."],
  ["What is online.", "Specimens and surveys that nobody has published to GBIF are missing here, however good they are."],
  ["Few photos of fishes.", "In Africa about seven in ten fish records are museum specimens. For birds it is about one in a hundred, because people report birds every day."],
];

export function emptyNoteHtml(): string {
  return `<details class="empty-note"><summary>${EMPTY_TITLE}</summary><p>The map shows where people looked and published, not only where the animals live. A blank basin is a question, not an answer. <a href="/stories#data-who" target="_blank" rel="noopener">Who drew this map?</a> tells the story.</p>
    <ul>${EMPTY_REASONS.map(([head, text]) => `<li${/\bfish/.test(text) ? ' class="fish-only"' : ""}><strong>${head}</strong> ${text}</li>`).join("")}</ul>
    <p class="empty-src fish-only">Counted at GBIF on ${EMPTY_COUNTED} for 19 mostly freshwater fish families, and for all birds. FishBase’s copies of museum records are left out. In DR Congo about one in five of these records has no date.</p></details>`;
}
