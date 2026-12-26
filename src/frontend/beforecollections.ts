// 2026-12-26: "Before collections", on the front page of /collector: the fish books written before museums kept the fishes themselves.
// They have no records to show, so they have a few sentences each and no page of their own.
const W = "https://en.wikipedia.org/wiki/";
const BOOKS: [string, string, string, [string, string][]][] = [ // name, years, what, sources
  ["Pierre Belon", "1517–1564", "travelled from France to Greece, Turkey and Egypt, and described 110 fishes in De aquatilibus, in 1553.", [["Wikipedia", `${W}Pierre_Belon`]]],
  ["Guillaume Rondelet", "1507–1566", "taught medicine in Montpellier and opened up fishes to see how they work. The book of 1554 and 1555 has 244 fishes; Rondelet also compared the swim bladders of river and sea fishes.",
    [["Wikipedia", `${W}Guillaume_Rondelet`], ["Ichthyology, Wikipedia", `${W}Ichthyology`], ["the book, at the Biodiversity Heritage Library", "https://www.biodiversitylibrary.org/bibliography/155836"]]],
  ["Ippolito Salviani", "1514–1572", "found the fishes at the markets of Rome and had 93 fishes and squids engraved in copper, which shows scales and fins better than the woodcuts of the others.", [["Smithsonian Libraries", "https://blog.library.si.edu/blog/2014/02/03/libraries-acquires-salviani-book"]]],
  ["Conrad Gessner", "1516–1565", "gathered in Zurich what everybody knew of the animals; the volume on fishes is of 1558. Gessner valued what was seen first-hand, also by fishermen, above old books, and wrote about the Felchen, the whitefishes of the lakes.",
    [["Wikipedia", `${W}Conrad_Gessner`], ["a study of fish knowledge around 1686", "https://pmc.ncbi.nlm.nih.gov/articles/PMC8340360"], ["Hendrikx, on Gessner’s whitefishes", "https://scholarlypublications.universiteitleiden.nl/access/item%3A2912266/view"]]],
  ["Francis Willughby and John Ray", "1635–1672 and 1627–1705", "sorted the fishes by what can be seen on them. Ray finished the book after Willughby’s death: 420 fishes, 178 of them new. The Royal Society printed it in 1686, it sold badly, and no money was left for Newton’s Principia, so Edmond Halley paid for that.",
    [["Wikipedia", `${W}De_Historia_piscium`], ["Ichthyology, Wikipedia", `${W}Ichthyology`]]],
  ["Peter Artedi", "1705–1735", "is called the father of ichthyology for sorting the fishes into groups, and drowned in a canal in Amsterdam at 30. Carl Linnaeus, a close friend, published the manuscripts in 1738 and built on them.", [["Wikipedia", `${W}Peter_Artedi`]]],
];
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

/** Folded, so that the people with records stay near the top; open if the address asks for it (#before). */
export function beforeCollections(open: boolean): string {
  return `<details class="rv-panel col-before" id="before"${open ? " open" : ""}><summary>Before collections: the fish books of 1553 to 1738</summary>
    <p>Few fishes from before the 1700s were kept. They were drawn and described, and what is left is the book.</p>
    <ul class="bag-places">${BOOKS.map(([name, years, what, from]) => `<li><strong>${esc(name)}</strong> (${years}) ${esc(what)} <span class="rv-care">Sources: ${from.map(([t, u]) => `<a href="${u}" target="_blank" rel="noopener noreferrer">${esc(t)}</a>`).join(", ")}.</span></li>`).join("")}</ul>
    <p>From here on there are names in use and fishes in jars: <a href="/ichthyologists?who=linnaeus">Carl Linnaeus</a>. All of them ended up in one catalogue, made by <a href="/ichthyologists?who=eschmeyer">William N. Eschmeyer</a>.</p></details>`;
}
