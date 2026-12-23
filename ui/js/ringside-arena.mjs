import * as T from "../vendor/three/three.module.min.js";
import { canvasDeck, deepest, followCanvas, footprints, landing } from "./ringside-canvas.mjs";
import { throwPhase } from "./ringside-throws.mjs";
import { slamPhase, slams } from "./ringside-slams.mjs";
import { wrestler, texture } from "./ringside-model.mjs";
import { rampHeight, walkPosition } from "./ringside-footwork.mjs";
import { positions, official, entrance, stance } from "./ringside-pose.mjs";
import { activePoses } from "./ringside-contact.mjs";
import { surface, venue } from "./ringside-venue.mjs";
import { contactShadows } from "./ringside-shadows.mjs";
import { broadcastFocus } from "./ringside-focus.mjs";
import { standsLight, sweat } from "./ringside-show.mjs";
import { keyShadows } from "./ringside-keylight.mjs";
import { ringsideLens } from "./ringside-lens.mjs";
import { isFlip } from "./ringside-flips.mjs";
import { ringKit } from "./ringside-ring.mjs";
import { afterBell, dejected, finaleShot, onTable } from "./ringside-finale.mjs";
import { beltArt, looseBelt, wearBelt } from "./ringside-belt.mjs";
import { walkoutWear, wearJacket } from "./ringside-jacket.mjs";
import { gaps, pull, ringside } from "./ringside-corner.mjs";
import { apronCloth, ringImpacts, skirt as hang } from "./ringside-apron.mjs";
import {
  entranceCamera,
  entranceShotFor,
  openingBell,
  openingEntrance,
  screenCue,
  stageCue,
  wideEntrance,
} from "./ringside-stagefx.mjs";

// Animate the ring strands along local Y. The ends stay anchored to
// their posts. The contact wave and release are analytic to support replay.
function tension(ropes, pads, action, m, t, sample, parted = []) {
  const b = sample?.beat;
  const corner = m.winner === 1 ? 1 : -1;
  const climbing = m.move === "aerial" && !window.RingsideMatch.decision(m);
  const load = climbing ? ease(t, 17.63, 18.39) * (1 - ease(t, 19.02, 19.2)) : 0;
  const brace = climbing ? ease(t, 16.83, 17.09) * (1 - ease(t, 19.14, 19.49)) : 0;
  const kickback = (dt) => (dt < 0 || dt > 0.95 ? 0 : Math.sin(26 * dt) * Math.exp(-4.9 * dt));
  // The strand on that side of the ring kicks as the opponent comes off it.
  const whipped = b?.form === "spinebuster";
  const off = whipped ? slamPhase(b, slams.spinebuster.rope) : 0.49;
  const ringOut = whipped || b?.key === "rebound" ? kickback((sample.u - off) * b.length) : 0;
  const far = whipped ? b.variant : 1;
  const bounce = m.move === "aerial" ? kickback(t - 19.14) : 0;
  // A mat impact transfers a short, damped vibration into the strands.
  const contact = b?.landing;
  const wave =
    contact != null
      ? kickback((sample.u - contact) * b.length)
      : window.RingsideMatch.decision(m)
        ? 0
        : kickback(t - 20.25) + (m.move === "aerial" ? kickback(t - 16.71) : 0);
  for (const [pad, rest, x] of pads) pad.position.y = rest - (x === corner ? load * 0.034 : 0);
  for (const { rope, u, v, y, base } of ropes) {
    let push = 0,
      spot = 0;
    const whip = (b?.offense ? 1 : -1) * u > 0.5 && far * v * (b?.offense ? -1 : 1) > 0.5;
    // Someone stepping through holds the top rope up and the middle one down.
    const open = parted.filter(({ side }) => v < 0 && (side ? 1 : -1) * u > 0);
    for (const point of action) {
      const contact = open.length ? 0 : ease(u * point.x + v * point.z, 2.03, 2.41);
      if (contact > push) {
        push = contact;
        spot = v * point.x - u * point.z;
      }
    }
    const strand = rope.geometry.attributes.position;
    // The corner carries the step vertically. Don't push a gripped
    // strand horizontally away from the climber's hands.
    const near = corner * u > 0;
    if (near) push *= 1 - brace;
    // Displace each section of the open cylinder as a unit.
    const row = rope.geometry.parameters.radialSegments + 1;
    for (let i = 0; i < strand.count; i += row) {
      const x = -base[i * 3 + 1],
        w = Math.max(0, 1 - Math.pow(x / 2.475, 2));
      const amp = push * (y > 0.5 ? 0.31 : 0.11) * Math.exp(-0.35 * (spot - x) ** 2);
      const stretch = near ? Math.exp(-2.6 * (x - corner * v * 3.245) ** 2) : 0;
      // Local axes of the rotated cylinder are vertical, tangent and radial.
      let sag = w * (-0.018 + 0.036 * wave) + stretch * ((y > 1 ? 0.065 * bounce : 0) - 0.036 * load);
      if (y > 0.5) for (const gap of open) sag += pull(y > 1, x * (u > 0 ? 1 : -1), gap);
      const deflection = w * (amp + (whip ? 0.137 * ringOut : 0));
      for (let j = i; j < i + row; j++) {
        strand.setX(j, base[j * 3] + sag);
        strand.setZ(j, base[j * 3 + 2] + deflection);
      }
    }
    strand.needsUpdate = true;
  }
}

function ring(scene, show) {
  const levels = [0.434, 0.858, 1.307];
  const kit = ringKit(show, levels);
  const { mat } = kit;
  const metal = new T.MeshPhongMaterial({ color: 0x425371, shininess: 46 });
  const base = new T.MeshPhongMaterial({ color: 0x0e1829, shininess: 31 });
  // Bake the weave into the printed canvas once. Keep the show artwork
  // and plain canvas available even if this optional texture fails.
  const cloth = texture("rough-linen")
    .then(({ image }) => {
      const c = mat.image.getContext("2d");
      c.save();
      c.globalCompositeOperation = "luminosity";
      c.globalAlpha = 0.41;
      c.drawImage(image, 0, 0, mat.image.width, mat.image.height);
      c.restore();
      mat.needsUpdate = true;
    })
    .catch(() => {});
  const fence = new T.Group();
  scene.add(fence);
  const mesh = surface(128, 128, (c) => {
    c.strokeStyle = "#ccdcec";
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(128, 128);
    c.moveTo(0, 128);
    c.lineTo(128, 0);
    c.stroke();
  });
  mesh.wrapS = mesh.wrapT = T.RepeatWrapping;
  mesh.repeat.set(39, 31);
  function add(g, m, x, y, z, a = 0, group = scene) {
    const obj = new T.Mesh(g, m);
    obj.rotation.y = a;
    obj.position.set(x, y, z);
    group.add(obj);
    return obj;
  }
  const box = (w, h, d, ...args) => add(new T.BoxGeometry(w, h, d), ...args);
  // The padded lip round the deck stays rigid; the sprung deck meets it at
  // the pinned edge and the skirt hangs from under it.
  const canvas = canvasDeck();
  add(...kit.lip, 0, 0, 0, Math.PI / 4);
  add(
    canvas.geometry,
    new T.MeshPhongMaterial({ map: mat, vertexColors: true, shininess: 12, specular: 0x171c21 }),
    0,
    0,
    0,
  );
  add(...kit.floor, 0, -1.02, 0);
  add(...kit.mats, 0, 0, 0);
  // Narrower than the skirt by its inward swing, so the cloth never enters it,
  // and low enough that the deepest dent in the canvas never reaches it.
  const top = -deepest - 0.04;
  box(hang.base * 2, top + 1.023, hang.base * 2, base, 0, (top - 1.023) / 2, 0, Math.PI / 4);
  const skirt = apronCloth(kit.apron, add);
  const walls = [],
    nearPost = [],
    ropes = [],
    corners = [];
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2,
      x = Math.sin(angle),
      z = Math.cos(angle),
      a = angle + Math.PI / 4,
      u = Math.sin(a),
      v = Math.cos(a);
    const post = add(...kit.post, x * 3.54, 0, z * 3.54, angle);
    if (i === 0) nearPost.push(post);
    const wire = new T.MeshBasicMaterial({
      map: mesh,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      side: T.DoubleSide,
    });
    add(new T.PlaneGeometry(5.32, 3.85), wire, u * 2.655, 1.92, v * 2.655, a, fence);
    box(5.34, 0.077, 0.081, metal, u * 2.66, 3.818, v * 2.66, a, fence);
    const column = metal.clone();
    column.transparent = true;
    add(new T.CylinderGeometry(0.052, 0.056, 4.24, 10), column, x * 3.743, 1.72, z * 3.743, 0, fence);
    walls.push([wire, u, v, column, x, z]);
    for (const y of levels) {
      const pad = add(...kit.pad, x * 3.314, y, z * 3.314, angle);
      corners.push([pad, y, x]);
      if (i === 0) nearPost.push(pad);
      const rope = add(
        new T.CylinderGeometry(0.016, 0.016, 4.95, 12, 32, true),
        y === levels[1] ? kit.white : kit.trim,
        u * 2.44,
        y,
        v * 2.44,
        a,
      );
      rope.geometry.attributes.position.setUsage(T.DynamicDrawUsage);
      // The low camera looks through the near ropes during kicks. Leave a
      // faint foreground strand so the point of contact is still readable.
      const solid = rope.material;
      const faded = v > 0 ? solid.clone() : null;
      if (faded) Object.assign(faded, { transparent: true, opacity: 0.09, depthWrite: false });
      ropes.push({ rope, solid, faded, u, v, y, base: rope.geometry.attributes.position.array.slice() });
      rope.rotation.order = "YXZ";
      rope.rotation.z = Math.PI / 2;
    }
    if (i % 2) add(...kit.stairs, x * 4.34, -1.02, -0.554, x > 0 ? Math.PI : 0);
  }
  // A long lens behind the near corner otherwise puts a post directly
  // over the impact. Take the whole post out of the shot instead of cutting
  // off ropes halfway across it with the camera's near plane. Even a faint
  // one shows, as the ghost of a turnbuckle lying on the pale canvas.
  return {
    fence,
    cloth,
    canvas,
    stretch: (...params) => tension(ropes, corners, ...params),
    skirt,
    sponsor: kit.sponsor,
    adapt(camera, ringside, clearCorner) {
      for (const mesh of nearPost) mesh.visible = !clearCorner;
      for (const { rope, solid, faded } of ropes) {
        if (faded) rope.material = ringside || clearCorner ? faded : solid;
      }
      if (!fence.visible) return;
      for (const [wall, x, z, column, u, v] of walls) {
        wall.opacity = camera.position.x * x + camera.position.z * z > 2.655 ? 0.074 : 0.52;
        column.opacity = camera.position.x * u + camera.position.z * v > 3.743 ? 0.27 : 1;
      }
    },
  };
}

// Shots are evaluated by time, so changing camera on pause never advances a move.
const ease = (t, a, b) => {
  const u = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
function direct(camera, m, t, action, c, M, style, screenTop) {
  const mid = (action[0].x + action[1].x) * 0.5;
  const gap = action[0].distanceTo(action[1]);
  const end = !M.decision(m),
    wide = end && t >= 17.2 && t < 20.55;
  const cover = end && t >= 20.55 && t < 23.22;
  const mode = c.dataset.angle || "broadcast";
  if ((mode === "broadcast" || mode === "impact") && end && m.move === "aerial" && t >= 17 && t < 18.82) {
    // Track the post from inside the ropes and cut wide before takeoff.
    const side = m.winner ? 1 : -1;
    const rise = ease(t, 17.2, 18.58);
    camera.near = 0.075;
    camera.updateProjectionMatrix();
    camera.position.set(side * (2.18 - 0.34 * rise), 1.71 + 0.64 * rise, 4.22);
    camera.lookAt(side * (2.54 + 0.53 * rise), 0.95 + 1.09 * rise, 0);
    return true;
  }
  let angle = 0.24 + 0.078 * Math.sin(0.73 * t),
    height = 2.395,
    aim = 1.03,
    distance = Math.max(4.02, 2.91 + 0.799 * gap);
  if (t < 4.34) {
    ({ distance, angle, height, aim } = openingBell(t, M.opening.hold));
  } else if (t > 15.29 && t < 16.48) {
    angle = -0.39 + 0.133 * Math.sin(t * 1.24);
    height = 1.365;
    aim = 1.324;
    distance = Math.max(2.09, 1.32 + gap * 0.69);
  } else if (wide && m.move === "aerial") {
    // Follow the jump from the opposite corner. Keep the apex below the
    // score bug, then push in as the arms open for the landing.
    const leap = ease(t, 18.71, 19.49);
    const dive = ease(t, 19.61, 20.48);
    angle = (m.winner ? -1 : 1) * (0.264 - 0.164 * dive);
    height = 2.43 - 0.73 * dive;
    distance = 6.76 + 0.49 * leap - 2.35 * dive;
    aim = 1.49 + 0.28 * leap - 1.07 * dive;
  } else if (wide) {
    angle = 0.33;
    distance = m.move === "kick" ? 4.12 : m.move === "power" ? 5.24 : 6.91;
    height = 2.03;
    aim = m.move === "kick" ? 1.041 : 1.464;
  } else if (cover && M.pin(m)) {
    // See the inside forearm and both shoulders through the count.
    const hook = style === "hook";
    const pan = 0.125 * ease(t, 20.56, 22.81);
    angle = (m.winner ? 1 : -1) * (hook ? 1.09 - pan : -0.823 + pan);
    distance = hook ? 2.52 : 2.7;
    height = hook ? 1.84 : 2.26;
    aim = 0.402;
  } else if (cover) {
    angle = (m.winner ? 1 : -1) * 0.278;
    distance = 2.69;
    height = 1.34;
    aim = 0.507;
  } else if (t >= 23.22) {
    const rise = ease(t, 23.22, 24.61);
    aim = 0.66 + 0.633 * rise;
    distance = 4.38 - 0.195 * rise;
    height = 1.81;
    angle = (m.winner ? 1 : -1) * (0.238 + 0.107 * rise);
  }
  let centre = mid;
  if (mode === "arena") {
    distance = 15.56;
    angle = 0.25;
    height = 6.47;
    // A taller video wall lifts the shot just enough to keep its top in frame.
    const over = Math.atan2(screenTop + 0.1 - height, 31.98) - Math.PI / 10;
    aim = Math.max(2.37, height + distance * Math.tan(over));
    centre = 0;
  }
  if (mode === "hard") {
    distance = 7.56;
    angle = 0.37;
    height = 3.43;
    aim = 1.08;
    centre = 0;
  }
  if (mode === "mat") {
    distance = Math.max(3.05, 2.35 + gap * 0.82) + (wide ? 1.38 : 0);
    angle = -0.27;
    aim = cover ? 0.46 : wide ? 1.35 : 1.05;
    height = 1.435;
  }
  if (mode === "overhead") {
    distance = 1.5;
    angle = 0.7;
    aim = 0.39;
    centre = 0;
    height = 11.79;
  }
  if (mode === "orbit") {
    const range = Number(c.dataset.radius || 6),
      elevation = Number(c.dataset.tilt || 0.41);
    angle = Number(c.dataset.orbit || 0.5);
    distance = range * Math.cos(elevation);
    height = 0.85 + range * Math.sin(elevation);
    aim = 0.85;
    centre = 0;
  }
  const nearPlane = Math.max(0.075, distance - 10.25);
  if (camera.near !== nearPlane) {
    camera.near = nearPlane;
    camera.updateProjectionMatrix();
  }
  camera.position.set(centre + Math.sin(angle) * distance, height, Math.cos(angle) * distance);
  camera.lookAt(centre, aim, 0);
  return (mode === "broadcast" || mode === "impact") && wide && m.move === "aerial";
}
// The historical report stores the official's billing, independent of today's staff.
export function refereeCast(name) {
  const crew = new Map([
    ["Sandra Steel", ["r_sandra_steel", "female", "Crop", "#985839", "Athletic"]],
    ["Eddie Quickcount", ["r_eddie_quick", "male", "Crest", "#cb805e", "Lean"]],
    ["Marta Grit", ["r_marta_grit", "female", "Crest", "#b37553", "Heavy"]],
    ["Pete Squint", ["r_pete_squint", "male", "Crop", "#e59f81", "Athletic"]],
    ["Lena Clearfall", ["r_lena_clear", "female", "Long", "#e1a882", "Lean"]],
    ["Barry Bump", ["r_barry_bump", "male", "Shaved", "#884528", "Heavy"]],
  ]);
  const [uid, frame, hair, skin, build] = crew.get(name) || ["official", "male", "Crop", "#b17255", "Lean"];
  return { uid, look: { official: true, gear: "#eeeeee", frame, skin, hair, build } };
}
export function arena(show) {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    powerPreference: "high-performance",
  });
  if (!context) throw Error("WebGL2 unavailable");
  const renderer = new T.WebGLRenderer({ canvas, context, alpha: false });
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(36, 16 / 9, 0.075, 66);
  scene.add(new T.HemisphereLight(0xfffaff, 0x7899c3, 1.475));
  const key = new T.DirectionalLight(0xfff5e8, 2.08);
  key.position.set(-1, 5, 2);
  scene.add(key);
  const set = ring(scene, show),
    house = venue(scene, show),
    ref = refereeCast(show.refereeName);
  const shadows = contactShadows(scene);
  const film = broadcastFocus(renderer, scene, house.look.house);
  const shade = keyShadows(renderer, scene);
  const axis = new T.Vector3();
  const subject = new T.Vector3();
  const spot = new T.Vector4();
  let cast = [],
    worn = [],
    belts = [],
    coats = [],
    ready = null,
    generation = 0,
    pressure = null,
    tracks,
    impacts,
    finishes;
  const M = window.RingsideMatch;
  const allowShake = window.RingmasterMotion?.enabled() ?? false;
  async function prepare(m) {
    const id = ++generation;
    const [next, screens, plate] = await Promise.all([
      Promise.all([...m.teams.flat(), ref].map(wrestler)),
      house.load(m),
      m.belt ? beltArt(m.belt.level) : null,
      set.cloth,
    ]);
    if (id !== generation) return false;
    screens?.();
    for (const belt of belts) {
      scene.remove(belt.body);
      belt.dispose();
    }
    for (const coat of coats) coat.jacket?.dispose();
    for (const actor of cast) {
      scene.remove(actor.body);
      actor.dispose();
    }
    cast = next;
    for (const { body } of cast) scene.add(body);
    // Everybody walks in with something of their own over their ring gear.
    coats = m.teams.flat().map((member, i) => {
      const side = +(i >= m.teams[0].length);
      const belted = Boolean(m.belt?.champions.includes(side));
      return { actor: cast[i], jacket: wearJacket(cast[i], walkoutWear(member), belted) };
    });
    // A champion walks in with the title on. It lies on the timekeeper's
    // table during the match, and a tag team has two.
    const size = (cast.length - 1) / 2;
    belts = plate
      ? Array.from({ length: m.tags ? 2 : 1 }, () => looseBelt(m.belt.level, plate, cast[0]))
      : [];
    for (const { body } of belts) scene.add(body);
    worn = plate
      ? m.belt.champions
          .flatMap((side) => cast.slice(side * size, (side + 1) * size))
          .map((actor) => wearBelt(actor, m.belt.level, plate))
          .filter(Boolean)
      : [];
    set.fence.visible = m.cage;
    tracks = [0, 1].map((side) => M.timeline(m, side));
    pressure = null;
    impacts = M.impacts(m);
    finishes = impacts.filter((at) => at === 16.71 || at === 20.25);
    ready = m;
    return true;
  }
  function draw(c, m, t, sample) {
    if (m !== ready || context.isContextLost()) return false;
    // The celebration runs on from the last moment of the finish.
    sample = afterBell(sample, M);
    const party = sample?.finale;
    if (party) t = sample.t;
    const screen = c.canvas;
    const width = screen.dataset.quality === "half" ? 640 : 1280;
    if (canvas.width !== width) renderer.setSize(width, (width * 9) / 16, false);
    screen.dataset.crowd = house.count;
    screen.dataset.venueTier = house.tier;
    screen.dataset.productionModules = house.productionModules.join(",");
    screen.dataset.rows = house.rows;
    screen.dataset.ringSponsor = set.sponsor;
    screen.dataset.referee = ref.uid;
    const action = [];
    const beat = sample?.beat,
      walk = beat?.walk != null;
    const practice = sample?.practice;
    const clock = sample?.time ?? t;
    screen.dataset.action = practice
      ? "practice"
      : walk
        ? "entrance"
        : party
          ? "celebration"
          : beat?.key || "match";
    set.fence.visible = m.cage && !walk && !practice;
    const active = m.tags && t >= M.tagAt ? 1 : 0;
    // Solve the two active wrestlers together before skinning either rig.
    // Partners on the apron, entrances and the official keep separate tracks.
    const partnerCount = (cast.length - 1) / 2;
    const rigs = [cast[active].rig, cast[active + partnerCount].rig];
    const frame = sample || { t };
    const crew = {
      official: cast.at(-1).rig,
      partner: m.tags && cast[m.winner * partnerCount + 1 - active]?.rig,
    };
    const pair = walk || practice ? null : activePoses(m, tracks, rigs, frame, M, active, crew);
    const finale = pair?.finale;
    // Whoever waits on the apron follows the match, on its own clock.
    const corner = pair && ringside(pair, clock, sample?.since);
    const hit = practice ? null : landing(m, frame, M);
    // Cache the solved contact, never a previous playback frame. Successive
    // beats can use the same throw at different ends of the ring.
    if (hit) {
      const scripted = !!frame.scriptedLandings;
      if (
        !pressure ||
        pressure.beat !== beat ||
        pressure.kind !== hit.kind ||
        pressure.scripted !== scripted
      ) {
        const atContact = activePoses(m, tracks, rigs, hit.frame, M, active);
        pressure = { beat, kind: hit.kind, scripted, loads: footprints(hit, atContact, rigs) };
      }
      set.canvas.update(hit, pressure.loads);
    } else set.canvas.update(null);
    shadows.begin(walk, hit ? set.canvas.height : null);
    cast.forEach((actor, i) => {
      const ref = i === cast.length - 1,
        side = ref ? 0 : +(i >= partnerCount),
        member = i % partnerCount;
      actor.body.visible = practice ? i === practice.actor : !walk || (!ref && side === beat.walk);
      if (!actor.body.visible) return;
      const p = practice
        ? practice.runner.pose(stance(), actor.body.scale)
        : walk
          ? entrance(sample, m.tags ? (member ? -0.578 : 0.578) : 0, actor.body.scale)
          : ref
            ? (finale?.official ?? official(m, t, M, sample, actor.body.scale, pair))
            : member === active
              ? pair[side]
              : (side === m.winner && finale?.partner) ||
                positions(m, side, tracks[side], t, M, member, actor.body.scale, corner);
      if (finale && !ref && member !== active && side !== m.winner) dejected(p, party.s);
      if (hit) followCanvas(p, actor.body.scale, side, set.canvas.height, actor.rig.joints);
      actor.update(p, walk || practice ? 0 : side, clock, !practice && !walk && !ref && member === active);
      const { position } = actor.body;
      if (practice || (!ref && member === active)) action.push(position);
      shadows.add(actor);
    });
    shadows.end();
    // Nobody wrestles with the title on. It waits on the table until the
    // official comes for it, except while the champion wears it to the ring.
    for (const belt of worn) belt.visible = walk;
    // Jackets and robes come off before the bell.
    let dressed = "";
    for (const { actor, jacket } of coats) {
      if (!jacket) continue;
      const on = walk && actor.body.visible;
      jacket.show(on);
      if (!on) continue;
      const s = sample.u * beat.length - beat.gait.start;
      const stride = (walkPosition(s + 0.05) - walkPosition(s - 0.05)) / 0.1;
      jacket.update(clock, stride, allowShake ? 1 : 0);
      dressed = jacket.wear.cut;
    }
    screen.dataset.wear = dressed;
    belts.forEach(({ body, place }, i) => {
      body.visible = !practice && !(walk && m.belt.champions.length);
      if (body.visible) place(finale?.belts[i] ?? onTable(i, belts.length));
    });
    const carried = worn.some((belt) => belt.visible && belt.parent.visible);
    const loose = belts.some(({ body }) => body.visible);
    const lifted = finale?.belts.some((belt) => !belt.flat);
    screen.dataset.belt = carried ? "worn" : loose ? (lifted ? "held" : "table") : "";
    // Resolve gear only once both wrestlers have their final skinning matrices.
    if (pair) {
      const left = cast[active],
        right = cast[active + partnerCount];
      left.drape(pair[0], clock, right);
      right.drape(pair[1], clock, left);
    }
    let jolt = 0;
    function react(dt, slam) {
      if (dt < 0 || dt > 0.48) return;
      jolt += (slam ? 0.066 : 0.021) * Math.sin(42 * dt) * Math.exp(-12 * dt);
    }
    if (beat?.key) {
      if (beat.landing != null) react((sample.u - beat.landing) * beat.length, true);
      for (const [at, , , miss] of beat.hits) if (!miss) react((sample.u - at) * beat.length, false);
    } else if (!walk) {
      for (const at of impacts) react(t - at, at === 20.25 || at === 16.71);
    }
    const heat = Math.max(
      0.025,
      (beat?.ai?.heat ?? 0) * 0.58,
      beat?.attempt ? ease(sample.u, 0.25, beat.attempt.escape) * (1 - ease(sample.u, 0.69, 0.98)) : 0,
      ...impacts.map((at) => ease(t, at - 0.11, at + 0.25) * (1 - ease(t, at + 0.27, at + 1.36)) * 0.69),
      ease(t, 17.4, 20.27) * (1 - ease(t, 24.6, 26)),
    );
    // Gentle entrance and winner colour washes, pyro and haze.
    const cue = stageCue(m, sample, t, {
      motion: allowShake,
      colour: show.colour,
    });
    if (cue.aim) {
      const { x, z } = action[0] ?? { x: 0, z: 0 };
      Object.assign(cue.aim, { x, z, y: rampHeight(z) + 1 });
    }
    const screens = screenCue(m, sample, t, allowShake);
    house.animate(clock, walk ? 0.83 : practice ? 0.04 : heat, sample, cue, screens);
    const parted = pair ? gaps(m, sample?.since ?? t - M.tagAt, finale?.entry) : [];
    set.stretch(action, m, t, sample, parted);
    // The skirt swings after each landing. Its slow flutter in the hall's
    // air is ambient motion, so it follows the reduced-motion setting.
    set.skirt.update(clock, ringImpacts(m, t, sample, action, practice ? [] : finishes), allowShake ? 1 : 0);
    let clearCorner = false;
    const mode = sample?.replay ? "impact" : screen.dataset.angle || "broadcast";
    const directed = mode === "broadcast" || mode === "impact";
    screen.dataset.shot = practice ? "practice" : walk ? "entrance" : mode;
    if (practice) {
      const { x, z } = action[0];
      camera.near = 0.075;
      camera.updateProjectionMatrix();
      camera.position.set(x * 0.76, 1.57, z + 3.91);
      camera.lookAt(x, 0.94, z);
      clearCorner = true;
    } else if (walk) {
      // Track the runway, not each bounce of the hips.
      const wide = screen.dataset.angle === "arena";
      const z = action[0].z,
        ground = rampHeight(z);
      camera.near = 0.075;
      camera.updateProjectionMatrix();
      const at = sample.u * beat.length;
      const shot = entranceShotFor(m.teams[beat.walk][0]);
      const { from, aim } = wide
        ? wideEntrance(z, ground)
        : openingEntrance(at, beat.walk, allowShake, house.screenTop) ||
          entranceCamera(at, beat.walk, z, ground, { shot, pair: m.tags, motion: allowShake });
      camera.position.set(...from);
      camera.lookAt(...aim);
    } else {
      const close =
        directed &&
        ringsideLens(camera, [cast[active], cast[active + partnerCount]], m, frame, M, mode === "impact");
      if (close) {
        // A previous shot may have clipped ropes or the nearest seats.
        if (camera.near !== 0.075) {
          camera.near = 0.075;
          camera.updateProjectionMatrix();
        }
        clearCorner = true;
        screen.dataset.shot = close.shot;
      } else {
        clearCorner = direct(camera, m, t, action, screen, M, sample.coverStyle, house.screenTop);
      }
      if (finale && directed) {
        const at = (i) => cast[i].body.position;
        const view = finaleShot(finale.plan, party.s, {
          winner: at(m.winner * partnerCount + active),
          partner: m.tags ? at(m.winner * partnerCount + 1 - active) : null,
          official: at(cast.length - 1),
        });
        camera.near = 0.075;
        camera.updateProjectionMatrix();
        const from = camera.position.clone(),
          aim = camera.getWorldDirection(axis).multiplyScalar(4.2).add(from);
        camera.position.set(...view.from).lerp(from, 1 - view.blend);
        camera.lookAt(aim.lerp(subject.set(...view.aim), view.blend));
        clearCorner = true;
        screen.dataset.shot = view.name;
      }
      if (!close && beat?.key && directed) {
        const high = ["suplex", "powerbomb", "chokeslam"].includes(beat.key);
        const x = (action[0].x + action[1].x) * 0.5;
        const s = beat.offense ? -1 : 1;
        if (high) {
          const suplex = beat.key === "suplex";
          const r = throwPhase(beat.key, sample.u, beat.length, beat.form);
          const dt = (sample.u - beat.landing) * beat.length;
          // Hold the wide composition through release. Let the wrestlers
          // fall through the frame before following them onto the mat.
          const lift = ease(r, 0.274, 0.426) * (1 - ease(dt, -0.22, 0.39));
          const fall = ease(dt, -0.235, 0.324) * (1 - ease(r, 0.688, 0.919));
          const range = 4.15 + lift * (suplex ? 1.82 : 1.17) + (suplex ? 0.55 * fall : 0);
          const pan = s * (0.245 - 0.45 * ease(sample.u, 0.162, 0.859));
          camera.position.set(
            x + range * Math.sin(pan),
            2.59 + 0.706 * lift + 0.199 * fall,
            range * Math.cos(pan),
          );
          camera.lookAt(x, 1.015 + lift * (suplex ? 0.473 : 0.194) - fall * (suplex ? 0.549 : 0.325), 0);
        } else if (beat.key === "dropkick") {
          // Broadside for the double boot. Keep both backs in frame as
          // they fall apart, then move closer as they get to their knees.
          const dt = (sample.u - beat.landing) * beat.length;
          const wide = ease(dt, -1.15, 0.04) * (1 - ease(dt, 1.24, 2.68));
          const down = ease(dt, -0.28, 0.24) * (1 - ease(dt, 1.12, 2.54));
          const range = 4.08 + 0.88 * wide;
          clearCorner = true;
          camera.position.set(x - s * (1.46 - 0.69 * wide), 2.31 - 0.44 * down, range);
          camera.lookAt(x, 1.02 - 0.49 * down, 0);
        } else if (beat.attempt) {
          const z = (action[0].z + action[1].z) * 0.5;
          const flip = isFlip(beat);
          const low = flip
            ? ease(sample.u, 0.29, 0.43) * (1 - ease(sample.u, 0.66, 0.84))
            : beat.key === "cover"
              ? ease(sample.u, 0.12, 0.335) * (1 - ease(sample.u, 0.71, 0.907))
              : 0;
          const dolly = 0.26 * Math.sin(Math.PI * sample.u);
          if (beat.key === "cover") {
            // Keep the near strand behind the broadcast lens during the count.
            camera.near = 1.52;
            camera.updateProjectionMatrix();
          }
          if (flip) {
            // The opponent ends up folded over the attacker's lap. Swing round
            // to the head end, past the raised boots, for a clear view of both
            // faces and of the count. The near ropes would cross this shot.
            clearCorner = true;
            camera.position.set(x + s * (0.79 + 0.99 * low), 2.127 + 0.02 * low, z + 4.13 - 1.2 * low);
            camera.lookAt(x + s * 0.44 * low, 1.008 - 0.68 * low, z);
          } else {
            camera.position.set(
              x + s * (0.79 - 2.37 * low),
              2.127 - 0.21 * low,
              z + 4.13 - 2.098 * low - dolly * (1 - low),
            );
            camera.lookAt(x, 1.008 - 0.582 * low, z);
          }
        } else {
          const wide = beat.key === "rebound";
          const follow = wide ? ease(sample.u, 0.403, 0.657) * (1 - ease(sample.u, 0.813, 0.989)) : 0;
          const dist = wide ? 7.46 - 3.02 * follow : 4.38;
          const angle = wide
            ? s * (0.42 - 0.81 * follow)
            : beat.variant * 0.17 + 0.139 * Math.sin(clock * 0.87);
          camera.position.set(
            x + Math.sin(angle) * dist,
            wide ? 3.576 - 1.308 * follow : 2.162,
            Math.cos(angle) * dist,
          );
          camera.lookAt(x, 1.02 - 0.115 * follow, 0);
        }
      }
      // Get below the top rope for a clear view of where the back lands.
      // Keep the camera still during the first bounce so the dip is visible.
      if (screen.dataset.angle === "mat" && beat?.landing != null) {
        const dt = (sample.u - beat.landing) * beat.length;
        // A pin stays down for the count. Stay down with it until they rise.
        const rise = beat.attempt ? ease(sample.u, 0.68, 0.86) : ease(dt, 0.64, 1.64);
        const follow = ease(dt, -0.245, 0.16) * (1 - rise);
        const arch = beat.key === "suplex";
        const lift = ["suplex", "powerbomb", "chokeslam"].includes(beat.key)
          ? ease(sample.u, 0.18, 0.37) * (1 - ease(dt, -0.32, 0.14))
          : 0;
        const range =
          (beat.key === "dropkick" ? 4.15 + 0.36 * follow : 3.75) +
          (arch ? 2.19 : 1.28) * lift -
          (arch ? -0.16 : 0.31) * follow;
        const centre = (action[0].x + action[1].x) * 0.5;
        const aim = 1.01 + lift * (arch ? 0.48 : 0.22) - follow * (arch ? 0.61 : 0.477);
        camera.near = Math.max(1.07, range - 2.09);
        camera.updateProjectionMatrix();
        camera.position.set(centre + (beat.offense ? -1 : 1) * 0.58, 1.31 - follow * 0.44, range);
        camera.lookAt(centre, aim, 0);
      }
      if (allowShake && mode === "broadcast") {
        camera.position.y -= jolt;
      }
    }
    set.adapt(camera, !walk && !practice && screen.dataset.angle === "mat", clearCorner);
    let detailed = 0;
    for (const actor of cast) {
      const close =
        width === 1280 && actor.body.visible && camera.position.distanceToSquared(actor.body.position) < 32;
      actor.setDetail(close);
      if (close) detailed++;
    }
    screen.dataset.detailed = detailed;
    // Focus on the centre of the active pair in camera space. Only
    // distant geometry behind both performers falls out of focus.
    camera.getWorldDirection(axis);
    subject.copy(action[0]);
    if (action[1]) subject.lerp(action[1], 0.5);
    // Show lighting, sweat and the key's cast shadows, around the action.
    const lights = width === 1280;
    // A belt on the table is outside the lamp's view, but still has to change
    // to its shadow material with everyone else.
    const shadow = lights ? shade([...cast, ...belts], subject) : null;
    cast.forEach((actor, i) => {
      const official = i === cast.length - 1,
        side = official ? 0 : +(i >= partnerCount);
      const tired = (m.teams[side]?.[i % partnerCount]?.fatigue ?? 20) / 100;
      // The official works the match too, but never as hard.
      actor.light(+lights, sweat(sample, m.minutes, tired) * (official ? 0.3 : 1), shadow);
      // The stage behind them lights their edges, less as they leave it.
      const { z } = actor.body.position;
      actor.tint(cue.colour, walk && !official ? cue.wash : 0, 1 - 0.7 * ease(z, -15.5, -7));
    });
    const focus = subject.sub(camera.position).dot(axis);
    // A follow spot stays on whoever is on the ramp.
    if (walk) spot.set(action[0].x, action[0].z, 2.6, cue.wash);
    house.dimmed(lights);
    // The stands take the entrance and the winner's colour with the stage.
    const stands = standsLight(house.look.beam, cue, allowShake ? clock : 0);
    film(camera, focus, width, directed ? (mode === "impact" ? 1.17 : 1) : 0, walk ? spot : null, stands);
    c.drawImage(canvas, 0, 0, 1280, 720);
    return true;
  }
  return { prepare, draw };
}
