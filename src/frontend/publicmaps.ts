// 2027-01-02: which maps of the catalog (releases/datasets.json) are published, in one place. The catalog says it itself:
// `visibility` is "internal" for a test copy of another map (data-pipeline/publish_release.py sets it: a map without its own
// file in data-pipeline/datasets/). No menu, search, count, list or API names such a map; its own address still opens it.
// Catalogs written before that day have no `visibility`: INTERNAL_MAPS names the one copy there was.
// Tested in tests/publicmaps.test.mts.
export const INTERNAL_MAPS: ReadonlySet<string> = new Set(["siluriformes-base"]);
export const isPublicMap = (d: any): boolean => Boolean(d && d.id) && d.visibility !== "internal" && !INTERNAL_MAPS.has(String(d.id));
export const publicMaps = (catalog: any): any[] => (catalog && Array.isArray(catalog.datasets) ? catalog.datasets : []).filter(isPublicMap);
