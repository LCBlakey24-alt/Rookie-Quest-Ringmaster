// The colour and the background of somebody's entrance, for the lights and the screens
// alike. Needs nothing else, so pages without 3D can have them too.

// The same wrestler always gets the same one of these.
export function choose(what, member, options) {
  let h = 2166136261;
  for (const c of what + (member?.uid ?? member?.name ?? "")) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return options[(h >>> 7) % options.length];
}

// What the wall of light behind the doorway draws. The same wrestler always has
// the same design. It is worked out from who they are and never saved.
export const designs = ["arches", "shafts", "columns", "frames", "smoke", "lattice"];
export const designFor = (member) => choose("wall:", member, designs);

const hex = /^#[0-9a-f]{6}$/i;
const rgbOf = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);
const saturation = (rgb) => (Math.max(...rgb) - Math.min(...rgb)) / Math.max(1e-3, Math.max(...rgb));

// A team's entrance colour is its leader's gear, or the other colours on it when
// that is black, white or grey, then the show's colour.
export function entranceColour(team, fallback = "#d4af37") {
  const look = team?.[0]?.look ?? {};
  const worn = [look.gear, look.second, look.accent].filter((c) => hex.test(c ?? "")).map(rgbOf);
  const options = [...worn, ...(hex.test(fallback ?? "") ? [rgbOf(fallback)] : [])];
  // Black and silver, or black and white, is a scheme of its own: they walk out in white.
  const white = look.second && worn.find((c) => Math.min(...c) > 0.5);
  // The blue in a black that is nearly blue is not a colour anyone sees.
  const seen = (c) => saturation(c) >= 0.25 && (!look.second || Math.max(...c) > 0.24);
  const rgb =
    worn.find(seen) || white || options.find((c) => saturation(c) >= 0.25) || options[0] || rgbOf("#d4af37");
  // Light keeps the hue at full strength, however dark the fabric.
  const top = Math.max(...rgb, 0.05);
  return rgb.map((c) => Math.min(1, Math.max(0, c / top)));
}
