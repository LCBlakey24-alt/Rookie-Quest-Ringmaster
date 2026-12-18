const test = require("node:test");
const assert = require("node:assert/strict");
const motion = import("../../ui/js/ringside-movement.mjs");
const pose = import("../../ui/js/ringside-pose.mjs");
const normal = { x: 1.01, y: 1 };

test("practice changes gait on the same footfall clock and survives frame-rate changes", async () => {
  const { runner } = await motion;
  const { stance } = await pose;
  const walk = { z: 1 };
  const run = { ...walk, run: true };
  function trace(divisions) {
    const sim = runner();
    for (const input of [walk, run, { x: -1, run: true }, { turn: 1 }, {}]) {
      for (let j = 0; j < divisions; j++) sim.advance(input, 0.35 / divisions, normal);
    }
    return sim.pose(stance(), normal);
  }
  assert.deepEqual(trace(1), trace(42));
  const sim = runner();
  const start = sim.advance(walk, 0.5, normal);
  const change = sim.advance(run, 1 / 120, normal);
  assert.ok(change.phase >= start.phase && change.phase - start.phase < 0.05);
  assert.ok(change.vz - start.vz < 0.08);
  const fast = sim.advance(run, 0.3, normal);
  assert.ok(fast.vz > 3.3 && fast.wear > 0);
  const brake = sim.advance({}, 0.12, normal);
  assert.ok(brake.brake > 0.4 && brake.vz < fast.vz && brake.vz > 0);
  const rest = sim.advance({}, 2, normal);
  const after = sim.advance({}, 2, normal);
  assert.equal(rest.phase, after.phase);
  assert.equal(rest.wear, 0);
  assert.ok(rest.z <= 2.46);
});

test("pivot, strafe, backpedal and rope limits remain separate from sprinting", async () => {
  const { runner, motionName } = await motion;
  const sim = runner();
  const start = sim.state();
  const pivot = sim.advance({ turn: 1 }, 0.35, normal);
  assert.equal(motionName(pivot), "Turning");
  assert.ok(pivot.phase > 0 && pivot.yaw > start.yaw);
  assert.deepEqual([pivot.x, pivot.z], [0, 0]);
  const right = runner();
  const strafe = right.advance({ x: 1, lock: true, run: true }, 0.53, normal);
  assert.equal(motionName(strafe, true), "Sidestepping");
  assert.equal(strafe.yaw, start.yaw);
  const back = right.advance({ z: -1, lock: true }, 0.4, normal);
  assert.equal(motionName(back, true), "Backpedalling");
  for (const n of [-1, 1]) {
    const bound = right.advance({ x: n, z: n, run: true }, 6, normal);
    assert.ok(Math.abs(bound.x) <= 2.46 && Math.abs(bound.z) <= 2.46);
    assert.ok(Math.hypot(bound.vx, bound.vz) < 0.05);
  }
});

test("the same drill drives both rigs at two fatigue levels with bounded limb steps and boot heights", async () => {
  const { runner, drill, motionName } = await motion;
  const { stance, poseRig } = await pose;
  const { Vector3, Matrix4 } = await import("../../ui/vendor/three/three.module.min.js");
  const { soleDepth, soleOutline } = await import("../../ui/js/ringside-boots.mjs");
  for (const model of ["male", "female"]) {
    const scale = model === "male" ? new Vector3(1.14, 1, 1) : new Vector3(0.92, 0.93, 1);
    const joints = require("../../assets/ringside/" + model + ".json").map((x) => new Vector3(...x));
    const axis = new Vector3(0, 1, 0);
    const bones = joints.map(() => new Matrix4());
    let fresh;
    for (const wear of [0, 0.96]) {
      const athlete = runner(wear),
        next = drill();
      let previous,
        fastest = 0;
      const names = new Set();
      for (let i = 0; i < 1000; i++) {
        const intent = next(athlete.state());
        if (!intent) break;
        if (wear) intent.wear = wear;
        const state = athlete.advance(intent, 1 / 60, scale);
        fastest = Math.max(fastest, Math.hypot(state.vx, state.vz));
        names.add(motionName(state, intent.lock));
        const p = athlete.pose(stance(), scale);
        poseRig(bones, joints, p);
        const point = (j, off = new Vector3()) =>
          joints[j]
            .clone()
            .add(off)
            .applyMatrix4(bones[j])
            .multiply(scale)
            .applyAxisAngle(axis, p.yaw + Math.PI / 2)
            .add(new Vector3(p.x, p.y * scale.y, p.z));
        const sole = (j) =>
          Math.min(...soleOutline.map(([x, z]) => point(j, new Vector3(j === 10 ? x : -x, -soleDepth, z)).y));
        const floor = Math.min(sole(10), sole(16));
        assert.ok(floor > -0.001 && floor < 0.026, "support or flight height at frame " + i);
        const current = [6, 7, 9, 10, 12, 13, 15, 16].map((j) => point(j));
        if (previous)
          current.forEach((q, j) =>
            assert.ok(q.distanceTo(previous[j]) < 0.2, model + " discontinuity on limb " + j + " at " + i),
          );
        previous = current;
      }
      assert.equal(next(athlete.state()), null);
      for (const name of [
        "Braking",
        "Turning",
        "Sidestepping",
        "Backpedalling",
        wear ? "Tired walk" : "Walking",
        wear ? "Tired run" : "Running",
      ])
        assert.ok(names.has(name), name);
      if (!wear) fresh = { fastest, finish: athlete.state().time };
      else {
        assert.ok(fastest < 0.8 * fresh.fastest);
        assert.ok(athlete.state().time > fresh.finish + 1);
      }
    }
  }
});
