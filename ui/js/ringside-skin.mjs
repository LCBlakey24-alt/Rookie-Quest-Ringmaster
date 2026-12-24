// Whose skin a wrestler has. Each map in `assets/ringside/skin-*.webp` is one
// photographed skin, with a face of its own. `tone` is its mean colour at the
// shoulder, from `tools/bake_skin.py`, which a wrestler's own complexion is
// matched to. Every map shares one relief: the shape of the muscles, the pores
// and where hair grows on the body.
export const skins = {
  "male-young": { tone: [206, 165, 136] },
  "male-grown": { tone: [214, 172, 141], grown: true },
  "male-veteran": { tone: [239, 194, 155], grey: true },
  "male-freckled": { tone: [226, 171, 143], red: true },
  "male-tan": { tone: [213, 146, 100] },
  "male-dark": { tone: [140, 89, 65], grown: true },
  "male-dark-young": { tone: [92, 58, 41] },
  "male-dark-veteran": { tone: [116, 67, 40], grey: true },
  "female-young": { tone: [220, 173, 144] },
  "female-grown": { tone: [218, 177, 147], grey: true },
  "female-fair": { tone: [221, 177, 143] },
  "female-freckled": { tone: [211, 162, 127], red: true },
  "female-tan": { tone: [191, 138, 109] },
  "female-dark": { tone: [107, 62, 43] },
  "female-dark-grown": { tone: [109, 62, 43], grey: true },
};

const hex = (code) => [1, 3, 5].map((i) => parseInt(code.slice(i, i + 2), 16));
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

// The colour of a head of hair, in the only ways that say something about age
// or skin.
function hairKind(code) {
  if (!/^#[0-9a-f]{6}$/i.test(code || "")) return "";
  const [r, g, b] = hex(code),
    top = Math.max(r, g, b),
    spread = (top - Math.min(r, g, b)) / (top || 1);
  if (spread < 0.14 && top > 95) return "grey";
  return spread > 0.6 && r === top && r > 110 && g < 0.62 * r ? "red" : "";
}

// `pick` is a steady number from 0 to 1 for this wrestler. Returns the name of
// the map, and how much of each colour to keep to reach the complexion.
export function skinFor({ skin, hairColour }, model, pick) {
  const want = hex(skin),
    hair = hairKind(hairColour);
  const dark = want[0] < 156,
    tan = !dark && want[0] < 196;
  const fits = Object.entries(skins).filter(([name, about]) => {
    if (!name.startsWith(model + "-") || name.includes("-dark") !== dark) return false;
    if (hair === "grey") return about.grey;
    if (about.grey) return false;
    if (tan) return name.endsWith("-tan") || about.grown;
    return hair === "red" && !dark ? about.red : !about.red && !name.endsWith("-tan");
  });
  const [name, { tone }] = fits[Math.min(fits.length - 1, Math.floor(pick * fits.length))];
  // Take the brightness from the look, but only part of its hue: the swatches
  // come from pictures under coloured light.
  const light = (c) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
  const level = light(want) / light(tone);
  const tint = want.map((v, i) => clamp(level + 0.45 * (v / tone[i] - level), 0.62, dark ? 1.5 : 1.12));
  return { name, tint };
}
