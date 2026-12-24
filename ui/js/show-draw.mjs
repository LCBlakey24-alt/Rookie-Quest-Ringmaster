// What the show's graphics are drawn with: lettering, cut-outs and the plates
// and bands of light behind them, on a plain 2D canvas at any size.
export const cream = "#fff4dc";
export const ink = "#050a14";
export const navy = [0.07, 0.13, 0.25];
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const mix = (a, b, u) => a + (b - a) * u;
const hex = /^#[0-9a-f]{6}$/i;
export const rgbOf = (c, fallback = "#d4af37") =>
  [1, 3, 5].map((i) => parseInt((hex.test(c ?? "") ? c : fallback).slice(i, i + 2), 16) / 255);
export const css = (rgb, level = 1, alpha = 1) =>
  `rgba(${rgb.map((v) => Math.round(255 * clamp(v * level))).join(", ")}, ${alpha})`;
export const pale = (rgb, by) => rgb.map((v) => mix(v, 1, by));

export function sheet(w, h, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(w));
  canvas.height = Math.max(1, Math.round(h));
  draw?.(canvas.getContext("2d"), canvas.width, canvas.height);
  return canvas;
}

export const css6 = (rgb) =>
  "#" +
  rgb
    .map((v) =>
      Math.round(255 * clamp(v))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("");

// "Brick Hollow" is a small first line over a large second one. A single
// name, or one with no space, takes the large line alone.
export function nameLines(name) {
  const words = String(name ?? "")
    .trim()
    .split(/\s+/);
  if (words.length < 2) return ["", words[0].toUpperCase()];
  return [words.slice(0, -1).join(" ").toUpperCase(), words.at(-1).toUpperCase()];
}

// A show that carries its company's initials has those on the small line and
// all of its own name on the large one: "LNM" over "EN LLAMAS".
export function showLines(name) {
  const [, initials, own] = /^\s*(\p{Lu}{2,4})\s+(\S.*?)\s*$/u.exec(String(name ?? "")) ?? [];
  // A name written all in capitals has no initials to pick out.
  if (!initials || own === own.toUpperCase()) return nameLines(name);
  return [initials, own.toUpperCase()];
}

// Words ---------------------------------------------------------------------

// Lettering is drawn once and kept, then moved about as a picture. It is set in
// the company's own face. `look` is solid, line (an outline alone) or metal.
export function letterer(brand = brandOf()) {
  const kept = new Map();
  return (text, look = "solid", colour = cream) => {
    const key = [text, look, colour].join("|");
    if (kept.has(key)) return kept.get(key);
    const { stretch, lean } = brand;
    const rule = sheet(8, 8).getContext("2d");
    // Faces differ in how tall their capitals are, so go by those.
    const cap = 111;
    rule.font = brand.font(100);
    const px = (100 * cap) / (rule.measureText("H")?.actualBoundingBoxAscent || 72),
      font = brand.font(px);
    rule.font = font;
    const run = Math.ceil((rule.measureText(text)?.width || text.length * 99) * stretch + lean * cap);
    const pad = 26,
      top = pad + 18;
    const picture = sheet(run + 2 * pad, 150 + 2 * pad, (c) => {
      c.font = font;
      c.textBaseline = "alphabetic";
      const base = top + cap;
      c.lineJoin = "round";
      // Upright faces that the company slants are slanted here.
      c.transform(stretch, 0, -lean, 1, pad, base);
      if (look === "line") {
        c.strokeStyle = colour;
        c.lineWidth = 4;
        c.strokeText(text, 0, 0);
        return;
      }
      c.shadowColor = "rgba(2, 5, 14, 0.85)";
      c.shadowBlur = 14;
      c.shadowOffsetY = 6;
      c.strokeStyle = ink;
      c.lineWidth = 9;
      c.strokeText(text, 0, 0);
      c.shadowColor = "transparent";
      c.shadowBlur = c.shadowOffsetY = 0;
      if (look === "metal") {
        const g = c.createLinearGradient(0, -cap - 18, 0, 0);
        const rgb = rgbOf(colour);
        g.addColorStop(0, css(pale(rgb, 0.75)));
        g.addColorStop(0.46, css(pale(rgb, 0.18)));
        g.addColorStop(0.5, css(rgb, 0.62));
        g.addColorStop(0.72, css(pale(rgb, 0.3)));
        g.addColorStop(1, css(rgb, 0.8));
        c.fillStyle = g;
      } else c.fillStyle = colour;
      c.fillText(text, 0, 0);
    });
    // Capitals fill this part of the picture.
    const words = { picture, pad, run, cap, top };
    kept.set(key, words);
    return words;
  };
}

// Set words with their capitals `size` tall and their top at `y`. They are
// squeezed to `most` when longer, by no more than a third before they shrink.
export function set(c, words, x, y, size, { align = 0.5, most = Infinity, alpha = 1 } = {}) {
  let tall = size / words.cap,
    wide = tall;
  if (words.run * wide > most) {
    wide = most / words.run;
    if (wide < tall * 0.67) {
      const was = tall;
      tall = wide / 0.67;
      y += (was - tall) * words.cap * 0.5;
    }
  }
  const { picture, pad, run, top } = words;
  c.globalAlpha = clamp(alpha);
  c.drawImage(
    picture,
    x - (pad + run * align) * wide,
    y - top * tall,
    picture.width * wide,
    picture.height * tall,
  );
  c.globalAlpha = 1;
  return run * wide;
}

export function path(c, points) {
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
}

// Darken the foot of a picture, where the words go.
export function foot(c, w, h, from = 0.5, depth = 0.86) {
  const g = c.createLinearGradient(0, h * from, 0, h);
  g.addColorStop(0, "rgba(4, 8, 18, 0)");
  g.addColorStop(1, `rgba(4, 8, 18, ${depth})`);
  c.fillStyle = g;
  c.fillRect(0, h * from, w, h * (1 - from) + 1);
}

// One soft band of light passing over a picture that has settled.
export function sheen(c, w, h, s, length = 2.6) {
  const u = (s % length) / length,
    x = mix(-0.4, 1.4, u) * w;
  const g = c.createLinearGradient(x - h * 0.4, 0, x + h * 0.4, h * 0.25);
  g.addColorStop(0, "rgba(255, 255, 255, 0)");
  g.addColorStop(0.5, `rgba(255, 255, 255, ${0.13 * Math.sin(Math.PI * u)})`);
  g.addColorStop(1, "rgba(255, 255, 255, 0)");
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
}

// A plate behind a line of words, slanted if the lettering is.
export function plate(c, x, y, w, h, colour, slant = 0.32) {
  const lean = h * slant;
  c.fillStyle = colour;
  path(c, [
    [x + lean, y],
    [x + w + lean, y],
    [x + w - lean, y + h],
    [x - lean, y + h],
  ]);
  c.fill();
}

// Wipe one picture over another along a slanted edge.
export function over(c, w, h, shown, draw) {
  if (shown <= 0) return;
  c.save();
  if (shown < 1) {
    const lean = h * 0.3,
      x = mix(-lean, w + lean, shown);
    path(c, [
      [-lean - 1, 0],
      [x + lean, 0],
      [x - lean, h],
      [-lean - 1, h],
    ]);
    c.clip();
  }
  draw();
  c.restore();
}

// Rows of one word running opposite ways behind the wrestler, with a `logo`
// between one and the next if there is one.
export function runners(c, w, h, { words: say }, text, colour, s, rows, alpha = 0.55, logo = null) {
  const size = (h / rows) * 0.62;
  for (let r = 0; r < rows; r++) {
    const words = say(text, r % 2 ? "solid" : "line", colour);
    const long = (words.run * size) / words.cap,
      step = long + size * (logo ? 2.1 : 0.8);
    const run = (((r % 2 ? -1 : 1) * s * h * 0.42 + r * step * 0.4) % step) - step;
    for (let x = run; x < w + step; x += step) {
      set(c, words, x, (r + 0.19) * (h / rows), size, { align: 0, alpha });
      if (!logo) continue;
      c.globalAlpha = alpha;
      c.drawImage(logo, x + long + size * 0.45, (r + 0.5) * (h / rows) - size * 0.6, size * 1.2, size * 1.2);
      c.globalAlpha = 1;
    }
  }
}

// Pictures ------------------------------------------------------------------

// A cut-out of a wrestler is as tall as `height` with its middle at `x` and
// its foot at `y`.
export function figure(c, picture, x, y, height, { flip = false, alpha = 1 } = {}) {
  if (!picture || alpha <= 0) return;
  const width = (height * picture.width) / picture.height;
  c.globalAlpha = clamp(alpha);
  if (flip) {
    c.save();
    c.translate(x, 0);
    c.scale(-1, 1);
    c.drawImage(picture, -width / 2, y - height, width, height);
    c.restore();
  } else c.drawImage(picture, x - width / 2, y - height, width, height);
  c.globalAlpha = 1;
}

// Fill a box with a picture, cropped rather than stretched. The top of the
// frame is kept, where the head is.
export function cover(c, { img, x = 0, y = 0, width, height }, left, top, w, h, zoom = 1) {
  const scale = Math.max(w / width, h / height) * zoom;
  const sw = w / scale,
    sh = h / scale;
  c.drawImage(img, x + (width - sw) / 2, y + (height - sh) * 0.2, sw, sh, left, top, w, h);
}

// A cut-out in two tones of one colour, or as a dark shape. When the picture
// cannot be read back it is used as it is.
export function toned(picture, rgb, dark = false) {
  try {
    return sheet(picture.width, picture.height, (c, w, h) => {
      c.drawImage(picture, 0, 0);
      const view = c.getImageData(0, 0, w, h),
        { data } = view;
      const deep = rgb.map((v) => 255 * v * 0.13 + 5),
        light = pale(rgb, 0.3).map((v) => 255 * v);
      const grey = (i) => (0.3 * data[i] + 0.59 * data[i + 1] + 0.11 * data[i + 2]) / 255;
      // Set the exposure from the picture itself, so a face reads as clearly
      // whatever the skin: its middle tone always lands at the same place.
      const tones = [];
      for (let i = 0; i < data.length; i += 388) if (data[i + 3] > 200) tones.push(grey(i));
      tones.sort((a, b) => a - b);
      const at = (share) => tones[Math.floor(share * (tones.length - 1))] ?? 0.5;
      const low = at(0.04),
        middle = Math.max(at(0.6), low + 0.05);
      for (let i = 0; i < data.length; i += 4) {
        if (!data[i + 3]) continue;
        const u = dark ? 0.16 * grey(i) : clamp(0.56 * Math.max(0, (grey(i) - low) / (middle - low)) ** 1.2);
        for (let k = 0; k < 3; k++) data[i + k] = mix(deep[k], light[k], u);
      }
      c.putImageData(view, 0, 0);
    });
  } catch {
    return picture;
  }
}
