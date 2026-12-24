// The building's screens. Each shape of screen has one canvas, painted from
// the show's graphics as the match clock moves on, and every screen of that
// shape shows it: the main screen, the hired wall and banners, a scoreboard,
// and the long ribbons on the bell table, the ringside and the stands.
import * as T from "../vendor/three/three.module.min.js";
import { skirt } from "./ringside-apron.mjs";
import { postScreen } from "./ringside-ledring.mjs";
import { designFor, entranceColour } from "./ringside-stagefx.mjs";
import { panel, printSponsor } from "./ring-art.mjs";
import { graphics } from "./show-graphics.mjs";
import { takenBy } from "./show-reel.mjs";
import { printLoop, printPostSponsor } from "./sponsor-prints.mjs";

// The picture on each shape, in pixels. A ribbon runs end to end.
export const shapes = {
  wall: [1024, 576],
  strip: [1024, 448],
  banner: [288, 512],
  ribbon: [2048, 128],
  // One side of the ring, and a ring post lying on its side.
  apron: [1216, 192],
  post: [1280, 128],
  // Everything on the stage that is built of screens, as one picture.
  stage: [1024, 576],
  // The show's own artwork for the wall behind the scenery. It stands still.
  home: [1024, 576],
};
// How fast a name runs along the side of the ring, in metres a second.
export const running = 0.42;
// Pictures move on this many times a second, whatever the display does.
export const rate = 30;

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
  return { img, x: (cell % 10) * w, y: Math.floor(cell / 10) * h, width: w, height: h, drawn: true };
}

// One screen surface, `size` metres across and up at `level` of full
// brightness. A `ribbon` is a row of instances, each with the metres of the
// row `along` before it. Close to, the picture breaks up into lamps `pitch`
// metres apart, and `cabinets` across and up show their joins. Marked in the
// feed's alpha like every self-lit surface, so the house lights spare it.
export function screenMaterial(
  map,
  { level = 1, size = [6, 3], pitch = 0.02, ribbon = false, cabinets = [1, 1], run } = {},
) {
  const material = new T.ShaderMaterial({
    uniforms: {
      map: { value: map },
      // Where along a running picture the screen starts, and how much of it that shows.
      run: run ?? { value: new T.Vector2(0, 1) },
      level: { value: level },
      size: { value: new T.Vector2(...size) },
      pitch: { value: pitch },
      cabinets: { value: new T.Vector2(...cabinets) },
    },
    defines: ribbon ? { RIBBON: 1 } : {},
    vertexShader: `uniform vec2 size,run;
      #ifdef RIBBON
        attribute float along;
      #endif
      varying vec2 at,metres;void main(){
      vec4 p=vec4(position,1.);vec2 face=size;
      #ifdef USE_INSTANCING
        p=instanceMatrix*p;face=vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));
      #endif
      at=uv;metres=uv*face;
      #ifdef RIBBON
        // Boards in a row carry one message along the whole of it.
        at.x=(along+uv.x*face.x)/(face.y*16.);
      #else
        at.x=run.x+uv.x*run.y;
      #endif
      gl_Position=projectionMatrix*modelViewMatrix*p;}`,
    fragmentShader: `uniform sampler2D map;uniform float level,pitch;uniform vec2 cabinets,size;varying vec2 at,metres;void main(){
      vec3 c=texture2D(map,at).rgb;
      vec2 cell=metres/pitch;
      float px=max(fwidth(cell.x),fwidth(cell.y));
      float lamp=1.12-1.1*dot(fract(cell)-.5,fract(cell)-.5);
      c*=mix(lamp,1.,smoothstep(.22,.6,px));
      if(cabinets.x*cabinets.y>1.){
        // The hairline between one cabinet and the next, gone from far away.
        vec2 q=at*cabinets, near=(.5-abs(fract(q)-.5))*size/cabinets;
        float wide=max(fwidth(q.x)*size.x/cabinets.x,fwidth(q.y)*size.y/cabinets.y);
        c*=1.-.3*(1.-smoothstep(.002,.002+wide,min(near.x,near.y)))*min(1.,.012/max(wide,1e-4));
      }
      gl_FragColor=vec4(c*level,.5);}`,
  });
  material.userData.selfLit = true;
  return material;
}

// The screens as a set. `load` prepares a match's graphics and `animate` puts
// the programme's picture up. A paused match paints nothing.
export function videoFeed(show, { motion = false } = {}) {
  const screens = {};
  let art = graphics(show, null, { motion });
  let last = "",
    drawn = null,
    beside = null;
  // `shape` is one of the shapes, or how many times longer than high a board is.
  function screen(shape) {
    if (shape > 0) shape = Math.round(4 * shape) / 4;
    if (screens[shape]) return screens[shape].map;
    const [length, height] = shapes[shape] ?? [Math.round(160 * shape), 160];
    // The sides of a larger ring are longer, and no higher.
    const width = shape === "apron" ? Math.round(length * skirt.longer) : length;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const map = new T.CanvasTexture(canvas);
    // The screen shader shows display colours as they are drawn.
    map.colorSpace = T.NoColorSpace;
    map.anisotropy = 4;
    if (shape === "ribbon" || shape === "post") map.wrapS = T.RepeatWrapping;
    screens[shape] = { map, canvas, c: canvas.getContext("2d") };
    if (shape === "home") drawn = null;
    last = "";
    return map;
  }
  // The picture on a side of the ring or a post that has one of its own: a sponsor's
  // name running along it or standing still, or the show's title held on one picture.
  // Those with the same picture share it. Drawn once: a running name moves by where on
  // its picture the screen starts, so a seek and playback agree.
  const sides = new Map();
  function side({ brand, face }, shape = "apron") {
    const runs = Boolean(brand) && face === "scroll" && motion,
      key = `${shape}/${brand?.id ?? ""}/${runs}`;
    if (sides.has(key)) return sides.get(key);
    const canvas = document.createElement("canvas"),
      c = canvas.getContext("2d"),
      [long, tall] = shape === "post" ? [10 * postScreen.wide, postScreen.wide] : [skirt.width, skirt.drop],
      high = brand && !runs ? (shape === "post" ? 208 : panel.height) : shapes[shape][1];
    if (runs) printLoop(canvas, high, brand);
    else {
      canvas.width = Math.round((high * long) / tall);
      canvas.height = high;
      if (!brand)
        graphics(show, null, { motion: false }).paint(c, canvas.width, high, { card: "title", s: 0 }, shape);
      else if (shape === "post") printPostSponsor(c, canvas.width, high, brand);
      else printSponsor(c, canvas.width, high, brand, false);
    }
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.NoColorSpace;
    map.anisotropy = 4;
    // A post is taller than one length of its picture, which then starts again.
    if (runs || shape === "post") map.wrapS = T.RepeatWrapping;
    const loop = (canvas.width / canvas.height) * tall;
    const one = {
      map,
      run: { value: new T.Vector2(0, runs ? long / loop : 1) },
      lap: runs ? loop / running : 0,
    };
    sides.set(key, one);
    return one;
  }
  return {
    screen,
    side,
    // Where the running names are at this moment of the show.
    move(t) {
      for (const { run, lap } of sides.values()) if (lap) run.value.x = (((t / lap) % 1) + 1) % 1;
    },
    get shapes() {
      return Object.keys(screens);
    },
    // Resolves to the function that puts the new match on air. A newer match
    // may have finished loading first; the caller decides which one goes up.
    async load(match, shoot) {
      const portraits = await Promise.all(
        match.teams.map((team) => Promise.all(team.map((member) => portraitOf(member.uid)))),
      );
      const photos = shoot ? await shoot() : [];
      const next = graphics(show, match, {
        photos,
        portraits,
        colours: match.teams.map((team) => entranceColour(team, show.colour)),
        design: designFor,
        motion,
      });
      return () => {
        art = next;
        last = "";
      };
    },
    // On a stage with a screen over the door its picture of a wrestler stands to
    // either side, with the top of the head `down` from the top of it.
    stand(down) {
      beside = down;
    },
    // Only whole steps of the clock are painted, so a seek and playback agree.
    animate(reel) {
      const step = (card) => card && { ...card, s: Math.floor(card.s * rate + 1e-6) / rate };
      const now = { under: step(reel.under), over: step(reel.over), weight: reel.weight };
      const key = JSON.stringify(now);
      if (key === last) return;
      last = key;
      for (const [shape, { map, canvas, c }] of Object.entries(screens)) {
        // The scenery shows itself until somebody takes it over, and only then
        // needs a picture.
        if (shape === "home") {
          if (drawn === art) continue;
          art.home(c, canvas.width, canvas.height);
          drawn = art;
        } else if (shape === "stage") {
          if (!takenBy(now)) continue;
          art.paint(c, canvas.width, canvas.height, { ...now.over, whole: true, beside });
        } else art.draw(c, canvas.width, canvas.height, now, shape);
        map.needsUpdate = true;
      }
    },
    dispose() {
      for (const { map } of [...Object.values(screens), ...sides.values()]) map.dispose();
    },
  };
}
