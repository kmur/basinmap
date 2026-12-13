# Contributing to basinmap.org

Contributions are welcome. The most useful one needs no code at all: **a new map** for a freshwater group you know
well (turtles, dragonflies, salamanders, snails...). A map is one short JSON file. The maintainers run the GBIF
download and the build, so you don't need any accounts or keys.

By contributing you agree that your contribution is released under the project's MIT licence (code and map
definitions). Data stay under their own licences (see [Licences](README.md#licences)).

## Propose a new map

### 1. Choose the taxa

A map is defined by one or more **Catalogue of Life** taxa, at any rank from species to class (up to 50). basinmap.org
uses the Catalogue of Life eXtended Release (COL XR), the taxonomy GBIF uses.

- Find each taxon on [catalogueoflife.org](https://www.catalogueoflife.org). Its ID is the last part of the taxon
  page's address (for example `KV2FP` for Cichlidae in `.../data/taxon/KV2FP`).
- Use the accepted name, not a synonym.
- Prefer groups that are mostly freshwater. A group with many marine species fills the map with records left out at
  sea; if only part of a group lives in fresh water, list the freshwater families instead of the order.
- Check the size on [GBIF](https://www.gbif.org/occurrence/search): a few hundred thousand records with coordinates
  is typical; several million makes a slow build.

### 2. Write the definition

Add `data-pipeline/datasets/<id>.json`. The file name must match the `id` (lower-case letters, digits and dashes):

```json
{
  "id": "unionida",
  "title": "Freshwater mussels (Unionida)",
  "theme": "Invertebrates",
  "description": "Freshwater mussels worldwide.",
  "taxa": [{"key": "B6L8S", "name": "Unionida", "rank": "order"}],
  "coastal_snap_km": 0,
  "land_snap_km": 2,
  "offshore_max_km": 10,
  "offshore_note": "Rough coastal coordinates; estuaries."
}
```

| Field | What to put |
|---|---|
| `title` | The common name, then the scientific name in brackets (up to 120 characters) |
| `theme` | One of `Fishes`, `Amphibians`, `Invertebrates`, `Invasive species`, `Regional`, `Other`: the map menu groups maps by theme |
| `description` | One sentence for the map menu |
| `taxa` | Catalogue of Life `key`, `name` and `rank` for each taxon |
| `coastal_snap_km`, `land_snap_km` | Keep `0` and `2` unless you have a reason (0 to 10 km; see [the rules](README.md#data-sources-and-rules)) |
| `offshore_max_km` | How far out at sea a record may be and still be kept, 0 to 50 km. `10` suits most groups (brackish species and rough coastal coordinates); `25` suits groups that spend part of their life at sea (sturgeons, lampreys) |
| `offshore_note` | One sentence on why you chose that limit |
| `flag_far_records` | Leave it out (on). Set `false` only for a map whose point is records in new places, like the invasive watch list |

### 3. Check it

```bash
python3 data-pipeline/datasets.py list
python3 -m unittest discover -s data-pipeline/tests
```

`datasets.py list` checks every definition and lists them. Then open a pull request saying what the group is and
who would use the map.

### What happens next

A maintainer builds the map on staging, checks it with `scripts/check_release.py` (records, species, states and how
many records were left out at sea, by species and by place), and may suggest a different `offshore_max_km` after
seeing those numbers. Once it looks right, it is built for basinmap.org and added to the map menu. Every map's
release has its own GBIF download DOI, so your map is citable from its first release.

## Report a problem with the data

If a basin, a species list or a record looks wrong, open an issue with the link from **Share view** (it reopens the
exact map and view) and what you expected. Many problems are in the source records; the record panel links to the
GBIF record, where you can tell the publisher too.

## Code changes

Read [AGENTS.md](AGENTS.md) first: it holds every rule and decision, including what must not be copied into this
project. Then:

```bash
npm install                                   # once
python3 scripts/build_dist.py
python3 scripts/dev_server.py --port 8787     # http://127.0.0.1:8787, with a demo release
python3 -m unittest discover -s data-pipeline/tests
python3 -m unittest discover -s tests         # includes the node tests
npx tsc --noEmit
```

Keep changes small and tested: pure helper modules with unit tests are the pattern for front-end logic. Pull
requests go to the `staging` branch; staging.basinmap.org is checked before anything reaches basinmap.org.
