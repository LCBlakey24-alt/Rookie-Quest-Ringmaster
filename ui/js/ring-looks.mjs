/*
  What a ring looks like: the mat, the three ropes, the pads and the posts. A
  style says how the ropes, pads and posts use the promotion's two colours; the
  list of them, with names, is RINGS in arena-layout.js.

  The mat is one of three plain cloths, a faded blue, a faded black or a greyish
  white, with a line or a border round its edge if the show wants one. Nothing is
  written on it. Wrestlers, their shadows and the ropes have to stay easy to read
  against it, so a cloth is never a strong colour.
*/
const tau = Math.PI * 2;
const navy = "#0b1324",
  black = "#14161c",
  cream = "#ede5d6",
  iron = "#303d54",
  steel = "#8996a8",
  gold = "#d4af37";

const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
// `share` of the second colour in the first.
export function blend(from, to, share) {
  const a = channels(from),
    b = channels(to);
  return (
    "#" +
    a
      .map((v, i) =>
        Math.round(v + (b[i] - v) * share)
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
}
const apart = (a, b) => channels(a).reduce((n, v, i) => n + Math.abs(v - channels(b)[i]), 0);
// Rounded alpha as the last two digits of a colour.
const faint = (hex, alpha) =>
  hex +
  Math.round(alpha * 255)
    .toString(16)
    .padStart(2, "0");

// The three cloths, from the middle of the ring to its edge.
export const cloths = {
  blue: { tones: ["#adbdd2", "#9fafc6", "#7f91aa"], ink: "#23374f" },
  black: { tones: ["#4d5158", "#42464d", "#2c2f35"], ink: "#c9ced6" },
  white: { tones: ["#cdcfd1", "#bfc2c5", "#989da3"], ink: "#3a4049" },
};
// What goes round the edge of the mat. `side` is half its width in pixels and
// the lines are drawn square to the ropes. Paint soaks in, so none of it is solid.
// `eight` is for the canvas of a cage, which has a corner on each axis.
const frame = (c, side, inset, colour, width, eight) => {
  const half = side - inset - width / 2;
  c.strokeStyle = colour;
  c.lineWidth = width;
  if (!eight) return c.strokeRect(-half, -half, half * 2, half * 2);
  c.beginPath();
  for (let i = 0; i < 8; i++) c.lineTo(half * Math.cos((i * tau) / 8), half * Math.sin((i * tau) / 8));
  c.closePath();
  c.stroke();
};
export const edges = {
  plain() {},
  line: (c, side, [main], eight) => frame(c, side, 92, faint(main, 0.72), 22, eight),
  lines(c, side, [main, second], eight) {
    frame(c, side, 86, faint(main, 0.72), 18, eight);
    frame(c, side, 122, faint(second, 0.66), 10, eight);
  },
  border(c, side, [main, second], eight) {
    frame(c, side, 28, faint(main, 0.58), 118, eight);
    frame(c, side, 152, faint(second, 0.66), 8, eight);
  },
  corners(c, side, [main, second], eight) {
    if (eight) return edges.line(c, side, [main, second], eight);
    for (let i = 0; i < 4; i++) {
      c.rotate(tau / 4);
      for (const [from, to, colour] of [
        [0, 300, faint(main, 0.6)],
        [326, 346, faint(second, 0.66)],
      ]) {
        const at = side - 30;
        c.fillStyle = colour;
        c.beginPath();
        c.moveTo(at - from, at);
        c.lineTo(at - to, at);
        c.lineTo(at, at - to);
        c.lineTo(at, at - from);
        c.fill();
      }
    }
  },
};

/*
  A ring in one of the styles. `ropes` and `pads` run from the lowest rope up.
  `mat` and `edge` are what goes with it until the show chooses its own.
*/
const styles = {
  house: (main) => ({
    mat: "blue",
    edge: "plain",
    ropes: [main, cream, main],
    pads: [navy, navy, navy],
    trim: main,
    post: iron,
    band: main,
  }),
  tricolour: (main, second) => ({
    mat: "white",
    edge: "lines",
    ropes: [second, cream, main],
    pads: [second, cream, main],
    post: blend(main, black, 0.35),
    band: cream,
  }),
  sun: (main) => ({
    mat: "white",
    edge: "line",
    ropes: [cream, main, cream],
    pads: [cream, main, cream],
    post: black,
    band: main,
  }),
  velvet: (main, second) => ({
    mat: "white",
    edge: "border",
    ropes: [second, second, second],
    pads: [main, main, main],
    trim: second,
    post: blend(main, black, 0.45),
    band: second,
  }),
  steel: (main) => ({
    mat: "black",
    edge: "line",
    ropes: [steel, main, steel],
    pads: [black, main, black],
    trim: steel,
    post: steel,
    band: main,
  }),
  festival: (main, second) => ({
    mat: "white",
    edge: "border",
    ropes: [second, main, second],
    pads: [main, second, main],
    post: blend(second, black, 0.3),
    band: main,
  }),
  tide: (main, second) => ({
    mat: "blue",
    edge: "lines",
    ropes: [main, second, main],
    pads: [second, main, second],
    post: cream,
    band: main,
  }),
  frost: (main, second) => ({
    mat: "blue",
    edge: "line",
    ropes: [cream, main, cream],
    pads: [blend(main, navy, 0.5), blend(main, navy, 0.5), blend(main, navy, 0.5)],
    trim: second,
    post: cream,
    band: second,
  }),
  sash: (main, second) => ({
    mat: "white",
    edge: "corners",
    ropes: [main, cream, main],
    pads: [second, main, second],
    post: blend(main, black, 0.2),
    band: second,
  }),
  halves: (main, second) => ({
    mat: "white",
    edge: "lines",
    ropes: [second, cream, main],
    pads: [second, cream, main],
    post: cream,
    band: main,
  }),
  night: (main, second) => ({
    mat: "black",
    edge: "lines",
    ropes: [main, second, main],
    pads: [black, black, black],
    trim: main,
    post: black,
    band: main,
  }),
  lattice: (main, second) => ({
    mat: "white",
    edge: "lines",
    ropes: [second, second, second],
    pads: [main, second, main],
    post: second,
    band: gold,
  }),
  earth: (main, second) => ({
    mat: "white",
    edge: "border",
    ropes: ["#c9ab78", "#c9ab78", "#c9ab78"],
    pads: [blend(main, black, 0.3), second, blend(main, black, 0.3)],
    post: "#4a3527",
    band: second,
  }),
  linen: (main, second) => ({
    mat: "white",
    edge: "line",
    ropes: [second, main, second],
    pads: [black, second, black],
    trim: main,
    post: black,
    band: main,
  }),
  blackout: (main, second) => ({
    mat: "black",
    edge: "plain",
    ropes: [black, main, black],
    pads: [black, main, black],
    trim: main,
    post: black,
    band: main,
  }),
  chequers: (main, second) => ({
    mat: "white",
    edge: "corners",
    ropes: [main, second, main],
    pads: [second, main, second],
    post: blend(main, black, 0.4),
    band: second,
  }),
  stripes: (main, second) => ({
    mat: "white",
    edge: "line",
    ropes: [main, cream, main],
    pads: [main, cream, main],
    post: blend(main, black, 0.35),
    band: second,
  }),
  champion: (main) => ({
    mat: "black",
    edge: "border",
    ropes: [gold, gold, gold],
    pads: [black, black, black],
    trim: gold,
    post: black,
    band: gold,
  }),
};
export const ringStyles = Object.keys(styles);

const own = (map, key) => typeof key === "string" && Object.hasOwn(map, key);

// `choice` is the show's own mat, where it has chosen one.
export function ringLook(id, main, second = cream, choice = {}) {
  const look = (own(styles, id) ? styles[id] : styles.house)(main, second);
  const mat = own(cloths, choice.mat) ? choice.mat : look.mat,
    edge = own(edges, choice.edge) ? choice.edge : look.edge;
  const { tones, ink } = cloths[mat];
  // A line in nearly the colour of the cloth would vanish, so it takes the ink.
  const seen = (colour) => (apart(colour, tones[1]) > 110 ? colour : ink);
  return {
    ...look,
    mat,
    edge,
    canvas: tones,
    ink,
    // Stitching that shows on a pad of any colour.
    stitch: (cloth) => [look.trim, main, second, cream].find((c) => c && apart(c, cloth) > 90) ?? navy,
    // How strongly the linen photograph sits on the cloth, and in which blend:
    // "luminosity" would wash a dark one out.
    weave: mat === "black" ? { mode: "overlay", alpha: 0.5 } : { mode: "luminosity", alpha: 0.41 },
    print(c, side, eight = false) {
      c.save();
      edges[edge](c, side, [main, second].map(seen), eight);
      c.restore();
    },
  };
}
