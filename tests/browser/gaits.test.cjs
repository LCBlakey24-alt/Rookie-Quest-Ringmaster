const test = require("node:test");
const assert = require("node:assert/strict");
const { M, booked, beatsOf, stage, hz } = require("./pair-stage.cjs");

// How the wrestlers carry themselves: the measured walk, run and guard, weight
// and fatigue on guard, the lock-up, going through the ropes and getting up.
const deg = 180 / Math.PI;
const load = async () => {
  const three = await import("../../ui/vendor/three/three.module.min.js");
  const pose = await import("../../ui/js/ringside-pose.mjs");
  const { activePoses } = await import("../../ui/js/ringside-contact.mjs");
  const gaits = await import("../../ui/js/ringside-gaits.mjs");
  const corner = await import("../../ui/js/ringside-corner.mjs");
  const { Matrix4, Vector3 } = three;
  const rigOf = ([name, girth, height]) => ({
    joints: require("../../assets/ringside/" + name + ".json").map((p) => new Vector3(...p)),
    scale: new Vector3(girth, height, 1),
  });
  // Joint positions and rotations in the wrestler's own frame.
  const solve = (p, { joints }) => {
    const bones = joints.map(() => new Matrix4());
    pose.poseRig(bones, joints, p);
    return { bones, at: joints.map((j, i) => j.clone().applyMatrix4(bones[i])) };
  };
  return { ...three, ...pose, activePoses, gaits, corner, rigOf, solve };
};
const sizes = [
  ["male", 1.14, 1],
  ["male", 1.01, 1],
  ["male", 0.92, 1],
  ["female", 1.14, 0.93],
  ["female", 1.01, 0.93],
  ["female", 0.92, 0.93],
];
// Attacker and opponent, from alike to far apart.
const builds = [
  [sizes[1], sizes[1]],
  [sizes[2], sizes[0]],
  [sizes[0], sizes[5]],
  [sizes[5], sizes[4]],
];
const match = (styles, more, tired = [30, 55]) => {
  const m = { ...booked(styles, 3), ...more };
  m.teams.forEach(([w], side) => (w.fatigue = m.context.workers[side].fatigue = tired[side]));
  return m;
};
const player = (kit, m, rigs) => {
  const run = M.program(m, true);
  const tracks = [M.timeline(m, 0), M.timeline(m, 1)];
  return { run, at: (time) => kit.activePoses(m, tracks, rigs, run.at(time), M) };
};

test("the measured strides and guard repeat without a jump, and both sides match", async () => {
  const { gaits } = await load();
  const jump = (rows, column) => {
    const steps = rows.map((row, i) => Math.abs(rows[(i + 1) % rows.length][column] - row[column]));
    return { seam: steps.at(-1), most: Math.max(...steps.slice(0, -1)) };
  };
  for (const [name, { rows, off, under, period, stride }] of Object.entries({
    walk: gaits.walk,
    run: gaits.run,
  })) {
    assert.equal(rows.length, 24);
    assert.ok(rows.every((row) => row.length === 13 && row.every(Number.isFinite)));
    assert.ok(under < off && off < 1 && stride / period > 1 && stride / period < 2.5, name);
    for (let c = 0; c < 13; c++) {
      if (c === 1) continue; // The boot's own way starts again at each footfall.
      const { seam, most } = jump(rows, c);
      assert.ok(seam <= most * 1.3 + 0.02, `${name} column ${c} jumps ${seam} at the seam`);
    }
    // The chest turns and tilts the same amount to each side, half a stride on.
    for (let i = 0; i < 12; i++)
      for (const c of [4, 5])
        assert.ok(Math.abs(rows[i][c] + rows[i + 12][c]) < 1e-9, `${name} row ${i} column ${c}`);
    // A boot on the floor is not on its way anywhere, nor lifted.
    rows.forEach((row, i) => {
      if (i / 24 < off - 0.05) assert.ok(row[1] < 0.01 && row[2] < 0.005, `${name} drags at row ${i}`);
    });
  }
  const { rows, rate } = gaits.guard;
  assert.ok(rows.length / rate > 5 && rows.every((row) => row.length === 8 && row.every(Number.isFinite)));
  for (let c = 0; c < 8; c++) {
    const { seam, most } = jump(rows, c);
    assert.ok(seam <= most * 1.3, `guard column ${c} jumps ${seam} at the seam`);
    // Moving about an average: nobody drifts off their stance.
    assert.ok(
      Math.abs(rows.reduce((sum, row) => sum + row[c], 0) / rows.length) < 0.006,
      `guard column ${c}`,
    );
  }
});

test("walking, running and standing on guard stay inside every joint's range", async () => {
  const kit = await load();
  const { Vector3, Matrix4, entrance, flexion, hipExcess, rigOf, solve } = kit;
  const top = { knee: 0, elbow: 0, back: 0, hip: 0 };
  const read = (p, rig, label) => {
    const { bones, at } = solve(p, rig);
    const pelvis = new Matrix4().extractRotation(bones[0]).invert();
    for (const i of [0, 1])
      for (const leg of [false, true]) {
        const j = 5 + 6 * i + (leg ? 3 : 0);
        const upper = at[j + 1].clone().sub(at[j]).normalize();
        const lower = at[j + 2]
          .clone()
          .sub(at[j + 1])
          .normalize();
        const bend = upper.angleTo(lower) * deg;
        const joint = leg ? "knee" : "elbow";
        top[joint] = Math.max(top[joint], bend);
        assert.ok(bend < flexion[joint] + 0.5, `${label}: ${joint} bends ${bend.toFixed(0)} degrees`);
        if (!leg) continue;
        // The kneecap leads: the shin never folds forwards of the thigh.
        const facing = new Vector3(0, 0, 1).applyMatrix4(new Matrix4().extractRotation(bones[j]));
        top.back = Math.max(top.back, lower.dot(facing));
        const past = hipExcess(upper.clone().applyMatrix4(pelvis), i ? -1 : 1) * deg;
        top.hip = Math.max(top.hip, past);
        assert.ok(past < 0.5, `${label}: the hip is ${past.toFixed(1)} degrees past its range`);
      }
  };
  for (const [k, size] of sizes.entries()) {
    const rig = rigOf(size);
    const m = match(["Powerhouse", "Striker"], { move: "power", winner: 0 });
    const { run, at } = player(kit, m, [rig, rigOf(sizes[(k + 3) % 6])]);
    // Down the ramp.
    const walk = run.chapters.map((c) => run.at(c.at + 0.01)).find((f) => f.beat?.walk != null).beat;
    for (let t = walk.gait.start; t < walk.length; t += 1 / 30)
      read(
        entrance({ u: t / walk.length, beat: walk }, 0, rig.scale),
        rig,
        `${size} walking at ${t.toFixed(2)}`,
      );
    // Off the ropes and back.
    const [rope] = beatsOf(run, "rebound");
    assert.ok(rope, "no rope run in this match");
    const guard = beatsOf(run, "clinch")[0] ?? rope;
    for (const [beat, name] of [
      [rope, "running"],
      [guard, "on guard"],
    ])
      for (let t = 0; t < beat.length * (name === "running" ? beat.landing : 0.3); t += 1 / 30)
        read(at(beat.start + t)[0], rig, `${size} ${name} at ${t.toFixed(2)}`);
  }
  assert.ok(top.back < 0.12, `a shin folds forwards: ${top.back.toFixed(2)}`);
  // A real stride opens the knee well past the old shuffle.
  assert.ok(top.knee > 60 && top.elbow > 60, JSON.stringify(top));
});

test("on guard the weight moves while the boots stay, and a heavyweight moves it more slowly", async () => {
  const { Vector3, gaits, stance } = await load();
  const spread = (girth, tired) => {
    const scale = new Vector3(girth, 1, 1);
    const hips = [],
      boots = [];
    for (let k = 0; k <= 600; k++) {
      const p = { ...stance(), x: 0.4, y: 0.92, z: -0.2, yaw: 0.7, pitch: 0, spine: 0, twist: 0 };
      gaits.poise(p, 30 + k / 30, scale, { tired });
      const s = Math.sin(p.yaw),
        c = Math.cos(p.yaw);
      hips.push(-s * (p.x - 0.4) - c * (p.z + 0.2));
      boots.push(
        p.feet.map((f) => [p.x - s * f.x * girth + c * f.z, p.y + f.y, p.z - c * f.x * girth - s * f.z]),
      );
    }
    for (const at of boots)
      for (const i of [0, 1])
        assert.ok(
          Math.hypot(...at[i].map((q, a) => q - boots[0][i][a])) < 1e-9,
          "a planted boot moves with the hips",
        );
    let turns = 0;
    for (let k = 1; k < hips.length; k++) if (hips[k] > 0 !== hips[k - 1] > 0) turns++;
    return { width: Math.max(...hips) - Math.min(...hips), turns };
  };
  const light = spread(0.92, 0),
    heavy = spread(1.14, 0),
    blown = spread(0.92, 1);
  assert.ok(light.width > 0.04 && light.width < 0.1, `the hips sway ${light.width} m`);
  assert.ok(heavy.width > light.width * 1.35 && heavy.turns < light.turns, JSON.stringify({ light, heavy }));
  assert.ok(blown.width > light.width * 1.2, "tired legs hold still");
});

test("a worn-out wrestler stands lower and more bent, and hurts for longer", async () => {
  const kit = await load();
  const rigs = [sizes[1], sizes[1]].map(kit.rigOf);
  const carry = (tired) => {
    const m = match(["Technician", "Technician"], { move: "kick", winner: 0, minutes: 13 }, [tired, tired]);
    const { run, at } = player(kit, m, rigs);
    const [beat] = beatsOf(run, "clinch");
    let hips = 0,
      bend = 0,
      n = 0;
    // The first moments of the approach, before either takes hold.
    for (let u = 0.02; u < 0.1; u += 0.004, n++) {
      const [p] = at(beat.start + u * beat.length);
      hips += p.y;
      bend += p.spine + p.pitch;
    }
    return { hips: hips / n, bend: bend / n };
  };
  // How long the same landing is favoured afterwards.
  const hurt = (tired) => {
    const beat = {
      key: "suplex",
      length: 8.6,
      landing: 0.5,
      offense: 0,
      variant: 1,
      fatigue: [tired, tired],
    };
    const next = { key: "clinch", length: 30, offense: 0, variant: 1, fatigue: [tired, tired] };
    let last = 0;
    for (let t = 0; t < 14; t += 0.1) {
      const p = { y: 0.93, pitch: 0 };
      if (kit.selling(p, 1, { beat: next, prev: beat, u: t / next.length }, 0)?.level > 0.1) last = t;
    }
    return last;
  };
  // As worn as a match starts, and as worn as a long one ends.
  const fresh = carry(20),
    spent = carry(60);
  if (process.env.SHOW) console.log("fatigue", fresh, spent, hurt(0.2), hurt(0.5));
  assert.ok(
    fresh.hips - spent.hips > 0.03,
    `hips ${fresh.hips.toFixed(3)} fresh, ${spent.hips.toFixed(3)} spent`,
  );
  assert.ok(
    spent.bend - fresh.bend > 0.06,
    `bent ${fresh.bend.toFixed(3)} fresh, ${spent.bend.toFixed(3)} spent`,
  );
  assert.ok(hurt(0.5) > hurt(0.2) + 2, `${hurt(0.2)} s fresh, ${hurt(0.5)} s worn`);
});

test("a lock-up leans in, with the shoulders well ahead of the boots", async () => {
  const kit = await load();
  for (const build of builds) {
    const rigs = build.map(kit.rigOf);
    const { run, at } = player(kit, match(["Powerhouse", "Striker"], { move: "power" }), rigs);
    const [beat] = beatsOf(run, "clinch");
    const poses = at(beat.start + 0.5 * beat.length);
    for (const [side, p] of poses.entries()) {
      const { at: joints } = kit.solve(p, rigs[side]);
      const trunk = joints[3].clone().sub(joints[0]);
      const lean = Math.atan2(trunk.z, trunk.y) * deg;
      const ahead = (joints[5].z + joints[11].z - joints[10].z - joints[16].z) / 2;
      if (process.env.SHOW) console.log("lock-up", build[side].join(" "), lean.toFixed(0), ahead.toFixed(3));
      assert.ok(lean > 20 && lean < 50, `${build[side]}: the trunk leans ${lean.toFixed(0)} degrees`);
      assert.ok(ahead > 0.15, `${build[side]}: the shoulders are ${ahead.toFixed(2)} m ahead of the boots`);
    }
  }
});

test("a knee follows through the ropes without jumping, clear of the standing leg", async () => {
  const { Vector3, corner, stance, rigOf, solve } = await load();
  for (const size of sizes)
    for (const side of [0, 1])
      for (const [way, length] of [
        [1, corner.enter.length],
        [-1, corner.leave.length],
        // The ringside fight goes out on the same steps in a second.
        [-1, 1],
      ]) {
        const rig = rigOf(size);
        const frames = Math.round(length * hz);
        let last;
        for (let k = 0; k <= frames; k++) {
          const p = corner.through(
            way,
            stance(),
            side,
            rig.scale,
            way > 0 ? k / frames : 1 - k / frames,
            0.75,
          );
          const { at } = solve(p, rig);
          const root = new Vector3(p.x, p.y, p.z);
          const now = [9, 15].map((j) =>
            at[j]
              .clone()
              .multiply(rig.scale)
              .applyAxisAngle(new Vector3(0, 1, 0), p.yaw + Math.PI / 2)
              .add(root),
          );
          const label = `${size} side ${side} way ${way} frame ${k}`;
          // It used to cross 25 cm between two frames. A quick swing of the
          // other leg over the rope is 14 cm.
          if (last)
            for (const i of [0, 1]) {
              const step = now[i].distanceTo(last[i]);
              assert.ok(step < 0.15, `${label}: a knee jumps ${(step * 1000).toFixed(0)} mm`);
            }
          let gap = 9;
          for (let a = 0; a <= 10; a++)
            for (let b = 0; b <= 10; b++)
              gap = Math.min(
                gap,
                at[9]
                  .clone()
                  .lerp(at[10], a / 10)
                  .distanceTo(at[15].clone().lerp(at[16], b / 10)),
              );
          assert.ok(gap > 0.115, `${label}: the shins pass ${(gap * 1000).toFixed(0)} mm apart`);
          last = now;
        }
      }
});

// Shortest distance between two bones.
function apart(p1, q1, p2, q2) {
  const clamp = (x) => Math.max(0, Math.min(1, x));
  const d1 = q1.clone().sub(p1),
    d2 = q2.clone().sub(p2),
    r = p1.clone().sub(p2);
  const a = d1.dot(d1),
    e = d2.dot(d2),
    f = d2.dot(r),
    c = d1.dot(r),
    b = d1.dot(d2),
    den = a * e - b * b;
  let s = den > 1e-9 ? clamp((b * f - c * e) / den) : 0;
  let t = (b * s + f) / e;
  if (t < 0 || t > 1) {
    t = clamp(t);
    s = clamp((b * t - c) / a);
  }
  return p1.clone().addScaledVector(d1, s).distanceTo(p2.clone().addScaledVector(d2, t));
}

test("nobody's own forearm passes through their thigh getting up or on the shoulders", async () => {
  const kit = await load();
  const worst = {};
  for (const [key, form, roles, from, to] of [
    ["dropkick", undefined, ["lead", "opponent"], 0.3, 4],
    ["rebound", undefined, ["opponent"], 0.3, 4],
    ["powerbomb", "driver", ["lead"], 0.2, 2.2],
    ["powerbomb", "popup", ["opponent"], -2.2, -0.6],
    ["powerbomb", undefined, ["opponent"], -2.2, -0.6],
    ["powerbomb", "cutter", ["lead"], 0.2, 2.2],
  ]) {
    const styles = key === "powerbomb" && !form ? ["High flyer", "Technician"] : ["Powerhouse", "High flyer"];
    const each = await stage(booked(styles, 3), key, form);
    for (const { beat, pair, label } of each())
      for (let dt = from; dt < Math.min(to, (0.97 - beat.landing) * beat.length); dt += 1 / 30) {
        const solved = pair(dt);
        for (const role of roles) {
          const q = solved[role];
          for (const arm of [6, 12])
            for (const hip of [8, 14]) {
              // Flesh to flesh: a forearm and a thigh together are 12 cm thick.
              const gap = apart(q[arm], q[arm + 1], q[hip], q[hip + 1]) - 0.12;
              const id = `${key} ${form ?? ""} ${role}`;
              if (!(worst[id]?.gap < gap)) worst[id] = { gap, label, dt };
            }
        }
      }
  }
  if (process.env.SHOW) console.log(worst);
  for (const [id, { gap, label, dt }] of Object.entries(worst))
    assert.ok(gap > -0.075, `${id}: ${(gap * 1000).toFixed(0)} mm at ${dt.toFixed(2)} s, ${label}`);
});

test("a leg lying on the mat never spins round between two frames", async () => {
  const kit = await load();
  const { Quaternion, activePoses, solve, rigOf } = kit;
  const top = {};
  for (const key of ["suplex", "chokeslam"]) {
    const m = booked(["Powerhouse", "Striker"], 3);
    const run = M.program(m, true);
    const [beat] = beatsOf(run, key);
    const tracks = [M.timeline(m, 0), M.timeline(m, 1)];
    for (const build of builds)
      for (const offense of [0, 1]) {
        const rigs = (offense ? [build[1], build[0]] : build).map(rigOf);
        let last;
        for (let k = 0; k <= 2.5 * hz; k++) {
          const u = beat.landing + k / hz / beat.length;
          const frame = { ...run.at(beat.start + u * beat.length), u };
          frame.beat = { ...beat, offense, variant: offense ? -1 : 1 };
          const { bones } = solve(activePoses(m, tracks, rigs, frame, M)[1 - offense], rigs[1 - offense]);
          const now = [8, 9, 14, 15].map((j) => new Quaternion().setFromRotationMatrix(bones[j]));
          if (last)
            now.forEach((q, i) => {
              const turn = q.angleTo(last[i]) * deg;
              top[key] = Math.max(top[key] ?? 0, turn);
              // It was up to 90 degrees when the straight leg's kneecap flipped.
              assert.ok(
                turn < 40,
                `${key} ${build.join(" on ")}: a leg turns ${turn.toFixed(0)} degrees at ${k}`,
              );
            });
          last = now;
        }
      }
  }
  if (process.env.SHOW) console.log(top);
});
