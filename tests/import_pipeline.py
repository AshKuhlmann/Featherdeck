"""Exercise the CLI with synthetic inputs only."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest


class Conversion(unittest.TestCase):
    def test_defaults_and_rebuild(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            tools = root / "tools"
            tools.mkdir()
            (tools / "mindeck.py").write_text("""
class build:
    DOMAINS = {"1": "One", "2": "Two"}
    def load_cards():
        return [dict(obj=k+".1", id=k, type="basic", tags=["duplicate"] if k=="3" else []) for k in "123"]
    def study_positions(cards):
        return {row["id"]: i for i, row in enumerate(cards)}
def min_fields(row):
    return ["<b>Practice</b><br>question", "<table><tr><td>A</td><td>B</td></tr></table>"]
""")
            for i in (1, 2):
                directory = root / f"ch{i}-build/hashcards"
                directory.mkdir(parents=True)
                (directory / f"ch{i}-practice.md").write_text(
                    '---\nname = "Demo"\n---\nQ: ![](@/audio/sample.mp3)\nA: 비: rain\n\n'
                    'C: 비가 [온다].\n(It rains.)\n\nQ: Hello\nA: Hi\n\nExample\n', encoding="utf-8")
            def convert(name, *flags):
                out = root / name
                subprocess.run([sys.executable, "-B", "tools/import_decks.py",
                                "--security", tmp, "--korean", tmp, "-o", str(out), *flags],
                               check=True, capture_output=True)
                return json.loads(out.read_text(encoding="utf-8"))
            pack = convert("a")
            self.assertEqual(convert("b"), pack)
            self.assertEqual([d["id"] for d in pack["decks"]], ["security-1", "korean-01"])
            self.assertEqual(len(pack["notes"]), 4)
            self.assertEqual(pack["notes"][0][2:4], ["Practice\nquestion", "A  |  B"])
            self.assertEqual(pack["notes"][1][-1], "비")
            self.assertIn("{{c1::온다}}", pack["notes"][2][2])
            self.assertTrue(pack["notes"][3][3].endswith("Example"))
            other = convert("c", "--domain", "2", "--chapter", "2")
            self.assertEqual([d["id"] for d in other["decks"]], ["security-2", "korean-02"])
            with self.assertRaises(subprocess.CalledProcessError):
                convert("d", "--chapter", "20")
            with self.assertRaises(subprocess.CalledProcessError):
                convert("a")


if __name__ == "__main__":
    unittest.main()
