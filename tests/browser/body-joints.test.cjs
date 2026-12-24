// The skeleton the skin hangs on: people's proportions, limbs that stay the same
// size wherever they point, and nothing that jumps, all from the shipped files.
const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const vm = require("node:vm");

const frames = ["male", "female"],
  builds = ["Lean", "Athletic", "Heavy"];

async function setup(t) {
  const T = await import("../../ui/vendor/three/three.module.min.js");
  const { wrestler } = await import("../../ui/js/ringside-model.mjs");
  const { poseRig, stance } = await import("../../ui/js/ringside-pose.mjs");
  const { rigJoint, drawnCount } = await import("../../ui/js/ringside-flesh.mjs");
  t.mock.method(T.TextureLoader.prototype, "loadAsync", async () => new T.Texture());
  t.mock.method(
    globalThis,
    "fetch",
    async (file) => new Response(readFileSync(resolve(__dirname, "../../ui", file))),
  );
  const dress = (frame, build, extra, uid = frame + build) =>
    wrestler({
      uid,
      look: { frame, build, wear: "Trunks", hair: "Crop", skin: "#bd714a", gear: "#00afbf", ...extra },
    });
  return { T, dress, poseRig, stance, rigJoint, drawnCount };
}

// The skin of an actor in metres, posed or as it is packed, and a tape to put
// round it: the length of the hull of the cut at `at` across `along`, through
// the triangles that belong to the given joints of the rig.
function tape(T, actor, rigJoint, posed) {
  const { position, joints, weights } = actor.body.children[0].geometry.attributes,
    index = actor.body.children[0].geometry.index;
  const palette = actor.drawn.matrices,
    v = new T.Vector3();
  const points = Array.from({ length: position.count }, (_, i) => {
    v.fromBufferAttribute(position, i);
    if (!posed) return v.clone().multiply(actor.body.scale);
    const p = new T.Vector3();
    for (let k = 0; k < 4; k++) {
      const w = weights.getComponent(i, k);
      if (w) p.addScaledVector(v.clone().applyMatrix4(palette[joints.getComponent(i, k)]), w);
    }
    return p.multiply(actor.body.scale);
  });
  const share = (i, set) => {
    let sum = 0;
    for (let k = 0; k < 4; k++)
      if (set.includes(rigJoint(joints.getComponent(i, k)))) sum += weights.getComponent(i, k);
    return sum;
  };
  function round(at, along, set) {
    const n = along.clone().normalize();
    const e = Math.abs(n.y) > 0.9 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0);
    e.addScaledVector(n, -e.dot(n)).normalize();
    const f = n.clone().cross(e);
    const cut = [];
    for (let k = 0; k < index.count; k += 3) {
      const tri = [0, 1, 2].map((c) => index.getX(k + c));
      const d = tri.map((i) => v.subVectors(points[i], at).dot(n));
      if (d.every((x) => x > 0) || d.every((x) => x <= 0)) continue;
      if (tri.some((i) => share(i, set) < 0.5)) continue;
      for (let c = 0; c < 3; c++) {
        const [x, y] = [d[c], d[(c + 1) % 3]];
        if (x > 0 === y > 0) continue;
        v.lerpVectors(points[tri[c]], points[tri[(c + 1) % 3]], x / (x - y)).sub(at);
        cut.push([v.dot(e), v.dot(f)]);
      }
    }
    cut.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const half = (list) => {
      const hull = [];
      for (const q of list) {
        while (hull.length > 1) {
          const [a, b] = hull.slice(-2);
          if ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]) > 0) break;
          hull.pop();
        }
        hull.push(q);
      }
      return hull.slice(0, -1);
    };
    const hull = [...half(cut), ...half(cut.reverse())];
    return hull.reduce((sum, q, i) => {
      const next = hull[(i + 1) % hull.length];
      return sum + Math.hypot(q[0] - next[0], q[1] - next[1]);
    }, 0);
  }
  return { points, share, round };
}

// What the tape says on people of a given height and weight, in centimetres: a
// straight line through the logarithms of everybody in the US Army's 2012 survey
// (ANSUR II, 4082 men and 1986 women). docs/RINGSIDE.md says more.
const survey = {
  male: {
    chest: [4.945, -0.492, 0.508],
    waist: [5.564, -0.823, 0.728],
    hip: [3.897, -0.248, 0.452],
    thigh: [4.37, -0.538, 0.573],
    calf: [3.451, -0.315, 0.416],
    neck: [4.071, -0.377, 0.351],
  },
  female: {
    chest: [5.252, -0.57, 0.523],
    waist: [5.994, -0.897, 0.719],
    hip: [4.188, -0.296, 0.462],
    thigh: [4.422, -0.535, 0.576],
    calf: [3.106, -0.239, 0.411],
    neck: [3.395, -0.232, 0.305],
  },
};
// How far a wrestler may be from the average of their size. Muscle goes to the
// chest and the neck, and leaves the waist narrow; the tape for the thigh lies a
// little lower here than in the survey.
const room = {
  chest: [0.93, 1.13],
  waist: [0.74, 1.02],
  hip: [0.93, 1.07],
  thigh: [0.84, 1.05],
  calf: [0.92, 1.08],
  neck: [0.87, 1.08],
};

test("bodies have the measurements of real people of their height and weight", async (t) => {
  const { T, dress, rigJoint } = await setup(t);
  const { measured } = await import("../../ui/js/ringside-physique.mjs");
  const trunk = [0, 1, 2, 3, 8, 14];
  const seen = new Set();
  for (const frame of frames)
    for (const [build, style] of [
      ["Lean", "High flyer"],
      ["Athletic", "Technician"],
      ["Heavy", "Powerhouse"],
      ["Heavy", "Brawler"],
      ["Heavy", "Monster"],
    ]) {
      // A name that turns out to be the kind the style is best known for.
      const kind =
        { Lean: "flyer", Athletic: "rounder" }[build] ?? { Powerhouse: "power", Brawler: "brawler" }[style];
      let who,
        n = 0;
      do who = [frame, build, style, n++].join("-");
      while (measured(who, { build, style }, frame === "female").kind !== (kind ?? "giant"));
      const actor = await dress(frame, build, { style }, who);
      const size = measured(who, { build, style }, frame === "female");
      seen.add(frame + size.kind);
      const { round } = tape(T, actor, rigJoint);
      const at = actor.drawn.joints.map((p) => p.clone().multiply(actor.body.scale));
      const life = size.height / (frame === "male" ? 1.872 : 1.816);
      const level = (from, to, best = Math.max) => {
        const sizes = [];
        for (let y = from; y <= to; y += 0.02)
          sizes.push(round(new T.Vector3(0, y, 0), new T.Vector3(0, 1, 0), trunk));
        return life * best(...sizes);
      };
      const limb = (i, j, from, to, best = Math.max) => {
        const sizes = [];
        for (let u = from; u <= to; u += 0.1)
          sizes.push(round(at[i].clone().lerp(at[j], u), at[j].clone().sub(at[i]), i === 3 ? [3, 4] : [i]));
        return life * best(...sizes);
      };
      const y = actor.body.scale.y;
      const found = {
        chest: level(0.3 * y, 0.42 * y),
        waist: level(0.12 * y, 0.24 * y, Math.min),
        hip: level(-0.08 * y, 0.06 * y),
        thigh: limb(8, 9, 0.2, 0.5),
        calf: limb(9, 10, 0.1, 0.5),
        neck: limb(3, 4, 0.3, 0.7, Math.min),
      };
      for (const [part, [a, b, c]] of Object.entries(survey[frame])) {
        const usual = Math.exp(a + b * Math.log(size.height) + c * Math.log(size.weight));
        const [least, most] = room[part],
          ratio = found[part] / usual;
        const label = `${who} ${size.height} cm ${size.weight} kg: ${part} ${found[part].toFixed(1)} cm`;
        assert.ok(ratio > least && ratio < most, `${label}, ${ratio.toFixed(2)} of ${usual.toFixed(1)}`);
      }
      // The upper arm is the longer of the two bones, and the shoulder joints
      // are as far apart as people's.
      assert.ok(at[5].distanceTo(at[6]) > 1.05 * at[6].distanceTo(at[7]), who + " arm");
      const between = 200 * at[5].x;
      const [least, most] = frame === "male" ? [37, 45] : [33, 40];
      assert.ok(between > least && between < most, `${who} shoulders ${between}`);
      actor.dispose();
    }
  assert.equal(seen.size, 10, "all five kinds of both: " + [...seen]);
});

// Where the hand goes for each direction, in metres from the rig's shoulder: well
// within reach, from hanging to overhead.
const reaches = {
  down: [0.1, -0.5, 0.05],
  side: [0.52, 0, 0.05],
  forward: [0, -0.02, 0.52],
  up: [0.08, 0.52, 0.02],
};

test("an arm is as long and as thick wherever it points, and does not pinch at the shoulder", async (t) => {
  const { T, dress, poseRig, stance, rigJoint } = await setup(t);
  for (const frame of frames)
    for (const build of builds) {
      const actor = await dress(frame, build);
      const { scale } = actor.body;
      const lengths = [],
        girths = [],
        roots = [];
      for (const hand of Object.values(reaches)) {
        const pose = stance();
        Object.assign(pose, { spine: 0, twist: 0, pitch: 0 });
        for (const i of [0, 1])
          pose.hands[i]
            .set(i ? -hand[0] : hand[0], hand[1], hand[2])
            .divide(scale)
            .add(actor.rig.joints[5 + 6 * i]);
        poseRig(actor.rig.bones, actor.rig.joints, pose);
        actor.drawn.update(actor.rig.bones);
        const [shoulder, elbow] = [5, 6].map((j) =>
          actor.drawn.joints[j].clone().applyMatrix4(actor.drawn.matrices[j]).multiply(scale),
        );
        const bone = elbow.clone().sub(shoulder);
        const { round } = tape(T, actor, rigJoint, true);
        lengths.push(bone.length());
        girths.push(round(shoulder.clone().addScaledVector(bone, 0.6), bone, [5]));
        roots.push(round(shoulder.clone().addScaledVector(bone, 0.4), bone, [5]));
      }
      const spread = (list) => Math.max(...list) / Math.min(...list);
      const label = `${frame} ${build}`;
      assert.ok(spread(lengths) < 1.12, `${label} upper arm from ${lengths}`);
      assert.ok(spread(girths) < 1.06, `${label} middle of the arm from ${girths}`);
      assert.ok(spread(roots) < 1.2, `${label} top of the arm from ${roots}`);
      actor.dispose();
    }
});

test("the drawn hands, feet, chest and hips are where the match has them, and nothing jumps", async (t) => {
  const { dress, rigJoint, drawnCount } = await setup(t);
  const { activePoses } = await import("../../ui/js/ringside-contact.mjs");
  const window = {};
  vm.runInNewContext(readFileSync(resolve(__dirname, "../../ui/js/ringside-match.js"), "utf8"), { window });
  const M = window.RingsideMatch;
  const teams = ["one", "two"].map((uid) => [{ uid, name: uid, look: { style: "Brawler" }, fatigue: 20 }]);
  const match = { teams, minutes: 6, winner: 0, finish: "Pin", move: "body" };
  const run = M.program(match, true),
    tracks = teams.map((_, i) => M.timeline(match, i));
  const pair = [await dress("male", "Heavy"), await dress("female", "Lean")];
  const rigs = pair.map((actor) => actor.rig);
  const turn = (a, b) => {
    const [p, q] = [a.elements, b.elements];
    let far = 0;
    for (const c of [0, 1, 2])
      far = Math.max(
        far,
        Math.hypot(p[4 * c] - q[4 * c], p[4 * c + 1] - q[4 * c + 1], p[4 * c + 2] - q[4 * c + 2]),
      );
    return far;
  };
  for (const beat of run.chapters.map((c) => run.at(c.at).beat).filter((b) => b?.key)) {
    const before = [null, null];
    for (let n = 0; n / 60 < beat.length; n++) {
      const frame = run.at(beat.start + n / 60);
      const poses = activePoses(match, tracks, rigs, frame, M);
      pair.forEach(({ drawn, rig, update }, i) => {
        update(poses[i], i, frame.time, true);
        if (n % 6 === 0)
          for (const j of [0, 2, 7, 10, 13, 16]) {
            const [drawnAt, rigAt] = [
              drawn.joints[j].clone().applyMatrix4(drawn.matrices[j]),
              rig.joints[j].clone().applyMatrix4(rig.bones[j]),
            ];
            assert.ok(drawnAt.distanceTo(rigAt) < 1e-4, `${beat.key} joint ${j} at ${frame.time}`);
          }
        const now = [drawn.matrices, rig.bones].map((list) => list.map((m) => m.clone()));
        if (before[i]) {
          // A joint in between never turns much faster than the limb it serves.
          const steps = now[1].map((m, j) => turn(m, before[i][1][j]));
          const first = rig.bones.length;
          for (let j = first; j < drawnCount; j++) {
            const limb = (j < first + 10 ? 5 : 8) + 6 * ((j - first) % 2);
            const near = Math.max(...[0, 1, 2, limb, limb + 1, limb + 2].map((k) => steps[k]));
            const step = turn(now[0][j], before[i][0][j]);
            const label = `${beat.key} joint ${j} at ${frame.time}: ${step} by ${near}`;
            assert.ok(step < 0.045 + 1.5 * near, label);
          }
        }
        before[i] = now;
      });
    }
  }
  pair.forEach((actor) => actor.dispose());
});

test("trunks, tights and shorts are worn at the waist, level all round, on every body", async (t) => {
  const { dress } = await setup(t);
  const { navel, pieces } = await import("../../ui/js/ringside-outfit.mjs");
  const bottoms = pieces.indexOf("bottoms");
  for (const frame of frames)
    for (const build of builds)
      for (const wear of ["Trunks", "Tights", "Shorts", "Top and tights"]) {
        const actor = await dress(frame, build, { wear });
        const { rest, cloth } = actor.body.children.find((part) => part.userData.fit).geometry.attributes;
        // The highest cloth in every direction from the spine.
        const top = new Array(12).fill(-1);
        for (let i = 0; i < rest.count; i++) {
          if (Math.round(cloth.getX(i)) !== bottoms) continue;
          const way = Math.floor((Math.atan2(rest.getX(i), rest.getZ(i) - 0.02) / Math.PI + 1) * 5.999);
          top[way] = Math.max(top[way], rest.getY(i));
        }
        const line = navel(frame === "male" ? 0.757 : 0.824),
          label = [frame, build, wear].join(" ");
        assert.ok(Math.min(...top) > line, `${label} hangs below the navel: ${top}`);
        assert.ok(Math.max(...top) < line + 0.06, `${label} is up to the ribs: ${top}`);
        actor.dispose();
      }
});

test("a sash is sewn to matching points on both hips", async () => {
  const { seam } = await import("../../ui/js/ringside-gear.mjs");
  const { unpack } = await import("../../ui/js/ringside-physique.mjs");
  for (const frame of frames) {
    const { position } = unpack(readFileSync(resolve(__dirname, `../../assets/ringside/${frame}.bin`)));
    const [left, right] = seam[frame].map((list) => list.map((i) => position.subarray(3 * i, 3 * i + 3)));
    left.forEach((p, k) => {
      const q = right[k];
      assert.ok(p[0] > 0.1 && Math.hypot(p[0] + q[0], p[1] - q[1], p[2] - q[2]) < 0.002, frame + " " + k);
    });
  }
});
