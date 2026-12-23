// Offline, no renderer required. Sample the actual palette that skins the players.
import { readFileSync } from "node:fs";
import { Vector3, Matrix4 } from "../ui/vendor/three/three.module.min.js";
import { positions, official, poseRig, entrance, popFree } from "../ui/js/ringside-pose.mjs";
import { soleOutline, soleDepth } from "../ui/js/ringside-boots.mjs";
import { rampHeight } from "../ui/js/ringside-footwork.mjs";
import { throws, throwPhase } from "../ui/js/ringside-throws.mjs";
import { activePoses } from "../ui/js/ringside-contact.mjs";
import { landing, footprints, canvasDeck, followCanvas } from "../ui/js/ringside-canvas.mjs";
globalThis.window = {};
await import("../ui/js/ringside-match.js");
const M = window.RingsideMatch;
const max = {},
  at = {};
function note(metric, n, desc) {
  if (max[metric] === undefined || n > max[metric]) {
    max[metric] = n;
    at[metric] = desc;
  }
}
const hz = 60;
for (const model of ["male", "female"]) {
  const rest = JSON.parse(
    readFileSync(new URL("../assets/ringside/" + model + ".json", import.meta.url)),
  ).map((p) => new Vector3(...p));
  const matrices = rest.map(() => new Matrix4());
  // Rebuild the actual weighted surface near the canvas. Merely testing
  // the wrist and last hinge misses the ends of extended fingers.
  const mesh = readFileSync(new URL("../assets/ringside/" + model + ".bin", import.meta.url));
  const handPoints = [[], []];
  for (let i = 0; i < mesh.readUInt32LE(0); i++) {
    const at = 4 + i * 24;
    const bones = Array.from(mesh.subarray(at + 16, at + 20));
    const side =
      bones[0] === 7 || (bones[0] >= 17 && bones[0] < 32) ? 0 : bones[0] === 13 || bones[0] >= 32 ? 1 : -1;
    if (side < 0) continue;
    const vertex = [0, 2, 4].map((n) => mesh.readInt16LE(at + n) / 12000);
    const weights = bones.map((j, k) => [matrices[j].elements, mesh[at + 20 + k] / 255]).filter(([, w]) => w);
    handPoints[side].push([...vertex, weights]);
  }
  function skinFloor(side, base, floor) {
    let height = Infinity;
    for (const [x, y, z, weights] of handPoints[side]) {
      let value = base;
      for (const [a, w] of weights) value += w * (a[1] * x + a[5] * y + a[9] * z + a[13]);
      if (floor) {
        let px = 0,
          pz = 0;
        for (const [a, w] of weights) {
          px += w * (a[0] * x + a[4] * y + a[8] * z + a[12]);
          pz += w * (a[2] * x + a[6] * y + a[10] * z + a[14]);
        }
        value -= floor(px, pz);
      }
      height = Math.min(height, value);
    }
    return height;
  }
  function inspect(label, sample, start, stop) {
    let last;
    const jumps = [];
    for (let k = Math.ceil(start * hz); k <= stop * hz; k++) {
      const t = k / hz,
        p = sample(t),
        where = [model, label, t.toFixed(3)].join(" ");
      poseRig(matrices, rest, p);
      const a = rest.map((v, i) =>
        v
          .clone()
          .applyMatrix4(matrices[i])
          .applyAxisAngle(new Vector3(0, 1, 0), p.yaw + Math.PI / 2)
          .add(new Vector3(p.x, p.y - (p.floor || 0), p.z)),
      );
      if (!a.every((v) => Number.isFinite(v.x + v.y + v.z))) throw Error(where);
      // Limbs are fitted before a carried body is turned as a whole, and that
      // turn allows for a width this check leaves out. Measure bones and
      // hinges in the frame they were fitted in, and everything else as seen.
      const undo = p.tumble?.clone().invert();
      const fitted = undo ? rest.map((v, i) => v.clone().applyMatrix4(matrices[i]).applyMatrix4(undo)) : a;
      // Sample the actual transformed sole perimeter independently of
      // the IK floor calculation. The two feet can straddle the deck edge.
      const point = new Vector3();
      let nearest = Infinity;
      for (const side of [0, 1]) {
        const ankle = side ? 16 : 10;
        if (p.rampScale || a[ankle].y < 0.3) {
          for (const [x, z] of soleOutline) {
            point
              .set(side ? -x : x, -soleDepth, z)
              .add(rest[ankle])
              .applyMatrix4(matrices[ankle]);
            const gap = (p.y + point.y) * (p.rampScale || 1) - (p.rampScale ? rampHeight(p.z + point.z) : 0);
            note("sole below surface", -gap, where + " " + side);
            nearest = Math.min(nearest, gap);
          }
        }
        const wrist = 7 + 6 * side;
        if (a[wrist].y < 0.29)
          note("hand below mat", -skinFloor(side, p.y - (p.floor || 0)), where + " " + side);
        if (last)
          for (let j = 19 + 15 * side; j < 32 + 15 * side; j += 3) {
            const relative = a[j].clone().sub(a[wrist]);
            const before = last[j].clone().sub(last[wrist]);
            const step = relative.distanceTo(before);
            note("finger relative step", step, where + " " + j);
            if (step > 0.108 && process.env.VERBOSE) console.log("finger", step.toFixed(3), where, j);
          }
      }
      if (p.rampScale) note("ramp support gap", nearest, where);
      for (const j of [5, 11, 8, 14]) {
        const arm = j === 5 || j === 11;
        const u = fitted[j + 1].clone().sub(fitted[j]),
          l = fitted[j + 2].clone().sub(fitted[j + 1]);
        note(arm ? "elbow flex" : "knee flex", (u.angleTo(l) * 180) / Math.PI, where);
        note(arm ? "arm below mat" : "leg below mat", -Math.min(a[j + 1].y, a[j + 2].y), where);
        note("head pivot below mat", -a[4].y, where);
        note(
          "bone drift",
          Math.max(
            Math.abs(u.length() - rest[j + 1].distanceTo(rest[j])),
            Math.abs(l.length() - rest[j + 2].distanceTo(rest[j + 1])),
          ),
          where,
        );
        if (last)
          for (const i of [j + 1, j + 2]) {
            const d = last[i].distanceTo(a[i]);
            note(["elbow", "wrist", "knee", "ankle"][(arm ? 0 : 2) + i - j - 1] + " step", d, where);
            if (d > 0.145) jumps.push([d.toFixed(3), where, i]);
          }
      }
      last = a;
    }
    if (jumps.length && process.env.VERBOSE) console.log(...jumps.sort().at(-1));
  }
  const teams = [
    [{ uid: "one", look: { style: "Powerhouse" }, fatigue: 30 }],
    [{ uid: "two", look: { style: "Striker" }, fatigue: 55 }],
  ];
  const rigs = [0, 1].map((side) => ({
    joints: rest,
    scale: new Vector3(side ? 1.14 : 0.92, model === "female" ? 0.93 : 1, 1),
  }));
  const m0 = { teams, minutes: 3, move: "kick", winner: 0, finish: "Pin" };
  const run = M.program(m0, true);
  const tracks = [M.timeline(m0, 0), M.timeline(m0, 1)];
  // Rebuild actual post-IK joints in the ring. Both wrists can request a
  // common point even when one arm cannot actually reach that point.
  function ring(p, side, scale) {
    poseRig(matrices, rest, p);
    const sign = side ? -1 : 1;
    return rest.map((joint, i) =>
      joint
        .clone()
        .applyMatrix4(matrices[i])
        .multiply(scale)
        .applyAxisAngle(new Vector3(0, 1, 0), p.yaw + (sign * Math.PI) / 2)
        .add(new Vector3(sign * p.x, p.y * scale.y, sign * p.z)),
    );
  }
  for (const key of ["wristlock", "knee", "cover"]) {
    const source = run.chapters.map((c) => run.at(c.at).beat).find((b) => b?.key === key);
    for (const offense of [0, 1]) {
      const beat = { ...source, offense };
      const frame = (u) => ({ ...run.at(beat.start + u * beat.length), u, beat });
      const actor = (side, f) => {
        return ring(activePoses(m0, tracks, rigs, f, M)[side], side, rigs[side].scale);
      };
      const where = [model, key, offense].join(" ");
      const defender = 1 - offense;
      const sign = offense ? -1 : 1;
      const ref = (f) => official(m0, f.t, M, f);
      if (beat.attempt) inspect("ref " + where, (t) => ref(frame(t / beat.length)), 0, beat.length - 1 / hz);
      if (key === "cover") {
        const shoulder = offense ? 11 : 5;
        for (const u of beat.attempt.counts) {
          const f = frame(u);
          const a = actor(offense, f),
            d = actor(defender, f);
          // Measure the gripping fingers. The wrist passes under the shin.
          note("grip to knee", a[offense ? 40 : 25].distanceTo(d[offense ? 15 : 9]), where);
          note("shoulder imbalance", Math.abs(d[5].y - d[11].y), where);
          const hand = ring(ref(f), 0, new Vector3(1, 1, 1))[offense ? 13 : 7];
          note("slap height", hand.y, where);
        }
        const raised = actor(defender, frame(beat.attempt.escape + 0.022));
        const flat = actor(defender, frame(beat.attempt.counts[1]));
        note("shoulder lift shortfall", Math.max(0, 0.16 - (raised[shoulder].y - flat[shoulder].y)), where);
      } else if (key === "wristlock") {
        const rope = new Vector3(sign * 1.8, 1.289, -sign * (2.44 * Math.SQRT2 - 1.8));
        const hand = actor(defender, frame(beat.attempt.escape))[13];
        note("rope to wrist", hand.distanceTo(rope), where);
      } else {
        const impact = beat.hits[0][0];
        const plant = actor(offense, frame(impact))[10];
        for (let n = -5; n <= 5; n++)
          note("support foot slide", actor(offense, frame(impact + n / 100))[10].distanceTo(plant), where);
      }
      if (key !== "cover") {
        for (let i = 30; i <= (key === "knee" ? 45 : 63); i++) {
          const f = frame(i / 100);
          const a = actor(offense, f),
            d = actor(defender, f);
          note("locked wrist gap", key === "knee" ? a[7].distanceTo(d[13]) : a[13].distanceTo(d[7]), where);
        }
      }
    }
  }
  // The pop-up powerbomb is chosen for agile receivers. The fixture's
  // powerbomb is the classic one, so replay the same beat in both forms.
  for (const [key, form] of [["suplex"], ["powerbomb"], ["powerbomb", "popup"], ["chokeslam"]]) {
    const source = run.chapters.map((c) => run.at(c.at).beat).find((b) => b?.key === key);
    for (const offense of [0, 1]) {
      const beat = { ...source, offense, ...(form && { form }) };
      const label = form ? key + " " + form : key;
      let anchor;
      // Include the entire knee drive up to the final release, even
      // when a longer grip moves the top of the lift later in the beat.
      // The chokeslam holds the throat long before the other hand takes the hip.
      const start =
        key === "chokeslam" ? beat.landing - 1.6 / beat.length : 0.319 * (key === "suplex" ? 0.79 : 1);
      const release = beat.landing - throws[key].drop / beat.length;
      for (let k = 0; k <= 60; k++) {
        const u = start + (k / 60) * (release - start);
        const f = { ...run.at(beat.start + u * beat.length), beat, u };
        const pose = activePoses(m0, tracks, rigs, f, M)[offense];
        const actual = ring(pose, offense, rigs[offense].scale);
        // The chokeslam goes up on the toes, so follow the toe of each boot.
        const { scale } = rigs[offense];
        const sign = offense ? -1 : 1;
        const planted = [10, 16].map((j) =>
          key === "chokeslam"
            ? new Vector3(0, -soleDepth, 0.25)
                .add(rest[j])
                .applyMatrix4(matrices[j])
                .multiply(scale)
                .applyAxisAngle(new Vector3(0, 1, 0), pose.yaw + (sign * Math.PI) / 2)
                .add(new Vector3(sign * pose.x, pose.y * scale.y, sign * pose.z))
            : actual[j],
        );
        // Measure solved hands in rig space against the moving grip surfaces.
        // Test individual finger roots and distal pivots instead of relying on
        // requested wrist targets, which can exceed the arm's reach.
        // The pop-up lets go at the top of the toss and catches the thighs.
        if (form && popFree(throwPhase(key, u, beat.length, form)) > 0) continue;
        for (const i of [0, 1]) {
          const pad = pose.grips?.[i];
          if (!pad || pad.weight < 0.99) throw Error(`Missing grip ${model} ${label} ${offense} ${i}`);
          const hand = (j) => rest[j].clone().applyMatrix4(matrices[j]);
          const palm = hand(7 + 6 * i).lerp(hand(23 + 15 * i), 0.7);
          const gap = (point) => Math.abs(point.distanceTo(pad.center) - pad.radius);
          let closest = gap(palm);
          for (let j = 17 + 15 * i; j < 32 + 15 * i; j += 3)
            closest = Math.min(closest, gap(hand(j)), gap(hand(j + 2)));
          if (k >= 48) note("grip surface gap", closest, [model, label, offense, i, u.toFixed(3)].join(" "));
        }
        // The toe tip settles onto the canvas as the heel comes up.
        if (key === "chokeslam")
          for (const [n, toe] of planted.entries()) {
            note("toe off canvas", Math.abs(toe.y), [model, label, offense, n, u.toFixed(3)].join(" "));
            toe.y = 0;
          }
        anchor ??= planted;
        for (const [n, j] of [10, 16].entries())
          note(
            "lift foot slide",
            planted[n].distanceTo(anchor[n]),
            [model, label, offense, j, u.toFixed(3)].join(" "),
          );
      }
      if (form === "popup") {
        // Capsules around the receiver's legs against the attacker's arms,
        // legs and trunk. The forearm rests on the thigh it holds, so stop
        // a hand's width short of each wrist.
        const capsule = (P, a, b, n, keep = n) =>
          Array.from({ length: keep + 1 }, (_, s) => P[a].clone().lerp(P[b], s / n));
        for (let k = Math.ceil(0.2 * hz * beat.length); k <= 0.8 * hz * beat.length; k++) {
          const u = k / hz / beat.length;
          const f = { ...run.at(beat.start + u * beat.length), beat, u };
          const pair = activePoses(m0, tracks, rigs, f, M);
          const A = ring(pair[offense], offense, rigs[offense].scale);
          const B = ring(pair[1 - offense], 1 - offense, rigs[1 - offense].scale);
          const legs = [
            [8, 9, 0.075],
            [9, 10, 0.055],
            [14, 15, 0.075],
            [15, 16, 0.055],
          ].map(([a, b, r]) => [capsule(B, a, b, 8), r]);
          const torso = rigs[offense].scale.x * 0.06 + 0.088;
          const parts = [
            [capsule(A, 5, 6, 8), 0.05],
            [capsule(A, 6, 7, 8, 7), 0.042],
            [capsule(A, 11, 12, 8), 0.05],
            [capsule(A, 12, 13, 8, 7), 0.042],
            [capsule(A, 8, 9, 8), 0.08],
            [capsule(A, 9, 10, 8), 0.058],
            [capsule(A, 14, 15, 8), 0.08],
            [capsule(A, 15, 16, 8), 0.058],
            [[A[0], A[2], A[2].clone().lerp(A[3], 0.63)], torso],
            [[A[3]], 0.102],
            [[A[4]], 0.123],
          ];
          let depth = -Infinity;
          for (const [P, r] of legs)
            for (const [Q, s] of parts)
              for (const x of P) for (const y of Q) depth = Math.max(depth, r + s - x.distanceTo(y));
          note("pop-up leg overlap", depth, [model, offense, u.toFixed(3)].join(" "));
        }
      }
      const receiver = 1 - offense;
      for (const variant of [-1, 1]) {
        const atRecovery = (phase) => {
          const u = phase * (key === "suplex" ? 0.79 : 1);
          const f = { ...run.at(beat.start + u * beat.length), beat: { ...beat, variant }, u };
          const p = activePoses(m0, tracks, rigs, f, M)[receiver];
          return ring(p, receiver, rigs[receiver].scale);
        };
        const where = [model, label, offense, variant].join(" ");
        const wrist = variant > 0 ? 7 : 13;
        const ankle = variant > 0 ? 10 : 16;
        const backKnee = variant > 0 ? 15 : 9;
        const post = atRecovery(0.744)[wrist];
        const plant = atRecovery(0.808)[ankle];
        note("posted wrist height", post.y, where);
        note("posted wrist slide", post.distanceTo(atRecovery(0.757)[wrist]), where);
        note("recovery boot slide", plant.distanceTo(atRecovery(0.826)[ankle]), where);
        note("trailing knee height", atRecovery(0.853)[backKnee].y, where);
      }
    }
  }
  // The rigid-floor audit above cannot detect a hand floating over a dent
  // or a ripple travelling up through the fingers. Check both hands against
  // the live triangles, including the delayed slap and the mirrored pose.
  const deck = canvasDeck();
  for (const [key, form] of [
    ["powerbomb"],
    ["powerbomb", "popup"],
    ["powerbomb", "spinebuster"],
    ["powerbomb", "driver"],
    ["powerbomb", "cutter"],
    ["chokeslam"],
    ["suplex"],
    ["rebound"],
    ["dropkick"],
  ]) {
    const source = run.chapters.map((c) => run.at(c.at).beat).find((b) => b?.key === key);
    for (const offense of [0, 1])
      for (const variant of [-1, 1]) {
        const beat = { ...source, offense, variant, ...(form && { form }) };
        const frame = (dt) => ({ ...run.at(beat.start), beat, u: beat.landing + dt / beat.length });
        const hit = landing(m0, frame(0), M);
        const loads = footprints(hit, activePoses(m0, tracks, rigs, hit.frame, M), rigs);
        const where = [model, form ? key + " " + form : key, offense, variant].join(" ");
        let nearest = Infinity;
        for (let k = 0; k <= 0.6 * hz; k++) {
          const f = frame(k / hz);
          deck.update(landing(m0, f, M), loads);
          const pair = activePoses(m0, tracks, rigs, f, M);
          for (const [side, p] of pair.entries()) {
            const { scale } = rigs[side];
            followCanvas(p, scale, side, deck.height, rigs[side].joints);
            poseRig(matrices, rest, p);
            for (const i of [0, 1]) {
              const gap = skinFloor(i, p.y, p.canvasFloor) * scale.y;
              if (side !== offense && k <= 3) nearest = Math.min(nearest, gap);
              note("hand below canvas", -gap, where + " " + k);
              const ankle = i ? 16 : 10;
              for (const [x, z] of soleOutline) {
                const v = new Vector3(i ? -x : x, -soleDepth, z)
                  .add(rest[ankle])
                  .applyMatrix4(matrices[ankle]);
                const clearance = (p.y + v.y - p.canvasFloor(v.x, v.z)) * scale.y;
                note("sole below canvas", -clearance, where + " " + k);
              }
            }
          }
        }
        // In a sit-out the arms are held or hanging, so no palm slaps the mat.
        if (form !== "driver") note("landing palm gap", nearest, where);
      }
  }
  // Compare actual retargeted wrist pivots, not just the requested targets.
  for (const key of ["turn", "drag"]) {
    const beat = run.chapters.map((e) => run.at(e.at).beat).find((b) => b?.key === key);
    const pairRigs = rigs.map(({ scale, joints }, side) => ({
      joints,
      scale: new Vector3(scale.x, side ? scale.y : 1, scale.z),
    }));
    for (let k = Math.ceil(0.235 * hz * beat.length); k <= 0.7 * hz * beat.length; k++) {
      const f = run.at(beat.start + k / hz);
      const pair = activePoses(m0, tracks, pairRigs, f, M).map((p, side) => {
        const { scale } = pairRigs[side];
        const index = key === "drag" && side !== beat.offense ? 7 : 13;
        return ring(p, side, scale)[index];
      });
      note("paired wrist gap", pair[0].distanceTo(pair[1]), [model, key, (k / hz).toFixed(3)].join(" "));
    }
  }
  for (const side of [0, 1]) {
    for (const { at } of run.chapters) {
      const beat = run.at(at).beat;
      if (beat?.key)
        inspect(
          beat.key + " " + side,
          (t) => {
            return activePoses(m0, tracks, rigs, run.at(t + at), M)[side];
          },
          0,
          beat.length - 1 / hz,
        );
      if (beat?.walk === side)
        inspect("entrance", (t) => entrance(run.at(at + t), 0, rigs[side].scale), 0, 6.99);
      if (beat?.key === "cover")
        for (const offense of [0, 1]) {
          // The fixture has no move book. Give its pin a sunset flip's timing.
          const after = (sec) => 0.36 + sec / beat.length;
          const attempt = { impact: 0.36, counts: [after(1.1), after(1.88)], escape: after(2.45) };
          const flip = { ...beat, offense, form: "sunset", landing: 0.36, attempt };
          const frame = (t) => ({ ...run.at(t + at), beat: flip, u: t / flip.length });
          inspect(
            ["cover sunset", offense, side].join(" "),
            (t) => activePoses(m0, tracks, rigs, frame(t), M)[side],
            0,
            beat.length - 1 / hz,
          );
        }
      if (beat?.key === "powerbomb")
        for (const offense of [0, 1]) {
          for (const form of ["popup", "spinebuster", "driver", "cutter"]) {
            const pop = { ...beat, offense, form };
            inspect(
              ["powerbomb", form, offense, side].join(" "),
              (t) =>
                activePoses(m0, tracks, rigs, { ...run.at(t + at), beat: pop, u: t / pop.length }, M)[side],
              0,
              beat.length - 1 / hz,
            );
          }
        }
    }
  }
  for (const [move, finish, tags] of [
    ["power", "Pin"],
    ["kick", "Pin"],
    ["aerial", "Pin"],
    ["power", "Submission"],
    ["kick", "DQ"],
    ["power", "Pin", true],
  ]) {
    const m = { move, finish, tags, winner: 0 };
    const finishTracks = [M.timeline(m, 0), M.timeline(m, 1)];
    for (const s of [0, 1]) {
      const track = finishTracks[s];
      for (const member of tags ? [0, 1] : [0])
        inspect(
          [move, finish, s, tags ? "tag" + member : ""].join(" "),
          (t) =>
            tags && member !== +(t >= M.tagAt)
              ? positions(m, s, track, t, M, member)
              : activePoses(m, finishTracks, rigs, { t }, M, member)[s],
          1.5,
          25.55,
        );
    }
    inspect("official " + finish, (t) => official(m, t, M), 1.5, 25.55);
  }
}
// Hinge caps and floor clearance apply to pivots. The step budgets include
// high-speed falling bodies and are regression thresholds, not clinical norms.
const limits = {
  "grip to knee": 0.155,
  "shoulder imbalance": 0.015,
  "slap height": 0.08,
  "shoulder lift shortfall": 0,
  "rope to wrist": 0.06,
  "support foot slide": 0.02,
  "lift foot slide": 0.005,
  "toe off canvas": 0.01,
  "grip surface gap": 0.04,
  // Brushing contact: the forearm on the thigh it holds, the thighs on the
  // shoulders and the knees passing the attacker's thighs on the jump.
  "pop-up leg overlap": 0.04,
  "posted wrist height": 0.08,
  "posted wrist slide": 0.01,
  "recovery boot slide": 0.03,
  "trailing knee height": 0.12,
  "hand below canvas": 0,
  "sole below canvas": 0.0005,
  "landing palm gap": 0.015,
  "sole below surface": 0.0005,
  "ramp support gap": 0.002,
  "locked wrist gap": 0.06,
  "paired wrist gap": 0.1,
  "elbow flex": 145,
  "knee flex": 135,
  "bone drift": 0,
  "hand below mat": 0,
  "finger relative step": 0.115,
  "arm below mat": 0,
  "leg below mat": 0,
  "head pivot below mat": 0,
  "elbow step": 0.165,
  "wrist step": 0.19,
  "ankle step": 0.19,
  "knee step": 0.2,
};
for (const [key, limit] of Object.entries(limits)) {
  const value = max[key];
  console.log(key.padEnd(24), value.toFixed(4), at[key]);
  if (!(value <= limit + 1e-6)) {
    console.error("Exceeded", key, limit);
    process.exitCode = 1;
  }
}
