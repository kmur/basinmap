# What the MIT licence does not cover

The [MIT licence](LICENSE) covers the code written for basinmap.org. These parts of the repository have other terms.

| Part | Terms |
|---|---|
| `integrations/wordpress/basinmap-embed/` (the WordPress plugin) | GPL-2.0-or-later, as WordPress asks of plugins; see the [LICENSE](integrations/wordpress/basinmap-embed/LICENSE) there |
| `src/frontend/feow.ts` (names of freshwater ecoregions) | See below |
| `src/frontend/samples/nas-lucania-goodei-tx.json` (records for a guide) | Public domain, U.S. Geological Survey, Nonindigenous Aquatic Species database |
| `src/frontend/data/nativity-<1..9>.json` (native and introduced fishes) | Made from two CC0 data sets: Tedesco et al. (2017), https://doi.org/10.1038/sdata.2017.141, and Daniel and Neilson (2022), U.S. Geological Survey, https://doi.org/10.5066/P9C4N10N |
| `src/frontend/data/nativity-other-*.json` (native and introduced mussels and crayfishes) | Made from: Hopper et al. (2023), https://doi.org/10.1038/s41597-023-02635-9, CC BY 4.0; the records of "A curated dataset on the distribution of West Palaearctic freshwater bivalves" (2025), https://doi.org/10.1038/s41597-025-05318-9 (figshare 25731573), reduced to which species lives in which basin; the U.S. Geological Survey's Nonindigenous Aquatic Species database, https://nas.er.usgs.gov, public domain |
| `src/frontend/data/nativity-countries-*.json` (countries where a species is native or introduced) | FishBase (Froese and Pauly, eds., version 04/2025) and SeaLifeBase (Palomares and Pauly, eds., version 07/2024), CC BY-NC 4.0: non-commercial use only, with credit; not used in embeds. Poison frogs: tables S3 and S11 of Santos et al. (2009), Amazonian Amphibian Diversity Is Primarily Derived from Late Miocene Andean Lineages, https://doi.org/10.1371/journal.pbio.1000056, CC BY 4.0, reduced to countries |
| `src/frontend/data/lakes.json`, `river-towns.json`, `basin-names-world.json` (names) | GeoNames (CC BY 4.0), Wikidata (CC0), Natural Earth (public domain) |
| `src/frontend/data/fish-traits.json`, `fish-water.json` (size, food, habits and water of fishes) | FishBase (Froese and Pauly, eds., version 04/2025), CC BY-NC 4.0: non-commercial use only, with credit; not used in embeds |
| `src/frontend/data/basin-shapes.txt` (outlines of river basins, simplified) | HydroBASINS v1c (Lehner and Grill 2013), HydroSHEDS, https://www.hydrosheds.org; free to use with credit under the [HydroSHEDS licence](https://www.hydrosheds.org/products/hydrobasins) |
| `src/frontend/data/country-shapes.txt` (outlines of countries and states, simplified) | Natural Earth v5.1.2, public domain |
| `src/frontend/fonts/open-sans-semibold/` (letters on the map) | Open Sans by Steve Matteson, Apache License 2.0, as map glyphs from [MapLibre's demo tiles](https://github.com/maplibre/demotiles) |
| `src/frontend/data/collectors.json` (records of killifish collectors) | GBIF occurrence records; each data set's own licence (CC0, CC BY 4.0 or CC BY-NC 4.0) is in the file under `datasets` and on the collectors page |
| `src/frontend/data/ichthyologist*.json` (fishes named by a person, and their type specimens) | Catalogue of Life, CC BY 4.0; Natural History Museum (London) specimen records through GBIF, https://doi.org/10.15468/qd8kth, CC0 |
| `src/frontend/data/killi-names.json` (names killifish have carried) | GBIF Backbone Taxonomy, https://doi.org/10.15468/39omei, CC BY 4.0; Catalogue of Life, CC BY 4.0 |
| `src/frontend/data/killi-villages.txt` (villages and towns of Africa near killifish records) | GeoNames, https://www.geonames.org, CC BY 4.0; reduced and rounded |
| `src/frontend/fishcodes.ts` (aquarium numbers of catfishes: the tables) | Made from Wikipedia's [L-number](https://en.wikipedia.org/wiki/L-number) list and species articles, by their authors, CC BY-SA 4.0, changed (names brought up to date, papers added); Wikidata, CC0; and the papers named in the file. The tables are offered under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) too |
| `src/frontend/data/fish-names.json` (fish names for the paper reader) | Catalogue of Life, CC BY 4.0 |
| `src/frontend/data/species-lite.json` (everyday names, countries of introduction) | Made from the maps' own files: names from GBIF and the Catalogue of Life (CC BY 4.0), countries from GRIIS checklists on GBIF |
| `src/frontend/taxon-pictures/` (photographs beside the descriptions, reduced to 500 px; *Paraphanius* also cropped) | From Wikimedia Commons, each under its own licence, and the reduced copies too: [Nothobranchius guentheri](https://commons.wikimedia.org/wiki/File:Nothobranchius_guentheri.jpg), Jokuyken15, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0); [Aplocheilus lineatus](https://commons.wikimedia.org/wiki/File:Aplo_male.jpg), Marrabbio2, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0); [Callopanchax occidentalis](https://commons.wikimedia.org/wiki/File:Callopanchax_occidentalis_Teme_Yella_SL89_DRCH,_Male.png), Andrew Bogott, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0); [Epiplatys ansorgii](https://commons.wikimedia.org/wiki/File:Epiplatys_ansorgii.jpg), Gina Walsh, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0); [Fundulopanchax gardneri](https://commons.wikimedia.org/wiki/File:Fundulopanchax_gardneri_nigerianus_Makurdi_(cropped).jpg), Tommy Kronkvist, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0); [Hypsolebias magnificus](https://commons.wikimedia.org/wiki/File:Hypsolebias_magnificus_male.png), Andrew Bogott, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0); [Leptolebias aureoguttatus](https://commons.wikimedia.org/wiki/File:Leptolebias_aureoguttatus.jpg), Gustavo Grandjean, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0); [Nothobranchius rachovii](https://commons.wikimedia.org/wiki/File:Nothobranchius_rachovii_male.jpg), Andreas Wretström, [CC BY-SA 2.5](https://creativecommons.org/licenses/by-sa/2.5); [Paraphanius mento](https://commons.wikimedia.org/wiki/File:Aphaniidae_(10.3897-zse.96.55837)_Figure_8.jpg), JF, in Bayçelebi (2020), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0); [Simpsonichthys santanae](https://commons.wikimedia.org/wiki/File:Simpsonichthys_santanae_male.png), Andrew Bogott, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| `src/frontend/data/descriptions.json`, `data-pipeline/descriptions/` (what an order, family, genus or species is) | Our own texts, drafted by Claude, an AI. The facts are cited beside each text: [FishBase](https://www.fishbase.org/) v25.04 (CC BY-NC 4.0), Wikipedia (CC BY-SA 4.0), papers and books; none of their sentences is copied. Photographs are not stored: they are read from GBIF, with their own credit and licence |
| `src/frontend/data/dams.json` | Global Dam Watch v1.0 (Lehner et al. 2024), CC BY 4.0 |
| `src/frontend/stories-media/lagoon/` (satellite pictures) | Contains modified Copernicus Sentinel data 2022–2023; free to reuse with that credit ([terms](https://sentinels.copernicus.eu/documents/247904/690755/Sentinel_Data_Legal_Notice)) |
| `src/frontend/stories-media/madeira/`, `aral/` (satellite pictures) | Landsat 1 to 8, courtesy of the U.S. Geological Survey; public domain |
| `src/frontend/stories-media/front/darter.jpg` | Photo by Dominic, [GBIF occurrence 6129816411](https://www.gbif.org/occurrence/6129816411), CC BY 4.0; cropped |
| `src/frontend/stories-media/front/sockeye.jpg` | Photo by Caleb Catto, [GBIF occurrence 6519040391](https://www.gbif.org/occurrence/6519040391), CC BY 4.0; cropped |
| `src/frontend/stories-media/front/tetra.jpg` | Photo by Joseph Aubert, [GBIF occurrence 6480336588](https://www.gbif.org/occurrence/6480336588), CC BY 4.0; cropped |
| `src/frontend/stories-media/front/madeira.jpg` (satellite picture) | Landsat 8, courtesy of the U.S. Geological Survey; public domain |
| `src/frontend/stories-media/front/studied.jpg` (our own map) | Background: OpenStreetMap contributors and others, rendering by EOX; basins: HydroSHEDS; colours from GBIF records |
| `src/frontend/stories-media/ohio/diamond-fish-1820-p76.jpg`, `diamond-fish-1820-p77.jpg` | Parts of pages 76 and 77 of Rafinesque, Ichthyologia Ohiensis (1820), [Biodiversity Heritage Library](https://www.biodiversitylibrary.org/page/6340364), copy of the Ernst Mayr Library, Museum of Comparative Zoology, Harvard University; public domain |
| `src/frontend/drawings/burkhardt/` | Jacques Burkhardt, 1865 and 1866; Ernst Mayr Library, Museum of Comparative Zoology, Harvard University, through Wikimedia Commons; no copyright in the United States, as the library states ([NoC-US](https://rightsstatements.org/page/NoC-US/1.0/)); the artist died in 1867, so it has run out elsewhere too; made smaller |
| `src/frontend/drawings/keiga/` | Kawahara Keiga, 1823 to 1829; Naturalis Biodiversity Center, Leiden, through Wikimedia Commons; public domain; made smaller |
| `src/frontend/drawings/green/` | J. Green, plates of Boulenger, The Fishes of the Nile (1907); Biodiversity Heritage Library, through Wikimedia Commons; public domain; made smaller |
| `src/frontend/drawings/smit/` | Pierre Jacques Smit, plates of Boulenger, The Fishes of the Nile (1907); Biodiversity Heritage Library, through Wikimedia Commons; public domain; made smaller |
| `src/frontend/drawings/day/` | Francis Day and his artists, plates of The Fishes of India (1875 to 1878); Biodiversity Heritage Library, through Wikimedia Commons; public domain; made smaller |
| `src/frontend/drawings/denton/` | Sherman Foote Denton, plates of New York’s fisheries reports, 1890s and 1900s; Freshwater and Marine Image Bank, University of Washington, and others, through Wikimedia Commons; public domain; made smaller |
| `src/frontend/drawings/lesueur/` | Charles Alexandre Lesueur; National Gallery of Art, Washington, through Wikimedia Commons; CC0; made smaller |
| `src/frontend/drawings/todd/` | H. L. Todd, plates of United States fisheries reports of 1884 and 1894; Freshwater and Marine Image Bank, University of Washington, through Wikimedia Commons; public domain; made smaller |
| `src/frontend/drawings/baldwin/` | Albertus Hutchinson Baldwin, plates of Evermann and Kendall, The Fishes of Texas and the Rio Grande Basin (1894); Freshwater and Marine Image Bank, University of Washington, through Wikimedia Commons; public domain; made smaller |
| `src/frontend/drawings/fishcommission/` | artists not named, plates of the Bulletin of the United States Fish Commission, 1889 to 1894; Freshwater and Marine Image Bank, University of Washington, through Wikimedia Commons; public domain; made smaller |
| `src/frontend/drawings/ford/` | George Henry Ford (died 1876), plates of Playfair and Günther, The Fishes of Zanzibar (1866), and of the Proceedings of the Zoological Society of London, 1862 to 1871, through Wikimedia Commons; public domain; made smaller |
| `src/frontend/drawings/jobin/` | Jobin, plate of Grandidier, Histoire physique, naturelle et politique de Madagascar (1885), through Wikimedia Commons; public domain; made smaller |
| `src/frontend/drawings/oudart/` | Paul-Louis Oudart (died 1860), plates of Castelnau’s expedition to South America (1856), through Wikimedia Commons; public domain; made smaller |
| `src/frontend/drawings/barraband/` | Jacques Barraband (died 1809), plate of Daudin, Histoire naturelle des rainettes, des grenouilles et des crapauds (1802), through Wikimedia Commons; public domain; made smaller |
| `src/frontend/drawings/spix/` | artist not named, plate of Spix, Animalia nova sive species novae testudinum et ranarum (1824); Biodiversity Heritage Library, through Wikimedia Commons; public domain; made smaller |
| `src/frontend/drawings/fitzinger/` | artist not named, plate of Fitzinger, Bilder-Atlas der Amphibien (1864), through Wikimedia Commons; public domain; made smaller |
| `src/frontend/drawings/richard/` | John H. Richard (died 1881), plates of the U.S. Naval Astronomical Expedition, volume 2 (1855), through Wikimedia Commons; public domain; made smaller |
| `src/frontend/drawings/mintern/` | Robert Mintern (died 1908), plate of Boulenger, Catalogue of the Batrachia Salientia (1882), through Wikimedia Commons; public domain; made smaller |
| `src/frontend/stories-media/dja/register-1904.jpg` | Part of page 24 of the Zoology Accessions Register, Reptiles & Fishes, 1904 to 1925, by way of [GBIF](https://www.gbif.org/occurrence/1055445935); © The Trustees of the Natural History Museum, London, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); cut and made smaller |
| `src/frontend/stories-media/dja/basin.json`, `dja-and-boumba.json` | Basins of the Dja and the Boumba, simplified, from HydroBASINS (HydroSHEDS, Lehner & Grill 2013) |
| `src/frontend/stories-media/illinois/map-4-1908.jpg`, `map-4.json`, `*-1908.json` | Map IV and the dots of four maps from Forbes & Richardson, Maps Showing Distribution of Illinois Fishes (1908), [Biodiversity Heritage Library](https://www.biodiversitylibrary.org/item/51920), copy of the University of Illinois Urbana-Champaign; public domain |
| `src/frontend/stories-media/spoorenbergi/male-2022.jpg` | [Fundulopanchax spoorenbergi, pair](https://commons.wikimedia.org/wiki/File:Fundulopanchax_spoorenbergi,_pair.jpg), © Tommy Kronkvist, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/); cropped, and the cropped file is under the same license |
| `src/frontend/stories-media/spoorenbergi/cross-basin.json` | Basin of the Cross River with the rivers of Calabar, simplified, from HydroBASINS (HydroSHEDS, Lehner & Grill 2013) |
| `src/frontend/stories-media/`, the other files (places and outlines) | Places: GBIF occurrence records, credited with each story; borders and the old Aral shore: Natural Earth (public domain) |
| `data-pipeline/sample_data/`, `public-r2/` (test data) | Made for testing; not real records and not for reuse as data |

The maps' data (GBIF records, river basins, rivers, lakes, names, photos) is not in this repository. Each source keeps
its own licence: see [Licences](README.md#licences) and [How to cite](README.md#how-to-cite).

## Freshwater Ecoregions of the World

The list of 426 ecoregions (ID, name, realm, major habitat type) follows the list in the R package
[feowR](https://github.com/brunomioto/feowR) by Bruno Mioto (CC BY 4.0), taken from https://www.feow.org. Changes: the
list is stored as TypeScript, with the habitat types as an index.

> Copyright 2008 by The Nature Conservancy and World Wildlife Fund, Inc. All Rights Reserved.

The source site allows non-commercial, educational or scientific conservation use, with that notice, a citation and a
link: https://www.feow.org/copyright. Anyone reusing this list should read those terms first.

Cite: Abell, R. et al. (2008). Freshwater Ecoregions of the World: a new map of biogeographic units for freshwater
biodiversity conservation. BioScience 58(5): 403-414. https://doi.org/10.1641/B580507
