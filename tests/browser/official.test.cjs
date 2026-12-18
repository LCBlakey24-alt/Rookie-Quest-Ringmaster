const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const window = {};
vm.runInNewContext(fs.readFileSync("ui/js/ringside-match.js", "utf8"), { window });
const M = window.RingsideMatch;
const match = {
  teams: ["alpha", "beta"].map((uid) => [{ uid, look: { style: "Powerhouse" }, fatigue: 20 }]),
  minutes: 3,
  winner: 0,
  finish: "Pin",
  move: "power",
};
const run = M.program(match, true);
const exchanges = run.chapters.map((c) => run.at(c.at).beat).filter((b) => b?.key);

// Compare solved pivots in ring space, including the actor's heading.
async function actor(model, width = 1) {
  const { Matrix4, Vector3 } = await import("../../ui/vendor/three/three.module.min.js");
  const { poseRig } = await import("../../ui/js/ringside-pose.mjs");
  const joints = require("../../assets/ringside/" + model + ".json").map((v) => new Vector3(...v));
  const scale = new Vector3(width, model === "male" ? 1 : 0.93, 1);
  const bones = joints.map(() => new Matrix4());
  function solve(p, side = 0) {
    poseRig(bones, joints, p);
    const sign = side ? -1 : 1;
    const body = new Matrix4().makeRotationY(p.yaw + (sign * Math.PI) / 2).scale(scale);
    body.setPosition(sign * p.x, p.y * scale.y, sign * p.z);
    const points = joints.map((v, i) => v.clone().applyMatrix4(bones[i]).applyMatrix4(body));
    const gaze = new Vector3(0, 0, 1).transformDirection(bones[4]).transformDirection(body);
    return { points, gaze };
  }
  return { joints, scale, solve };
}

async function referee(model) {
  const { official } = await import("../../ui/js/ringside-pose.mjs");
  const ref = await actor(model);
  return (sample, winner = 0) => {
    const p = official({ ...match, winner }, sample.t, M, sample, ref.scale);
    return ref.solve(p).points;
  };
}

test("the referee walks through every exchange boundary without resetting stride on a seek", async () => {
  const solve = await referee("male");
  assert.ok(exchanges.length > 1);
  for (const beat of exchanges) {
    for (const time of [beat.start, beat.start + beat.length]) {
      const before = solve(run.at(time - 0.00001));
      const after = solve(run.at(time + 0.00001));
      assert.ok(
        before.every((v, i) => v.distanceTo(after[i]) < 0.003),
        beat.key,
      );
      assert.deepEqual(solve(run.at(time - 0.00001)), before);
    }
  }
});

test("both knees take weight and one hand stays posted from the first count to the last", async () => {
  const cover = exchanges.find((b) => b.key === "cover");
  assert.ok(cover);
  for (const model of ["male", "female"]) {
    const solve = await referee(model);
    for (const side of [0, 1]) {
      for (const near of [true, false]) {
        const times = near ? cover.attempt.counts.map((u) => cover.start + u * cover.length) : M.count;
        const at = (t) => solve(near ? { ...run.at(t), beat: { ...cover, offense: side } } : { t }, side);
        const slap = (near ? side === 0 : side === 1) ? 7 : 13;
        const post = slap === 7 ? 13 : 7;
        const first = at(times[0]);
        for (const t of times) {
          const down = at(t);
          const up = at(t - 0.34);
          assert.ok(down[4].y < 0.56);
          assert.ok(down[slap].y < 0.08 && up[slap].y > 0.8);
          assert.ok(down[post].y < 0.08);
          for (const j of [9, 15]) assert.ok(down[j].y > 0.05 && down[j].y < 0.105);
          for (const j of [post, 9, 15]) {
            assert.ok(down[j].distanceTo(first[j]) < 0.005);
            assert.ok(up[j].distanceTo(first[j]) < 0.005);
          }
        }
      }
    }
  }
});

test("the official watches the live pair from outside the landing lane without dragging the feet", async () => {
  const { official } = await import("../../ui/js/ringside-pose.mjs");
  const landings = exchanges.filter((b) => b.landing != null && !b.attempt);
  assert.ok(landings.length);
  for (const beat of landings) {
    for (const offense of [0, 1]) {
      const f = run.at(beat.start + beat.length * beat.landing);
      const watch = (x) => {
        const pair = [
          { x: x - 0.2, y: 0.3, z: 0.3 },
          { x: -x - 0.2, y: 0.4, z: 0.3 },
        ];
        return official(match, f.t, M, { ...f, beat: { ...beat, offense } }, undefined, pair);
      };
      const left = watch(-0.8),
        right = watch(0.8);
      assert.ok(left.z < -1.9, beat.key);
      assert.ok(Math.abs(left.x) + Math.abs(left.z) < 3.1);
      assert.ok(left.look < -0.2 && right.look > 0.2);
      assert.deepEqual(left.feet, right.feet);
    }
  }
});

test("both covers leave room for the count and keep the shoulders in sight through the kickout", async () => {
  const { activePoses } = await import("../../ui/js/ringside-contact.mjs");
  const { official } = await import("../../ui/js/ringside-pose.mjs");
  const rigs = [await actor("male", 1.14), await actor("female", 0.92)];
  const refs = [await actor("male"), await actor("female", 0.92)];
  const cover = exchanges.find((b) => b.key === "cover");

  for (const winner of [0, 1]) {
    for (const coverStyle of ["hook", "press"]) {
      const m = { ...match, winner, coverStyle };
      const tracks = [M.timeline(m, 0), M.timeline(m, 1)];
      const attempt = { ...cover.attempt, coverStyle };
      const beat = { ...cover, offense: winner, attempt };
      const watch = [...attempt.counts, attempt.escape + 0.018];
      const near = [0.33, 0.35, ...watch, attempt.escape + 0.073];
      const finish = [20.63, 20.85, ...M.count, 22.75, 22.93, 23, 23.07, 23.29, 23.58];
      const samples = [
        ...near.map((u) => ({ ...run.at(beat.start + u * beat.length), beat, u, coverStyle })),
        ...finish.map((t) => ({ t })),
      ];
      for (const f of samples) {
        const label = [winner, coverStyle, f.u ?? f.t].join(" ");
        const pair = activePoses(m, tracks, rigs, f, M);
        const workers = pair.map((p, i) => rigs[i].solve(p, i).points);
        for (const ref of refs) {
          const { points, gaze } = ref.solve(official(m, f.t, M, f, ref.scale, pair));
          // The sweeping fingers, posted palm and inside knee can all
          // reach an arm or a trailing boot even when the wrists clear.
          for (const worker of workers) {
            for (const i of [6, 7, 9, 12, 13, 15]) {
              for (const j of [0, 4, 6, 7, 8, 9, 10, 12, 13, 14, 15, 16]) {
                assert.ok(points[i].distanceTo(worker[j]) > 0.16, label + " joints " + i + "/" + j);
              }
            }
            for (const finger of points.slice(17)) {
              for (const joint of worker) assert.ok(finger.distanceTo(joint) > 0.08, label + " fingers");
            }
          }
          if (f.beat ? watch.includes(f.u) : M.count.includes(f.t)) {
            const down = workers[1 - winner];
            const target = down[5].clone().lerp(down[11], 0.5).sub(points[4]).normalize();
            assert.ok(gaze.dot(target) > 0.97, label + " gaze");
          }
        }
      }
    }
  }
});
