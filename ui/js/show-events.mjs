import { emblems, inks } from "./event-emblems.mjs";

// How each pay-per-view of the ready-made companies looks. A weekly show goes out
// in its company's own look (show-brands.mjs). An event has a title in lettering
// of its own, an emblem drawn from its name (event-emblems.mjs), a pattern, and a
// stage (event-stages.mjs). Its colours are with the show in world-shows.js.
//
// An event is known by its company and its name. One that has been given another
// name in a career goes out in the company's look, as a weekly show does.

// `pattern` runs behind the title on screens and cloth. `card` is how the title
// card is set out: the emblem at the left, at both sides, over the title or large
// behind it. `apron` and `ground` are the ring's cloth, as for a company, and
// `metal` is the colour of the title itself. Titles are set in capitals, other
// than those in a face that is hard to read that way, which are set `asWritten`.
const event = (name, pattern, card, apron, ground, metal, asWritten = false) =>
  Object.freeze({ name, pattern, card, apron, ground, metal, asWritten });
export const events = Object.freeze({
  "us-first": event("Hit List", "rings", "left", "band", "dark", "#f3ead6"),
  "us-second": event("Glass Jaw", "shards", "behind", "centre", "dark", "#d9f6ff"),
  "us-finale": event("No Safe Harbor", "waves", "crest", "plate", "dark", "#ffd98a"),
  "ca-first": event("Black Ice", "ice", "behind", "centre", "black", "#cfe6ff"),
  "ca-second": event("Cold Front", "flakes", "twin", "band", "second", "#eaf6ff"),
  "ca-finale": event("Icebreaker", "shards", "crest", "centre", "dark", "#e2f8ff"),
  "mx-first": event("Noche de Rivales", "zigzag", "left", "split", "dark", "#ffd9e4"),
  "mx-second": event("Erupción", "flames", "behind", "centre", "dark", "#ffb13d"),
  "mx-finale": event("Sol de Medianoche", "suns", "left", "plate", "darksecond", "#ffc65c", true),
  "br-first": event("Queda Livre", "fans", "left", "split", "second", "#ffb066"),
  "br-second": event("Acerto de Contas", "tiles", "crest", "plate", "main", "#e6c25a", true),
  "br-finale": event("Onda de Choque", "rings", "behind", "centre", "black", "#9cecff"),
  "ar-first": event("Viento Blanco", "contours", "left", "centre", "second", "#ffffff", true),
  "ar-second": event("Sin Rendición", "hazard", "left", "band", "main", "#f6d27a"),
  "ar-finale": event("Bajo Cero", "flakes", "left", "centre", "dark", "#dff2ff"),
  "gb-first": event("Last Orders", "harlequin", "left", "plate", "main", "#ffdf9a", true),
  "gb-second": event("Locked In", "links", "twin", "split", "black", "#dfe6ee"),
  "gb-finale": event("Time’s Up", "cogs", "left", "plate", "darksecond", "#efc27a"),
  "de-first": event("Stahlhart", "iron", "crest", "band", "black", "#d5dde8"),
  "de-second": event("Schwerkraft", "rings", "behind", "centre", "dark", "#c9bcff"),
  "de-finale": event("Feuertaufe", "flames", "crest", "split", "black", "#ffab4a"),
  "fr-first": event("Dernier Round", "laurel", "left", "split", "darksecond", "#ffffff"),
  "fr-second": event("Rideau Rouge", "drape", "crest", "centre", "main", "#f0c96a"),
  "fr-finale": event("La Nuit des Colosses", "masonry", "left", "plate", "dark", "#e4c98a", true),
  "es-first": event("Cuenta Atrás", "film", "left", "band", "black", "#ffd60a"),
  "es-second": event("Última Apuesta", "cards", "left", "split", "second", "#ffe9c4"),
  "es-finale": event("Todo Arde", "flames", "twin", "centre", "dark", "#ffbe4d"),
  "it-first": event("Resa dei Conti", "laurel", "crest", "plate", "darksecond", "#f0d08a", true),
  "it-second": event("Carnevale di Botte", "harlequin", "twin", "centre", "main", "#ffd45c", true),
  "it-finale": event("Re per una Notte", "crowns", "crest", "plate", "main", "#ffd35a", true),
  "jp-first": event("Thunder Drum", "bolts", "left", "split", "main", "#ffe48a"),
  "jp-second": event("Red Storm", "swirls", "behind", "centre", "main", "#ffffff"),
  "jp-finale": event("Final Bell", "hemp", "left", "plate", "darksecond", "#f6cf78"),
  "kr-first": event("Blue Fire", "flames", "behind", "centre", "black", "#9fdcff"),
  "kr-second": event("Neon Tiger", "stripes", "left", "split", "black", "#ffb0dc"),
  "kr-finale": event("Night of the Goblin", "bubbles", "left", "plate", "dark", "#b9f27c", true),
  "cn-first": event("Jade Rush", "fret", "crest", "band", "main", "#d6f7e6"),
  "cn-second": event("Dragon Night", "scales", "left", "centre", "dark", "#ffc65a"),
  "cn-finale": event("Red Lantern War", "lanterns", "twin", "plate", "main", "#ffd77a"),
  "in-first": event("Drums of War", "mandala", "crest", "centre", "main", "#ffd25e", true),
  "in-second": event("Hard Rain", "rain", "behind", "split", "dark", "#cfe8ff"),
  "in-finale": event("Thunder Season", "bolts", "left", "centre", "main", "#ffe27a"),
  "au-first": event("Scrap Iron", "cogs", "left", "band", "black", "#f2c21a"),
  "au-second": event("Big Sky Showdown", "suns", "left", "plate", "dark", "#ffe0a0", true),
  "au-finale": event("Scorched Earth", "cracks", "behind", "centre", "black", "#ffb56b"),
  "nz-first": event("Hard Yards", "yards", "left", "band", "main", "#f4f1e4"),
  "nz-second": event("After Dark", "stars", "left", "centre", "dark", "#f1e7c4"),
  "nz-finale": event("Fault Line", "cracks", "behind", "split", "black", "#ffc38a"),
  "za-first": event("Strike Gold", "steps", "left", "band", "darksecond", "#ffd76a"),
  "za-second": event("Hailstorm", "bubbles", "left", "split", "second", "#e8f4ff"),
  "za-finale": event("Lightning Strike", "bolts", "behind", "centre", "main", "#ffec8f"),
  "eg-first": event("Sunstroke", "suns", "behind", "centre", "second", "#ffd76a"),
  "eg-second": event("Set in Stone", "masonry", "left", "plate", "main", "#f2dcae"),
  "eg-finale": event("Fall of the Pharaohs", "stripes", "left", "split", "second", "#f3cf7a", true),
  "ng-first": event("Big Noise", "sound", "left", "band", "main", "#ffe36a"),
  "ng-second": event("Power Cut", "circuit", "left", "centre", "black", "#a8ecff"),
  "ng-finale": event("Crown of Lagos", "beads", "left", "plate", "main", "#ffd766", true),
  "ae-first": event("Falcon Strike", "feathers", "crest", "band", "dark", "#f0dcb0"),
  "ae-second": event("Vertigo", "swirls", "behind", "centre", "darksecond", "#aef5f1"),
  "ae-finale": event("City of Gold", "lattice", "crest", "plate", "dark", "#ffdc7a"),
});

const byName = new Map(
  Object.entries(events).map(([id, { name }]) => [id.slice(0, 2) + name.toLowerCase(), id]),
);
export const eventOf = (show) =>
  (typeof show?.brand === "string" && typeof show?.name === "string"
    ? byName.get(show.brand.toLowerCase() + show.name.trim().toLowerCase())
    : null) ?? null;

// A title in rows for a poster: "NIGHT", "of the" and "GOBLIN". Short joining
// words in the middle have a small row of their own.
const joining = /^(of|the|de|des|dei|di|per|una|in|la)$/i;
export function rowsOf(text) {
  const rows = [];
  const words = text.split(" ");
  words.forEach((word, i) => {
    const small = i > 0 && i < words.length - 1 && joining.test(word),
      last = rows.at(-1);
    if (last && last.small === small && (small || (last.text + " " + word).length <= 7))
      last.text += " " + word;
    // An opening "La" stands with the word after it.
    else if (last && !small && !last.small && joining.test(last.text)) last.text += " " + word;
    else rows.push({ text: word, small });
  });
  return rows;
}

// Draw an emblem with its middle at `x` and `y`, `size` across.
function paint(c, id, [a, b], x, y, size) {
  const r = size / 2.1;
  for (const [name, ...shapes] of emblems[id]) {
    const ink = name.replace("*", "");
    c.fillStyle = { a, b, hand: inks.k }[ink] ?? inks[ink] ?? ink;
    c.beginPath();
    for (const shape of shapes) {
      shape.forEach(([px, py], i) =>
        i ? c.lineTo(x + px * r, y - py * r) : c.moveTo(x + px * r, y - py * r),
      );
      c.closePath();
    }
    c.fill("evenodd");
  }
}
const drawn = new Map();
const sheet = 640;
// Everything about an event's look that depends on its colours.
export function eventLook(id, colours) {
  const look = events[id];
  const text = look.asWritten ? look.name : look.name.toUpperCase();
  return {
    ...look,
    id,
    text,
    rows: rowsOf(text),
    // Its own lettering, which has only the letters of the title in it.
    face: { stretch: 1, lean: 0, font: (px) => `${px}px "Ringmaster ${id}", Arial, sans-serif` },
    // The emblem is painted once in each pair of colours, and kept.
    mark(c, x, y, size, { alpha = 1, flip = false } = {}) {
      const key = [id, ...colours].join();
      if (!drawn.has(key)) {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = sheet;
        paint(canvas.getContext("2d"), id, colours, sheet / 2, sheet / 2, sheet);
        drawn.set(key, canvas);
      }
      const was = c.globalAlpha;
      c.globalAlpha = was * alpha;
      if (flip) {
        c.save();
        c.translate(x, 0);
        c.scale(-1, 1);
        c.drawImage(drawn.get(key), -size / 2, y - size / 2, size, size);
        c.restore();
      } else c.drawImage(drawn.get(key), x - size / 2, y - size / 2, size, size);
      c.globalAlpha = was;
    },
  };
}
