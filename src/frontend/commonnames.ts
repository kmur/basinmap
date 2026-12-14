/**
 * 2026-12-14: everyday names for genera whose scientific names visitors may not know (Oreochromis is a tilapia).
 * Shown after the genus in the dot key and the embed title. Kept short and to well-known names only.
 */
export const GENUS_COMMON: Record<string, string> = {
  Oreochromis: "tilapias",
  Coptodon: "tilapias",
  Tilapia: "tilapias",
  Sarotherodon: "tilapias",
  Channa: "snakeheads",
  Parachanna: "snakeheads",
  Gambusia: "mosquitofishes",
  Cyprinus: "carp",
  Pterygoplichthys: "sailfin plecos",
  Hypostomus: "plecos",
  Ancistrus: "bristlenose plecos",
  Poecilia: "mollies and guppies",
  Xiphophorus: "swordtails and platies",
  Pygocentrus: "piranhas",
  Serrasalmus: "piranhas",
  Paracheirodon: "neon and cardinal tetras",
  Symphysodon: "discus",
  Pterophyllum: "angelfishes",
  Betta: "bettas",
  Trichopodus: "gouramis",
  Nothobranchius: "annual killifishes",
  Ictalurus: "channel and blue catfishes",
  Ameiurus: "bullheads",
  Clarias: "walking catfishes",
  Lepomis: "sunfishes",
  Micropterus: "black basses",
  Esox: "pikes",
  Electrophorus: "electric eels",
  Arapaima: "arapaima",
};

/** "Oreochromis" → "tilapias"; "" when there is no everyday name (or for species names). */
export function genusCommonName(label: string): string {
  const s = String(label || "").trim();
  return s && !s.includes(" ") ? GENUS_COMMON[s] || "" : "";
}
