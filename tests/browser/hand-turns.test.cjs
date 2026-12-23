const test = require("node:test");
const assert = require("node:assert/strict");

// Hands and forearms turn smoothly through whole matches, and a palm that
// holds the other wrestler faces the body it holds.
const { M, booked, hz } = require("./pair-stage.cjs");

const matches = [
  { styles: ["Powerhouse", "Striker"], rigs: ["male", "female"], move: "aerial", winner: 1 },
  { styles: ["High Flyer", "Technician"], rigs: ["female", "female"], move: "kick", winner: 0 },
  { styles: ["Brawler", "Showman"], rigs: ["male", "male"], move: "aerial", winner: 1 },
  { styles: ["Showman", "Powerhouse"], rigs: ["female", "male"], move: "power", winner: 0 },
];

// Every exchange a match shows, the same one at most twice from each corner,
// and then its finish, frame by frame. Yields both solved skeletons.
async function* replay({ styles, rigs: names, move, winner }, step = 1) {
  const { Matrix4, Quaternion, Vector3 } = await import("../../ui/vendor/three/three.module.min.js");
  const { activePoses } = await import("../../ui/js/ringside-contact.mjs");
  const { poseRig } = await import("../../ui/js/ringside-pose.mjs");
  const m = { ...booked(styles, 3), move, winner };
  // Tired enough to prop a hand on the mat in the cover.
  m.teams.forEach(([who], side) => (who.fatigue = side ? 55 : 30));
  const run = M.program(m, true);
  const tracks = [M.timeline(m, 0), M.timeline(m, 1)];
  const rigs = names.map((name, side) => ({
    joints: require("../../assets/ringside/" + name + ".json").map((p) => new Vector3(...p)),
    scale: new Vector3(side ? 0.92 : 1.14, name === "female" ? 0.93 : 1, 1),
  }));
  // A body carried across an opponent is turned as a whole outside its build's
  // width, which stretches the matrix a little. Unnormalised, two equal turns
  // would then read as up to 50 degrees apart.
  const turned = (matrix) => new Quaternion().setFromRotationMatrix(matrix).normalize();
  const solve = (time) => {
    const frame = run.at(time);
    const bodies = activePoses(m, tracks, rigs, frame, M).map((p, side) => {
      const { joints } = rigs[side];
      const matrices = joints.map(() => new Matrix4());
      poseRig(matrices, joints, p);
      const hands = [0, 1].map((i) => {
        const wrist = 7 + 6 * i;
        return { hand: turned(matrices[wrist]), forearm: turned(matrices[wrist - 1]) };
      });
      return { p, joints, matrices, hands };
    });
    return { frame, bodies };
  };
  const clips = [];
  const shown = new Map();
  for (const { at } of run.chapters) {
    const { beat } = run.at(at + 0.01);
    if (!beat || beat.walk != null || clips.some((c) => c.start === beat.start)) continue;
    const name = [beat.key ?? "celebration", beat.form, "from corner", beat.offense]
      .filter((x) => x != null)
      .join(" ");
    shown.set(name, (shown.get(name) ?? 0) + 1);
    if (shown.get(name) <= 2) clips.push({ name, start: beat.start, end: beat.start + beat.length, beat });
  }
  // The finish plays between the last exchange and the celebration.
  const beats = run.chapters.map(({ at }) => run.at(at + 0.01).beat).filter(Boolean);
  const last = beats.findLast((b) => b.key);
  const after = beats.find((b) => !b.key && b.start > last.start);
  clips.push({ name: `finish ${move}`, start: last.start + last.length, end: after?.start ?? run.duration });
  for (const { name, start, end, beat } of clips) {
    let count = 0;
    for (let f = Math.ceil(start * hz); f / hz < end; f += step) {
      const { frame, bodies } = solve(f / hz);
      if (beat ? frame.beat?.start !== beat.start : frame.beat) continue;
      yield { name, first: !count++, beat, frame, bodies };
    }
  }
}

test("no hand or forearm spins round between two frames", async () => {
  const degrees = 180 / Math.PI;
  const worst = { hand: [0, ""], forearm: [0, ""] };
  const seen = new Set();
  for (const match of matches) {
    let before;
    for await (const { name, first, frame, bodies } of replay(match)) {
      seen.add(name.split(" from ")[0]);
      if (!first)
        bodies.forEach(({ hands }, side) =>
          hands.forEach((now, i) => {
            for (const part of ["hand", "forearm"]) {
              const turn = now[part].angleTo(before[side].hands[i][part]) * degrees;
              if (turn > worst[part][0])
                worst[part] = [
                  turn,
                  `${name}, side ${side} hand ${i}, u ${(frame.u ?? 0).toFixed(3)} t ${frame.t}`,
                ];
            }
          }),
        );
      before = bodies;
    }
  }
  for (const move of [
    "suplex",
    "chokeslam",
    "dropkick",
    "rebound",
    "cover",
    "powerbomb",
    "finish kick",
    "finish power",
    "finish aerial",
  ])
    assert.ok(seen.has(move), `${move} is in the matches`);
  for (const [part, [turn, where]] of Object.entries(worst))
    assert.ok(turn < 38, `${part} turns ${turn.toFixed(1)}° in one frame: ${where}`);
});

test("a gripping palm faces the body it holds", async () => {
  const holds = new Map();
  for (const match of matches)
    for await (const { name, beat, frame, bodies } of replay(match, 4)) {
      if (!beat || frame.u > 0.75) continue;
      bodies.forEach(({ p, joints, matrices }, side) =>
        [0, 1].forEach((i) => {
          const grip = p.grips?.[i];
          if (!(grip?.weight > 0.6)) return;
          const role = side === beat.offense ? "lifter" : "receiver";
          const key = `${name.split(" from ")[0]} ${role} hand ${i}`;
          const wrist = 7 + 6 * i;
          const finger = 17 + 15 * i;
          const along = joints[finger + 6].clone().sub(joints[wrist]).normalize();
          const across = joints[finger + 3]
            .clone()
            .sub(joints[finger + 12])
            .projectOnPlane(along);
          const palm = along.cross(across.normalize()).multiplyScalar(i ? -1 : 1);
          const held = grip.center.clone().sub(joints[wrist].clone().applyMatrix4(matrices[wrist]));
          const hold = holds.get(key) ?? { sum: 0, frames: 0 };
          hold.sum += palm.transformDirection(matrices[wrist]).dot(held.normalize());
          hold.frames++;
          holds.set(key, hold);
        }),
      );
    }
  assert.ok(holds.size >= 8, "the matches show the holds");
  // 1 points straight at the hold. The choking hand used to face away from it.
  // From the far corner the left hand has the throat and the right the hip.
  const firm = {
    "chokeslam lifter hand 0": 0.65,
    "chokeslam lifter hand 1": 0.62,
    "suplex lifter hand 1": 0.57,
  };
  for (const key of Object.keys(firm)) assert.ok(holds.has(key), `${key} is in the matches`);
  for (const [key, { sum, frames }] of holds) {
    // Fingers inside the waistband leave this palm on the outside.
    if (key === "suplex lifter hand 0") continue;
    const least = firm[key] ?? 0.4;
    assert.ok(sum / frames > least, `${key} faces its hold by ${(sum / frames).toFixed(2)}, not ${least}`);
  }
});
