// Entrance graphics for the hired screens: each wrestler's picture, name and
// colours on the 16:9 video wall and on the portrait banners. The art is drawn
// once when a match loads. What the screens show at any moment comes from the
// match clock alone, so a seek lands on the same picture as playback.
import * as T from "../vendor/three/three.module.min.js";
import { entranceColour } from "./ringside-stagefx.mjs";

const ink = "#060b16",
  cream = "#fff4dc";
const css = (rgb, level = 1) => `rgb(${rgb.map((v) => Math.round(255 * Math.min(1, v * level))).join(", ")})`;
const clear = (rgb) => `rgba(${rgb.map((v) => Math.round(255 * v)).join(", ")}, 0)`;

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
  return { img, x: (cell % 10) * w, y: Math.floor(cell / 10) * h, width: w, height: h };
}

// Fill a box with the picture, cropped rather than stretched. Portraits keep
// the top of the frame, where the head is.
function cover(c, { img, x, y, width, height }, left, top, w, h) {
  const scale = Math.max(w / width, h / height);
  const sw = w / scale,
    sh = h / scale;
  c.drawImage(img, x + (width - sw) / 2, y + (height - sh) * 0.2, sw, sh, left, top, w, h);
}

function backdrop(c, w, h, rgb) {
  const base = c.createLinearGradient(0, 0, w, h);
  base.addColorStop(0, css(rgb, 0.2));
  base.addColorStop(0.55, css(rgb, 0.52));
  base.addColorStop(1, css(rgb, 0.14));
  c.fillStyle = ink;
  c.fillRect(0, 0, w, h);
  c.fillStyle = base;
  c.fillRect(0, 0, w, h);
  // Broad slanted bars, like the show's own board.
  for (let i = 0; i < 7; i++) {
    const x = (i - 1) * h * 0.36;
    c.beginPath();
    c.moveTo(x, h);
    c.lineTo(x + h * 0.52, 0);
    c.strokeStyle = i % 2 ? css(rgb, 0.8) : css(rgb, 0.3);
    c.lineWidth = i % 3 ? h * 0.022 : h * 0.075;
    c.stroke();
  }
}

// Fine LED rows, as on the show's board.
function rows(c, w, h) {
  c.fillStyle = "#02061438";
  for (let y = 0; y < h; y += 5) c.fillRect(0, y, w, 2);
}

function canvasOf(w, h, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d"), w, h);
  const map = new T.CanvasTexture(canvas);
  // The screen shader mixes and shows display colours as they are drawn.
  map.colorSpace = T.NoColorSpace;
  map.anisotropy = 4;
  return map;
}

// "Brick Hollow" is a small first line over a large second one. A single
// name, or one with no space, takes the large line alone.
export function nameLines(name) {
  const words = String(name ?? "")
    .trim()
    .split(/\s+/);
  if (words.length < 2) return ["", words[0].toUpperCase()];
  return [words.slice(0, -1).join(" ").toUpperCase(), words.at(-1).toUpperCase()];
}

// The main wall. One wrestler stands large on the right; a team shares the
// width with both names along the bottom.
export function wallArt(team, pictures, rgb) {
  return canvasOf(1280, 720, (c, w, h) => {
    backdrop(c, w, h, rgb);
    const solo = team.length === 1;
    const slot = solo ? w * 0.56 : w / team.length;
    team.forEach((member, i) => {
      const left = solo ? w - slot : slot * i;
      const picture = pictures[i];
      if (picture) {
        cover(c, picture, left, 0, slot, h);
        // Blend the picture's edges into the wrestler's colour.
        const side = c.createLinearGradient(left, 0, left + slot * 0.46, 0);
        side.addColorStop(0, css(rgb, 0.34));
        side.addColorStop(1, clear(rgb.map((v) => v * 0.34)));
        c.fillStyle = side;
        c.fillRect(left - 2, 0, slot * 0.46 + 2, h);
      }
    });
    const foot = c.createLinearGradient(0, h * 0.45, 0, h);
    foot.addColorStop(0, "rgba(4, 8, 18, 0)");
    foot.addColorStop(1, "rgba(4, 8, 18, 0.88)");
    c.fillStyle = foot;
    c.fillRect(0, h * 0.45, w, h * 0.55);

    c.textAlign = solo ? "left" : "center";
    c.textBaseline = "alphabetic";
    c.shadowColor = ink;
    c.shadowBlur = 18;
    c.shadowOffsetY = 6;
    if (solo) {
      const [first, last] = nameLines(team[0].name);
      c.fillStyle = cream;
      c.font = "italic 900 74px Inter, Arial, sans-serif";
      if (first) c.fillText(first, 62, h * 0.55, w * 0.62);
      c.font = "italic 900 176px Inter, Arial, sans-serif";
      c.fillText(last, 56, h * 0.78, w * 0.8);
      const style = String(team[0].look?.style ?? "").toUpperCase();
      c.font = "800 40px Inter, Arial, sans-serif";
      c.fillStyle = css(rgb.map((v) => 0.35 + 0.65 * v));
      if (style) c.fillText(style, 64, h * 0.875, w * 0.6);
    } else {
      team.forEach((member, i) => {
        c.fillStyle = cream;
        c.font = "italic 900 104px Inter, Arial, sans-serif";
        c.fillText(nameLines(member.name)[1], slot * (i + 0.5), h * 0.86, slot * 0.9);
      });
    }
    c.shadowBlur = 0;
    c.shadowOffsetY = 0;
    c.fillStyle = css(rgb.map((v) => 0.2 + 0.8 * v));
    c.fillRect(0, h - 22, w, 10);
    rows(c, w, h);
  });
}

// A portrait banner: the picture above the surname, on its own 9:16 art
// rather than a crop of the main wall.
export function bannerArt(team, pictures, rgb) {
  return canvasOf(288, 512, (c, w, h) => {
    backdrop(c, w, h, rgb);
    const share = (h * 0.7) / team.length;
    team.forEach((member, i) => {
      if (pictures[i]) cover(c, pictures[i], 12, 14 + share * i, w - 24, share - 4);
    });
    const foot = c.createLinearGradient(0, h * 0.5, 0, h * 0.76);
    foot.addColorStop(0, "rgba(4, 8, 18, 0)");
    foot.addColorStop(1, "rgba(4, 8, 18, 0.92)");
    c.fillStyle = foot;
    c.fillRect(0, h * 0.5, w, h * 0.5);
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = cream;
    const size = team.length > 1 ? 40 : 58;
    c.font = `italic 900 ${size}px Inter, Arial, sans-serif`;
    team.forEach((member, i) =>
      c.fillText(nameLines(member.name)[1], w / 2, h * 0.84 + (i - (team.length - 1) / 2) * 46, w * 0.88),
    );
    c.fillStyle = css(rgb.map((v) => 0.2 + 0.8 * v));
    c.fillRect(10, 8, w - 20, 8);
    c.fillRect(10, h - 16, w - 20, 8);
    rows(c, w, h);
  });
}

// One screen surface. It holds the show's own art, at `level` of full
// brightness, until `weight` brings in a wrestler's. Through an entrance that
// is a soft slanted wipe, and `sweep` moves one broad, faint band of light over
// the art, once. With `sweep` at nought, after the bell or without motion, the
// art simply fades. Marked in the feed's alpha like every self-lit surface, so
// the house lights spare it.
export function screenMaterial(idle, level = 1) {
  idle.colorSpace = T.NoColorSpace;
  const material = new T.ShaderMaterial({
    uniforms: {
      idle: { value: idle },
      art: { value: idle },
      weight: { value: 0 },
      sweep: { value: 0 },
      level: { value: level },
    },
    vertexShader: `varying vec2 at;void main(){
      at=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform sampler2D idle,art;uniform float weight,sweep,level;varying vec2 at;void main(){
      vec3 c=texture2D(idle,at).rgb*level;
      vec3 w=texture2D(art,at).rgb;
      float slant=at.x+.35*at.y,band=slant-sweep*1.9+.3;
      w+=w*.16*exp(-band*band*22.);
      float shown=sweep>0.?smoothstep(0.,.2,weight*1.55-slant):weight;
      gl_FragColor=vec4(mix(c,w,shown),.5);}`,
  });
  material.userData.selfLit = true;
  return material;
}

// The hired screens as a set. `load` draws both teams' art for a match and
// `animate` puts the right one up. Only one team is ever on screen: each
// entrance fades back to the show's art before the next begins.
export function videoFeed(show) {
  const screens = [];
  let art = [];
  const drop = () => {
    for (const side of art) for (const map of Object.values(side)) map.dispose();
    art = [];
  };
  return {
    add(material, shape) {
      screens.push({ material, shape });
      return material;
    },
    async load(match) {
      if (!screens.length) return;
      const pictures = await Promise.all(
        match.teams.map((team) => Promise.all(team.map((member) => portraitOf(member.uid)))),
      );
      const next = match.teams.map((team, i) => {
        const rgb = entranceColour(team, show.colour);
        const side = {};
        for (const { shape } of screens)
          side[shape] ??= (shape === "wall" ? wallArt : bannerArt)(team, pictures[i], rgb);
        return side;
      });
      // A newer match may have finished loading first; the caller decides
      // which one goes on air.
      return () => {
        drop();
        art = next;
      };
    },
    animate(cue) {
      const side = cue && art[cue.team];
      for (const { material, shape } of screens) {
        const { uniforms } = material;
        uniforms.weight.value = side ? cue.weight : 0;
        uniforms.sweep.value = side ? cue.sweep : 0;
        uniforms.art.value = side ? side[shape] : uniforms.idle.value;
      }
    },
  };
}
