const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const window = {};
vm.runInNewContext(fs.readFileSync("ui/js/ringside-match.js", "utf8"), { window });
const M = window.RingsideMatch;
const match = {
  teams: [
    [{ uid: "north", look: { style: "High flyer" }, fatigue: 15 }],
    [{ uid: "south", look: { style: "Powerhouse" }, fatigue: 45 }],
  ],
  minutes: 3,
  move: "kick",
  winner: 1,
  finish: "Pin",
};
const run = M.program(match, true);
const source = run.chapters.map((c) => run.at(c.at).beat).find((b) => b?.key === "dropkick");

test("the full show cues the dropkick strike before both backs hit the mat", () => {
  assert.ok(source);
  const [[at, attacker, kind, miss]] = source.hits;
  assert.equal(kind, "dropkick");
  assert.equal(attacker, source.offense);
  assert.equal(miss, false);
  const strike = source.start + at * source.length;
  const landing = source.start + source.landing * source.length;
  const cueAt = (name, time) => run.sounds.some((s) => s.sound === name && Math.abs(s.at - time) < 1e-6);
  assert.ok(cueAt("strike", strike));
  assert.ok(cueAt("slam", landing));
  assert.ok(Math.abs(landing - strike - 0.42) < 1e-6);
  assert.equal(run.at(landing + 0.1).beat.key, "dropkick");
  assert.equal(match.winner, 1);
});

test("two boots meet the chest across different builds, then both wrestlers land and post to stand", async () => {
  const { Matrix4, Vector3 } = await import("../../ui/vendor/three/three.module.min.js");
  const { activePoses } = await import("../../ui/js/ringside-contact.mjs");
  const { poseRig } = await import("../../ui/js/ringside-pose.mjs");
  const { soleDepth } = await import("../../ui/js/ringside-boots.mjs");
  const rigs = ["male", "female"].map((name, i) => ({
    joints: require("../../assets/ringside/" + name + ".json").map((j) => new Vector3(...j)),
    scale: new Vector3(i ? 1.14 : 0.92, i ? 0.93 : 1, 1),
  }));
  const tracks = [M.timeline(match, 0), M.timeline(match, 1)];
  // Read solved, scaled points in ring space. A virtual point on the sole
  // checks the orientation as well as whether the ankle reached its goal.
  function fitted(p, side) {
    const { joints, scale } = rigs[side];
    const matrices = joints.map(() => new Matrix4());
    poseRig(matrices, joints, p);
    const sign = side ? -1 : 1;
    const point = (j, y = 0, z = 0) =>
      joints[j]
        .clone()
        .add(new Vector3(0, y, z))
        .applyMatrix4(matrices[j])
        .multiply(scale)
        .applyAxisAngle(new Vector3(0, 1, 0), p.yaw + (sign * Math.PI) / 2)
        .add(new Vector3(sign * p.x, p.y * scale.y, sign * p.z));
    return { point, chest: point(2).lerp(point(3), 0.63) };
  }
  for (const offense of [0, 1])
    for (const length of [7, 9.7]) {
      const at = source.hits[0][0];
      const beat = {
        ...source,
        offense,
        length,
        hits: [[at, offense, "dropkick", false]],
        landing: at + 0.42 / length,
      };
      const sample = (seconds) => {
        const u = at + seconds / length;
        const f = { ...run.at(beat.start), u, beat, time: beat.start + u * length };
        return activePoses(match, tracks, rigs, f, M).map(fitted);
      };
      const ready = sample(-0.46)[offense];
      const takeoff = sample(-0.22)[offense];
      const contact = sample(0);
      const kicker = contact[offense],
        receiver = contact[1 - offense];
      assert.ok(ready.point(0).y < 0.7);
      assert.ok(kicker.point(0).y > 1.18);
      for (const j of [10, 16]) {
        assert.ok(ready.point(j).y < 0.15);
        assert.ok(takeoff.point(j).y > 0.28);
        const delta = kicker.point(j, -soleDepth, 0.07).sub(receiver.chest);
        assert.ok(Math.abs(delta.y) < 0.025);
        assert.ok(Math.abs(delta.x + (offense ? -1 : 1) * 0.145) < 0.02);
        assert.ok(delta.z * (offense ? -1 : 1) * (j === 10 ? -1 : 1) > 0.084);
        assert.ok(receiver.point(j).y < 0.108);
      }
      const before = sample(0.34),
        landed = sample(0.42),
        down = sample(0.74),
        guard = sample(2.63);
      for (const i of [0, 1]) {
        assert.ok(before[i].point(0).y - landed[i].point(0).y > 0.21);
        assert.ok(landed[i].point(0).y < 0.17);
        assert.ok(Math.max(landed[i].point(7).y, landed[i].point(13).y) < 0.092);
        assert.ok(down[i].point(4).y < 0.4);
        assert.ok(guard[i].point(0).y > 0.82);
        assert.ok(guard[i].point(4).y > 1.45);
      }
      assert.ok(sample(1.5)[offense].point(0).y > sample(1.5)[1 - offense].point(0).y);
      assert.deepEqual(sample(0)[offense].point(10), kicker.point(10));
    }
});
