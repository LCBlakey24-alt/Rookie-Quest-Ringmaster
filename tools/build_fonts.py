"""Makes the small web fonts the ready-made companies, the underground leagues
and the events are set in.

    python3 tools/build_fonts.py <folder of .ttf files>

Writes assets/fonts/<country or league>.woff2, assets/fonts/events/<event>.woff2
and assets/fonts/CREDITS.md. Each is a cut down copy of an open font from
github.com/google/fonts, under the SIL Open Font License (assets/fonts/OFL.txt).
A company's font keeps every letter a show can need. An event's keeps only the
letters of its own title, which is all it is used for. Each is renamed, as that
licence asks of a changed font. The author's copyright and licence lines stay
inside the file. Needs fonttools and brotli.
"""
import json
import pathlib
import re
import sys

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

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
EVENTS = {
    "us-first": "StardosStencil-Bold",
    "us-second": "RubikGlitch-Regular",
    "us-finale": "KeaniaOne-Regular",
    "ca-first": "Quantico-BoldItalic",
    "ca-second": "SairaExtraCondensed-Black",
    "ca-finale": "Iceberg-Regular",
    "mx-first": "Bahianita-Regular",
    "mx-second": "RubikWetPaint-Regular",
    "mx-finale": "Sancreek-Regular",
    "br-first": "Bungee-Regular",
    "br-second": "AbrilFatface-Regular",
    "br-finale": "Plaster-Regular",
    "ar-first": "OleoScriptSwashCaps-Bold",
    "ar-second": "AllertaStencil-Regular",
    "ar-finale": "SnowburstOne-Regular",
    "gb-first": "BerkshireSwash-Regular",
    "gb-second": "Wallpoet-Regular",
    "gb-finale": "Metamorphous-Regular",
    "de-first": "GermaniaOne-Regular",
    "de-second": "KronaOne-Regular",
    "de-finale": "MetalMania-Regular",
    "fr-first": "BebasNeue-Regular",
    "fr-second": "Limelight-Regular",
    "fr-finale": "Cinzel[wght]",
    "es-first": "Orbitron[wght]",
    "es-second": "EmblemaOne-Regular",
    "es-finale": "Bangers-Regular",
    "it-first": "CinzelDecorative-Black",
    "it-second": "SpicyRice-Regular",
    "it-finale": "PlayfairDisplaySC-Black",
    "jp-first": "ReggaeOne-Regular",
    "jp-second": "PottaOne-Regular",
    "jp-finale": "DelaGothicOne-Regular",
    "kr-first": "BlackHanSans-Regular",
    "kr-second": "Monoton-Regular",
    "kr-finale": "Creepster-Regular",
    "cn-first": "Kenia-Regular",
    "cn-second": "ProtestRevolution-Regular",
    "cn-finale": "ProtestGuerrilla-Regular",
    "in-first": "Modak-Regular",
    "in-second": "LondrinaSolid-Black",
    "in-finale": "RubikStorm-Regular",
    "au-first": "RubikDirt-Regular",
    "au-second": "Rye-Regular",
    "au-finale": "RubikDistressed-Regular",
    "nz-first": "Graduate-Regular",
    "nz-second": "BungeeInline-Regular",
    "nz-finale": "ProtestStrike-Regular",
    "za-first": "GravitasOne",
    "za-second": "TitanOne-Regular",
    "za-finale": "FasterOne-Regular",
    "eg-first": "Shrikhand-Regular",
    "eg-second": "CaesarDressing-Regular",
    "eg-finale": "Almendra-Bold",
    "ng-first": "Chango-Regular",
    "ng-second": "Audiowide-Regular",
    "ng-finale": "RammettoOne-Regular",
    "ae-first": "ZenDots-Regular",
    "ae-second": "Michroma-Regular",
    "ae-finale": "Righteous-Regular",
}
LEAGUES = {
    "omw": "RubikSprayPaint-Regular",
    "lgw": "BigShouldersStencil[opsz,wght]",
    "dew": "Knewave-Regular",
    "ryw": "SedgwickAveDisplay-Regular",
    "obw": "HoltwoodOneSC-Regular",
    "nsw": "Frijole-Regular",
}
LICENCE = "This Font Software is licensed under the SIL Open Font License, Version 1.1."
PLAIN = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 !?&'’“”\"()-–—·•…,.:;+%$#/×"
ACCENTS = "ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÑÒÓÔÕÖØÙÚÛÜÝŌŒŠŸŽ" + "àáâãäåæçèéêëìíîïñòóôõöøùúûüýōœšÿž"


def names_in_use():
    people = json.loads((ROOT / "assets/scouting/directory.json").read_text())
    people = people if isinstance(people, list) else next(v for v in people.values() if isinstance(v, list))
    return "".join(p["name"] + p["name"].upper() for p in people)


def event_titles():
    """The name of every event, from the list the game itself reads."""
    text = (ROOT / "ui/js/show-events.mjs").read_text()
    titles = dict(re.findall(r'^  "([a-z]{2}-(?:first|second|finale))": event\("([^"]+)"', text, re.M))
    assert titles.keys() == EVENTS.keys(), "show-events.mjs and this list have different events"
    return titles


def cut(folder, source, wanted, name, out):
    font = TTFont(pathlib.Path(folder) / f"{source}.ttf")
    if "fvar" in font:
        # The heaviest there is, cut for the largest size where it has one.
        axes = {axis.axisTag: axis.maxValue for axis in font["fvar"].axes}
        font = instantiateVariableFont(font, {tag: min(900, most) for tag, most in axes.items()})
    options = subset.Options()
    options.name_IDs = [0, 1, 2, 3, 4, 5, 6, 9, 13, 14]
    options.layout_features = ["kern", "liga", "mark", "ccmp"]
    cutter = subset.Subsetter(options)
    cutter.populate(unicodes=wanted)
    cutter.subset(font)
    table = font["name"]
    credit = " ".join(table.getDebugName(0).split())
    # Two of the oldest leave their licence to the OFL.txt beside them.
    if not table.getDebugName(13):
        table.setName(LICENCE, 13, 3, 1, 0x409)
    for record in list(table.names):
        if record.nameID in (1, 3, 4):
            record.string = name
        if record.nameID == 6:
            record.string = name.replace(" ", "")
    font.flavor = "woff2"
    out.parent.mkdir(exist_ok=True)
    font.save(out)
    print(out.name, out.stat().st_size)
    return f"| `{out.relative_to(ROOT / 'assets/fonts')}` | {re.split(r'[-[]', source)[0]} | {credit} |"


def main(folder):
    wanted = {ord(c) for c in PLAIN + ACCENTS + names_in_use()}
    fonts = ROOT / "assets/fonts"
    rows = [
        cut(folder, source, wanted, f"Ringmaster {code.upper()}", fonts / f"{code}.woff2")
        for code, source in FONTS.items()
    ]
    # No league has a name with an accent in it.
    leagues = [
        cut(folder, source, {ord(c) for c in PLAIN}, f"Ringmaster {code.upper()}", fonts / f"{code}.woff2")
        for code, source in LEAGUES.items()
    ]
    events = [
        cut(folder, EVENTS[id], {ord(c) for c in title + title.upper()}, f"Ringmaster {id}", fonts / f"events/{id}.woff2")
        for id, title in event_titles().items()
    ]
    head = "| File | Made from | Copyright |\n| --- | --- | --- |\n"
    (fonts / "CREDITS.md").write_text(
        "# Fonts\n\n"
        "Cut-down, renamed copies of open fonts from <https://github.com/google/fonts>, made by\n"
        "`tools/build_fonts.py`. All of them are under the SIL Open Font License 1.1, see `OFL.txt`. It allows\n"
        "use in a game that is sold, as long as the fonts themselves are not sold on their own.\n\n"
        "## The companies\n\n" + head + "\n".join(rows) + "\n\n"
        "## The underground leagues\n\n" + head + "\n".join(leagues) + "\n\n"
        "## The pay-per-views\n\n"
        "Each has only the letters of its own title.\n\n" + head + "\n".join(events) + "\n"
    )


if __name__ == "__main__":
    main(sys.argv[1])
