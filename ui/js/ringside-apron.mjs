// The ring skirt hangs from a row of eyelets under the canvas edge. Like the
// ropes and the deck, it keeps no simulation history: every frame sums the
// damped hanging-cloth motion set off by the landings before it, plus a slow
// draught through the hall. A seek or a pause therefore shows the same folds
// as normal playback. This is a fitted model of a hanging curtain, not a
// cloth solver: nothing collides with it, and nothing needs to, because no
// wrestler leaves the ring.
import { DynamicDrawUsage } from "../vendor/three/three.module.min.js";
import { ring } from "./ring-plan.mjs";

// Metres, out from the ring's centre or up from the deck. The skirt hangs
// just outside the ring's base (`base` is that box's half-width) and above
// the floor mats. Its sway stays inside these limits so it clears both.
export const skirt = {
  get offset() {
    return 2.712 + ring.grow;
  },
  get base() {
    return 2.65 + ring.grow;
  },
  get width() {
    return 5.39 + 2 * ring.grow;
  },
  // How many times as long as a side of the smallest ring.
  get longer() {
    return 1 + ring.grow / 2.695;
  },
  top: -0.124,
  drop: 0.85,
  inward: 0.035,
  outward: 0.055,
};
// How long a landing keeps the cloth moving, and how the last of it fades.
export const settle = { window: 3.2, fade: 0.8 };
// Relative force of each landing, matching the deck's footprints.
const force = {
  powerbomb: 1.08,
  suplex: 0.91,
  chokeslam: 1,
  cover: 0.72,
  rebound: 0.79,
  dropkick: 0.8,
  kick: 0.82,
  power: 1.08,
  aerial: 1.14,
};

const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

// Landings whose motion has not yet died away, each with the seconds since
// contact and where the receiver is now, in ring coordinates. `finishes`
// are the slam times of the finishing sequence (16.71 and 20.25 seconds).
export function ringImpacts(m, t, sample, action, finishes = []) {
  const events = [];
  const beat = sample?.beat;
  const push = (dt, kind, side) => {
    if (!(dt >= 0 && dt < settle.window)) return;
    const { x, z } = action[side] ?? action[0] ?? { x: 0, z: 0 };
    events.push({ dt, kind, weight: force[kind] ?? 0.9, x, z });
  };
  if (beat?.key) {
    if (beat.landing != null) push((sample.u - beat.landing) * beat.length, beat.key, 1 - beat.offense);
    // A throw at the end of the last exchange is still swinging the cloth.
    const prev = sample.prev;
    if (prev?.landing != null)
      push(
        beat.start + sample.u * beat.length - (prev.start + prev.landing * prev.length),
        prev.key,
        1 - prev.offense,
      );
  } else if (beat?.walk == null) {
    for (const at of finishes) push(t - at, at < 20 ? "rebound" : m.move, 1 - (m.winner ?? 0));
  }
  return events;
}

// Outward offset of one point of the skirt in its own frame, and the lift
// that swinging out on a fixed length gives it. x runs along the side and
// free from 0 at the eyelets to 1 at the hem. (u, v) is the side's outward
// normal on the floor plane.
export function skirtOffset(x, free, u, v, t, events, draught = 0) {
  const hang = Math.pow(Math.max(0, free), 1.35);
  if (!hang) return [0, 0];
  let out = 0;
  for (const e of events) {
    const behind = Math.max(0, skirt.offset - (e.x * u + e.z * v));
    const along = e.x * v - e.z * u;
    const fade = 1 - smooth((e.dt - (settle.window - settle.fade)) / settle.fade);
    const size = 0.042 * e.weight * Math.exp(-behind / 2.2) * fade;
    // The hem lags the frame, then swings out and back as a whole at the
    // natural rate of a hanging sheet this long, sqrt(3g / 2L). The stretch
    // nearest the landing swings furthest.
    const near = Math.exp(-(((x - along) / 1.8) ** 2));
    out += size * Math.sin(4.1 * e.dt) * Math.exp(-1.25 * e.dt) * (0.55 + 0.45 * near);
    // A faster ripple runs out along the skirt from the nearest point.
    const gap = Math.abs(x - along);
    const lag = e.dt - gap / 2.6;
    if (lag > 0) out += 0.7 * size * Math.sin(13 * lag) * Math.exp(-3.2 * lag - 0.3 * gap);
  }
  if (draught) {
    const phase = 2.1 * Math.atan2(u, v);
    out +=
      draught *
      (0.0022 * Math.sin(0.83 * t + 1.9 * x + phase) + 0.0012 * Math.sin(1.61 * t - 3.3 * x + phase));
  }
  out = Math.max(-skirt.inward, Math.min(skirt.outward, out * hang));
  return [out, (out * out) / (2 * Math.max(0.05, skirt.drop * free))];
}

// Four skirts, one per side, each with its own print. `add` places a mesh as
// the ring builder does.
export function apronCloth([geometry, prints], add) {
  const sides = [];
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4,
      u = Math.sin(a),
      v = Math.cos(a);
    const g = geometry.clone();
    g.attributes.position.setUsage(DynamicDrawUsage);
    g.attributes.normal.setUsage(DynamicDrawUsage);
    const mesh = add(g, prints[i], u * skirt.offset, skirt.top - skirt.drop / 2, v * skirt.offset, a);
    const rest = g.attributes.position.array.slice();
    const { uv } = g.attributes;
    const free = Float32Array.from({ length: uv.count }, (_, k) => 1 - uv.getY(k));
    sides.push({ g, rest, free, u, v, moving: true, mesh });
  }
  return {
    sides,
    // Screens can hang in its place, on any of the sides.
    hide(covered = () => true) {
      sides.forEach(({ mesh }, i) => (mesh.visible &&= !covered(i)));
    },
    update(t, events, draught) {
      const still = !events.length && !draught;
      for (const side of sides) {
        if (side.mesh?.visible === false || (still && !side.moving)) continue;
        side.moving = !still;
        const pos = side.g.attributes.position;
        const { rest, free, u, v } = side;
        for (let k = 0; k < pos.count; k++) {
          const [out, lift] = still ? [0, 0] : skirtOffset(rest[k * 3], free[k], u, v, t, events, draught);
          pos.setXYZ(k, rest[k * 3], rest[k * 3 + 1] + lift, rest[k * 3 + 2] + out);
        }
        pos.needsUpdate = true;
        side.g.computeVertexNormals();
      }
    },
  };
}
