import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import first_specimens as fs  # noqa: E402
import lineage as ln  # noqa: E402


def record(name="Geophagus agassizii", by="Steindachner, 1875", now="(Steindachner, 1875)", **more):
    genus, species = name.split()
    usage = {"rank": "SPECIES", "genericName": genus, "specificEpithet": species, "authorship": by}
    return {"key": 1, "typeStatus": "Syntype", "institutionCode": "MCZ", "classifications": {fs.COL: {"usage": usage, "acceptedUsage": {**usage, "genericName": "Apistogramma", "authorship": now}}}, **more}


class Specimens(unittest.TestCase):
    def test_own(self):
        self.assertTrue(fs.own(record(year=1865, typifiedName="Apistogramma agassizii (Steindachner, 1875)")))
        self.assertFalse(fs.own(record(year=1880)))  # caught after the name was published
        self.assertFalse(fs.own(record("Biotodoma agassizii", "(Steindachner, 1875)")))  # undated, under a later name only
        self.assertFalse(fs.own(record("Geophagus parva", "Ahl, 1931", year=1870)))  # a type of a name merged later
        self.assertFalse(fs.own(record(typifiedName="Geophagus parva Ahl, 1931", year=1865)))

    def test_kind(self):
        self.assertEqual([fs.kind({"typeStatus": t}) for t in ("Lectotype|Syntype", "Paralectotype|Syntype", "Syntype", "Neotype")], ["Lectotype", "Paralectotype", "Syntype", ""])

    def test_collector(self):
        self.assertEqual([fs.collector({"recordedBy": w}) for w in ("Unknown", "no data", "n/a", "")], ["", "", "", ""])

    def test_withheld(self):
        row = fs.row([record(year=1865, recordedBy="A. Smith", locality="Obidos", catalogNumber="16029")], ["Apistogramma agassizii", [], {"sensitive": 1}], {})
        self.assertEqual((row["x"], [k for k in "pgn" if k in row]), (1, []))


def usage(name, by, key, now, now_by):
    return {"name": {"scientificName": name, "authorship": by}, "accepted": {"id": key, "name": {"scientificName": now, "authorship": now_by, "rank": "species"}}}


class Lineage(unittest.TestCase):
    known = {"S": ["Epiplatys sexfasciatus", []], "T": ["Epiplatys togolensis", []], "D": ["Epiplatys dageti", []]}

    def test_merged_and_split(self):
        rows = ln.lineage([
            usage("Epiplatys sexfasciatus togolensis", "Loiselle, 1971", "T", "Epiplatys togolensis", "Loiselle, 1971"),
            usage("Epiplatys sexfasciatus togolensis", "Gill, 1862", "T", "Epiplatys togolensis", "Loiselle, 1971"),
            usage("Aplocheilus sexfasciatus", "(Gill, 1862)", "S", "Epiplatys sexfasciatus", "Gill, 1862"),  # only another genus
            usage("Epiplatys sexifasciatus", "Gill, 1862", "S", "Epiplatys sexfasciatus", "Gill, 1862"),  # a misspelling
            usage("Haplochilus rubropunctatus", "Steindachner, 1867", "S", "Epiplatys sexfasciatus", "Gill, 1862"),
            usage("Epiplatys rubropunctatus", "(Steindachner, 1867)", "S", "Epiplatys sexfasciatus", "Gill, 1862"),
            usage("Lycocyprinus sexfasciatus", "Peters, 1864", "D", "Epiplatys dageti", "Poll, 1953")], self.known)
        self.assertEqual(rows["S"], {"in": [["Haplochilus rubropunctatus", "Steindachner, 1867"]], "out": [["togolensis", "Loiselle, 1971", "Epiplatys togolensis", "T"]]})
        self.assertNotIn("T", rows)

    def test_two_species_of_one_name(self):
        """Peters's sexfasciatus is another fish: a subspecies under a name both have had belongs to neither."""
        rows = ln.lineage([usage("Epiplatys sexfasciatus", "(Peters, 1864)", "D", "Epiplatys dageti", "Poll, 1953"),
                           usage("Epiplatys sexfasciatus togolensis", "Loiselle, 1971", "T", "Epiplatys togolensis", "Loiselle, 1971")], self.known)
        self.assertNotIn("out", rows.get("S", {}))

    def test_alike(self):
        self.assertEqual(ln.alike("güntheri", "guentheri"), 1)
        self.assertLess(ln.alike("rathkei", "infrafasciatus"), 0.7)


if __name__ == "__main__":
    unittest.main()
