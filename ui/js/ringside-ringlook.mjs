/*
  What a ring looks like: the canvas and what is printed on it, the three ropes,
  the pads and the posts. A style says how it uses the promotion's two colours;
  the list of them, with names, is RINGS in arena-layout.js.

  The canvas keeps a middling, unsaturated tone in every style. Wrestlers, their
  shadows and the ropes have to stay easy to read against it.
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

// The usual canvas, from its centre to its edge.
const pale = ["#b6c1d1", "#a6b1bf", "#7b8ca1"];
const white = ["#c9cdd2", "#b8bdc3", "#8d949c"];
const dyed = (colour, share, base = pale) => base.map((c) => blend(c, colour, share));
const dark = (colour) => ["#454b57", "#383d48", "#23262e"].map((c) => blend(c, colour, 0.16));

// Marks are drawn round the middle of the ring, square to the hard camera.
// `r` is half the canvas. A mark is ink soaked into cloth, so never solid.
function polygon(c, radius, sides, turn = 0) {
  c.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = turn + (i * tau) / sides;
    c.lineTo(Math.sin(a) * radius, -Math.cos(a) * radius);
  }
  c.closePath();
}
const marks = {
  // Two rings, open at the sides for the show's name.
  rings(c, r, [ink]) {
    for (const [radius, width] of [
      [336, 3],
      [320, 12],
      [289, 2],
    ]) {
      c.strokeStyle = faint(ink, 0.19);
      c.lineWidth = width;
      const gap = Math.asin(60 / radius);
      for (const start of [0, Math.PI]) {
        c.beginPath();
        c.arc(0, 0, radius, start + gap, start + Math.PI - gap);
        c.stroke();
      }
    }
  },
  star(c, r, [ink, main, second]) {
    const star = (radius) => {
      c.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i * tau) / 10,
          d = i % 2 ? radius * 0.42 : radius;
        c.lineTo(Math.sin(a) * d, -Math.cos(a) * d);
      }
      c.closePath();
    };
    star(470);
    c.fillStyle = faint(main, 0.34);
    c.fill();
    c.strokeStyle = faint(second, 0.6);
    c.lineWidth = 12;
    c.stroke();
  },
  disc(c, r, [ink, main]) {
    c.fillStyle = faint(main, 0.55);
    c.beginPath();
    c.arc(0, 0, 330, 0, tau);
    c.fill();
  },
  target(c, r, [ink, main, second]) {
    [440, 350, 260, 170].forEach((radius, i) => {
      c.strokeStyle = faint(i % 2 ? second : main, 0.42);
      c.lineWidth = 44;
      c.beginPath();
      c.arc(0, 0, radius, 0, tau);
      c.stroke();
    });
  },
  rays(c, r, [ink, main, second]) {
    for (let i = 0; i < 24; i++) {
      c.fillStyle = faint(i % 2 ? second : main, i % 2 ? 0.2 : 0.32);
      c.beginPath();
      c.moveTo(0, 0);
      c.arc(0, 0, r * 1.5, ((i - 0.5) * tau) / 24, ((i + 0.5) * tau) / 24);
      c.fill();
    }
  },
  stripes(c, r, [ink, main, second]) {
    for (let i = -4; i <= 4; i++) {
      c.fillStyle = faint(i % 2 ? main : second, i % 2 ? 0.36 : 0.18);
      c.fillRect(-r * 1.5, i * 170 - 52, r * 3, 104);
    }
  },
  waves(c, r, [ink, main, second]) {
    for (let row = -5; row <= 5; row++) {
      c.strokeStyle = faint(row % 2 ? main : second, row % 2 ? 0.42 : 0.3);
      c.lineWidth = 30;
      c.beginPath();
      for (let x = -r * 1.5; x <= r * 1.5; x += 12)
        c.lineTo(x, row * 140 + 34 * Math.sin(x / 95 + row * 1.1));
      c.stroke();
    }
  },
  sash(c, r, [ink, main, second]) {
    for (const [colour, turn] of [
      [main, tau / 8],
      [second, -tau / 8],
    ]) {
      c.save();
      c.rotate(turn);
      c.fillStyle = faint(colour, 0.4);
      c.fillRect(-r * 1.1, -95, r * 2.2, 190);
      c.restore();
    }
  },
  diamonds(c, r, [ink, main, second]) {
    [500, 390, 280].forEach((radius, i) => {
      polygon(c, radius, 4);
      c.strokeStyle = faint(i % 2 ? second : main, 0.46);
      c.lineWidth = 34;
      c.stroke();
    });
  },
  hexagons(c, r, [ink, main, second]) {
    for (let i = 0; i < 7; i++) {
      const a = (i * tau) / 6 + tau / 12,
        d = i === 6 ? 0 : 356;
      c.save();
      c.translate(Math.sin(a) * d, -Math.cos(a) * d);
      polygon(c, 190, 6);
      c.fillStyle = faint(main, i === 6 ? 0.3 : 0.16);
      c.fill();
      c.strokeStyle = faint(second, 0.42);
      c.lineWidth = 10;
      c.stroke();
      c.restore();
    }
  },
  arrows(c, r, [ink, main, second]) {
    for (const side of [-1, 1])
      for (let i = 0; i < 5; i++) {
        const x = side * (330 + i * 120);
        c.strokeStyle = faint(i % 2 ? second : main, 0.5 - 0.05 * i);
        c.lineWidth = 46;
        c.beginPath();
        c.moveTo(x + side * 110, -230);
        c.lineTo(x, 0);
        c.lineTo(x + side * 110, 230);
        c.stroke();
      }
  },
  halves(c, r, [ink, main, second]) {
    c.fillStyle = faint(main, 0.34);
    c.fillRect(-r * 1.5, -r * 1.5, r * 1.5, r * 3);
    c.fillStyle = faint(second, 0.34);
    c.fillRect(0, -r * 1.5, r * 1.5, r * 3);
  },
  // Turned with the canvas, so the pattern runs along the ropes.
  chequers(c, r, [ink, main, second]) {
    c.rotate(-tau / 8);
    const size = 48;
    for (let i = 0; i < 28; i++)
      for (let k = 0; k < 28; k++) {
        const edge = Math.min(i, k, 27 - i, 27 - k);
        if (edge > 2 || (i + k) % 2) continue;
        c.fillStyle = faint(edge === 1 ? second : main, 0.55);
        c.fillRect((i - 14) * size, (k - 14) * size, size, size);
      }
  },
  lattice(c, r, [ink, main, second]) {
    c.rotate(-tau / 8);
    c.lineWidth = 12;
    for (const [inset, colour] of [
      [120, main],
      [168, second],
    ]) {
      c.strokeStyle = faint(colour, 0.6);
      c.strokeRect(inset - r, inset - r, (r - inset) * 2, (r - inset) * 2);
    }
    c.strokeStyle = faint(main, 0.55);
    for (const x of [-1, 1])
      for (const y of [-1, 1])
        for (const size of [190, 130, 70])
          c.strokeRect(x * (r - 330) - size / 2, y * (r - 330) - size / 2, size, size);
    marks.rings(c, r, [main]);
  },
};

/*
  A ring in one of the styles. `ropes` and `pads` run from the lowest rope up.
  `ink` prints the words and the seams; `weave` is how strongly the linen photo
  sits on the cloth, and in which blend: "luminosity" would wash a dark one out.
*/
const styles = {
  house: (main) => ({
    canvas: pale,
    ink: "#204165",
    mark: "rings",
    ropes: [main, cream, main],
    pads: [navy, navy, navy],
    trim: main,
    post: iron,
    band: main,
  }),
  tricolour: (main, second) => ({
    canvas: white,
    mark: "star",
    ropes: [second, cream, main],
    pads: [second, cream, main],
    post: blend(main, black, 0.35),
    band: cream,
  }),
  sun: (main) => ({
    canvas: white,
    mark: "disc",
    ink: "#3b2226",
    ropes: [cream, main, cream],
    pads: [cream, main, cream],
    post: black,
    band: main,
  }),
  velvet: (main, second) => ({
    canvas: dyed(blend(main, black, 0.25), 0.62),
    ink: second,
    mark: "rings",
    ropes: [second, second, second],
    pads: [main, main, main],
    trim: second,
    post: blend(main, black, 0.45),
    band: second,
    strong: 0.55,
  }),
  steel: (main) => ({
    canvas: ["#a2a8ae", "#92989e", "#6d737a"],
    ink: "#2b3036",
    mark: "arrows",
    ropes: [steel, main, steel],
    pads: [black, main, black],
    trim: steel,
    post: steel,
    band: main,
  }),
  festival: (main, second) => ({
    canvas: white,
    mark: "rays",
    ropes: [second, main, second],
    pads: [main, second, main],
    post: blend(second, black, 0.3),
    band: main,
  }),
  tide: (main, second) => ({
    canvas: dyed(main, 0.12, white),
    mark: "waves",
    ropes: [main, second, main],
    pads: [second, main, second],
    post: cream,
    band: main,
  }),
  frost: (main, second) => ({
    canvas: dyed("#a9d4ee", 0.34, white),
    mark: "hexagons",
    ropes: [cream, main, cream],
    pads: [blend(main, navy, 0.5), blend(main, navy, 0.5), blend(main, navy, 0.5)],
    trim: second,
    post: cream,
    band: second,
  }),
  sash: (main, second) => ({
    canvas: white,
    mark: "sash",
    ropes: [main, cream, main],
    pads: [second, main, second],
    post: blend(main, black, 0.2),
    band: second,
  }),
  halves: (main, second) => ({
    canvas: white,
    mark: "halves",
    ropes: [second, cream, main],
    pads: [second, cream, main],
    post: cream,
    band: main,
  }),
  night: (main, second) => ({
    canvas: dark(main),
    ink: second,
    mark: "target",
    ropes: [main, second, main],
    pads: [black, black, black],
    trim: main,
    post: black,
    band: main,
    strong: 0.6,
  }),
  lattice: (main, second) => ({
    canvas: ["#c3bda9", "#b2ac98", "#878270"],
    ink: "#3f2a22",
    mark: "lattice",
    ropes: [second, second, second],
    pads: [main, second, main],
    post: second,
    band: gold,
  }),
  earth: (main, second) => ({
    canvas: dyed(main, 0.3, ["#bfa78c", "#ab937a", "#7e6955"]),
    ink: "#3a2015",
    mark: "diamonds",
    ropes: ["#c9ab78", "#c9ab78", "#c9ab78"],
    pads: [blend(main, black, 0.3), second, blend(main, black, 0.3)],
    post: "#4a3527",
    band: second,
  }),
  linen: (main, second) => ({
    canvas: ["#c8bb9c", "#b5a888", "#8a7e64"],
    ink: "#3d3222",
    mark: "sash",
    ropes: [second, main, second],
    pads: [black, second, black],
    trim: main,
    post: black,
    band: main,
  }),
  blackout: (main, second) => ({
    canvas: ["#4b5058", "#3d4149", "#25282e"],
    ink: second,
    mark: "diamonds",
    ropes: [black, main, black],
    pads: [black, main, black],
    trim: main,
    post: black,
    band: main,
    strong: 0.55,
  }),
  chequers: (main, second) => ({
    canvas: white,
    mark: "chequers",
    ropes: [main, second, main],
    pads: [second, main, second],
    post: blend(main, black, 0.4),
    band: second,
  }),
  stripes: (main, second) => ({
    canvas: white,
    mark: "stripes",
    ropes: [main, cream, main],
    pads: [main, cream, main],
    post: blend(main, black, 0.35),
    band: second,
  }),
  champion: (main) => ({
    canvas: ["#c9c1ad", "#b8b09b", "#8b8370"],
    ink: "#4a3a12",
    mark: "rings",
    ropes: [gold, gold, gold],
    pads: [black, black, black],
    trim: gold,
    post: black,
    band: gold,
    edge: main,
  }),
};
export const ringStyles = Object.keys(styles);

export function ringLook(id, main, second = cream) {
  const look = (Object.hasOwn(styles, id) ? styles[id] : styles.house)(main, second);
  const ink = look.ink ?? "#26303f";
  const tone = channels(look.canvas[0]).reduce((n, v) => n + v, 0) / 3;
  return {
    edge: look.band,
    // Words and dots in the ink of the cloth. The usual ring keeps its own.
    words: id && Object.hasOwn(styles, id) && id !== "house" ? faint(ink, look.strong ?? 0.36) : "#18345b3a",
    dots: faint(ink, 0.27),
    // Stitching that shows on a pad of any colour.
    stitch: (cloth) => [look.trim, main, second, cream].find((c) => c && apart(c, cloth) > 90) ?? navy,
    weave: tone < 130 ? { mode: "overlay", alpha: 0.5 } : { mode: "luminosity", alpha: 0.41 },
    ...look,
    print: (c, r) => {
      c.save();
      marks[look.mark](c, r, [ink, main, second]);
      c.restore();
    },
  };
}
