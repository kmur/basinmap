# Testing the basinmap.org WordPress plugin in WordPress Playground

WordPress Playground runs a complete WordPress site inside your browser tab: nothing to install, nothing
published, and it is wiped when you close the tab. About 20 minutes.

Use **staging** links throughout (`https://staging.basinmap.org/...`): production gets the newest map
features only after the next promotion. Note anything that differs from "Expect" with the step number,
plus a screenshot if it helps.

## 1. Get the plugin

1. Download `https://staging.basinmap.org/downloads/basinmap-embed.zip` (about 7 KB). Don't unzip it.

## 2. Start WordPress and install

2. Open `https://playground.wordpress.net/` and wait for the dashboard (top-left "My WordPress Website").
3. In the left menu (sign in with **admin / password** if asked): **Plugins → Add New Plugin → Upload Plugin**, choose
   the zip, **Install Now**, then **Activate Plugin**.
   - Expect: "basinmap.org map embeds" listed as active, version 1.4.0, with no warning banner.

## 3. The shortcode

4. **Posts → Add New Post**. Title "Shortcode test". Add a **Shortcode** block (type `/shortcode`) and paste:

   ```
   [basinmap view="https://staging.basinmap.org/" genus="Fundulopanchax" title="Fundulopanchax"]
   ```

   **Save draft**, then **Preview** (opens a new tab).
   - Expect: a map about 16:10 wide, at least 400 px tall, showing only *Fundulopanchax* dots in West Africa; below it
     the credit line "Fundulopanchax on basinmap.org. Occurrence data from GBIF.org.", both parts links.
   - Click a dot: the record details open inside the frame. The page around it does not move.
5. Back in the editor, add three more Shortcode blocks, preview again:

   ```
   [basinmap view="https://staging.basinmap.org/" species="Aphyosemion australe" height="450"]
   [basinmap view="https://staging.basinmap.org/?dataset=cichlidae" family="Cichlidae" colour="genus"]
   [basinmap view="https://example.com/"]
   ```

   - Expect: the first is exactly 450 px tall and shows one species. The second shows cichlids with dots coloured by
     genus and a genus key. The third shows a small red note "the link must start with https://basinmap.org/"
     (visible to you as an editor; visitors see nothing).

## 4. The block

6. New post "Block test". Add the block **basinmap.org map** (type `/basinmap`).
   - Expect: a placeholder asking for a **Map link**, and a **Map** panel in the right-hand sidebar (Title, Size,
     Show only, Name, Colour dots by).
7. Paste `https://staging.basinmap.org/?dataset=cichlidae` into **Map link**. In the sidebar set **Show only** to
   **Genus**, **Name** to `Tropheus`, **Size** to **Fixed height** and **Height (pixels)** to **600**.
   - Expect: the placeholder becomes a live preview: a 600 px map of *Tropheus* around Lake Tanganyika.
8. In the block toolbar choose **Wide width**, save and preview.
   - Expect: the same map, wider than the text column (if the theme supports wide blocks).

## 5. Pasted link (like YouTube)

9. New post "Paste test". In an empty paragraph, paste on its own line:
   `https://staging.basinmap.org/?dataset=default&taxon=genus:Nothobranchius`
   - Expect: the link turns into a map (in the editor and the preview), not a plain link.

## 6. On a phone-sized screen

10. On a preview tab, open the browser's developer tools and switch to a phone size (e.g. iPhone 12), or make the window
    narrow.
    - Expect: the map keeps at least 400 px height, the details panel fits inside it and the credit line wraps.

## 7. A map readers can resize

11. New post "Resize test". Add a Shortcode block with
    `[basinmap view="https://staging.basinmap.org/" genus="Aphyosemion" resizable="1"]`, save and preview. Drag the map's
    bottom-right corner up and left, then down and right; drag the bottom edge; reload the preview; double-click the corner.
    - Expect: the map follows the pointer even when it passes over the map; it never gets narrower than 280 px, shorter
      than 300 px or wider than the column; after the reload it keeps the size you left it at; the double-click puts it
      back to the original size. With a handle selected (Tab), the arrow keys change the size too.

## 8. While a map loads

12. Reload the "Shortcode test" preview and watch the map's box.
    - Expect: until the map appears, the box shows a picture of the whole killifish map with "Loading the map…" in the
      middle, not a white box; then the live map covers it. (To see it longer, open the browser's developer tools,
      Network tab, and choose a slow connection such as "Slow 4G" before reloading.)

## 9. Tidy up

13. Deactivate and **Delete** the plugin (Plugins page).
    - Expect: it is removed without errors. Closing the Playground tab discards everything.

## What to send back

The step numbers that did not match, what you saw instead, and the WordPress version shown at the bottom right of the
dashboard. If everything matched, "all 13 OK" is enough.
