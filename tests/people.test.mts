// Whose name this is (people.ts): links only for people with a page, and only where it is sure. The small index below is made up; the last tests read
// the real one from the registry.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { test } from "node:test";
import { asideHtml, authorHtml, citedHtml, find, inAuthority, inReference, initialsFit, labelHtml, linkedHtml, nameHtml, onLabel, pageOf, peopleIndex, stem, type Found, type PeopleIndex } from "../src/frontend/people.ts";

const x: PeopleIndex = {
  v: "t",
  people: [["George Albert Boulenger", "1858–1937", "/i?who=boulenger", ""], ["Carl H. Eigenmann", "", "/i?who=eigenmann", "/c?who=eigenmann"], ["Rosa Smith Eigenmann", "", "/i?who=rosa", ""],
    ["Hugh McCormick Smith", "1865–1941", "/i?who=hmsmith", ""], ["Franz Steindachner", "", "/i?who=steindachner", ""], ["Lev Berg", "", "/i?who=lberg", ""], ["Carlos Berg", "", "/i?who=cberg", ""],
    ["Dirk Thys van den Audenaerde", "", "/i?who=thys", ""], ["Jacques Géry", "", "/i?who=gery", ""], ["John Ansorge", "1850–1913", "", "/c?who=ansorge"], ["Carl L. Hubbs", "", "/i?who=hubbs", ""], ["Sven O. Kullander", "", "/i?who=kullander", ""]],
  authors: [[0, ["Boulenger"], "LIM LAT", "1898 1899 1906 1909", ""], [1, ["Eigenmann"], "EE", "1888 1889 1914", ""], [2, ["Eigenmann & Eigenmann"], "EE", "", "zebr 1889"], [3, ["Smith"], "HMS", "", "siamens 1931"],
    [4, ["Steindachner"], "", "1866 1909", ""], [5, ["Berg"], "", "1897 1907", ""], [6, ["Berg"], "CB", "1897", ""], [7, ["Thys van den Audenaerde", "Thys"], "", "1968", ""], [8, ["Géry"], "GE", "", "simulans 1963"],
    [10, ["Hubbs"], "HH", "", ""], [11, ["Kullander"], "KU", "2012", ""]],
  labels: { "Ansorge W J": [[9, "NHMUK", "", 0, 0]], "Dr. W. J. Ansorge": [[9, "NHMUK", "", 1899, 1912]], "H. Smith": [[3, "USNM", "TH", 0, 0]], "Bates": [[0, "NHMUK", "", 0, 0], [9, "NHMUK", "", 0, 0]], "William John Ansorge": [[9, "NHMUK", "", 0, 0]] },
};
const esc = (s: any) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const who = (text: string, found: Found[]) => found.map(([a, b, p]) => `${text.slice(a, b)}>${x.people[p][0]}`);
const by = (text: string, key = "", name = "") => who(text, inAuthority(text, x, key, name));

test("a single author: only the name is the link; brackets, comma and year stay", () => {
  assert.deepEqual(by("(Boulenger, 1906)", "LIM"), ["Boulenger>George Albert Boulenger"]);
  assert.equal(linkedHtml("(Boulenger, 1906)", inAuthority("(Boulenger, 1906)", x, "LIM"), x, esc), '(<a class="person-link" href="/i?who=boulenger">Boulenger</a>, 1906)');
});

test("each author of several is looked at alone", () => {
  assert.deepEqual(by("Steindachner, Meinken & Boulenger, 1909"), ["Steindachner>Franz Steindachner", "Boulenger>George Albert Boulenger"]);
  assert.deepEqual(by("(Eigenmann & Fisher, 1914)"), ["Eigenmann>Carl H. Eigenmann"]);
  assert.deepEqual(by("Eigenmann & Eigenmann, 1889", "EE"), ["Eigenmann>Carl H. Eigenmann", "Eigenmann>Rosa Smith Eigenmann"]);
  assert.deepEqual(by("Thys van den Audenaerde, 1968"), ["Thys van den Audenaerde>Dirk Thys van den Audenaerde"]);
});

test("the author of an old name is told by that name and its year, not by today's species", () => {
  assert.deepEqual(by("Géry, 1963", "", "Hyphessobrycon simulans"), ["Géry>Jacques Géry"]);
  assert.deepEqual(by("Géry, 1964", "", "Hyphessobrycon simulans"), []);
  assert.equal(stem("Gambusia affine"), stem("Heterandria affinis"));
});

test("a surname alone is not enough", () => {
  assert.deepEqual(by("Boulenger, 1950"), [], "a year in which this person named nothing");
  assert.deepEqual(by("Berg, 1897"), [], "two people with a page fit");
  assert.deepEqual(by("Berg, 1897", "CB"), ["Berg>Carlos Berg"], "their own species settles it");
  assert.deepEqual(by("Smith, 1931"), [], "a surname others share: only the person's own names");
  assert.deepEqual(by("Smith, 1931", "HMS"), ["Smith>Hugh McCormick Smith"]);
  assert.deepEqual(by("J. L. B. Smith, 1931", "HMS"), [], "initials of somebody else");
  assert.deepEqual(by("Kullander, Kullander & Zhang, 2012", "KU"), [], "two of one name in one citation");
  assert.deepEqual(by("Boulengerina & Bouleng., 1906"), []);
  assert.deepEqual(by("Boulenger"), [], "no year and no species");
});

test("the one who wrote the book, or whose name it is not, is not the author", () => {
  assert.deepEqual(by("Meinken in Boulenger, 1909"), []);
  assert.deepEqual(by("Boulenger in Meinken, 1909"), ["Boulenger>George Albert Boulenger"]);
  assert.deepEqual(by("Meinken, 1909 non Boulenger, 1906"), []);
});

test("initials", () => {
  assert.ok(initialsFit("H. M. ", "Hugh McCormick Smith", "Smith"));
  assert.ok(initialsFit("G. A.", "George Albert Boulenger", "Boulenger"));
  assert.ok(!initialsFit("J. L. B.", "Hugh McCormick Smith", "Smith"));
});

test("labels: the spellings confirmed for that museum, with their limits", () => {
  const label = (t: string, w = {}) => who(t, onLabel(t, x, w));
  assert.deepEqual(label("Ansorge W J", { museum: "NHMUK" }), ["Ansorge W J>John Ansorge"]);
  assert.deepEqual(label("Ansorge W J", { museum: "MNHN" }), []);
  assert.deepEqual(label("Ansorge W J | Nobody", { museum: "NHMUK" }), ["Ansorge W J>John Ansorge"]);
  assert.deepEqual(label("H. Smith", { museum: "USNM", country: "TH" }), ["H. Smith>Hugh McCormick Smith"]);
  assert.deepEqual(label("H. Smith", { museum: "USNM", country: "MX" }), []);
  assert.deepEqual(label("H. Smith", { museum: "USNM" }), []);
  assert.deepEqual(label("Bates", { museum: "NHMUK" }), [], "two people fit");
  assert.deepEqual(label("Ansorge W J", { museum: "NHMUK", year: 1965 }), [], "long after the person's death");
  assert.deepEqual(label("William John Ansorge", { museum: "MNHN" }), ["William John Ansorge>John Ansorge"], "the full name fits any museum");
  assert.deepEqual(label("A. Nobody, Dr. W. J. Ansorge", { museum: "NHMUK" }), ["Dr. W. J. Ansorge>John Ansorge"]);
  assert.deepEqual(label("Bates, Somebody Else", { museum: "NHMUK" }), []);
  assert.deepEqual(label("Mr Ansorge W J", { museum: "NHMUK" }), ["Ansorge W J>John Ansorge"]);
  assert.deepEqual(label("Mrs Ansorge W J", { museum: "NHMUK" }), []);
  assert.deepEqual(label("ansorge W J", { museum: "NHMUK" }), ["ansorge W J>John Ansorge"]);
  assert.deepEqual(label("constructor", { museum: "NHMUK" }), []);
});

test("references", () => {
  const ref = (t: string, key = "") => who(t, inReference(t, x, key));
  assert.deepEqual(ref("Boulenger, G. A. (1906). Fourth contribution to the ichthyology of Lake Tanganyika."), ["Boulenger>George Albert Boulenger"]);
  assert.deepEqual(ref("Boulenger, E. G. (1906). Another Boulenger."), []);
  assert.deepEqual(ref("Géry, J., & Zarske, A. (2002). Derhamia", "GE"), ["Géry>Jacques Géry"]);
  assert.deepEqual(ref("Hubbs, C., & Springer, V. G. (1957). A revision of the Gambusia nobilis species group", "HH"), [], "Clark Hubbs, the son");
  assert.deepEqual(ref("Meinken, H. (1906). On the fishes that Boulenger, G. A. named"), []);
});

test("without the index, or without a person, every text stays as it was", async () => {
  assert.equal(linkedHtml("Boulenger & Co, 1906", [[0, 9, 0]], null, esc), "Boulenger &amp; Co, 1906");
  for (const html of [authorHtml("A & B, 1900", esc, { key: "K", name: "C d" }), labelHtml("A & B, 1900", esc, { museum: "X" }), citedHtml("A & B, 1900", esc)]) assert.equal(html.replace(/<[^>]+>/g, ""), "A &amp; B, 1900");
  assert.equal(authorHtml("", esc), "");
  assert.match(asideHtml("Bates", esc), /^<span data-aside hidden /);
  const was = globalThis.fetch;
  (globalThis as any).fetch = async () => ({ ok: true, json: async () => ({ wrong: 1 }) });
  try { assert.equal(await peopleIndex(), null); } finally { globalThis.fetch = was; }
});

test("nothing of the text is lost, whatever is linked", () => {
  for (const t of ["(Boulenger, 1906)", "Eigenmann & Eigenmann, 1889", "Géry & <b>, 1963", "Fowler，1924", ""]) {
    const html = linkedHtml(t, find("author", t, { key: "EE" }, x), x, (s) => s);
    assert.equal(html.replace(/<\/?a[^>]*>/g, ""), t);
  }
});

test("a scientific name with its author in one piece", () => {
  assert.equal(nameHtml("Phractolaemus spinosus Pellegrin, 1925", esc), 'Phractolaemus spinosus <span data-by="author" data-name="Phractolaemus spinosus">Pellegrin, 1925</span>');
  assert.equal(nameHtml("Limnothrissa miodon (Boulenger, 1906)", esc).replace(/<[^>]+>/g, ""), "Limnothrissa miodon (Boulenger, 1906)");
  for (const t of ["Phractolaemus", "Phractolaemus ansorgii", "BOLD:AAA1234", ""]) assert.equal(nameHtml(t, esc), t);
});

test("a person who named and collected: the page that fits the role", () => {
  assert.equal(pageOf(x.people[1], "author"), "/i?who=eigenmann");
  assert.equal(pageOf(x.people[1], "collector"), "/c?who=eigenmann");
  assert.equal(pageOf(x.people[0], "collector"), "/i?who=boulenger");
});

test("the real index: Boulenger's sprat, and nobody without a page", () => {
  const real: PeopleIndex = JSON.parse(execFileSync("python3", ["-c", "import sys,json; sys.path.insert(0,'data-pipeline'); import people_index as p; print(json.dumps(p.people_index()))"], { encoding: "utf8", maxBuffer: 1e8 }));
  const text = "(Boulenger, 1906)", found = inAuthority(text, real, "", "Limnothrissa miodon");
  assert.equal(found.length, 1);
  assert.deepEqual([text.slice(found[0][0], found[0][1]), real.people[found[0][2]][2]], ["Boulenger", "/ichthyologists?who=boulenger"]);
  assert.ok(real.people.every((p) => /^\/(ichthyologists|collector|illustrators)\?who=[a-z0-9-]+$/.test(p[2] || p[3])));
});
