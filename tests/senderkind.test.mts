import test from "node:test";
import assert from "node:assert/strict";
import { senderKind, sendersByKind } from "../src/frontend/senderkind.ts";

test("a label of a museum is not always a person", () => {
  const kinds: Record<string, string[]> = {
    person: ["W. J. Ansorge", "Miss Mary H. Kingsley", "Royal D. Suttkus", "Eigenmann, C. H.", "Trautman, M. B. (Milton Bernard)", "Horton H. Hobbs, Jr.", "Tin Win, U", "Gosse Jean-Pierre (M.), Fonds Léopold III", "Edmund Heller, Yale-NGS Peru", "Terry C. - South Australian Museum Sim", "Åhlander, E", "Charles Hose"],
    several: ["S. E. Meek, F. E. Lutz", "Meek, S. E.; Lutz, F. E.", "D. Jordan & S. Meek", "C. L. Hubbs & party", "Jean-Pierre Gosse and King Léopold III", "Horton H. Hobbs, Jr., Perry C. Holt", "Mekong Research Team"],
    expedition: ["Thayer Expedition to Brazil, Louis Agassiz", "Lake Tanganyika expedition of 1946 and 1947", "Univ. Okla. Mus. Zool. Exp.", "USFC Steamer Albatross", "Mission Lac KEA"],
    institution: ["Smithsonian Institution", "Paris Museum", "Muséum d'histoire naturelle de Genève", "Dir. of the Royal Nat.Hist.Mus.,Brussels", "Zoological Society, London", "Royal Hospital Haslar"],
    government: ["Secretary of State, Congo Free State", "Secretary of State for India", "Gouv.Gen. Madagascar", "U. S. Fish Commission", "Zoological Survey of India"],
    firm: ["Edward Gerrard & Sons", "East India Company"],
    unclear: ["Without", "Same", "D. R. Congo", "Richland County, SC"],
  };
  for (const [kind, labels] of Object.entries(kinds)) for (const l of labels) assert.equal(senderKind(l), kind, l);
});

test("people come first, nothing is lost and nothing is joined", () => {
  const rows: [string, number][] = [["Paris Museum", 9], ["W. Cunnington", 5], ["W. Cunnigton", 2], ["Without", 1]];
  const groups = sendersByKind(rows);
  assert.deepEqual(groups.map((g) => [g.head, g.rows.length]), [["", 2], ["Museums, governments, societies and firms", 1], ["Labels that name nobody", 1]]);
  assert.equal(groups.flatMap((g) => g.rows).length, rows.length);
});
