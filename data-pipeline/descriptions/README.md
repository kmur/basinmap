# Descriptions of orders, families, genera and species

Our own texts, kept apart from the taxonomy (`genera.json`, `family-orders.json`): a new Catalogue of Life release cannot remove or change them.

- `orders.txt`, `families.txt`, `subfamilies.txt` (none yet), `genera.txt`, `species.txt`: one line each, `name | sources | text`; families have `name | everyday name | sources | text`. `*Name*` is italic.
- `sources.txt`: `key | title | link` for sources named by a key. Other sources: `F` the FishBase page of the family (for an order: the FishBase record of that order), `FAM:Name` of another family, `S:Genus~species` a species' page, `.` the page of the species itself, `wiki:Page` English Wikipedia.
- `renamed.txt`: `rank | name in the text file | today's name`, when the taxonomy moves on. A species is also followed by its Catalogue of Life key.
- `photos.txt`: `rank | name | species | GBIF record and which of its pictures (from 0)`: the photograph chosen to stand for a group. Without a line, or when the picture is withdrawn, the page takes one of the species the text names, or of the one with most records.
- `pictures.txt`: a photograph from Wikimedia Commons kept in `src/frontend/taxon-pictures/` (500 px), where GBIF has none or a poor one; it goes before `photos.txt`. Only free licences (CC BY, CC BY-SA, CC0, public domain), with author, licence and page. Say "in an aquarium" where it is.
- `reviews.txt`: `rank | name | reviewer | date`. An entry without a line there is shown as not yet reviewed. Add a line only for a review by a specialist who really read that text. If the text changes later, the review is dropped until it is read again.

Lengths, in words: order 60 to 100, family 40 to 80, subfamily 25 to 50, genus 25 to 50, species 15 to 40.

After a change: `python3 data-pipeline/descriptions.py --fishbase <folder with the FishBase tables>` writes `src/frontend/data/descriptions.json`. The tables are only needed for sources that are new.
FishBase is CC BY-NC: take facts from it and name it, never its sentences.
