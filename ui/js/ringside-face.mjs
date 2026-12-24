// Whose head a wrestler has. `assets/ringside/{male,female}-heads.bin` holds the
// finished heads built by `tools/build_faces.py`, each as the way every point of
// the packed head moves. Everybody is one of them with a share of a second, so
// two people cast from the same head still differ. The packed positions stay
// what paint, beards and blinking are placed by.

// In the order of the file.
export const heads = {
  male: ["Slab", "Hawk", "Anvil", "Ace", "Titan", "Flash", "Veteran", "Boulder", "Matador", "Rhino"],
  female: ["Valkyrie", "Siren", "Lotus", "Queen", "Fury", "Comet", "Matron", "Panther"],
};
// Which heads suit a complexion. The rest of a face is open to anybody.
const suits = {
  male: {
    fair: ["Slab", "Hawk", "Ace", "Veteran", "Boulder", "Matador", "Anvil"],
    tan: ["Matador", "Anvil", "Rhino", "Slab", "Ace", "Boulder"],
    dark: ["Titan", "Flash", "Rhino"],
  },
  female: {
    fair: ["Valkyrie", "Siren", "Lotus", "Fury", "Comet", "Matron"],
    tan: ["Siren", "Fury", "Panther", "Matron", "Lotus"],
    dark: ["Queen", "Panther", "Matron"],
  },
};
// Everybody with a painted portrait is cast to match it: two heads and the share
// of the second, the hair, and the brows.
const cast = {
  RM001: ["Flash", "Titan", 0.3, "locs", 12],
  RM002: ["Fury", "Matron", 0.45, "tousled", 4],
  RM003: ["Titan", "Veteran", 0.35, "buzz", 9],
  RM004: ["Matador", "Slab", 0.4, "slick", 9],
  RM005: ["Matador", "Hawk", 0.4, "curls", 8],
  RM006: ["Lotus", "Siren", 0.2, "pixie", 1],
  RM007: ["Boulder", "Veteran", 0.3, "", 9],
  RM008: ["Panther", "Siren", 0.4, "ringlets", 2],
  RM009: ["Flash", "Titan", 0.45, "coils", 4],
  RM010: ["Queen", "Matron", 0.5, "buzz", 1],
  RM011: ["Hawk", "Ace", 0.5, "waves", 10],
  RM012: ["Slab", "Ace", 0.45, "tousled", 8],
  RM013: ["Titan", "Matador", 0.4, "waves", 8],
  RM014: ["Siren", "Comet", 0.45, "curls", 10],
  RM015: ["Anvil", "Rhino", 0.35, "coils", 4],
  RM016: ["Ace", "Anvil", 0.3, "ponytail01", 8],
  RM017: ["Matador", "Titan", 0.4, "braids", 9],
  RM018: ["Fury", "Matron", 0.4, "ringlets", 1],
  RM019: ["Matador", "Flash", 0.3, "waves", 8],
  RM020: ["Matador", "Ace", 0.45, "shag", 8],
  RM021: ["Flash", "Titan", 0.2, "", 4],
  RM022: ["Valkyrie", "Fury", 0.3, "waves", 4],
  RM023: ["Rhino", "Titan", 0.45, "coils", 9],
  RM024: ["Matador", "Veteran", 0.45, "short04", 9],
  RM025: ["Fury", "Comet", 0.35, "ringlets", 8],
  RM026: ["Hawk", "Veteran", 0.35, "buzz", 4],
  RM027: ["Slab", "Matador", 0.45, "curls", 8],
  RM028: ["Ace", "Slab", 0.35, "shag", 10],
  RM029: ["Matador", "Ace", 0.45, "curls", 9],
  RM030: ["Queen", "Panther", 0.35, "buzz", 1],
  RM031: ["Slab", "Boulder", 0.25, "tousled", 8],
  RM032: ["Comet", "Fury", 0.35, "ringlets", 4],
  RM033: ["Matador", "Hawk", 0.2, "slick", 9],
  RM034: ["Anvil", "Ace", 0.35, "braids", 4],
  RM035: ["Anvil", "Flash", 0.25, "buzz", 4],
  RM036: ["Fury", "Valkyrie", 0.35, "ringlets", 4],
  RM037: ["Valkyrie", "Comet", 0.35, "waves", 1],
  RM038: ["Siren", "Panther", 0.45, "shag", 2],
  RM039: ["Ace", "Matador", 0.3, "ponytail01", 8],
  RM040: ["Hawk", "Ace", 0.5, "", 4],
  RM041: ["Queen", "Siren", 0.35, "waves", 2],
  RM042: ["Matron", "Queen", 0.45, "waves", 8],
  RM043: ["Matador", "Hawk", 0.4, "slick", 9],
  RM044: ["Hawk", "Matador", 0.45, "slick", 9],
  official: ["Ace", "Veteran", 0.4, "short04", 8],
  rush: ["Queen", "Panther", 0.35, "braids", 1],
  frost: ["Hawk", "Ace", 0.35, "tousled", 8],
  summit: ["Rhino", "Boulder", 0.4, "", 9],
};
// The haircuts somebody can pick by name in the creation form.
export const cutNames = {
  Tousled: "tousled",
  Curls: "curls",
  "Tight coils": "coils",
  Locs: "locs",
  "Slicked back": "slick",
  Pixie: "pixie",
  Fringe: "short01",
  Combed: "short04",
  Bob: "bob01",
  Waves: "waves",
  Shag: "shag",
  Ringlets: "ringlets",
  Braids: "braids",
  Ponytail: "ponytail01",
  Straight: "long01",
  "Buzz cut": "buzz",
  Bald: "",
};
// What each kind of hair can be, for everybody else.
const cuts = {
  male: {
    Crest: ["tousled", "curls", "slick", "short01", "tousled"],
    Crop: ["short04", "tousled", "slick", "short04"],
    Long: ["waves", "shag", "ponytail01", "long01", "waves"],
    Shaved: ["buzz", "", "buzz"],
  },
  female: {
    Crest: ["pixie", "tousled", "curls", "pixie"],
    Crop: ["pixie", "bob01", "tousled"],
    Long: ["waves", "ponytail01", "ringlets", "long01", "shag", "waves"],
    Shaved: ["buzz"],
  },
};
const darkCuts = {
  Crest: ["curls", "locs", "coils"],
  Crop: ["coils"],
  Long: ["braids", "ringlets", "braids", "waves"],
  Shaved: ["buzz", "buzz", ""],
};
const brows = { male: [4, 8, 9, 12, 8, 9], female: [1, 2, 4, 10, 1, 2] };
const shade = (skin) => parseInt((skin || "#cb956d").slice(1, 3), 16);

// The haircut and brows of one person. What somebody picks in the creation form
// wins over the portrait.
export function hairFor(key, model, look, pick) {
  const list = (shade(look.skin) < 156 ? darkCuts : cuts[model])[look.hair] || [""];
  const picked = list[Math.floor(pick() * list.length)],
    brow = brows[model][Math.floor(pick() * 6)];
  const [, , , cut, own] = cast[key] || [];
  const long = ["waves", "shag", "ponytail01", "long01", "ringlets", "braids", "bob01"];
  const kind = !cut || cut === "buzz" ? "Shaved" : long.includes(cut) ? "Long" : "Short";
  const wanted = { Crest: "Short", Crop: "Short" }[look.hair] || look.hair;
  const braided = cut === "braids" && look.hair !== "Shaved" && look.hair !== "Mask";
  const suits = cut !== undefined && (kind === wanted || braided);
  return {
    cut: look.hair === "Mask" ? "" : (cutNames[look.cut] ?? (suits ? cut : picked)),
    brow: "eyebrow" + String(own || brow).padStart(3, "0"),
  };
}

// `pick` gives steady numbers from 0 to 1 for this person. Returns the share of
// each head by name.
export function faceFor(key, model, skin, build, pick) {
  if (heads[model].includes(key)) return { [key]: 1 };
  const red = shade(skin);
  const tone = red < 156 ? "dark" : red < 212 ? "tan" : "fair";
  let list = suits[model][tone];
  // Nobody lean has a double chin, and a big man is never gaunt.
  if (build === "Lean") list = list.filter((h) => !["Boulder", "Rhino", "Matron"].includes(h));
  if (build === "Heavy") list = list.filter((h) => !["Flash", "Hawk", "Ace"].includes(h));
  const first = list[Math.floor(pick() * list.length)];
  const others = heads[model].filter((h) => h !== first);
  const second = others[Math.floor(pick() * others.length)];
  const share = 0.12 + 0.3 * pick();
  const [a, b, w] = cast[key] && heads[model].includes(cast[key][0]) ? cast[key] : [first, second, share];
  return { [a]: 1 - w, [b]: w };
}

// The file as plain arrays.
export function unpackHeads(buffer) {
  const [count, points, eyes] = new Uint32Array(buffer, 0, 3);
  const step = new Float32Array(buffer, 12, count),
    at = 12 + 4 * count,
    point = new Uint16Array(buffer, at, points),
    all = 3 * (points + eyes);
  const move = Array.from(step, (_, i) => new Int8Array(buffer, at + 2 * points + all * i, all));
  return { step, point, move };
}

// How far each stored point moves for one mix of heads, then the points of the
// two eyeballs.
export function blend({ step, move }, names, mix) {
  const out = new Float32Array(move[0].length);
  names.forEach((name, h) => {
    if (mix[name]) for (let i = 0; i < out.length; i++) out[i] += mix[name] * step[h] * move[h][i];
  });
  return out;
}

// For each point of something worn on the head, the nearest points of skin and
// how much to follow each. Hair, brows and lashes then move with any face.
export function follow(position, body, point) {
  const cell = 0.02,
    low = [0, 1, 2].map((j) => point.reduce((min, p) => Math.min(min, body[3 * p + j]), Infinity)),
    size = [0, 1, 2].map(
      (j) => 1 + Math.floor((point.reduce((max, p) => Math.max(max, body[3 * p + j]), -1) - low[j]) / cell),
    );
  const box = (v, j) => Math.floor((v - low[j]) / cell);
  const cells = Array.from({ length: size[0] * size[1] * size[2] }, () => []);
  point.forEach((p, k) => {
    const [x, y, z] = [0, 1, 2].map((j) => box(body[3 * p + j], j));
    cells[(x * size[1] + y) * size[2] + z].push(k);
  });
  const n = position.length / 3,
    near = new Uint16Array(4 * n),
    share = new Float32Array(4 * n);
  // The four nearest so far, nearest first.
  const best = new Float64Array(4),
    who = new Uint16Array(4);
  for (let i = 0; i < n; i++) {
    const px = position[3 * i],
      py = position[3 * i + 1],
      pz = position[3 * i + 2];
    best.fill(Infinity);
    const look = (k) => {
      const p = 3 * point[k],
        dx = body[p] - px,
        dy = body[p + 1] - py,
        dz = body[p + 2] - pz;
      const d = dx * dx + dy * dy + dz * dz;
      if (d >= best[3]) return;
      let j = 3;
      for (; j && best[j - 1] > d; j--) {
        best[j] = best[j - 1];
        who[j] = who[j - 1];
      }
      best[j] = d;
      who[j] = k;
    };
    const hx = box(px, 0),
      hy = box(py, 1),
      hz = box(pz, 2);
    // Widen the search until four are nearer than the ring not yet looked in.
    // Hair that hangs well clear of the skin only needs a sample of all of it.
    let ring = 0;
    for (; ring < 4 && best[3] >= (ring * cell) ** 2; ring++)
      for (let x = Math.max(0, hx - ring); x <= Math.min(size[0] - 1, hx + ring); x++)
        for (let y = Math.max(0, hy - ring); y <= Math.min(size[1] - 1, hy + ring); y++) {
          const side = Math.abs(x - hx) === ring || Math.abs(y - hy) === ring;
          for (let z = hz - ring; z <= hz + ring; z += side || !ring ? 1 : 2 * ring)
            if (z >= 0 && z < size[2]) cells[(x * size[1] + y) * size[2] + z].forEach(look);
        }
    if (best[3] >= ((ring - 1) * cell) ** 2) {
      best.fill(Infinity);
      for (let k = 0; k < point.length; k += 6) look(k);
    }
    let sum = 0;
    for (let j = 0; j < 4; j++) sum += 1 / (Math.sqrt(best[j]) + 0.002) ** 2;
    for (let j = 0; j < 4; j++) {
      near[4 * i + j] = who[j];
      share[4 * i + j] = 1 / (Math.sqrt(best[j]) + 0.002) ** 2 / sum;
    }
  }
  return { near, share };
}

// Move something worn on the head along with the skin under it.
export function carry(position, { near, share }, moved) {
  for (let i = 0; i < near.length / 4; i++)
    for (let k = 4 * i; k < 4 * i + 4; k++)
      for (let j = 0; j < 3; j++) position[3 * i + j] += share[k] * moved[3 * near[k] + j];
}
