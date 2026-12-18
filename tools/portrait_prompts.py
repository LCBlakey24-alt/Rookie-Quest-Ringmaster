"""Write one image prompt per featured wrestler.

Usage:
    python tools/portrait_prompts.py

Writes assets/portraits/talent/portrait_prompts.csv with a prompt for each of
the 200 featured wrestlers (RM009 to RM208), the group rival rosters are drawn
from. Every prompt shares the same framing, lighting and background so the set
looks like one broadcast's promo photos. The look of each wrestler is chosen
from their ID, so running this again gives the same sheet.

Save each generated image as <ID>.png in one folder, then run
tools/add_portraits.py on that folder.
"""

from __future__ import annotations

import csv
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIRECTORY = ROOT / "assets" / "scouting" / "directory.json"
OUT = ROOT / "assets" / "portraits" / "talent" / "portrait_prompts.csv"
FIRST, LAST = 9, 208

WHO = ["man", "man", "man", "woman", "woman"]
AGE = ["early twenties", "mid twenties", "late twenties", "early thirties", "mid thirties", "early forties"]
SKIN = ["fair skin", "light olive skin", "tan skin", "medium brown skin", "deep brown skin", "pale freckled skin"]
HAIR = [
    "short cropped black hair", "shaved head", "long dark hair tied back", "curly brown hair", "bleached blond hair",
    "braided hair", "a red mohawk", "shoulder-length auburn hair", "slicked-back dark hair", "a grey buzz cut",
    "long platinum hair", "tight dark curls",
]
FACE = ["a clean-shaven face", "a short beard", "heavy stubble", "a scar through one eyebrow", "face paint across the eyes", "a broken-nose profile"]
COLOUR = ["crimson", "royal blue", "emerald green", "gold", "black and silver", "purple", "burnt orange", "white and teal"]
# What each wrestling style looks like in a promo photo.
STYLE = {
    "High flyer": ("lean, wiry build", "a sleeveless hooded ring vest", "a daring grin"),
    "Powerhouse": ("huge, broad-shouldered build", "a leather strap singlet", "a cold stare"),
    "Technician": ("compact athletic build", "a zipped track jacket", "a calm, focused look"),
    "Striker": ("lean muscular build", "taped fists and a fight robe", "a hard glare"),
    "Brawler": ("thick, rugged build", "a torn denim vest", "a snarl"),
    "Showboat": ("athletic build", "a sequinned ring jacket", "a confident smirk"),
    "Submission specialist": ("sinewy grappler's build", "a plain training top and a towel round the neck", "a patient, knowing look"),
    "Lucha libre": ("agile athletic build", "an ornate wrestling mask with a matching cape", "a proud lifted chin"),
    "Tag specialist": ("solid athletic build", "a team jacket with piping", "a determined look"),
    "All-rounder": ("balanced athletic build", "a classic ring jacket", "a steady, serious look"),
}
SHARED = (
    "Head and shoulders, centred, facing the camera. Dramatic broadcast lighting with a gold rim light, "
    "dark navy arena background softly out of focus with haze. Sharp focus, sports television promo photo style. "
    "Square composition. No text, no logos, no watermark."
)


def pick(options: list[str], wrestler: str, trait: str) -> str:
    digest = hashlib.sha256(f"{wrestler}/{trait}".encode()).digest()
    return options[int.from_bytes(digest[:4], "big") % len(options)]


def prompt_for(person: dict) -> str:
    wrestler = person["id"]
    build, gear, look = STYLE.get(person["style"], STYLE["All-rounder"])
    masked = person["style"] == "Lucha libre"
    who, age = pick(WHO, wrestler, "who"), pick(AGE, wrestler, "age")
    features = pick(SKIN, wrestler, "skin") if masked else f"{pick(SKIN, wrestler, 'skin')}, {pick(HAIR, wrestler, 'hair')}"
    face = "" if masked or who == "woman" else f", {pick(FACE, wrestler, 'face')}"
    return (
        "Photorealistic studio promotional portrait of a fictional professional wrestler, an original character "
        "who does not resemble any real person or celebrity. "
        f"A {who} in their {age} with {features}{face}, {build}, {look}, wearing {gear} in {pick(COLOUR, wrestler, 'colour')}. "
        + SHARED
    )


def main() -> int:
    people = {person["id"]: person for person in json.loads(DIRECTORY.read_text())}
    OUT.parent.mkdir(parents=True, exist_ok=True)
    with OUT.open("w", newline="") as handle:
        sheet = csv.writer(handle)
        sheet.writerow(["id", "save_as", "name", "style", "prompt"])
        for number in range(FIRST, LAST + 1):
            person = people[f"RM{number:03d}"]
            sheet.writerow([person["id"], person["id"] + ".png", person["name"], person["style"], prompt_for(person)])
    print(f"Wrote {LAST - FIRST + 1} prompts to {OUT.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
