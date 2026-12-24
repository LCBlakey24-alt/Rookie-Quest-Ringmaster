// Everything a match's screens and captions are drawn from, fetched once: the
// portraits, the lettering of whoever has their own, and the photographs of the
// models if there are any. Needs no 3D, so the television side can use it too.
import { designFor, entranceColour } from "./entrance-colours.mjs";
import { lettering, loadBrand } from "./show-brands.mjs";
import { graphics, worldFor } from "./show-graphics.mjs";

// Where a wrestler's picture sits: a photo of their own, or one cell of the
// directory's ten by ten sheets. Never holds a match up: a picture that is
// missing or slow leaves the name and colours on the screen without it.
export async function portraitOf(uid, wait = 2500) {
  const talent = globalThis.window?.RingmasterTalent;
  const spot = uid && talent?.portrait(uid);
  if (!spot?.sheet || typeof Image === "undefined") return null;
  const img = new Image();
  const loaded = new Promise((resolve) => {
    img.onload = () => resolve(img.naturalWidth > 0);
    img.onerror = () => resolve(false);
    setTimeout(() => resolve(false), wait);
  });
  img.src = spot.sheet;
  if (!(await loaded)) return null;
  const { naturalWidth: width, naturalHeight: height } = img;
  if (spot.photo) return { img, x: 0, y: 0, width, height };
  const cell = (talent.numberOf(uid) - 1) % 100;
  const w = width / 10,
    h = height / 10;
  return { img, x: (cell % 10) * w, y: Math.floor(cell / 10) * h, width: w, height: h, drawn: true };
}

const each = (teams, find) => Promise.all(teams.map((team) => Promise.all(team.map(find))));

// `shoot` takes the photographs, and is asked once the rest is here.
export async function matchGraphics(show, match, { shoot, motion = false } = {}) {
  const [portraits, letters] = await Promise.all([
    each(match.teams, ({ uid }) => portraitOf(uid)),
    each(match.teams, ({ look }) => (look?.letters ? lettering(look.letters) : null)),
    loadBrand(show),
  ]);
  const photos = shoot ? await shoot() : [];
  return graphics(show, match, {
    photos,
    portraits,
    letters,
    colours: match.teams.map((team) => entranceColour(team, show.colour)),
    design: (member) => worldFor(member?.look, designFor(member)),
    motion,
  });
}
