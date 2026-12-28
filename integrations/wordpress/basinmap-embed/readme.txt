=== basinmap.org map embeds ===
Contributors: basinmap
Tags: map, biodiversity, fish, gbif, embed
Requires at least: 5.8
Tested up to: 6.7
Requires PHP: 7.2
Stable tag: 1.4.1
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Put basinmap.org freshwater fish maps on your pages: a block, a shortcode, or just paste a map link.

== Description ==

basinmap.org maps where freshwater fish have been recorded, river basin by river basin, from GBIF occurrence data.
This plugin puts those maps on a WordPress site for a society, club, museum or research program.

Three ways to add a map:

* **Block.** Add the *basinmap.org map* block and paste a map link.
* **Paste a link.** Paste a basinmap.org link on a line of its own; it becomes the map.
* **Shortcode.** `[basinmap view="https://basinmap.org/?d=cichlidae" layout="responsive" title="Cichlids"]`, or simply `[basinmap genus="Fundulopanchax"]` on a genus page.

To get a link, open the map on basinmap.org, choose the dataset, basin and view, then press **Share → Copy link**.
The share dialog's WordPress tab writes the shortcode for you.

Shortcode options:

* `view` – the basinmap.org link (must start with https://basinmap.org/).
* `layout` – `responsive` (fills the width and keeps its shape on phones; the default) or `fixed`.
* `height` – height in pixels for the fixed layout, 300 to 1200 (500 if left out).
* `title` – a title for the credit line and for screen readers.
* `species`, `genus` or `family` – show only that group, as the map's own search does, for example `genus="Fundulopanchax"` or `species="Aphyosemion australe"`. The map zooms to where it was recorded unless the `view` link sets a position.
* `dataset` – which map, by its id: `default` (killifishes), `cichlidae`, `invasive-watch`, `dendrobatidae`, `melanotaeniidae`.
* `color` (or `colour`) – how record dots are colored: `family`, `genus` (the 10 most recorded genera in view) or `one`. Left out, the map's own default is used.
* `resizable` – `1` lets readers resize the map by dragging its bottom edge, right edge or corner (or with the arrow keys on a focused handle; double-click a handle to reset). The size is remembered in that reader's browser for that page. The map is never narrower than 280 px or shorter than 300 px, and never wider than the column it sits in.

While a map loads, a picture of it (the map's own preview picture from basinmap.org) shows with "Loading the map…", instead of an empty box; the map covers it once it has drawn.

Every map keeps a credit line under it that links to the full map and to GBIF.org, and the frame shows the dataset and its GBIF download DOI.

= Privacy =

The plugin stores nothing and sends nothing. A resizable map remembers its size in the reader's own browser (localStorage) and nowhere else. The map itself is loaded from basinmap.org in an iframe when a visitor views the page (and its loading picture from data.basinmap.org), and a visitor who signs in to the map does so on basinmap.org.

== Installation ==

1. In WordPress, go to Plugins → Add New → Upload Plugin and choose `basinmap-embed.zip`.
2. Activate the plugin.
3. Add the *basinmap.org map* block to a page, or paste a map link.

On WordPress.com, uploading plugins needs a plan that allows plugins. On plans that do not, paste the link on its own line or use the HTML from the share dialog in a Custom HTML block, if your plan allows it.

== Frequently Asked Questions ==

= Why does only basinmap.org work? =

The plugin writes frames for basinmap.org links only, so it cannot be used to put other sites into your pages.

= Can authors and contributors use it? =

Yes. Unlike a Custom HTML block, the block and the shortcode need no permission to post HTML.

== Changelog ==

= 1.4.1 =
* American spelling in the block's labels; `color` and `colour` both work in the shortcode, as before.

= 1.4.0 =
* A picture of the map, with "Loading the map…", shows while the map loads instead of an empty box.

= 1.3.0 =
* `resizable` option (shortcode and block): readers can drag the map's bottom, right or corner to resize it; remembered in their browser.

= 1.2.0 =
* `species`, `genus`, `family` and `dataset` options (shortcode and block): put a map of one group on its own page without building a link.

= 1.1.0 =
* `colour` option (shortcode and block): color record dots by family or genus.

= 1.0.0 =
* First release: block, shortcode and pasted links; responsive or fixed size; credit line.
