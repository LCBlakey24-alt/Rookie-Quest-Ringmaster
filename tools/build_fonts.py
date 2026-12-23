"""Makes the small web fonts the ready-made companies are set in.

    python3 tools/build_fonts.py <folder of .ttf files>

Writes assets/fonts/<country>.woff2 and assets/fonts/CREDITS.md. Each is a cut
down copy of an open font from github.com/google/fonts, under the SIL Open Font
License (assets/fonts/OFL.txt): only the letters a show can need are kept, and
each is renamed, as that licence asks of a changed font. The author's copyright
and licence lines stay inside the file. Needs fonttools and brotli.
"""
import json
import pathlib
import sys

from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = pathlib.Path(__file__).resolve().parent.parent
FONTS = {
    "us": "RussoOne-Regular",
    "ca": "SquadaOne-Regular",
    "mx": "Bangers-Regular",
    "br": "LilitaOne-Regular",
    "ar": "Goldman-Bold",
    "gb": "AlfaSlabOne-Regular",
    "de": "BlackOpsOne-Regular",
    "fr": "Anton-Regular",
    "es": "BarlowCondensed-BlackItalic",
    "it": "PassionOne-Black",
    "jp": "RacingSansOne-Regular",
    "kr": "Audiowide-Regular",
    "cn": "Sarpanch-Black",
    "in": "RubikMonoOne-Regular",
    "au": "SairaStencilOne-Regular",
    "nz": "Staatliches-Regular",
    "za": "Kanit-BlackItalic",
    "eg": "Notable-Regular",
    "ng": "BowlbyOne-Regular",
    "ae": "StalinistOne-Regular",
}
PLAIN = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 !?&'’“”\"()-–—·•…,.:;+%$#/×"
ACCENTS = "ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÑÒÓÔÕÖØÙÚÛÜÝŌŒŠŸŽ" + "àáâãäåæçèéêëìíîïñòóôõöøùúûüýōœšÿž"


def names_in_use():
    people = json.loads((ROOT / "assets/scouting/directory.json").read_text())
    people = people if isinstance(people, list) else next(v for v in people.values() if isinstance(v, list))
    return "".join(p["name"] + p["name"].upper() for p in people)


def main(folder):
    wanted = {ord(c) for c in PLAIN + ACCENTS + names_in_use()}
    rows = []
    for code, source in FONTS.items():
        font = TTFont(pathlib.Path(folder) / f"{source}.ttf")
        options = subset.Options()
        options.name_IDs = [0, 1, 2, 3, 4, 5, 6, 9, 13, 14]
        options.layout_features = ["kern", "liga", "mark", "ccmp"]
        cutter = subset.Subsetter(options)
        cutter.populate(unicodes=wanted)
        cutter.subset(font)
        name = f"Ringmaster {code.upper()}"
        table = font["name"]
        credit = table.getDebugName(0)
        for record in list(table.names):
            if record.nameID in (1, 3, 4):
                record.string = name
            if record.nameID == 6:
                record.string = name.replace(" ", "")
        font.flavor = "woff2"
        out = ROOT / "assets/fonts" / f"{code}.woff2"
        font.save(out)
        rows.append(f"| `{code}.woff2` | {source.split('-')[0]} | {credit} |")
        print(out.name, out.stat().st_size)
    (ROOT / "assets/fonts/CREDITS.md").write_text(
        "# Fonts\n\n"
        "Cut-down, renamed copies of open fonts from <https://github.com/google/fonts>, made by\n"
        "`tools/build_fonts.py`. All of them are under the SIL Open Font License 1.1, see `OFL.txt`. It allows\n"
        "use in a game that is sold, as long as the fonts themselves are not sold on their own.\n\n"
        "| File | Made from | Copyright |\n| --- | --- | --- |\n" + "\n".join(rows) + "\n"
    )


if __name__ == "__main__":
    main(sys.argv[1])
