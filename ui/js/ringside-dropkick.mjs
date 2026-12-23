// A standing two-foot dropkick. Sample from the match clock so a seek
// through takeoff, contact or either landing reproduces the same pose.
import { Vector3 } from "../vendor/three/three.module.min.js";
import { footwork } from "./ringside-footwork.mjs";
import { soleDepth } from "./ringside-boots.mjs";

const v = (x, y, z) => new Vector3(x, y, z);
const across = v(1, 0, 0);
const mix = (a, b, u) => a + (b - a) * u;
const unit = (u) => Math.min(1, Math.max(0, u));
function smooth(t, a, b) {
  const u = unit((t - a) / (b - a));
  return u * u * (3 - 2 * u);
}
const pulse = (t, a, b, c, d) => smooth(t, a, b) * (1 - smooth(t, c, d));
const sinceHit = ({ beat, u }) => (u - beat.hits[0][0]) * beat.length;

// Present the broad part of both soles on the pectorals. Refit the
// ankle targets to the other rig's actual chest and shoulder width.
export function kickContact(a, b, frame) {
  const w = pulse(sinceHit(frame), -0.092, -0.004, 0.017, 0.072);
  if (!w) return;
  const lateral = b.shoulders[1].clone().sub(b.shoulders[0]);
  const chest = b.chest.clone();
  chest.x += (frame.beat.offense ? 1 : -1) * 0.235;
  chest.y -= 0.066;
  for (const i of [0, 1]) {
    const ankle = chest.clone().addScaledVector(lateral, i ? -0.25 : 0.25);
    a.reach(a.p.feet[i], ankle, w);
  }
}

export function dropkick(p, lead, frame, scale) {
  const { beat, u } = frame;
  const t = sinceHit(frame);
  const elapsed = (u - beat.landing) * beat.length;
  const fall = unit((u - beat.hits[0][0]) / (beat.landing - beat.hits[0][0]));
  const side = lead ? beat.variant : -beat.variant;
  // Take a step back for clearance, then close the distance again once
  // both wrestlers have regained their feet. Keep both boots on the load.
  const start = lead ? -1.203 : -0.646;
  const end = lead ? -0.754 : -1.486;
  function path(time) {
    const away = smooth(time, -0.262 * beat.length, -0.803);
    const returnToGuard = smooth(time, 2.46, 0.46 * beat.length);
    const x = time < 0 ? mix(-0.68, start, away) : mix(end, -0.68, returnToGuard);
    return { x, y: 0.919, z: 0, yaw: 0 };
  }
  Object.assign(p, path(t));
  footwork(p, path, t, scale);
  const coil = lead ? pulse(t, -0.781, -0.454, -0.424, -0.276) : 0;
  const spring = lead ? smooth(t, -0.456, -0.28) : 0;
  const guard = pulse(t, -0.636, -0.26, -0.053, 0.219);
  const set = pulse(t, -0.807, -0.547, 0.02, 0.191);
  const age = elapsed - (lead ? 0 : 0.242);
  const sit = pulse(age, 0.429, 0.918, 1.081, 1.344);
  const kneel = pulse(age, 0.837, 1.23, 1.359, 1.769);
  const stand = smooth(age, 0.933, 1.779);
  const down = smooth(t, lead ? -0.284 : 0, lead ? 0.055 : 0.418) * (1 - smooth(age, 0.438, 1.258));
  const mat = pulse(elapsed, -0.271, -0.043, 0.568, 1.176);
  const bend = pulse(age, 0.503, 0.856, 1.37, 1.836);

  // Unwind the squat into a short ballistic arc. The hips stop advancing
  // when the legs extend. The receiver gives ground only after impact.
  const advance = smooth(t, -0.485, 0.085);
  const retreat = smooth(t, 0.014, 0.524);
  const turn = pulse(age, 0.356, 0.793, 1.06, 1.48);
  if (t > -0.55 && elapsed < 1.96) {
    p.x = lead ? start + 0.756 * advance + (end - start - 0.756) * retreat : mix(start, end, retreat);
  }
  const lift = lead ? 0.388 * (1 - (1 - unit((t + 0.28) / 0.28)) ** 2) : 0;
  const impact = pulse(elapsed, 0, 0.022, 0.027, 0.075);
  const bounce = pulse(elapsed, 0.024, 0.131, 0.154, 0.319);
  const height = mix(0.919 + lift, 0.15, fall ** 2);
  p.y =
    mix(p.y, height - 0.011 * impact + 0.035 * bounce + 0.108 * sit, smooth(t, -0.72, -0.39) * (1 - stand)) -
    0.273 * coil;
  p.pitch = (-Math.PI / 2) * down + 0.213 * kneel;
  p.spine +=
    0.326 * coil + 0.203 * spring * (1 - smooth(t, 0.059, 0.348)) - 0.063 * mat + 0.316 * sit + 0.245 * kneel;
  p.twist = mix(p.twist, 0, smooth(t, -0.441, -0.176) * (1 - stand)) + side * 0.342 * turn;
  p.look += side * 0.238 * turn;
  p.nod += 0.235 * down + 0.133 * impact;
  for (const i of [0, 1]) {
    const d = i ? -1 : 1;
    const first = d === side;
    const lag = first ? 0 : 0.056;
    const hand = p.hands[i],
      foot = p.feet[i];
    const fold = smooth(age, 0.826, 1.282);
    const arc = first ? 0 : 4 * fold * (1 - fold);
    const draw = pulse(t, -0.734, -0.402, -0.323, -0.116);
    if (lead) {
      // Swing the arms back past the outside of the thighs.
      hand.lerp(v(d * 0.4, 0.1, -0.13), draw);
      p.elbows[i].lerp(v(d * 0.7, 0.1, -1), draw);
      hand.lerp(v(d * 0.358, 0.244, 0.448), spring * (1 - smooth(t, 0.029, 0.265)));
    } else hand.lerp(v(d * 0.376, 0.154, 0.266), guard);
    const slap = pulse(elapsed, -0.089, 0.009, 0.026, 0.126);
    const palm = pulse(elapsed, 0.03 + lag, 0.14 + lag, 0.175 + lag, 0.394 + lag);
    hand.lerp(v(d * 0.508, 0.167, -0.056 - 0.036 * slap + 0.112 * palm), mat);
    if (!first) hand.lerp(v(d * 0.18, lead ? 0.131 : 0.31, 0.352), turn);
    // Push up off the front knee. The other arm hangs free.
    hand.lerp(first ? v(d * 0.3, 0.4, 0.33) : v(d * 0.287, 0.108, 0.403), kneel);
    hand.applyAxisAngle(across, p.pitch);
    // The second heel sweeps through under its own forearm.
    if (!first) hand.y += 0.2 * bend * arc;
    if (first) {
      const post = pulse(age, 0.471, 0.725, 0.79, 1.255);
      hand.lerp(v(d * 0.339, 0.061 - p.y, -0.132), post);
      // Off the mat, the hand comes round the outside of the raised thigh.
      if (age > 0.79) hand.x += d * 0.9 * post * (1 - post);
      p.tension[i] += 0.4 * post;
    }
    p.elbows[i].x += d * (mat + 0.624 * sit);
    p.curl[i] = mix(p.curl[i], 0.104, Math.max(mat, turn));

    // Keep the push-off stationary, draw both knees up before straightening
    // and fold them again as the boots recoil from the chest.
    const held = v(d * 0.179, soleDepth - p.y, start - p.x + d * 0.084);
    foot.lerp(held, set);
    p.shoe[i] *= 1 - set;
    if (lead) {
      const clear = smooth(t, -0.3, -0.098) * (1 - smooth(age, 0.617, 0.837));
      const extend = pulse(t, -0.152, -0.005, 0.015, 0.222);
      foot.lerp(v(d * 0.134, -0.231, 0.398), clear);
      foot.lerp(v(d * 0.112, -0.026, 0.864), extend);
      p.shoe[i] = mix(p.shoe[i], -Math.PI / 2 - p.pitch, extend);
      p.toe[i] *= 1 - extend;
    }
    const kick = pulse(elapsed, -0.08, 0.121 + lag, 0.159 + lag, 0.524 + lag) * (first ? 1 : 0.707);
    const heel = v(d * 0.185, -0.884 + 0.214 * kick, -0.037 + 0.425 * kick).applyAxisAngle(across, p.pitch);
    const free = smooth(t, lead ? 0.084 : 0.052, lead ? 0.369 : 0.341);
    foot.lerp(heel, free * (1 - smooth(age, 0.838, 1.342)));
    p.shoe[i] += 0.198 * kick;
    const step = first ? mix(0.518, 0.329, fold) : mix(0.441, -0.372, fold);
    foot.lerp(v(d * (0.214 + 0.289 * arc), soleDepth - p.y + 0.051 * arc, step), bend);
    p.shoe[i] = mix(p.shoe[i], -p.pitch + (first ? 0 : 0.745 * fold), bend);
    p.knees[i].x += d * 0.42 * bend;
    if (!first) p.knees[i].lerp(v(d * 0.242, -1.34, 0.8), smooth(age, 1.104, 1.354) * bend);
  }
  return p;
}
