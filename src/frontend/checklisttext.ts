// 2026-12-26: the text that /papers hands to the species list tool on the map, in this tab only.
export const LIST_KEY = "bm.list.text";

/** The text handed over, once: it is forgotten as it is read. */
export function takeListText(store: { getItem(k: string): string | null; removeItem(k: string): void } | null): string {
  try {
    const text = store ? store.getItem(LIST_KEY) || "" : "";
    if (text) store!.removeItem(LIST_KEY);
    return text;
  } catch (_err) {
    return ""; // no storage
  }
}
