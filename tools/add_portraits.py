"""Add wrestler photos to the game.

Usage:
    python tools/add_portraits.py FOLDER

FOLDER holds images named after a wrestler's ID, for example RM009.png or
RM120.jpg (IDs are in assets/scouting/directory.json). Each is cropped to a
square from the top, resized to 512 pixels, saved as
assets/portraits/talent/<ID>.webp, and listed in ui/js/talent-photos.js so the
roster, scouting, dashboard and broadcast cards use it.

Run it again at any time: the list is rebuilt from what is in the folder.
Needs Pillow (pip install pillow).
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TARGET = ROOT / "assets" / "portraits" / "talent"
MANIFEST = ROOT / "ui" / "js" / "talent-photos.js"
DIRECTORY = ROOT / "assets" / "scouting" / "directory.json"
SIZE = 512
ID = re.compile(r"^RM\d{3,4}$")


def known_ids() -> set[str]:
    return {person["id"] for person in json.loads(DIRECTORY.read_text())}


def write_manifest() -> list[str]:
    ids = sorted((p.stem for p in TARGET.glob("RM*.webp") if ID.match(p.stem)), key=lambda i: int(i[2:]))
    MANIFEST.write_text(
        "/*\n"
        "  Wrestlers who have a photo of their own in assets/portraits/talent/<ID>.webp.\n"
        "  Written by tools/add_portraits.py; do not edit by hand.\n"
        "*/\n"
        f"window.RingmasterTalentPhotos = {json.dumps(ids)};\n"
    )
    return ids


def add(folder: Path) -> tuple[list[str], list[str]]:
    from PIL import Image

    valid = known_ids()
    added, skipped = [], []
    TARGET.mkdir(parents=True, exist_ok=True)
    for source in sorted(folder.iterdir()):
        if source.suffix.lower() not in {".png", ".jpg", ".jpeg", ".webp"}:
            continue
        wrestler = source.stem.upper()
        if wrestler not in valid:
            skipped.append(f"{source.name}: {wrestler} is not a wrestler ID")
            continue
        with Image.open(source) as image:
            image = image.convert("RGB")
            side = min(image.size)
            left = (image.width - side) // 2
            # Portraits are framed from the top, so a tall image keeps the face.
            image = image.crop((left, 0, left + side, side)).resize((SIZE, SIZE), Image.LANCZOS)
            image.save(TARGET / f"{wrestler}.webp", "WEBP", quality=86)
        added.append(wrestler)
    return added, skipped


def main(argv: list[str]) -> int:
    if len(argv) != 2:
        print(__doc__)
        return 2
    folder = Path(argv[1])
    if not folder.is_dir():
        print(f"{folder} is not a folder.")
        return 2
    added, skipped = add(folder)
    listed = write_manifest()
    print(f"Added {len(added)} portrait(s); {len(listed)} wrestler(s) now have a photo.")
    for line in skipped:
        print("Skipped " + line)
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
