# Maps still wanted

Definitions for three groups that rivers need and the site has no map of: shads, sculpins and river gobies. They are
complete but for each taxon's Catalogue of Life `key`, which is left empty on purpose: a wrong key maps another animal.

To build one:

1. Look up each name on [catalogueoflife.org](https://www.catalogueoflife.org) (accepted names only) and fill in `key`.
   A genus that is now a synonym: use the accepted genus, or take the line out.
2. Move the file to `data-pipeline/datasets/` and run `python3 data-pipeline/datasets.py list`.
3. Run the **Build release** workflow for it on staging. This makes a GBIF download, so it needs the GBIF account.
4. Take the group out of the "Not mapped yet" lines in `src/frontend/river.ts` (its place among the groups is already
   in `riverlife.ts`) and run `data-pipeline/species_lite.py` for the everyday names.
