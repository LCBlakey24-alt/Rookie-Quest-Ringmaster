const test = require("node:test");
const assert = require("node:assert/strict");
const { M, plain, sizes, inRing } = require("./pair-stage.cjs");

// Both members of a team in ring metres, with where each pivot is against the
// ropes of their corner: metres inside them, and along them.
async function corner(side, team, extra = {}) {
  const { Matrix4, Vector3 } = await import("../../ui/vendor/three/three.module.min.js");
  const { positions, poseRig } = await import("../../ui/js/ringside-pose.mjs");
  const { farther } = await import("../../ui/js/ringside-reach.mjs");
  const { ropeLine } = await import("../../ui/js/ring-plan.mjs");
  const m = {
    move: "power",
    winner: 0,
    finish: "Pin",
    minutes: 8,
    tags: true,
    teams: [0, 1].map(() => [{ fatigue: 55 }, { fatigue: 10 }]),
    ...extra,
  };
  const track = farther(M.timeline(m, side), m, side);
  const up = new Vector3(0, 1, 0),
    sign = side ? -1 : 1,
    far = side ? 1 : -1;
  const rigs = team.map(([name, girth, height]) => ({
    rest: require("../../assets/ringside/" + name + ".json").map((p) => new Vector3(...p)),
    scale: new Vector3(girth, height, 1),
  }));
  return (since, member) => {
    const { rest, scale } = rigs[member];
    const p = positions(m, side, track, M.tagAt + since, M, member, scale, {
      since,
      clock: M.tagAt + since,
      target: { x: 0, z: 0 },
    });
    const bones = rest.map(() => new Matrix4());
    poseRig(bones, rest, p);
    const at = rest.map((joint, i) => {
      const q = joint.clone().applyMatrix4(bones[i]);
      q.y += p.y;
      return q
        .multiply(scale)
        .applyAxisAngle(up, p.yaw + (sign * Math.PI) / 2)
        .add(new Vector3(sign * p.x, 0, sign * p.z));
    });
    const inside = (q) => ropeLine - Math.SQRT1_2 * sign * (far * q.z - q.x);
    return { p, at, inside, palm: (i) => at[7 + 6 * i].clone().lerp(at[23 + 15 * i], 0.7) };
  };
}
const teams = [
  [
    ["male", 1.14, 1],
    ["female", 0.92, 0.93],
  ],
  [
    ["female", 1.01, 0.93],
    ["male", 0.92, 1],
  ],
];
// Every team, from both corners, in a ring of every size.
const each = async (run, extra) => {
  try {
    for (const size of sizes) {
      await inRing(size);
      for (const team of teams)
        for (const side of [0, 1])
          await run(await corner(side, team, extra), side, `${team[0][0]} side ${side}, ${size} ft`);
    }
  } finally {
    await inRing(16);
  }
};
const feet = [10, 16];

test("only the legal wrestler is inside the ropes", async () => {
  await each((pose, side, who) => {
    for (const [member, from, to] of [
      [1, -9, 0],
      [0, 2.2, 8],
    ])
      for (let since = from; since <= to; since += 0.25) {
        const { at, inside } = pose(since, member);
        for (const j of [0, 2, 4, ...feet])
          assert.ok(inside(at[j]) < 0, `${who}: pivot ${j} of member ${member} is inside at ${since}`);
        // Boots rest on the 27 cm of apron outside the ropes.
        for (const j of feet) {
          assert.ok(inside(at[j]) > -0.24, `${who}: a boot is off the apron at ${since}`);
          assert.ok(at[j].y < 0.15, `${who}: a boot is in the air at ${since}`);
        }
      }
    for (const [member, since] of [
      [0, -1.5],
      [1, 1.6],
    ])
      assert.ok(pose(since, member).inside(pose(since, member).at[0]) > 0.6);
  });
});

test("the tag is made hand to hand over the top rope", async () => {
  await each((pose, side, who) => {
    // Each uses the hand the hard camera can see.
    const gap = (since) =>
      pose(since, 0)
        .palm(side)
        .distanceTo(pose(since, 1).palm(side ? 1 : 0));
    assert.ok(gap(0) < 0.08, `${who}: hands ${gap(0).toFixed(3)} m apart at the tag`);
    assert.ok(gap(-0.4) > 0.12 && gap(0.3) > 0.2, who);
    assert.ok(pose(0, 1).palm(side ? 1 : 0).y > 1.33, who);
  });
});

test("both go between the top and middle ropes, not through them", async () => {
  const { gaps, pull, ropes } = await import("../../ui/js/ringside-corner.mjs");
  const m = { tags: true };
  await each((pose, side, who) => {
    const crossed = [new Set(), new Set()];
    for (const member of [0, 1]) {
      let last = pose(0.02, member);
      for (let n = 2; n <= 150; n++) {
        const since = n / 60,
          now = pose(since, member);
        for (const j of [0, 1, 2, 3, 4, 8, 9, 10, 14, 15, 16]) {
          if (last.inside(last.at[j]) < 0 === now.inside(now.at[j]) < 0) continue;
          const q = now.at[j];
          // A knee can poke between the lower ropes from the apron.
          if ((j === 9 || j === 15) && q.y < 0.62) continue;
          const along = Math.SQRT1_2 * (side ? -1 : 1) * (q.x + (side ? 1 : -1) * q.z);
          const held = gaps(m, since).filter((gap) => gap.side === side);
          const strand = (top) =>
            ropes[top ? "top" : "middle"] + held.reduce((y, gap) => y + pull(top, along, gap), 0);
          assert.ok(q.y > strand(false), `${who}: pivot ${j} is under the middle rope at ${since}`);
          assert.ok(q.y < strand(true) - 0.1, `${who}: pivot ${j} hits the top rope at ${since}`);
          crossed[member].add(j);
        }
        last = now;
      }
    }
    for (const seen of crossed) for (const j of [0, 2, 4, ...feet]) assert.ok(seen.has(j), `${who} ${j}`);
  });
});

test("nobody jumps, flips a limb or passes through a partner", async () => {
  await each((pose, side, who) => {
    let last = [0, 1].map((member) => pose(-2.2, member).at);
    for (let n = -131; n <= 330; n++) {
      const now = [0, 1].map((member) => pose(n / 60, member).at);
      for (const member of [0, 1])
        for (let j = 0; j < 17; j++) {
          const speed = 60 * now[member][j].distanceTo(last[member][j]);
          assert.ok(speed < (j < 4 ? 5 : 17), `${who}: ${member} ${j} at ${speed.toFixed(1)} m/s, ${n / 60}`);
        }
      const heads = now[0][4].distanceTo(now[1][4]);
      const trunks = Math.min(now[0][0].distanceTo(now[1][0]), now[0][2].distanceTo(now[1][2]));
      assert.ok(heads > 0.24 && trunks > 0.3, `${who}: partners meet at ${n / 60}`);
      last = now;
    }
  });
});

test("a cage keeps partners inside, and the clock alone decides every pose", async () => {
  await each(
    (pose, side, who) => {
      for (const since of [-3, 0, 3])
        for (const member of [0, 1])
          assert.ok(pose(since, member).inside(pose(since, member).at[0]) > 0, who);
    },
    { cage: true },
  );
  const pose = await corner(0, teams[0]);
  const first = plain(pose(0.61, 1).p);
  pose(4, 1);
  pose(-2, 0);
  assert.deepEqual(plain(pose(0.61, 1).p), first);
});
