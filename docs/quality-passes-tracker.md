# Quality passes of January 1, 2027: tracker

Three passes the owner asked for on January 1, 2027 (staging only): functional defects, scientific accuracy, research workflows
and accessibility. Starting revision: `f3698de` (staging). The earlier specification that the request refers to was not at hand.
States: confirmed, already resolved, not reproduced, intended, limitation, deferred.

Baseline at the start: 1,022 node tests, 465 and 127 Python tests and the type check passed. Loading in a local copy, median of three:
crayfish map 2.95 s, whole Rhine 0.39 s, Lake Volta 0.31 s. After pass 1: 2.64 s, 0.37 s, 0.30 s. All scripts, zipped: 1,145 kB, then 1,150 kB.

## Pass 1: functional defects

| Issue | State | What was done |
| --- | --- | --- |
| GBIF taxon links | Not reproduced | GBIF uses Catalogue of Life keys since 2026: `gbif.org/taxon/<key>`. 400 random keys asked of GBIF: 399 known, 1 not answered (too many requests). |
| Species filter on another map | Confirmed, fixed | `forOtherMap` in `viewstate.ts`: a list of species, its label, a species report, group colors, overlays and risk stay behind; view, years, places, background and a family or genus go along. |
| Group descriptions, crocodilians on the Rhine | Confirmed, fixed | `groupAbout` in `riverlife.ts` first says what is true of the group in this river. Fewer than five crocodilian records far from home are uncertain records, whatever the record says. |
| Export map | Works with WebGL; confirmed without | The simplified map now exports as PNG or PDF with key, credits, DOI and QR code. |
| `/rivers` | Confirmed, fixed | `REDIRECTS` in `build_dist.py` writes `_redirects`; `dev_server.py` reads the same list. Also /places, /collectors, /museums, /publications, /genera. |
| Country and group filters in the address | Map: already resolved. `/place`, `/river`: confirmed, fixed | `group`, `standing` and `q` in the address; a reload and a link show the same list. |
| Lake pages in search | Confirmed, fixed | A lake's own name is a best match: first with the word lake, after a country, river or fish of that name without it. |
| Late search answers | Header, map and river searches: already resolved. US watershed search: confirmed, fixed | A sequence number drops the answer to an earlier line. |
| Fish words for other animals | Mostly resolved before; five texts fixed | Species pages of crayfish, mussels, shrimp, frogs, crocodilians and mammals were read through. The footer's recommendation of the fish name extension is intended. |
| Spelling | Confirmed, fixed | Eleven everyday names misspelled or misplaced in the Catalogue of Life (`USUAL` in `species_lite.py`). The old spelling still finds the species. |
| Close-button signs | Not reproduced; made safe | The sign ✕ is missing in some fonts. Every close button now uses ×. |
| Species names in a narrow side panel | Confirmed, fixed | Names take a second line instead of ending in "…". |
| Quiz feedback | No quiz exists; the stories end in a question | "Check your answer" on the six stories whose question has one answer that the story's sources give. The other questions are open ones. |
