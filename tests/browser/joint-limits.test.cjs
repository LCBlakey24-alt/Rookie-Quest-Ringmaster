const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

// Anatomical limits on solved joints: a whole match for both pairings, plus
// every throw replayed from each side and in every powerbomb form, including
// the viewer-only standing pop-up. Knees and elbows are hinges that bend one
// way; hips keep their rotation and swing; forearms turn the hand only as far
// as a real forearm can.
const window = {};
for (const file of ["ai", "match"])
  vm.runInNewContext(fs.readFileSync(`ui/js/ringside-${file}.js`, "utf8"), { window });
const M = window.RingsideMatch;
const match = {
  teams: [
    [{ uid: "one", look: { style: "Powerhouse" }, fatigue: 30 }],
    [{ uid: "two", look: { style: "Striker" }, fatigue: 55 }],
  ],
  minutes: 3,
  move: "kick",
  winner: 0,
  finish: "Pin",
};
const pairings = [
  [
    ["male", 1.14, 1],
    ["female", 0.92, 0.93],
  ],
  [
    ["female", 0.92, 0.93],
    ["male", 1.14, 1],
  ],
];
const deg = 180 / Math.PI;

test("knees and elbows bend one way only, and hips and forearms stay inside their range", async () => {
  const { Matrix4, Vector3, Quaternion } = await import("../../ui/vendor/three/three.module.min.js");
  const { activePoses } = await import("../../ui/js/ringside-contact.mjs");
  const { poseRig, flexion, rotation, hipExcess } = await import("../../ui/js/ringside-pose.mjs");
  const { forearm } = await import("../../ui/js/ringside-hands.mjs");
  const run = M.program(match, true);
  const tracks = [M.timeline(match, 0), M.timeline(match, 1)];
  const source = (key) => run.chapters.map((c) => run.at(c.at).beat).find((b) => b?.key === key);
  const down = new Vector3(0, -1, 0);
  const ortho = (v, axis) => v.clone().addScaledVector(axis, -v.dot(axis)).normalize();
  const signed = (from, to, axis) => Math.atan2(from.clone().cross(to).dot(axis), from.dot(to)) * deg;

  // Rest geometry of each limb: the way its kneecap or elbow point faces.
  function limbs(rest) {
    const out = [];
    for (const i of [0, 1])
      for (const leg of [false, true]) {
        const j = 5 + i * 6 + (leg ? 3 : 0);
        const upper = rest[j + 1].clone().sub(rest[j]);
        const axis = rest[j + 2].clone().sub(rest[j]).normalize();
        const front = leg ? ortho(new Vector3(0, 0, 1), upper.clone().normalize()) : ortho(upper, axis);
        const { centre } = rotation[leg ? "hip" : "shoulder"];
        const d = i ? -1 : 1;
        const c = new Vector3(centre[0] * d, centre[1], centre[2]).normalize();
        const neutral = new Vector3(leg ? 1 : -1, 0, 0).applyQuaternion(
          new Quaternion().setFromUnitVectors(down, c),
        );
        out.push({ i, leg, j, d, front, c, neutral });
      }
    return out;
  }

  // Each hand's axis from the wrist to the middle knuckle, about which the
  // forearm turns it. Pronation, palm towards the floor, is positive.
  function hands(rest) {
    return [0, 1].map((i) => {
      const wrist = 7 + 6 * i;
      return { i, wrist, s: i ? -1 : 1, forward: rest[23 + 15 * i].clone().sub(rest[wrist]).normalize() };
    });
  }

  const worst = {};
  const note = (metric, value, where) => {
    if (!(metric in worst) || value > worst[metric][0]) worst[metric] = [value, where];
  };
  let armFrames = 0,
    armOutside = 0,
    downFrames = 0,
    downOutside = 0;
  // Moves whose free hand used to need a turned-out arm at the side.
  const freeHand = { frames: 0, worst: 0, where: "" };
  // The pinned wrestler's hands, laid out overhead on the canvas.
  const pinned = { frames: 0, worst: 0, where: "" };
  // Hands the forearm's backstop had to stop.
  let handFrames = 0,
    stopped = 0;

  function inspect(rigs, pair, where, key) {
    pair.forEach((p, side) => {
      const { joints, limbs: rig } = rigs[side];
      const m = joints.map(() => new Matrix4());
      poseRig(m, joints, p);
      const P = joints.map((v, k) => v.clone().applyMatrix4(m[k]));
      for (const { i, wrist, s, forward } of rigs[side].hands) {
        const label = `${where} side ${side} hand${i}`;
        const turn = new Quaternion()
          .setFromRotationMatrix(m[wrist - 1])
          .invert()
          .multiply(new Quaternion().setFromRotationMatrix(m[wrist]));
        let angle = 2 * Math.atan2(turn.x * forward.x + turn.y * forward.y + turn.z * forward.z, turn.w);
        if (angle > Math.PI) angle -= 2 * Math.PI;
        if (angle < -Math.PI) angle += 2 * Math.PI;
        const pronation = s * angle * deg;
        note("forearm pronation", pronation, label);
        note("forearm supination", -pronation, label);
        handFrames++;
        if (Math.abs(pronation) > Math.min(forearm.pronation, forearm.supination) - 0.5) stopped++;
        if (p.pinRest > 0.9) {
          pinned.frames++;
          if (Math.abs(pronation) > pinned.worst)
            Object.assign(pinned, { worst: Math.abs(pronation), where: label });
        }
      }
      for (const { i, leg, j, d, front, c, neutral } of rig) {
        const label = `${where} side ${side} ${leg ? "leg" : "arm"}${i}`;
        const upper = P[j + 1].clone().sub(P[j]).normalize();
        const lower = P[j + 2]
          .clone()
          .sub(P[j + 1])
          .normalize();
        const axis = P[j + 2].clone().sub(P[j]).normalize();
        const flex = upper.angleTo(lower) * deg;
        note(leg ? "knee flexion" : "elbow flexion", flex - (leg ? flexion.knee : flexion.elbow), label);
        const parent = new Quaternion().setFromRotationMatrix(m[leg ? 0 : 2]).invert();
        const local = upper.clone().applyQuaternion(parent);
        if (leg) note("hip swing past range", hipExcess(local, d) * deg, label);
        if (flex < 20) continue;
        // The joint bends away from its kneecap or elbow point, which the
        // skin carries round with the upper bone.
        const bend = ortho(P[j + 1].clone().sub(P[j]), axis);
        const mesh = ortho(
          front.clone().applyQuaternion(new Quaternion().setFromRotationMatrix(m[j])),
          upper,
        );
        note(leg ? "knee hinge error" : "elbow hinge error", Math.abs(signed(mesh, bend, upper)), label);
        // Rotation of the thigh or upper arm against the solver's reference.
        const reference = ortho(
          neutral.clone().applyQuaternion(new Quaternion().setFromUnitVectors(c, local)),
          local,
        );
        const hinge = bend.clone().cross(axis).normalize().applyQuaternion(parent);
        const turn = d * signed(reference, hinge, local);
        const { inward, outward } = rotation[leg ? "hip" : "shoulder"];
        if (leg) {
          note("hip rotation inward past range", turn - inward, label);
          note("hip rotation outward past range", -turn - outward, label);
        } else {
          armFrames++;
          const past = Math.max(turn - inward, -turn - outward);
          if (past > 5) armOutside++;
          // With the upper arm within 45° of hanging, the single reference
          // matches a real shoulder's range closely.
          if (-local.y > Math.cos(Math.PI / 4)) {
            downFrames++;
            if (past > 5) downOutside++;
          }
          if (key === "drag" || key === "turn") {
            freeHand.frames++;
            if (past > freeHand.worst) Object.assign(freeHand, { worst: past, where: label });
          }
        }
      }
    });
  }

  for (const pairing of pairings) {
    const rigs = pairing.map(([name, bulk, height]) => {
      const joints = require("../../assets/ringside/" + name + ".json").map((p) => new Vector3(...p));
      return { joints, scale: new Vector3(bulk, height, 1), limbs: limbs(joints), hands: hands(joints) };
    });
    const names = pairing.map((r) => r[0]).join("/");
    for (let k = 0; k < run.duration * 15; k++) {
      const frame = run.at(k / 15);
      inspect(
        rigs,
        activePoses(match, tracks, rigs, frame, M),
        `${names} t=${(k / 15).toFixed(2)}`,
        frame.beat?.key,
      );
    }
    for (const [key, form] of [
      ["suplex"],
      ["powerbomb"],
      ["powerbomb", "popup"],
      ["powerbomb", "standing"],
      ["powerbomb", "spinebuster"],
      ["powerbomb", "driver"],
      ["powerbomb", "cutter"],
      ["chokeslam"],
      ["cover", "sunset"],
    ])
      for (const offense of [0, 1]) {
        const beat = { ...source(key), offense, ...(form && { form }) };
        if (form === "sunset") {
          // This match has no stamp, so give the ordinary pin a flip's timing.
          const after = (sec) => 0.36 + sec / beat.length;
          beat.landing = 0.36;
          beat.attempt = { impact: 0.36, counts: [after(1.1), after(1.88)], escape: after(2.45) };
        }
        for (let u = 0; u <= 1; u += 1 / 120) {
          const frame = { ...run.at(beat.start + u * beat.length), beat, u };
          inspect(
            rigs,
            activePoses(match, tracks, rigs, frame, M),
            `${names} ${key}${form ? " " + form : ""} off${offense} u=${u.toFixed(3)}`,
          );
        }
      }
  }

  // And the exchanges of blows, rope runs, corner charges and time on the mat of
  // matches booked with the latest move book.
  let blows = 0,
    lying = 0;
  const runs = new Set(),
    waits = new Set();
  for (const [n, pairing] of pairings.entries()) {
    const rigs = pairing.map(([name, bulk, height]) => {
      const joints = require("../../assets/ringside/" + name + ".json").map((p) => new Vector3(...p));
      return { joints, scale: new Vector3(bulk, height, 1), limbs: limbs(joints), hands: hands(joints) };
    });
    const workers = ["High flyer", n ? "Brawler" : "Powerhouse"].map((style) => ({
      style,
      technique: 62,
      momentum: 60,
      morale: 60,
      fatigue: 30,
    }));
    const booked = { ...match, minutes: 18, context: { version: 1, week: 5 + n, workers, moves: 6 } };
    const program = M.program(booked, true),
      both = [M.timeline(booked, 0), M.timeline(booked, 1)];
    for (let k = 17 * 15; k < program.closing * 15; k++) {
      const frame = program.at(k / 15);
      if (!frame.beat?.trade && !frame.beat?.chase && !frame.beat?.charge && !frame.beat?.down) continue;
      if (frame.beat.trade) blows++;
      if (frame.beat.down) {
        lying++;
        waits.add(frame.beat.down.idle?.act ?? "both down");
      }
      const way = frame.beat.chase?.pass ?? frame.beat.charge?.way ?? "blows";
      if (way !== "blows") runs.add(way);
      inspect(rigs, activePoses(booked, both, rigs, frame, M), `${way} ${n} t=${(k / 15).toFixed(2)}`);
    }
  }
  assert.ok(blows > 1500, "the fixture has plenty of them");
  assert.deepEqual(
    [...runs].sort(),
    ["climb", "crash", "dodge", "drop", "duck", "frog"],
    "and every way of running the ropes and into the corner",
  );
  assert.ok(lying > 3000, "and plenty of time on the mat");
  assert.deepEqual(
    [...waits].sort(),
    ["both down", "breathe", "drop", "stalk", "stomp", "taunt"],
    "whatever the other one does with it",
  );

  const limits = {
    "knee flexion": 0.5,
    "elbow flexion": 0.5,
    "knee hinge error": 1,
    "elbow hinge error": 1,
    "hip swing past range": 1,
    "hip rotation inward past range": 3,
    "hip rotation outward past range": 3,
  };
  for (const [metric, limit] of Object.entries(limits)) {
    const [value, where] = worst[metric];
    assert.ok(value <= limit, `${metric} ${value.toFixed(1)}° at ${where} exceeds ${limit}°`);
  }
  // The shoulder limit is soft: it turns the elbow back toward the range
  // only as far as it can without the elbow jumping between frames, so some
  // raised-arm holds stay outside it. 1.1% now, 4.1% before the free hand
  // of the elbow pull and wrist spin moved in front of the hip.
  const share = armOutside / armFrames;
  assert.ok(share < 0.015, `${(100 * share).toFixed(1)}% of bent-arm frames lie past the shoulder range`);
  // Arms at the side: 0.2% now, 4.2% before.
  const atSide = downOutside / downFrames;
  assert.ok(
    atSide < 0.005,
    `${(100 * atSide).toFixed(2)}% of bent arms at the side lie past the shoulder range`,
  );
  // The free hand rests in front of the hip, not out behind it.
  assert.ok(freeHand.frames > 100, "the fixture has an elbow pull and a wrist spin");
  assert.ok(freeHand.worst <= 5, `free arm ${freeHand.worst.toFixed(1)}° past range at ${freeHand.where}`);
  // The rig has no forearm twist bone, so a turned hand pinches the wrist.
  // A palm laid flat overhead in the pin needed 157° of pronation; it now
  // rolls onto its back. The hand code stops any other turn at the forearm's
  // range, for 0.14% of hand frames now: as the arms slap the mat on a back
  // landing and as the pinned arms come back down.
  for (const way of ["pronation", "supination"]) {
    const [value, where] = worst["forearm " + way];
    const limit = forearm[way] + 0.5;
    assert.ok(value <= limit, `forearm ${way} ${value.toFixed(1)}° at ${where} exceeds ${limit}°`);
  }
  assert.ok(stopped / handFrames < 0.004, `${stopped} of ${handFrames} hands stopped at the forearm's range`);
  assert.ok(pinned.frames > 100, "the fixture lays the pinned wrestler's arms out overhead");
  assert.ok(pinned.worst < 40, `pinned hand turned ${pinned.worst.toFixed(1)}° at ${pinned.where}`);
});
