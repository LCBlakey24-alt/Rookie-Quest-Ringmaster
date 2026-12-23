// A cover is a paired pose. Use one clock for the entry, capture, count,
// shoulder break and release. Coordinates below face the defender's head
// along +x, with +z on the side from which the pin is applied.
import { Vector3 } from "../vendor/three/three.module.min.js";
import { gripSurface } from "./ringside-hands.mjs";
import { isFlip } from "./ringside-flips.mjs";
import { chestDepth, kneeDepth } from "./ringside-physique.mjs";

const v = (x, y, z) => new Vector3(x, y, z);
const mix = (a, b, u) => a + (b - a) * u;
function ease(t, a, b) {
  const s = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return s * s * (3 - 2 * s);
}

export function fitCover(poses, rigs, frame, m, M, body) {
  const { beat, u, t } = frame;
  const near = beat?.key === "cover";
  if (beat ? !near || isFlip(beat) : !M.pin(m)) return;
  const lead = near ? beat.offense : m.winner;
  const dt = near ? (u - beat.attempt.impact) * beat.length : t - 20.25;
  const out = near ? (u - beat.attempt.escape) * beat.length : t - 22.91;
  if (dt < (near ? -1.85 : -0.98) || (near && out > 1.18)) return;

  // The near fall always faces the hard camera. In a finish both
  // wrestlers turn with the winner, so the hook changes world side.
  const sign = lead ? -1 : 1;
  const dir = near ? sign : 1;
  const tired = (frame.coverStyle || beat?.attempt?.coverStyle || M.coverStyle(m)) === "press";
  const world = (x, y, z) => v(sign * x, y, sign * dir * z);
  const top = poses[lead],
    back = poses[1 - lead];
  const scale = rigs[lead].scale,
    lower = rigs[1 - lead].scale;
  const breadth = scale.x + lower.x;
  const broad = ease(breadth, 2.06, 2.21);
  const narrow = 1 - ease(breadth, 1.84, 2.02);
  const rise = ease(out, near ? -0.11 : 0, near ? 0.26 : 0.38);
  const settle = ease(dt, near ? 0.13 : 0.05, near ? 0.76 : 0.52);
  const hold = settle * (1 - rise);
  const load = ease(dt, 0.19, near ? 0.78 : 0.55) * (1 - ease(out, -0.045, 0.32));
  const breathe = Math.sin(4.7 * dt);
  const dive = !near && m.move === "aerial";
  // A press slam already leaves the winner standing at the opponent's side.
  const beside = !near && m.move === "power";
  const lift = tired
    ? 0
    : ease(dt, near ? 0.58 : 0.36, near ? 1.28 : 0.87) * (1 - ease(out, near ? -0.09 : 0, 0.33));
  const reach = ease(dt, near ? 0.18 : 0.085, near ? 0.84 : 0.58) * (1 - ease(out, near ? -0.085 : 0, 0.34));

  // Plant the hips on the approach side. An exhausted wrestler leaves
  // their hips low, then slides diagonally over the far shoulder.
  top.x = mix(top.x, tired ? 0.515 : 0.676, hold);
  top.z = mix(top.z, dir * (tired ? 0.421 : 0.463), hold);
  top.yaw = mix(top.yaw, dir * (tired ? 1.12 : 1.49), hold);
  top.pitch = mix(top.pitch, tired ? 1.176 : 1.446, hold);
  top.spine = mix(top.spine, tired ? 0.224 : 0.025, hold);
  top.twist = mix(top.twist, dir * (tired ? -0.078 : -0.024), hold);
  top.look = mix(top.look, dir * (tired ? -1.03 : -0.34), hold);
  top.nod = mix(top.nod, tired ? 0.15 : -0.1, hold);
  const depth =
    (tired ? 0.306 : 0.369) + (tired ? 0.005 : 0.003) * breathe + chestDepth(scale) + chestDepth(lower);
  top.y = mix(top.y, (back.y * lower.y + depth) / scale.y, hold);

  // Leave the near leg a clear lane. Step around the ankles before
  // dropping to the knees, then recoil away as the shoulder comes up.
  const step = ease(dt, near ? -0.98 : -0.49, -0.095) * (1 - ease(dt, 0.094, near ? 0.61 : 0.45));
  const leave = ease(out, 0.06, near ? 0.29 : 0.39) * (1 - ease(out, 0.58, 1.18));
  const away = dive || beside ? 0 : step;
  const tackle = near ? ease(dt, -0.98, -0.48) * (1 - ease(dt, -0.282, 0.02)) : 0;
  const drive = near ? ease(dt, -1.85, -1.38) * (1 - ease(dt, -0.58, -0.26)) : 0;
  top.x -= 0.148 * drive;
  top.z += dir * 0.235 * tackle;
  if (near && !tired) {
    // Keep weight over the far shoulder until the forearm has slipped out.
    top.z -= dir * 0.084 * ease(out, -0.066, 0.034) * (1 - ease(out, 0.046, 0.185));
    top.y += 0.019 * ease(out, -0.097, -0.018) * (1 - ease(out, 0.04, 0.21));
  }
  top.z += dir * (dive ? 0.145 * step : 0);
  top.z += dir * ((near ? 0.545 : 0.838) * away + (near ? 0.15 : 0.415) * leave);
  top.y +=
    (0.22 * ease(out, -0.03, near ? 0.21 : 0.3) * (1 - ease(out, 0.58, 1.18)) +
      (dive ? 0.065 : 0.082) * step) /
    scale.y;
  const transfer =
    ease(dt, dive ? 0.055 : 0.16, dive ? 0.17 : 0.29) *
    (1 - ease(dt, dive ? 0.35 : 0.28, near ? 0.76 : 0.58));
  top.y += ((dive ? 0.213 : 0.119) * transfer) / scale.y;

  // A wide stance needs room on the way out, particularly when
  // the free knee comes up during the scramble after the bell.
  const pivot = tired && near ? 0 : ease(out, 0.084, 0.219) * (1 - ease(out, 0.261, 0.46));
  const tuck = ease(lift, 0.44, 0.78) * (1 - ease(lift, 0.82, 0.983));
  top.z += dir * (0.134 * broad * pivot - 0.043 * narrow * tuck);

  // Fan each arm around the shoulder on the way to the mat. Going
  // straight from the waist to overhead reverses the elbow mid-sweep.
  const lay = ease(dt, -0.416, 0.141) * (near ? 1 - ease(out, 0.17, 0.89) : 1);
  const spread = 4 * lay * (1 - lay);
  back.pinRest = lay;
  // Someone still turning in the air spreads the arms about their own body.
  const falling = beside && back.tumble;
  const outer = body(falling ? { ...back, tumble: null } : back, rigs[1 - lead], 1 - lead);
  const aloft = falling ? outer.origin.clone().sub(world(0.33, 0.142 * lower.y, 0)) : v(0, 0, 0);
  const inside = dir > 0 ? 0 : 1;
  for (const i of [0, 1]) {
    const side = i === inside ? 1 : -1;
    if (near) {
      const brace = ease(dt, -1.85, -1.36) * (1 - ease(dt, -0.466, -0.03));
      outer.reach(back.hands[i], world(0.51, 1.59 - 0.63 * lay, side * 0.69), brace);
      outer.reach(back.feet[i], world(0.367, 0.115, side * 0.153), drive);
    }
    outer.reach(back.hands[i], world(1.373, 0.092 + 0.09 * spread, side * 0.346).add(aloft), lay);
    back.hands[i].x += (i ? -1 : 1) * 0.635 * spread;
    // The elbows stay down by the mat while the arms sweep out past the sides,
    // and only then settle wide of the head.
    const sweep = 0.7 * ease(lay, 0, 0.2) * (1 - ease(lay, 0.4, 1));
    back.elbows[i].lerp(v((i ? -1 : 1) * 1.25, -0.5, -0.63), lay);
    back.elbows[i].lerp(v((i ? -1 : 1) * 0.6, 0.3, -1), sweep);
    const take = i === inside ? lift : 0;
    const ankle = world(-0.092 + 0.62 * (1 - lower.y), 0.785, 0.213);
    outer.reach(back.feet[i], ankle, take);
    back.knees[i].lerp(v(dir * (0.12 + (near ? 0.12 * ease(out, -0.048, 0.044) : 0)), 0, 1), take);
    back.shoe[i] = mix(back.shoe[i], 0.36, take);
  }

  const actor = body(top, rigs[lead], lead);
  // The same-side shoulder sits towards the defender's feet. Its arm
  // goes under the near knee. The opposite hand stays outside the head.
  const post = 1 - inside;
  const release = ease(out, -0.094, 0.165) * (1 - ease(out, 0.18, 0.586));
  const clear = Math.max(transfer, step * (dive || beside ? ease(dt, 0, 0.19) : near ? 1 : 0.55));
  for (const i of [0, 1]) {
    const side = i === inside ? 1 : -1;
    const d = i ? -1 : 1;
    const walk = Math.max(away, leave);
    actor.reach(top.hands[i], world(i === inside ? 0.031 : -0.218, 0.95, side * 0.199), drive);
    actor.reach(top.feet[i], world(top.x - 0.344, 0.106, 0.875 - side * 0.28), walk);
    actor.reach(
      top.feet[i],
      world(
        (tired ? 0.21 : 0.586) - side * 0.277,
        0.137,
        tired ? 1.129 - side * 0.157 : 1.191 - side * 0.063,
      ),
      load,
    );
    top.knees[i].lerp(v(d * 0.48, 0, 1), load);
    top.tension[i] = mix(top.tension[i], tired ? 0.08 : 0.47, load);
    top.curl[i] = mix(top.curl[i], 0.08, load);
  }
  actor.reach(top.hands[post], world(0.844, 0.134, -0.595), reach);
  top.elbows[post].lerp(v(-dir * 0.24, 0.99, -0.5), reach);
  // A hand that drops to take the weight turns its palm down on the way.
  top.posting = [0, 1].map((i) => (i === post || tired ? reach : 0));
  if (tired) {
    actor.reach(top.hands[inside], world(0.284, 0.078, -0.52), reach);
    top.elbows[inside].lerp(v(dir * 0.89, 0.52, -0.17), reach);
  } else if (reach) {
    // Retarget to the solved knee (including the actor's scale) every
    // frame. Contact closes around the calf only after the scoop.
    const knee = outer.knees[inside];
    // A smaller hand closes nearer the calf.
    const cuff =
      0.023 +
      (0.065 + 1.2 * (1 - lower.y)) * (scale.x - 0.92) +
      0.043 * (lower.x - 0.92) +
      kneeDepth(lower) -
      0.4 * (1 - scale.y) * (1.14 - scale.x);
    const wrist = knee.clone().add(world(-0.145, -0.119, cuff));
    const slide = ease(lift, 0.29, 0.83);
    const scoop = world(0.112, 0.602, -0.29)
      .lerp(world(-0.068, 0.337 - 0.048 * broad, 0.088 + 0.069 * broad * ease(lift, 0.804, 0.939)), slide)
      .lerp(wrist, ease(lift, 0.78, 1));
    gripSurface(actor, inside, scoop, knee, 0.082 + kneeDepth(lower), reach);
    top.elbows[inside].lerp(v(dir * 0.96, 0.1, -0.047), reach);
    // The scoop sweeps the arm through that line. Ride the elbow up and over
    // it, so it comes down on the outside of the leg without flipping.
    top.elbows[inside].lerp(v(dir * 0.5, 0.8, -0.8), ease(lift, 0, 0.2) * (1 - ease(lift, 0.8, 1)));
    top.roll[inside] = mix(top.roll[inside], -0.14, lift);
    top.curl[inside] = mix(top.curl[inside], 0.74, lift);
    top.tension[inside] = lift;
  }
  // Post over the head on entry. On release, unwind the fingers
  // below the calf before lifting the arm with the rising torso.
  for (const i of [inside, post]) {
    const under = !tired && i === inside;
    const high = under ? ease(out, 0.075, 0.22) : 1;
    const turn = clear * (1 - clear) * 4;
    const palm = i === inside ? world(0.12, 0.66, tired ? -0.42 : -0.285) : world(0.858, 0.68, -0.5);
    actor.reach(top.hands[i], palm, clear);
    if (i === post && dive)
      actor.reach(
        top.hands[i],
        world(0.897, 0.559, 0.389),
        ease(dt, -0.158, 0.023) * (1 - ease(dt, 0.008, 0.323)),
      );
    if (i === post) top.hands[i].y += 0.047 * turn;
    // Both palms stay ahead of the chest as the body steps round the legs.
    actor.reach(top.hands[i], i === inside ? world(0.125, 1.112, 0.33) : world(0.22, 0.95, 0.59), tackle);
    const free = world(i === inside ? 0.485 : 0.94, 0.587, -0.545);
    const slip = world(0.051, 0.28, 0.167 + 0.93 * (scale.x - 0.92) * ease(lower.x, 0.92, 1.1)).lerp(
      world(-0.083, 0.36 + 0.34 * high, -0.022 - 0.21 * high),
      ease(out, -0.058, 0.094),
    );
    actor.reach(top.hands[i], under ? slip : free, release);
    if (under) top.elbows[i].lerp(v(dir * 0.33, 1.67, -0.25), release);
  }
}
