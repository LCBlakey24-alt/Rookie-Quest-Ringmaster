import * as T from "../vendor/three/three.module.min.js";
import { canvasDeck, deepest, followCanvas, footprints, landing } from "./ringside-canvas.mjs";
import { slamPhase, slams } from "./ringside-slams.mjs";
import { wrestler, texture } from "./ringside-model.mjs";
import { highWalk, ramp, rampHeight, useRamp, walkPosition } from "./ringside-footwork.mjs";
import { positions, official, entrance, stance } from "./ringside-pose.mjs";
import { activePoses } from "./ringside-contact.mjs";
import { roomFor, surface, venue } from "./ringside-venue.mjs";
import { productionModuleIds } from "./arena-kit.mjs";
import { partBrands } from "./ring-parts.mjs";
import { contactShadows } from "./ringside-shadows.mjs";
import { broadcastFocus } from "./ringside-focus.mjs";
import { standsLight, sweat } from "./ringside-show.mjs";
import { keyShadows } from "./ringside-keylight.mjs";
import { floorLens, ringsideLens } from "./ringside-lens.mjs";
import { broadcastShot } from "./ringside-broadcast.mjs";
import { dressPosts, sideScreens } from "./ringside-ledring.mjs";
import { breakage } from "./ringside-cracks.mjs";
import { loadBrand } from "./show-brands.mjs";
import { boardedSides, cageWalls, gateSteps } from "./ringside-platform.mjs";
import { flight, ringKit, stairSpots } from "./ringside-ring.mjs";
import { useFloorPlan } from "./hall-plan.mjs";
import {
  apronEdge,
  cage as cageRing,
  frameOf,
  pads,
  post,
  ring as plan,
  ringSize,
  ropeLine,
  useRing,
} from "./ring-plan.mjs";
import { afterBell, dejected, finaleShot, onTable } from "./ringside-finale.mjs";
import { beltArt, looseBelt, wearBelt } from "./ringside-belt.mjs";
import { walkoutWear, wearJacket } from "./ringside-jacket.mjs";
import { gaps, pull, ringside } from "./ringside-corner.mjs";
import { farther } from "./ringside-reach.mjs";
import { ground, isOutside, outsideFocus, outsideRopes, outsideShot } from "./ringside-outside.mjs";
import { apronCloth, ringImpacts, skirt as hang } from "./ringside-apron.mjs";
import {
  entranceCamera,
  entranceShotFor,
  hallLens,
  longWalk,
  openingBell,
  openingEntrance,
  stageCue,
  wholeHall,
  wideMatch,
  wideEntrance,
  finishTiming,
} from "./ringside-stagefx.mjs";
import { fireworks, openingView } from "./ringside-fireworks.mjs";
import { photograph } from "./ringside-photos.mjs";
import { rgbOf } from "./show-graphics.mjs";
import { programme } from "./show-reel.mjs";
import { chargeCorner, chargeTimes, isCharge } from "./ringside-charge.mjs";
import { downTime } from "./ringside-down.mjs";
import { chaseRopes, isChase } from "./ringside-chase.mjs";
import { clearView } from "./ringside-clearview.mjs";

// Animate the ring strands along local Y. The ends stay anchored to
// their posts. The contact wave and release are analytic to support replay.
function tension(ropes, pads, action, m, t, sample, parted = []) {
  const b = sample?.beat;
  const corner = m.winner === 1 ? 1 : -1,
    { grow } = plan;
  const climbing = m.move === "aerial" && !window.RingsideMatch.decision(m);
  const load = climbing ? ease(t, 17.63, 18.39) * (1 - ease(t, 19.02, 19.2)) : 0;
  const brace = climbing ? ease(t, 16.83, 17.09) * (1 - ease(t, 19.14, 19.49)) : 0;
  const kickback = (dt) => (dt < 0 || dt > 0.95 ? 0 : Math.sin(26 * dt) * Math.exp(-4.9 * dt));
  // The strand on that side of the ring kicks as the opponent comes off it.
  const whipped = b?.form === "spinebuster";
  const off = whipped ? slamPhase(b, slams.spinebuster.rope) : 0.49;
  const bounces = isChase(b) ? chaseRopes(b) : [];
  // Somebody thrown into the corner shakes every strand that is tied to it.
  const jolt = isCharge(b) ? chargeCorner(b) : null;
  const ringOut =
    whipped || (b?.key === "rebound" && !bounces.length && !jolt) ? kickback((sample.u - off) * b.length) : 0;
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
  const out = outsideRopes(b, sample?.u);
  for (const [pad, rest, x] of pads) pad.position.y = rest - (x === corner ? load * 0.034 : 0);
  for (const { rope, u, v, y, base } of ropes) {
    let push = 0,
      spot = 0;
    const shaken =
      jolt && jolt.x * u > 0 ? jolt.at.reduce((sum, at) => sum + kickback((sample.u - at) * b.length), 0) : 0;
    const whip = (b?.offense ? 1 : -1) * u > 0.5 && far * v * (b?.offense ? -1 : 1) > 0.5;
    const sprung = bounces.reduce(
      (sum, { at, x, z }) =>
        sum + (x * u > 0.5 && z * v > 0.5 ? kickback((sample.u - at) * b.length - 0.12) : 0),
      0,
    );
    // Someone stepping through holds the top rope up and the middle one down.
    // A fight that goes out over the near ropes works them on its own clock.
    const exit = v > 0 && out && out.side * u > 0 ? out : null;
    const open = exit?.gap ? [exit.gap] : parted.filter(({ side }) => v < 0 && (side ? 1 : -1) * u > 0);
    if (exit) {
      push = exit.push;
      spot = exit.along;
    }
    for (const point of action) {
      const contact = open.length || exit ? 0 : ease(u * point.x + v * point.z - grow, 2.03, 2.41);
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
        w = Math.max(0, 1 - Math.pow(x / (2.475 + grow), 2));
      const amp = push * (y > 0.5 ? 0.31 : 0.11) * Math.exp(-0.35 * (spot - x) ** 2);
      const stretch = near ? Math.exp(-2.6 * (x - corner * v * (3.245 + grow)) ** 2) : 0;
      // Local axes of the rotated cylinder are vertical, tangent and radial.
      let sag = w * (-0.018 + 0.036 * wave) + stretch * ((y > 1 ? 0.065 * bounce : 0) - 0.036 * load);
      if (shaken) sag += 0.05 * shaken * Math.exp(-1.1 * (x - jolt.x * v * (3.245 + grow)) ** 2);
      if (y > 0.5) for (const gap of open) sag += pull(y > 1, x * (exit || u > 0 ? 1 : -1), gap);
      if (exit && y > 1) sag += w * (0.1 * exit.load * Math.exp(-1.1 * (x - spot) ** 2) + 0.05 * exit.ring);
      const deflection = w * (amp + (whip ? 0.137 * ringOut : 0) + 0.11 * sprung);
      for (let j = i; j < i + row; j++) {
        strand.setX(j, base[j * 3] + sag);
        strand.setZ(j, base[j * 3 + 2] + deflection);
      }
    }
    strand.needsUpdate = true;
  }
}

// The ring is square to its hall: a side of it faces the ramp. Wrestlers face
// each other from corner to corner along X, so the hall is turned an eighth of
// the way round the ring for the match. Entrances are laid out down the hall,
// so there the ring turns instead.
const eighth = Math.PI / 4;
// How far out a cage's panels stand, and how high.
const cageLine = () => 2.66 + plan.grow,
  cageTop = 3.848;
const spot = new T.Vector3();
function ring(scene, show, hall) {
  const levels = [0.434, 0.858, 1.307];
  const kit = ringKit(show, levels, productionModuleIds(show, roomFor(show).tier));
  const { mat } = kit;
  const metal = new T.MeshPhongMaterial({ color: 0x425371, shininess: 46 });
  const base = new T.MeshPhongMaterial({ color: 0x0e1829, shininess: 31 });
  // Bake the weave into the printed canvas once. Keep the show artwork
  // and plain canvas available even if this optional texture fails.
  const cloth = texture("rough-linen")
    .then(({ image }) => {
      const c = mat.image.getContext("2d");
      c.save();
      c.globalCompositeOperation = kit.weave.mode;
      c.globalAlpha = kit.weave.alpha;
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
  mesh.repeat.set(Math.round(39 * hang.longer), 31);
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
  if (kit.floor) add(...kit.floor, 0, -1.02, 0, 0, hall);
  add(...kit.mats, 0, 0, 0);
  // Narrower than the skirt by its inward swing, so the cloth never enters it,
  // and low enough that the deepest dent in the canvas never reaches it.
  const top = -deepest - 0.04,
    { frame } = plan;
  if (frame === "cage")
    add(
      new T.CylinderGeometry(cageRing.deck - 0.1, cageRing.deck - 0.1, top + 1.023, 8),
      base,
      0,
      (top - 1.023) / 2,
      0,
    );
  else box(hang.base * 2, top + 1.023, hang.base * 2, base, 0, (top - 1.023) / 2, 0, Math.PI / 4);
  const skirt = kit.apron ? apronCloth(kit.apron, add) : boardedSides(show, add, frame === "cage" ? 8 : 4);
  // Ropes, corners and the cage make way for the wrestlers behind them.
  const view = clearView();
  const strands = kit.ropes.map((material) => view.strands(material));
  const ropes = [],
    corners = [],
    hardware = [];
  function stand(i, mesh) {
    mesh.traverse((part) => {
      if (!part.isMesh) return;
      part.material = view.whole(part.material);
      hardware[i].parts.push(part);
    });
  }
  // The octagon has eight posts of its own, and a bare platform none.
  if (frame === "cage")
    cageWalls({
      add,
      stand(i, mesh) {
        hardware[i] ??= { column: mesh, parts: [] };
        stand(i, mesh);
      },
      wall: view.wall,
      ...kit.cage,
    });
  for (let i = 0; i < 4 && frame === "ropes"; i++) {
    const angle = (i * Math.PI) / 2,
      x = Math.sin(angle),
      z = Math.cos(angle),
      a = angle + Math.PI / 4,
      u = Math.sin(a),
      v = Math.cos(a);
    const column = add(...kit.post, x * post.out, 0, z * post.out, angle);
    hardware.push({ column, parts: [] });
    stand(i, column);
    // A cage stands on the edge of the ring. Its corner poles slot on to the
    // tops of the posts, and the panels run from one to the next.
    const wire = view.wall(
      new T.MeshBasicMaterial({ map: mesh, transparent: true, opacity: 0.5, side: T.DoubleSide }),
    );
    const out = cageLine(),
      wide = 5.36 + 2 * plan.grow;
    add(new T.PlaneGeometry(wide, cageTop), wire, u * out, cageTop / 2, v * out, a, fence);
    box(wide + 0.02, 0.077, 0.081, metal, u * out, cageTop - 0.03, v * out, a, fence);
    const pole = new T.CylinderGeometry(0.052, 0.056, cageTop - post.top + 0.1, 10);
    stand(i, add(pole, metal, x * post.out, (cageTop + post.top) / 2, z * post.out, 0, fence));
    levels.forEach((y, level) => {
      const pad = add(kit.pad, kit.pads[level], x * pads.out, y, z * pads.out, angle);
      corners.push([pad, y, x]);
      stand(i, pad);
      const [solid, faint] = strands[level];
      const rope = add(
        new T.CylinderGeometry(0.016, 0.016, 4.95 + 2 * plan.grow, 12, 32, true),
        solid,
        u * ropeLine,
        y,
        v * ropeLine,
        a,
      );
      rope.geometry.attributes.position.setUsage(T.DynamicDrawUsage);
      ropes.push({ rope, u, v, y, base: rope.geometry.attributes.position.array.slice() });
      rope.rotation.order = "YXZ";
      rope.rotation.z = Math.PI / 2;
      rope.add(new T.Mesh(rope.geometry, faint));
    });
  }
  const steps = frame === "cage" ? gateSteps(flight.deep) : stairSpots();
  for (const { x, z, a } of steps) add(...kit.stairs, x, -1.02, z, a).name = "Ring steps";
  return {
    fence,
    cloth,
    canvas,
    stretch: (...params) => tension(ropes, corners, ...params),
    skirt,
    sponsor: kit.sponsor,
    spots: kit.spots,
    faces: kit.faces,
    posts: kit.posts,
    cover: kit.cover,
    mat: kit.look,
    // A post's screens leave the shot with the post.
    dress: (screens) => screens.forEach((screen, i) => screen && stand(i, screen)),
    // Clear the view of these people from where the camera is now.
    adapt(camera, actors = []) {
      view.look(camera, actors);
      hardware.forEach(({ column, parts }, i) => {
        const { x, z } = column.getWorldPosition(spot);
        const show = view.corner(
          i,
          x,
          z,
          fence.visible ? cageTop : frame === "cage" ? cageRing.cap : post.top,
        );
        for (const part of parts) {
          part.visible = show > 0.02;
          part.material.blendAlpha = show;
          part.material.depthWrite = show > 0.98;
        }
      });
    },
  };
}

// Shots are evaluated by time, so changing camera on pause never advances a move.
const ease = (t, a, b) => {
  const u = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
function direct(camera, m, t, action, c, M, style, { screenTop, room }, away) {
  const mid = (action[0].x + action[1].x) * 0.5;
  const gap = action[0].distanceTo(action[1]);
  const end = !M.decision(m),
    wide = end && t >= 17.2 && t < 20.55;
  const cover = end && t >= 20.55 && t < 23.22;
  const mode = c.dataset.angle || "broadcast";
  const directed = mode === "broadcast" || mode === "impact";
  // Which way round is the winner's opponent.
  const front = m.winner ? -1 : 1;
  let centre = mid;
  if (directed && end && m.move === "aerial" && t >= 17 && t < 18.82) {
    // Track the post from inside the ropes and cut wide before takeoff.
    const side = m.winner ? 1 : -1;
    const rise = ease(t, 17.2, 18.58);
    camera.near = 0.075;
    camera.updateProjectionMatrix();
    // The wall of a cage takes them higher than the top turnbuckle.
    // They are up there sooner too, so the camera goes ahead of them.
    const more = plan.frame === "cage" ? (cageRing.cap - 1.403) * ease(t, 17, 17.7) : 0;
    camera.position.set(
      side * (plan.corner + 2.18 - 0.34 * rise),
      1.71 + 0.64 * rise + 0.6 * more,
      4.22 + 1.1 * more,
    );
    camera.lookAt(side * (plan.corner + 2.54 + 0.53 * rise), 0.95 + 1.09 * rise + 1.1 * more, 0);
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
    // The kick lands broadside. On the slam, walk round to the opponent's side
    // as they go overhead, or the winner's back would hide the landing.
    angle = front * (m.move === "power" ? -0.05 + 0.99 * ease(t, 17.1, 19.1) : 0.2);
    distance = m.move === "kick" ? 4.12 : m.move === "power" ? 5.24 : 6.91;
    height = 2.03;
    aim = m.move === "kick" ? 1.041 : 1.464;
  } else if (cover && M.pin(m)) {
    // From the head end: both faces, the shoulders on the mat and the hand
    // that counts. The leg hook needs more of the raised leg in the frame.
    const hook = style === "hook";
    const pan = 0.125 * ease(t, 20.56, 22.81);
    angle = front * ((hook ? 1.18 : 0.88) - pan);
    distance = hook ? 3.24 : 3.05;
    height = 2.1;
    aim = 0.27;
    centre += front * 0.34;
  } else if (cover) {
    // The armbar from the head end: the stretched arm in profile between the
    // two faces, and the hand that taps. Close in as the winner sits down.
    const close = ease(t, 20.95, 21.8);
    angle = front * (0.92 + 0.26 * close - 0.08 * ease(t, 21.9, 22.9));
    distance = 3.75 - 0.7 * close;
    height = 2 - 0.28 * close;
    aim = 0.84 - 0.48 * close;
    centre += front * 0.3;
  } else if (t >= 23.22) {
    const rise = ease(t, 23.22, 24.61);
    aim = 0.66 + 0.633 * rise;
    distance = 4.38 - 0.195 * rise;
    height = 1.81;
    angle = (m.winner ? 1 : -1) * (0.238 + 0.107 * rise);
    if (end && !M.pin(m)) {
      // Stay with the hold as it comes off, and pull out as the winner gets up.
      const up = ease(t, 23.22, 24.5);
      angle = front * (1.1 - 0.4 * up);
      distance = 3.05 + 1.55 * up;
      height = 1.72 + 0.2 * up;
      aim = 0.36 + 0.68 * up;
      centre += front * 0.3 * (1 - up);
    }
  }
  if (mode === "arena") {
    ({ distance, height, aim, angle } = wideMatch(room, screenTop));
    angle += eighth;
    centre = 0;
  }
  if (mode === "hard") {
    // Square on to the ring from the side opposite the desks, with the ramp on
    // the left of the picture. Further back from a bigger ring, for all of it.
    distance = 7.56 + 2.2 * plan.grow;
    angle = -eighth;
    height = 3.43 + 0.5 * plan.grow;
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
    height = 11.79 + 3 * plan.grow;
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
  // In a low hall the wide camera is just under the roof.
  const nearPlane = mode === "arena" ? 2.6 : Math.max(0.075, distance - 10.25);
  if (camera.near !== nearPlane) {
    camera.near = nearPlane;
    camera.updateProjectionMatrix();
  }
  camera.position.set(centre + Math.sin(angle) * distance, height, Math.cos(angle) * distance);
  // The fixed cameras turn or move over to a fight that leaves the ring.
  const w = directed ? 0 : (away?.lit ?? 0);
  const { x = 0, z = 0 } = away ?? {};
  // How far the camera itself moves, and how far its aim does. The overhead
  // one stays inside the lighting truss.
  const [slide, turn] = { orbit: [w, w], overhead: [0.18 * w, 0.84 * w], hard: [0, w] }[mode] ?? [0, 0];
  camera.position.x += x * slide;
  camera.position.z += z * slide;
  if (mode === "hard") camera.position.multiplyScalar(1 + 0.24 * w);
  if (mode === "orbit") camera.position.y -= 0.9 * w;
  aim += w * ({ orbit: -0.9, arena: -2.6, hard: -0.35 - aim }[mode] ?? 0);
  // Looking straight down has no upright. Keep the picture the same way round
  // as the aim passes under the camera.
  if (mode === "overhead" && w) camera.up.set(-Math.sin(angle), 0, -Math.cos(angle));
  camera.lookAt(centre + (x - centre) * turn, aim, z * turn);
  camera.up.set(0, 1, 0);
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
// Ready to be built once the show's lettering and logo have arrived.
export async function open(show) {
  await loadBrand(show);
  return arena(show);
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
  const hall = new T.Group(),
    platform = new T.Group();
  hall.name = "Hall";
  platform.name = "Ring";
  scene.add(hall, platform);
  const set = ring(platform, show, hall),
    house = venue(hall, show),
    ref = refereeCast(show.refereeName);
  if (house.productionModules.includes("led-apron")) {
    set.skirt.hide((i) => set.faces[i].face !== "cloth");
    sideScreens(platform, house.display, set.faces.length ? set.faces : null, house.sideDisplay);
  }
  // A cage has padded posts of its own, and a bare platform none.
  const posts =
    plan.frame === "ropes"
      ? dressPosts(platform, set.posts, { display: house.display, own: house.sideDisplay, cover: set.cover })
      : [];
  // The marks the matches leave on all of those. They fade with a post.
  const damage = breakage({
    hall,
    platform,
    display: house.display,
    faces: house.faces,
    apron: house.productionModules.includes("led-apron"),
    sides: set.faces,
    sideDisplay: house.sideDisplay,
    posts: house.productionModules.includes("led-posts") ? posts : null,
    postFaces: set.posts,
    turn: eighth,
  });
  set.dress(posts);
  scene.background = hall.background;
  scene.fog = hall.fog;
  const shadows = contactShadows(scene);
  const film = broadcastFocus(renderer, scene, house.room);
  // An open-air ground is seen from end to end, up to the sky.
  if (house.room.outdoors) camera.far = 260;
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
    pyrotechnics = null,
    tracks,
    impacts,
    finishes;
  const M = window.RingsideMatch;
  const allowShake = window.RingmasterMotion?.enabled() ?? false;
  const stageColour = rgbOf(show.colour),
    second = show.second ? rgbOf(show.second) : null;
  const lens = camera.fov;
  function zoom(degrees) {
    if (camera.fov === degrees) return;
    camera.fov = degrees;
    camera.updateProjectionMatrix();
  }
  // Every prepared cast owns transient geometry, gear and material instances.
  function releaseCast() {
    for (const belt of belts) {
      platform.remove(belt.body);
      belt.dispose();
    }
    for (const coat of coats) coat.jacket?.dispose();
    for (const actor of cast) {
      scene.remove(actor.body);
      actor.dispose();
    }
    cast = [];
    worn = [];
    belts = [];
    coats = [];
  }
  async function prepare(m) {
    const id = ++generation;
    const casting = Promise.all([...m.teams.flat(), ref].map(wrestler));
    // Everybody sits for the screens' pictures on their way to the ring. A
    // picture that cannot be taken leaves the portraits and names.
    const shoot = async () => {
      const actors = await casting;
      let seat = 0;
      return m.teams.map((team) =>
        team.map(() => {
          const actor = actors[seat++];
          if (id !== generation) return null;
          try {
            return photograph(renderer, actor);
          } catch {
            return null;
          }
        }),
      );
    };
    const [next, screens, plate] = await Promise.all([
      casting,
      house.load(m, shoot),
      m.belt ? beltArt(m.belt.level) : null,
      set.cloth,
    ]);
    if (id !== generation) {
      for (const actor of next) actor.dispose();
      return false;
    }
    useRing(ringSize(show), frameOf(show));
    screens();
    releaseCast();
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
    for (const { body } of belts) platform.add(body);
    worn = plate
      ? m.belt.champions
          .flatMap((side) => cast.slice(side * size, (side + 1) * size))
          .map((actor) => wearBelt(actor, m.belt.level, plate))
          .filter(Boolean)
      : [];
    set.fence.visible = m.cage;
    tracks = [0, 1].map((side) => farther(M.timeline(m, side), m, side));
    pressure = null;
    impacts = M.impacts(m);
    finishes = impacts.filter((at) => at === 16.71 || at === 20.25);
    ready = m;
    return true;
  }
  function setUp(screen) {
    useRing(ringSize(show), frameOf(show));
    useFloorPlan(house.room);
    useRamp(house.room.design.ramp);
    const width = screen.dataset.quality === "half" ? 640 : 1280;
    if (canvas.width !== width) renderer.setSize(width, (width * 9) / 16, false);
    screen.dataset.crowd = house.count;
    screen.dataset.venueTier = house.tier;
    screen.dataset.productionModules = house.productionModules.join(",");
    screen.dataset.rows = house.rows;
    screen.dataset.hall = house.room.hall;
    screen.dataset.place = house.room.place ?? "";
    // Who bought what at ringside.
    screen.dataset.sponsors = Object.entries(show.sponsors ?? {})
      .map(([place, { id }]) => place + ":" + id)
      .join(",");
    screen.dataset.matSpots = set.spots.join(" ");
    // Each side of the ring and each post by its number: whose it is and what it is made of.
    const listed = (faces) =>
      [...faces]
        .sort((a, b) => a.n - b.n)
        .map(({ n, brand, face }) => `${n}:${brand?.id ?? "show"}/${face}`)
        .join(" ");
    screen.dataset.apron = listed(set.faces);
    screen.dataset.posts = plan.frame === "ropes" ? listed(set.posts) : "";
    screen.dataset.barricade = house.room.barricade;
    screen.dataset.stage = house.room.design.id;
    screen.dataset.ramp = house.room.design.ramp;
    screen.dataset.floor = house.room.design.floor ?? "house";
    screen.dataset.beams = house.room.design.beams;
    screen.dataset.ringSize = plan.size;
    screen.dataset.ringFrame = plan.frame;
    screen.dataset.ringside = (house.room.wall - apronEdge).toFixed(1);
    screen.dataset.ringSponsor = set.sponsor;
    if (show.apron) screen.dataset.ringSponsors = partBrands(show.apron, "ring").map(({ name }) => name).join("  ·  ");
    else delete screen.dataset.ringSponsors;
    screen.dataset.ringStyle = show.arena?.ring ?? "house";
    screen.dataset.mat = set.mat.join(" ");
    screen.dataset.brand = house.brand.id;
    screen.dataset.barrier = house.barrier;
    screen.dataset.referee = ref.uid;
    return width;
  }
  // The hall with nobody in the ring, the stage straight ahead.
  function clear(s) {
    hall.rotation.y = 0;
    platform.rotation.y = -eighth;
    hall.position.set(0, 0, 0);
    platform.position.set(0, 0, 0);
    scene.updateMatrixWorld();
    for (const { body } of [...cast, ...belts]) body.visible = false;
    set.fence.visible = false;
    shadows.begin(true, null, null);
    shadows.end();
    set.canvas.update(null);
    set.skirt.update(s, [], allowShake ? 1 : 0);
  }
  // What the Arena Workshop shows: the hall and its stage from any side, with
  // the entrance's lights up. `view` is { from, aim, lens }, from the ring.
  function survey(c, view, s) {
    if (context.isContextLost()) return false;
    const width = setUp(c.canvas);
    pyrotechnics?.hide();
    clear(s);
    const cue = {
      colour: stageColour,
      second,
      design: "shafts",
      // Low enough for a set to keep colours of its own.
      wash: view.wash ?? 0.34,
      haze: 0.35,
      pyro: null,
      aim: null,
    };
    damage.show();
    house.animate(s, 0.5, null, cue, { under: { card: "title", s: 9 }, over: null, weight: 0 });
    zoom(view.lens);
    camera.near = 0.3;
    camera.updateProjectionMatrix();
    camera.position.set(...view.from);
    camera.lookAt(axis.set(...view.aim));
    set.adapt(camera);
    house.dimmed(width === 1280);
    const stands = standsLight(house.look.beam, cue, allowShake ? s : 0, house.look.wash);
    stands.lift = 1.5;
    film(camera, 20, width, 0, null, stands, hall);
    c.drawImage(canvas, 0, 0, 1280, 720);
    return true;
  }
  // The empty hall `s` seconds into the display that opens the show, with the
  // show's title on every screen. Nobody is in the ring yet.
  function open(c, m, s) {
    if (m !== ready || context.isContextLost()) return false;
    const screen = c.canvas,
      width = setUp(screen);
    const { room } = house;
    pyrotechnics ??= fireworks(hall, room, house.screenTop, stageColour, show.arena);
    clear(s);
    set.stretch([], m, 0, null);
    // The fireworks light the hall in one slow swell however many go up.
    const glow = allowShake ? pyrotechnics.fire(s) : 0;
    const cue = {
      colour: stageColour.map((v, i) => v + ([1, 0.72, 0.4][i] - v) * 0.6 * glow),
      second: second?.map((v, i) => v + ([1, 0.72, 0.4][i] - v) * 0.6 * glow),
      design: "shafts",
      wash: 0.4 + 0.4 * glow,
      haze: 0.25 + 0.75 * glow,
      pyro: null,
      aim: null,
      phones: 0.8,
    };
    const card = { card: "title", s };
    screen.dataset.showing = card.card;
    screen.dataset.action = "opening";
    screen.dataset.shot = "opening";
    damage.show();
    house.animate(s, 0.75 + 0.25 * glow, null, cue, { under: card, over: null, weight: 0 });
    const view = openingView(room, house.screenTop, pyrotechnics.size, s, allowShake);
    zoom(view.lens);
    camera.near = 0.075;
    camera.updateProjectionMatrix();
    camera.position.set(...view.from);
    camera.lookAt(axis.set(...view.aim));
    set.adapt(camera);
    house.dimmed(width === 1280);
    const stands = standsLight(house.look.beam, cue, allowShake ? s : 0, house.look.wash);
    stands.lift = view.light * (1 + 0.35 * glow);
    film(camera, 20, width, 0, null, stands, hall);
    c.drawImage(canvas, 0, 0, 1280, 720);
    return true;
  }
  function draw(c, m, t, sample) {
    if (m !== ready || context.isContextLost()) return false;
    pyrotechnics?.hide();
    // The celebration runs on from the last moment of the finish.
    sample = afterBell(sample, M);
    const party = sample?.finale;
    if (party) t = sample.t;
    const screen = c.canvas,
      width = setUp(screen);
    const action = [];
    const beat = sample?.beat,
      walk = beat?.walk != null;
    const practice = sample?.practice;
    hall.rotation.y = walk ? 0 : eighth;
    platform.rotation.y = walk ? -eighth : 0;
    // A long ramp is walked in two shots. The first keeps the stage where the
    // others have it and moves the ring away. The cut picks the walk up further
    // down the same slope.
    // A flat one is at the same height all the way.
    const { run, rise, design, outdoors } = house.room;
    const upper = walk && run > 0 && sample.u * beat.length < longWalk.cut;
    // A raised walkway is picked up again where it is about to go down.
    const high = design.ramp === "high",
      away = !walk ? 0 : upper ? run : high ? highWalk.pick : 0;
    useRamp(design.ramp, high ? { y: upper ? -rise : 0, z: away } : undefined);
    const deck = rampHeight(ramp.edge) - ramp.top;
    hall.position.set(0, upper ? deck - rise : 0, away);
    platform.position.copy(hall.position);
    scene.updateMatrixWorld();
    zoom(lens);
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
    const outside = pair && isOutside(beat);
    shadows.begin(walk, hit ? set.canvas.height : null, outside ? ground.mat + 0.004 : null);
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
      // The lamps hang in the hall, so aim them in its axes.
      const at = action[0] ?? { x: 0, z: 0 };
      const { x, y, z } = hall.worldToLocal(axis.set(at.x, rampHeight(at.z) + 1, at.z));
      Object.assign(cue.aim, { x, y, z });
    }
    const reel = programme(m, sample, t, {
      bell: finishTiming.bell,
      clock,
      sponsor: m.presenter ? 2 : +Boolean(show.ringSponsor?.name || Object.keys(show.sponsors ?? {}).length),
    });
    screen.dataset.showing = (reel.weight < 0.5 ? reel.under : (reel.over ?? reel.under)).card;
    damage.show(sample?.boards, allowShake);
    screen.dataset.broken = (sample?.boards ?? []).map(({ id, stage }) => id + "/" + stage).join(" ");
    house.animate(clock, walk ? 0.83 : practice ? 0.04 : heat, sample, cue, reel);
    const parted = pair ? gaps(m, sample?.since ?? t - M.tagAt, finale?.entry) : [];
    set.stretch(action, m, t, sample, parted);
    // The skirt swings after each landing. Its slow flutter in the hall's
    // air is ambient motion, so it follows the reduced-motion setting.
    set.skirt.update(clock, ringImpacts(m, t, sample, action, practice ? [] : finishes), allowShake ? 1 : 0);
    let opened = 1;
    const mode = sample?.replay ? "impact" : screen.dataset.angle || "broadcast";
    const directed = mode === "broadcast" || mode === "impact";
    screen.dataset.shot = practice ? "practice" : walk ? "entrance" : mode;
    if (practice) {
      const { x, z } = action[0];
      camera.near = 0.075;
      camera.updateProjectionMatrix();
      camera.position.set(x * 0.76, 1.57, z + 3.91);
      camera.lookAt(x, 0.94, z);
    } else if (walk) {
      // Track the runway, not each bounce of the hips.
      const wide = screen.dataset.angle === "arena";
      const z = action[0].z,
        ground = rampHeight(z);
      camera.near = 0.075;
      camera.updateProjectionMatrix();
      const at = sample.u * beat.length;
      const shot = entranceShotFor(m.teams[beat.walk][0]);
      const first = !wide && beat.walk === 0;
      const whole =
        first && (outdoors ? longWalk.ground(at, allowShake) : wholeHall(at, allowShake, house.room));
      const top = house.screenTop + (design.tall ? 1.1 : 0);
      const { from, aim, lens } = wide
        ? wideEntrance(z, ground, top, upper ? 0 : run)
        : whole ||
          openingEntrance(at, beat.walk, allowShake, top, deck, house.room) ||
          (house.room.run && longWalk.shot(at, beat.walk, z, ground, { pair: m.tags, motion: allowShake })) ||
          entranceCamera(at, beat.walk, z, ground, { shot, pair: m.tags, motion: allowShake });
      camera.position.set(...from);
      axis.set(...aim);
      if (wide) zoom(lens);
      if (whole) {
        zoom(outdoors ? longWalk.lens : hallLens);
        opened = whole.light ?? 1;
        // Set out from the ring, which is out along the ramp for this shot.
        camera.position.add(hall.position);
        axis.add(hall.position);
      }
      camera.lookAt(axis);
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
        screen.dataset.shot = close.shot;
      } else {
        const away = outside ? outsideFocus(beat, sample.u, action) : null;
        if (mode === "arena") zoom(wideMatch(house.room, house.screenTop).lens);
        direct(camera, m, t, action, screen, M, sample.coverStyle, house, away);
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
        screen.dataset.shot = view.name;
      }
      const aisle = outside && (directed || mode === "mat") && outsideShot(beat, sample.u, mode);
      if (aisle || (!close && beat?.key && directed)) {
        const view = aisle || broadcastShot(beat, sample.u, action, clock);
        if (aisle) screen.dataset.shot = "ringside";
        camera.position.set(...view.from);
        camera.lookAt(...view.aim);
      }
      if (directed && beat?.down) {
        camera.near = 0.075;
        camera.updateProjectionMatrix();
        if (floorLens(camera, [cast[active], cast[active + partnerCount]], sample, mode === "impact"))
          screen.dataset.shot = "floor";
      }
      // Get below the top rope for a clear view of where the back lands.
      // Keep the camera still during the first bounce so the dip is visible.
      if (screen.dataset.angle === "mat" && beat?.landing != null) {
        const dt = (sample.u - beat.landing) * beat.length;
        // A pin stays down for the count. Stay down with it until they rise.
        // The same goes for somebody who stays where they fell.
        const up = beat.down && Math.max(...beat.down.sides.map((s) => s?.up ?? 0));
        const rise = beat.attempt
          ? ease(sample.u, 0.68, 0.86)
          : up
            ? ease(downTime(sample), up + 0.2, up + 1.3)
            : ease(dt, 0.64, 1.64);
        const follow = ease(dt, -0.245, 0.16) * (1 - rise);
        const arch = beat.key === "suplex";
        const lift = ["suplex", "powerbomb", "chokeslam"].includes(beat.key)
          ? ease(sample.u, 0.18, 0.37) * (1 - ease(dt, -0.32, 0.14))
          : 0;
        // Back and up for somebody who is standing on the ropes.
        const when = beat.charge?.way === "climb" ? chargeTimes(beat) : null;
        const s = when && sample.u * beat.length - when.hit;
        const high = when
          ? ease(s, when.up - 0.5, when.up + 0.1) * (1 - ease(s, when.land, when.land + 0.9))
          : 0;
        // Room for the one on their feet over the one who stays down.
        const over = up ? ease(dt, 0.7, 1.9) * (1 - rise) : 0;
        const range =
          (beat.key === "dropkick" ? 4.15 + 0.36 * follow : 3.75) +
          1.35 * high +
          0.95 * over +
          (arch ? 2.19 : 1.28) * lift -
          (arch ? -0.16 : 0.31) * follow;
        const centre = (action[0].x + action[1].x) * 0.5;
        const aim =
          1.01 + 0.45 * high + 0.24 * over + lift * (arch ? 0.48 : 0.22) - follow * (arch ? 0.61 : 0.477);
        camera.near = Math.max(1.07, range - 2.09);
        camera.updateProjectionMatrix();
        camera.position.set(centre + (beat.offense ? -1 : 1) * 0.58, 1.31 - follow * 0.44, range);
        camera.lookAt(centre, aim, 0);
      }
      if (allowShake && mode === "broadcast") {
        camera.position.y -= jolt;
      }
    }
    set.adapt(
      camera,
      cast.filter(
        ({ body }, i) =>
          body.visible &&
          i < cast.length - 1 &&
          (walk || practice || i % partnerCount === active || (finale && +(i >= partnerCount) === m.winner)),
      ),
    );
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
    // The truss lamps swing out with a fight that leaves the ring.
    if (outside) {
      const { x, z, lit } = outsideFocus(beat, sample.u, action);
      spot.set(x, z, 3.4, lit);
    }
    house.dimmed(lights);
    // The stands take the entrance and the winner's colour with the stage.
    const stands = standsLight(house.look.beam, cue, allowShake ? clock : 0, house.look.wash);
    stands.lift = opened;
    film(
      camera,
      focus,
      width,
      directed ? (mode === "impact" ? 1.17 : 1) : 0,
      walk || outside ? spot : null,
      stands,
      hall,
    );
    c.drawImage(canvas, 0, 0, 1280, 720);
    return true;
  }
  // The Workshop's own calls: what there is room for, and a stage drawn again.
  const { restage, places, room } = house;
  function dispose() {
    ++generation;
    ready = null;
    releaseCast();
    renderer.dispose();
    if (!context.isContextLost()) renderer.forceContextLoss();
  }
  return { prepare, art: house.art, draw, open, survey, restage, places, room, dispose };
}
