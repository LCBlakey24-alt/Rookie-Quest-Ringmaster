// How each ready-made company looks: the lettering it is set in, its pattern,
// how its ring apron is laid out and how much of a budget it has. Its name,
// colours, logo and shows are in world-art.js and world-shows.js. Everything
// that prints or shows a company, on the ring and on the screens, asks here.
//
// Your own promotion has no entry, and gets the plain look at the end. A
// pay-per-view has a look of its own on top of the company's (show-events.mjs).
import { eventLook, eventOf } from "./show-events.mjs";

const at = (file) => new URL("../../assets/" + file, import.meta.url).href;

// `stretch` squeezes a broad face, `lean` slants an upright one. `ground` is
// what the cloth of the apron is dyed: a dark shade of either colour, the colour
// itself, black, or cream. `level` says what the company can pay for.
const company = (initials, level, stretch, lean, pattern, apron, ground) =>
  Object.freeze({ initials, level, stretch, lean, pattern, apron, ground });
export const brands = Object.freeze({
  US: company("AWU", "national", 0.94, 0.16, "stars", "centre", "dark"),
  CA: company("DWL", "touring", 1, 0, "ice", "plate", "dark"),
  MX: company("LNM", "national", 1, 0, "zigzag", "band", "second"),
  BR: company("FBW", "national", 1, 0, "waves", "centre", "main"),
  AR: company("UAC", "local", 0.9, 0, "suns", "repeat", "dark"),
  GB: company("RBW", "national", 0.9, 0, "harlequin", "plate", "main"),
  DE: company("DCL", "national", 0.88, 0, "hazard", "giant", "black"),
  FR: company("ACF", "touring", 1.1, 0, "fans", "split", "main"),
  ES: company("LEW", "touring", 1.1, 0, "tiles", "centre", "darksecond"),
  IT: company("LWI", "local", 1, 0, "laurel", "plate", "darksecond"),
  JP: company("JRW", "national", 0.98, 0, "hemp", "split", "main"),
  KR: company("KWS", "touring", 0.86, 0, "circuit", "centre", "black"),
  CN: company("CWU", "touring", 0.9, 0, "fret", "band", "second"),
  IN: company("BPW", "national", 0.72, 0, "mandala", "centre", "main"),
  AU: company("ANW", "touring", 0.96, 0, "iron", "giant", "main"),
  NZ: company("TPW", "local", 1, 0, "contours", "repeat", "black"),
  ZA: company("SAWU", "local", 1, 0, "steps", "giant", "main"),
  EG: company("EWL", "local", 0.74, 0, "masonry", "repeat", "main"),
  NG: company("LWE", "local", 0.84, 0, "sound", "split", "main"),
  AE: company("GWA", "touring", 0.7, 0, "lattice", "plate", "black"),
});
// The underground leagues (underground.js). Nothing of theirs is printed. The
// initials are sprayed on whatever there is, and a pattern is for the title card.
export const leagues = Object.freeze({
  OMW: company("OMW", "local", 1, 0, "steps", "sprayed", "black"),
  LGW: company("LGW", "local", 1.1, 0, "hazard", "sprayed", "black"),
  DEW: company("DEW", "local", 1, 0, "waves", "sprayed", "dark"),
  RYW: company("RYW", "local", 1.1, 0, "iron", "sprayed", "dark"),
  OBW: company("OBW", "local", 0.86, 0, "masonry", "sprayed", "darksecond"),
  NSW: company("NSW", "local", 0.82, 0, "lattice", "sprayed", "black"),
});
const looks = Object.freeze({ ...brands, ...leagues });
const plain = company("", "touring", 1, 0.2, "pinstripe", "centre", "navy");

// Lettering and pictures are fetched once and kept.
const kept = new Map();
const once = (key, make) => {
  if (!kept.has(key)) {
    const entry = { ready: null };
    entry.wait = make().then(
      (value) => (entry.ready = value),
      () => null,
    );
    kept.set(key, entry);
  }
  return kept.get(key);
};
const picture = (url) =>
  once(url, async () => {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  });
const fontOf = (code) =>
  once("font:" + code, async () => {
    // An event's is under its id, like "us-first".
    const file = code.includes("-") ? "events/" + code : code.toLowerCase();
    const face = new FontFace("Ringmaster " + code, `url("${at(`fonts/${file}.woff2`)}")`);
    document.fonts.add(await face.load());
    return face;
  });
// The lettering of one of the companies, for somebody who has it as their own.
// Like loadBrand(), it does not wait for ever.
export async function lettering(code) {
  const look = Object.hasOwn(looks, code) ? looks[code] : null;
  if (look && typeof document !== "undefined" && typeof FontFace !== "undefined")
    await Promise.race([fontOf(code).wait, new Promise((done) => setTimeout(done, 4000))]);
  return {
    stretch: look?.stretch ?? 1,
    lean: look?.lean ?? 0,
    font: (px) =>
      look ? `${px}px "Ringmaster ${code}", Arial, sans-serif` : `900 ${px}px Inter, Arial, sans-serif`,
  };
}
const logoOf = (code) => at(`world/promotions/${code.toLowerCase()}.webp`);

const known = (show) =>
  typeof show?.brand === "string" && Object.hasOwn(looks, show.brand) ? show.brand : null;

// Fetch what a show is printed with. The show goes ahead in plain lettering if
// any of it cannot be had, and after four seconds without it.
export async function loadBrand(show) {
  const code = known(show);
  if (code && typeof document !== "undefined" && typeof FontFace !== "undefined") {
    const event = eventOf(show);
    const waits = [fontOf(code).wait, picture(logoOf(code)).wait, ...(event ? [fontOf(event).wait] : [])];
    await Promise.race([Promise.all(waits), new Promise((done) => setTimeout(done, 4000))]);
  }
  return brandOf(show);
}

// A company's look, with whatever has been fetched by now. At a pay-per-view the
// pattern and the cloth of the ring are the event's, and `event` has the rest.
export function brandOf(show) {
  const code = known(show),
    look = code ? looks[code] : plain;
  const name = String(show?.promotion || show?.name || "Ringmaster"),
    short = initials(name);
  const id = code ? eventOf(show) : null,
    event = id && eventLook(id, [show.colour || "#d4af37", show.second || "#f4ecd8"]);
  return {
    ...look,
    ...(event ? { pattern: event.pattern, apron: event.apron, ground: event.ground } : {}),
    event,
    // A promotion of your own has the plain gear while it plays school halls.
    level: code || show?.venueTier !== "hall" ? look.level : "local",
    id: code ?? "",
    name,
    short,
    font: (px) =>
      code ? `${px}px "Ringmaster ${code}", Arial, sans-serif` : `900 ${px}px Inter, Arial, sans-serif`,
    // A company that has been given a new name has outgrown its old logo.
    logo: (short === look.initials && kept.get(logoOf(code))?.ready) || null,
  };
}

const small = /^(of|de|del|the|and|la|y)$/i;
// "Royal British Wrestling" is RBW. A name of one word is used whole.
export function initials(name) {
  const words = name.split(/[\s-]+/).filter((word) => word && !small.test(word));
  if (words.length < 2) return name.toUpperCase();
  return words
    .map((word) => word[0])
    .join("")
    .slice(0, 5)
    .toUpperCase();
}

// The capitals of a face are this share of its size, and a word this long.
function measure(c, brand, text) {
  c.font = brand.font(100);
  const cap = c.measureText("H")?.actualBoundingBoxAscent || 72;
  return { cap: cap / 100, run: ((c.measureText(text)?.width || text.length * 62) / 100) * brand.stretch };
}

// Write one line in the company's lettering with its capitals `tall` and the
// foot of them at `y`. It is squeezed to fit `most`, by a quarter before it
// shrinks. Gives back how long it came out.
export function write(
  c,
  brand,
  text,
  x,
  y,
  tall,
  { align = 0.5, most = Infinity, fill = "#ffffff", rim = "", edge = 0.09, lean = brand.lean } = {},
) {
  const { cap, run } = measure(c, brand, text);
  let px = tall / cap,
    squeeze = Math.min(1, most / (run * px));
  if (squeeze < 0.75) {
    const was = tall;
    px *= squeeze / 0.75;
    squeeze = 0.75;
    // What is left stays in the middle of the line it was given.
    y -= (was - px * cap) / 2;
  }
  const long = run * px * squeeze;
  c.save();
  c.font = brand.font(px);
  c.textAlign = "left";
  c.textBaseline = "alphabetic";
  c.lineJoin = "round";
  c.transform(brand.stretch * squeeze, 0, -lean, 1, x - align * long + (lean * tall) / 2, y);
  if (rim) {
    c.strokeStyle = rim;
    c.lineWidth = tall * edge * 2;
    c.strokeText(text, 0, 0);
  }
  c.fillStyle = fill;
  c.fillText(text, 0, 0);
  c.restore();
  return long;
}
