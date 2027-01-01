"""Convert trusted local study repositories to a portable, additive deck pack.

The security adapter invokes the checkout's own minimal renderer. Only use a
checkout you trust. The language adapter reads text, never runs source code.
"""
import argparse
import hashlib
import json
from html.parser import HTMLParser
from pathlib import Path
import re
import sys


def identity(*values):
    raw = json.dumps(values, ensure_ascii=False, separators=(",", ":"))
    return "fd-" + hashlib.sha256(raw.encode()).hexdigest()[:24]


class Plain(HTMLParser):
    """Read the minimal renderer's structural HTML as text, including tables."""
    def __init__(self):
        super().__init__()
        self.parts = []
        self.lists = []

    def handle_starttag(self, tag, attrs):
        if tag in ("div", "p", "ul", "ol", "tr", "br", "pre", "li"):
            self.parts.append("\n")
        if tag in ("ul", "ol"):
            self.lists.append(0 if tag == "ol" else None)
        if tag == "li":
            if self.lists and self.lists[-1] is not None:
                self.lists[-1] += 1
                self.parts.append(f"{self.lists[-1]}. ")
            else:
                self.parts.append("• ")

    def handle_endtag(self, tag):
        if tag in ("td", "th"):
            self.parts.append("  |  ")
        if tag in ("ul", "ol") and self.lists:
            self.lists.pop()
        if tag in ("div", "pre", "ul", "ol", "p", "tr"):
            self.parts.append("\n")

    def handle_data(self, text):
        self.parts.append(text)


def plain(html):
    parser = Plain()
    parser.feed(html)
    parser.close()
    text = "".join(parser.parts)
    return re.sub(r"\n{3,}", "\n\n", re.sub(r"  \|  (?=\n|$)", "", text)).strip()


def security(root, domain_number):
    sys.path.insert(0, str(root.resolve() / "tools"))
    import mindeck
    build = mindeck.build
    cards = build.load_cards()
    order = build.study_positions(cards)
    for row in sorted(cards, key=lambda c: order[c["id"]]):
        if "duplicate" in row.get("tags", []):
            continue  # These notes ship suspended.
        domain = row["obj"][0]
        if domain != str(domain_number):
            continue
        name = "Security+ · " + build.DOMAINS[domain]
        front, back = map(plain, mindeck.min_fields(row))
        yield ("security-" + domain, name, identity("security", row["id"]),
               front, back, row["type"].title(), "")


def chapter(path):
    value = path.parent.parent.name.split("-")[0][2:]
    return float(value), path.name


def korean(root, chapter_number):
    files = sorted(root.glob("ch*-build/hashcards/ch*.md"), key=chapter)
    if not files:
        raise ValueError("No chapter exports found")
    for path in files:
        number, _ = chapter(path)
        if number != chapter_number:
            continue
        label = f"{int(number):02}" if number.is_integer() else str(number)
        name = "Korean · Chapter " + label
        if "forge" in path.parent.parent.name:
            name += " · Forge"
        deck = "korean-" + label.replace(".", "-")
        text = path.read_text(encoding="utf-8-sig")
        text = re.sub(r"\A---\n.*?\n---\n", "", text, flags=re.S).strip()
        for block in re.split(r"\n+(?=[QC]: )", text):
            voice = ""
            if block.startswith("Q: "):
                front, back = block[3:].split("\nA: ", 1)
                kind = "Basic"
                if re.fullmatch(r"!\[\]\(@/audio/[^()]+\)", front):
                    voice, _ = back.split(": ", 1)
                    front = "Listen and recall the meaning."
            elif block.startswith("C: "):
                kind = "Cloze"
                front, _, back = block[3:].partition("\n")
                front = re.sub(r"\[([^\]]+)\]", r"{{c1::\1}}", front)
            else:
                raise ValueError(f"Invalid card in {path}")
            yield deck, name, identity("korean", deck, block.strip()), front, back, kind, voice


def build_pack(sources):
    decks, notes = {}, {}
    skipped = 0
    for source in sources:
        previous = len(notes)
        for deck, name, key, front, back, kind, voice in source:
            if not front.strip() or kind not in ("Cloze", "Basic") or (
                kind == "Basic" and not back.strip()
            ) or (kind == "Cloze" and "{{" not in front):
                raise ValueError(f"Invalid note {key}")
            decks[deck] = name
            note = [key, deck, front.strip(), back.strip(), kind, voice]
            if key in notes:
                if notes[key] != note:
                    raise ValueError(f"Ambiguous identity {key}")
                skipped += 1
            notes[key] = note
        if len(notes) == previous:
            raise ValueError("No notes found for selected domain or chapter")
    print(f"{len(notes)} notes in {len(decks)} decks, {skipped} repeated notes skipped")
    return dict(format="featherdeck-pack-1", decks=[
        dict(id=k, name=v, color=i % 4) for i, (k, v) in enumerate(decks.items())
    ], notes=list(notes.values()))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--security", type=Path, help="trusted minimal builder checkout")
    parser.add_argument("--korean", type=Path, help="chapter export checkout")
    parser.add_argument("--domain", type=int, choices=range(1, 6), default=1)
    parser.add_argument("--chapter", type=float, default=1)
    parser.add_argument("-o", "--output", type=Path, required=True)
    args = parser.parse_args()
    sources = []
    if args.security:
        sources.append(security(args.security, args.domain))
    if args.korean:
        sources.append(korean(args.korean, args.chapter))
    if not sources:
        parser.error("Choose at least one source")
    pack = build_pack(sources)
    with args.output.open("x", encoding="utf-8") as out:
        json.dump(pack, out, ensure_ascii=False, separators=(",", ":"))


if __name__ == "__main__":
    main()
