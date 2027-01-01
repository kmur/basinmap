# The registry of people, groups and expeditions

One number for each person, group and expedition of the site, and the ground for relationships between them. Its purpose is to let
connections come to light that nobody entered by hand, and to show for each what it rests on. Tool: `../registry.py`. Tests:
`../tests/test_registry.py`. The files are not copied to the site; `../registry_site.py` makes from them what visitors see.

| File | Holds |
| --- | --- |
| `entities.json` | The number (`bm-0001`), type, name and cards of each. A number is never changed or used again. |
| `names.json` | Other ways a museum or book writes a name, each confirmed by a person, with the museums, years and `countries` it holds for. A specimen from elsewhere stays open; one without a year still fits. |
| `entity-types.json` | What can stand at the end of a link. `own` types have a number here; the others use the ids the site already has (`taxon:3BL2Q`, `gbif:123`, `basin:6030011780`). |
| `link-types.json` | The kinds of link, with the words for both directions. |
| `eponyms.json` | The names that honor somebody here: the exact name with its rank and author, who gave it (`named_by`), and the etymology that was read (`source`). `now`: the name is counted as another species today. `moved`: it stands in another genus today. `for`: it honors somebody else too, or instead. |
| `relations.json` | Confirmed links between people, groups and expeditions. |
| `publications.json` | Publications with a number of their own (`bp-0001`): title, authors (with `entity` where they are in the registry), year, DOI or BHL number, where to read them, and the journey whose results they report (`of`). |
| `specimens.json` | Single specimens that tell something, known by collection and catalogue number (`jar:bm-0320/Vert.P.114173`), with every GBIF record of that jar. None of a sensitive species. |
| `sources.json` | Outside sources of attributions, and whether anything may be taken from them yet. |
| `attributions.json` | What such a source says of one person and one GBIF record. Empty. |
| `rules.json` | Rules that find links by themselves (`../registry_discover.py`). None is approved to publish without a review. |
| `facets.json` | Classifications: era, role, nationality, fieldwork, geography, institution, taxonomy, decade, theme. |

Dates, biographies, sources, Wikidata and Bionomia stay in the three people files. The registry reads them and copies nothing.

## Rules

1. **Only confirmed names and links may stand here**, because the repository is public. `registry.py check` refuses others, and
   `registry_match.py` refuses to write into the repository. Unreviewed work lives in a private folder.
2. **Who it is and whether a link is true are two questions.** `identity` belongs to a name or to one end of a link, `review` to the link.
   A link is shown only if both are settled.
3. **A program never confirms.** It may say `probable`, `ambiguous` or `rejected`, with its reasons.
4. **Where a link comes from** (`origin`): `source` (a record says so), `derived` (a rule joined records), `inferred` (a pattern suggests it),
   `curated` (a person entered it). The wording must say no more than the records do: "is joined by a specimen to", not "knew".
5. **A link found by a rule** names the rule and keeps its whole `path`. It stays private until reviewed, or until the owner approves the rule.
   An inferred link always needs a person.
6. **Sensitive species.** Evidence of one is marked `sensitive`: its place, number, record and wording are hidden, and nothing else. Who, when, which
   museum and which species stay, and so does the link. Evidence with a species or a GBIF record must say `sensitive` true or
   false, and `check` knows our own lists. Mark every step of a path that repeats the place or number.
7. **A shared classification is no link**, and neither is a shared river.

8. **What was already on a page** may be entered with `by` "the text of the pages": the page and its source said it, and only the kind of link was read
   from it. "See also" stays for what is no relationship, such as two people on one river, or a famous name for the same fish.
9. **An outside attribution** (Bionomia) keeps the GBIF record it began with, when it was made there, the version we read, and our own `review`, which starts
   anew. A person is matched by a Wikidata or ORCID number, never by a name. "Not them" is kept as well. New people it suggests go to the private folder. The volunteers who
   made the attributions are private people: `made_by` says whether the version names them, and `check` refuses their numbers. An accepted person without a card gets an
   entity with the Wikidata number and no page, and the site leads to Bionomia (`registry_attribute.py`).

10. **Who honored whom** is read from `eponyms.json` only, never from today's name of the species. *Epiplatys berkenkampi* Neumann is *E. ansorgii* Boulenger
   today, and joining people through the species made Boulenger honor Berkenkamp, half a century too early. A genus is an honor of its own (`genus-after`): *Boulengerochromis* is Pellegrin's,
   *microlepis* is Boulenger's. Without a `named_by` there is no link, and no `source` means that nobody has read the etymology yet.
11. **Each kind of link says what each side did** (`roles`), what it `rests_on`, and whether the two were `together`: `yes`, `not said` or `no`. Collector, giver (`named-given`), identifier, author, reviser,
   artist, lithographer and engraver are not the same. Somebody who identified a fish decades later need not have known its collector, and an artist in a book need not have known its author. The site writes that under the links.
12. **How sure.** `basis()` gives each link `documented` (a source says it, or a person read it there), `computed` (a rule joined records) or `possible`. `certainty`: `probable` or `possible`, and left out when it is sure.
   A sentence of our own pages (`told-in-text`) is no source: it needs a URL in `evidence`, or a `certainty`. `on` is the day somebody last looked.
13. **Years.** `check` refuses a link that lives forbid: work before the age of 15 or after death (a paper up to three years later was in the press), and people "together" who were never adults at the same time.
   A true exception, such as a book printed long after its author's death, has `exception` with `why` and `url`. What stands on the pages themselves is listed by
   `python3 data-pipeline/registry_times.py --out <a private folder>`: a list for a person to look at. Nothing is deleted or corrected by it.

14. **One fact, one row.** What a publication, collection or specimen states in its own row (author, journey, museum, jar) is turned into links by `implied()` in registry.py.
   Don't write these links into `relations.json` as well. Author, collector and member of a journey are three things: `wrote` says nothing about the other two.
15. **A museum is not its collection.** Each has its own entity and its own GRSciColl number. Codes are ambiguous there (two Field Museums, two in Paris, several in California), so a number is looked up, never taken from the code.
16. **"Mentions" is the default** for what a publication says of a species; `reports` needs the page where the text itself documents the animal there.

## Labels that are not people

"Who sent them" keeps every label as the museum wrote it. `src/frontend/senderkind.ts` reads from the words what a label looks like (a person, several, an expedition or ship, a museum, a government, a firm, or nothing
that names anybody) and only groups them. It joins no spellings: that takes a row in `names.json` or `spelling` in ichthyologists.json, confirmed by a person. A museum or government that needs a number is an `organization`.

## Finding links

`python3 data-pipeline/registry_discover.py --out <a private folder> --check-names` runs the rules of `rules.json` over the site's own files and writes there
`suggested-connections.csv` (with an `answer` column), `trails.json` (every step), `contradictions.csv` (type specimens caught after the species was named)
and `long-waits.csv` (fishes that waited 50 years or more for a name). `--check-identifiers` also asks GBIF who determined the specimens we show (about 700 requests, once). Harvard writes "Eschmeyer Cat. of Fishes"
there for a book it looked something up in, so a name in that field is not always a person at the jar.
**Never commit any of them.** A `comments.json` in that folder adds remarks, and says which kind of link a sentence stands for.
`--accept <answered.csv> --by "<name>" [--batch A]` finds the links again and adds the ones answered `yes` to `relations.json`; then run `registry_site.py`.

## A new person, from start to end

1. The page: a row in `ichthyologists.json`, `killi_collectors.json` or `illustrators.json`, with `namesakes`, `leave_out` or `not_with` if others who named animals share the surname; then the program of that page (`ichthyologists.py`, `killi_collectors.py`, `illustrators.py`).
2. `registry.py sync` gives the person a number. Their Wikidata number is in the people file.
3. The spellings museums use: `registry_match.py`, a person answers, `registry.py accept`.
4. Nothing more. The next build puts them into `people-index.json`, and every name of theirs on the site becomes a link. `python3 data-pipeline/people_index.py` shows clashes beforehand.
5. Links to other people are another matter, with a source each: see "To add".

Whom to add: `node --experimental-strip-types data-pipeline/unlinked_people.mts <a private folder>` counts the names that have no page. A surname in it can be several people.

## To add

- **A name after somebody:** a row in `eponyms.json`, with the etymology read, and in `after` of the people file; then `python3 data-pipeline/eponyms.py` and `registry_site.py`.
- **A link:** a row in `relations.json`, then `registry_site.py`. Word the note so that it reads well from both sides.

- **A publication:** a row in `publications.json` with the next number, `cited` (the first words of its citation in the Catalogue of Life) or `source` (where its title was read); then `python3 data-pipeline/publications.py --data https://data.basinmap.org` and `registry_site.py`. Its page, `/publication?id=`, comes with the next build.
- **A museum:** an `institution` in `entities.json` with city, country, `codes` (as in first-specimens.json) and GRSciColl number, and a `collection` with `of`; then `registry_site.py`. Its page is `/museum?id=`.
- **A lake at the end of a link** (`worked-at`): write `lake:bl-0001`; the name and the address come from `lake_registry.json`, and `connections.json` has the link read from the lake's side under `/lake?id=`.
- **A single specimen:** a row in `specimens.json`; then `registry_site.py`.
- **A kind of link, a classification or a term:** a new entry in the JSON file. No program changes.
- **A card of the site:** `registry.py sync`. A joint card is made a group by hand, with its people as `members`; the page and its address stay.
- **Names:** `registry_match.py --out <private folder>`, have a person fill in `answer`, then `registry.py accept <file> --by <name>`.
- **A name that holds for some countries only:** list them in a column `only_countries` (`TH`). "H. Smith" is Hugh McCormick Smith in Thailand, not everywhere.
- **A person without a card,** such as the leader of an expedition: an entity by hand, with the card that tells of them in `see`, and their Wikidata number in `same`.
- **Two numbers for one person:** give the one to be dropped `merged_into` and move its cards. The old number goes on working.

A relation:

```json
{"id": "r-0001", "type": "led", "from": "bm-0001", "to": "bm-0002", "context": "", "dates": {"from": 1865, "to": 1866}, "origin": "source",
 "review": "confirmed", "by": "…", "on": "2026-12-31", "evidence": [{"url": "…", "species": "…", "sensitive": false}]}
```
- **Dams and groups of lakes** have a number here and everything else in `../lake_registry.json`; `check` compares the two. `created`, `impounds`, `drains-into` and `canal-to` come from there through `implied()`. A reservoir is a lake (`lake:bl-0032`), its dam an entity of its own.
