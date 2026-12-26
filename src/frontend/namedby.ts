// 2026-12-26: from the author of a species' name to that person's page. The keys come from each person's checked list
// (build_dist.py, named-by.json), never from the surname in the authorship. Unit-tested in tests/namedby.test.mts.

export interface NamedBy { people: [string, string, string][] } // name, address, the keys of the species with a space between

/** The people with a page who named this species, in the order in which the authorship has them. */
export function whoNamed(doc: NamedBy, key: string, authorship = ""): { name: string; url: string }[] {
  const at = (name: string) => { const i = Math.max(...name.split(/\s+/).slice(-1).map((w) => authorship.indexOf(w))); return i < 0 ? 999 : i; };
  return doc.people.filter((p) => ` ${p[2]} `.includes(` ${key} `)).map(([name, url]) => ({ name, url })).sort((a, b) => at(a.name) - at(b.name));
}

export function namedByHtml(who: { name: string; url: string }[], esc: (s: any) => string): string {
  return who.length ? `· named by ${who.map((p) => `<a href="${esc(p.url)}">${esc(p.name)}</a>`).join(" and ")}` : "";
}
