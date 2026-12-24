// The caption along the foot of the television picture while somebody walks out:
// their logo, their name in their own lettering and their two colours.
import { cream, css, css6, pale, path, set } from "./show-draw.mjs";
import { smooth } from "./show-reel.mjs";
import { stamp } from "./wrestler-reels.mjs";

// In the 1280 by 720 of the television picture. `s` is seconds into the walk and
// `length` how long it lasts. Without motion it is simply there.
export function strap(c, kit, team, { s, length, line }) {
  const side = kit.sides[team];
  if (!side) return false;
  const up = kit.motion ? smooth(s, 0.35, 0.8) * (1 - smooth(s, length - 0.45, length - 0.1)) : 1;
  if (up <= 0) return true;
  const { rgb, second, dark, light, folk } = side;
  const names = folk.map((m) => m.words(folk.length > 1 ? m.last : m.full));
  // As long as what is on it, and no longer than two thirds of the picture.
  const cap = 34,
    gap = 26;
  const long = names.map((one) => (one.run * cap) / one.cap);
  const room = 800,
    natural = long.reduce((sum, v) => sum + v, 0) + gap * 2 * (names.length - 1),
    fit = Math.min(1, room / natural),
    wide = Math.max(330, natural * fit);
  const x = 44,
    y = 594,
    h = 88,
    lean = 18,
    logo = side.logo?.(css6(light)),
    head = logo ? 96 : 14;
  const slab = (from, to, top, bottom, colour) => {
    const at = (v) => (lean * (y + h - v)) / h;
    c.fillStyle = colour;
    path(c, [
      [from + at(top), top],
      [to + at(top), top],
      [to + at(bottom), bottom],
      [from + at(bottom), bottom],
    ]);
    c.fill();
  };
  c.save();
  c.globalAlpha = up;
  c.translate((up - 1) * 60, 0);
  const end = x + head + 26 + wide + 26;
  slab(x + head - 1, end, y, y + h, "rgba(5, 10, 22, 0.92)");
  // Their two colours, one behind the logo and the other along the foot and the end.
  const other = second ? css(second, 0.9) : dark ? css(light, 0.95) : css(pale(rgb, 0.3), 0.95);
  slab(x, x + head, y, y + h, css(rgb, 0.5));
  slab(end, end + 12, y, y + h, other);
  slab(x, end + 12, y + h - 5, y + h, other);
  c.restore();
  const slide = (up - 1) * 60;
  if (logo) stamp(c, logo, x + head / 2 + lean / 2 + slide, y + h / 2 - 2, 70, up);
  const left = x + head + 26 + slide;
  set(c, kit.words(line, "solid", css6(pale(light, 0.15))), left + 9, y + 12, 13, {
    align: 0,
    alpha: up,
    most: wide,
  });
  let at = left + 2;
  names.forEach((one, i) => {
    set(c, one, at, y + 37, cap * fit, { align: 0, alpha: up });
    at += long[i] * fit;
    if (i < names.length - 1)
      set(c, kit.words("&", "solid", cream), at + gap * fit, y + 45, 20 * fit, { alpha: up });
    at += gap * 2 * fit;
  });
  return true;
}
