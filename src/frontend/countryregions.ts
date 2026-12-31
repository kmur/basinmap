// The parts of the world that a country has basins in. Used by placedoubt.ts and recordquality.ts.

/** Parts of the world (first digit of a HydroBASINS ID, riverlife.ts NATIVE_REGIONS) -> countries with basins there. */
const COUNTRIES_IN: Record<string, string> = {
  "1": "AO BF BI BJ BW CD CF CG CI CM DJ DZ EH ER ET GA GH GM GN GQ GW KE KM LR LS LY MA MG ML MR MW MZ NA NE NG RW SC SD SL SN SO SS ST SZ TD TG TN TZ UG YT ZA ZM ZW",
  "12": "EG ES",
  "2": "AE AL AM AT AX AZ BA BE BG BY CH CY CZ DE DK EE FI FO FR GB GE GR HR HU IE IL IM IQ IR IS IT JO KW LB LT LU LV MD ME MK MT NL NO OM PL PS PT QA RO RS SA SE SI SJ SK SY TR UA XK YE",
  "234": "KZ RU",
  "24": "AF PK TM",
  "34": "CN MN",
  "4": "BD BT HK IN JP KG KH KP KR LA LK MM MO NP SG TH TJ TW UZ VN",
  "45": "MY",
  "5": "AU BN FJ FM GU ID KI MH MP NC NF NZ PG PH PW SB TL TV VU",
  "6": "AR BO BR CL CO EC FK GD GF GY MQ PE PY SR TT UY VE",
  "67": "PA",
  "7": "BS BZ CR CU DO GP GT HN HT JM KY MX NI PR SV UM VG",
  "78": "CA US",
  "9": "GL",
};
const REGIONS = new Map(Object.entries(COUNTRIES_IN).flatMap(([r, cs]) => cs.split(" ").map((c) => [c, r] as [string, string])));

export function regionsOfCountry(code: string): string {
  return REGIONS.get(String(code || "")) || ""; // ISO 3166-1, two letters
}
