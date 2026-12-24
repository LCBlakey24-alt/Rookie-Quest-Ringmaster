const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const { sizes, inRing } = require("./pair-stage.cjs");

test("aerial finish climbs the strands facing out, then turns and balances on the pad", async () => {
  const window = {};
  vm.runInNewContext(fs.readFileSync("ui/js/ringside-match.js", "utf8"), {
    window,
  });
  const M = window.RingsideMatch;
  const { Vector3, Matrix4 } = await import("../../ui/vendor/three/three.module.min.js");
  const { positions, poseRig } = await import("../../ui/js/ringside-pose.mjs");
  const { soleDepth, soleOutline } = await import("../../ui/js/ringside-boots.mjs");
  for (const [size, winner] of sizes.flatMap((size) => [0, 1].map((winner) => [size, winner]))) {
    const { pads, ring } = await inRing(size);
    const match = { winner, move: "aerial", finish: "Pin" };
    const track = M.timeline(match, winner);
    const rig = winner ? "female" : "male";
    const scale = new Vector3(winner ? 0.92 : 1.14, winner ? 0.93 : 1, 1);
    const joints = require("../../assets/ringside/" + rig + ".json").map((xyz) => new Vector3(...xyz));
    const sign = winner ? -1 : 1;
    const axis = new Vector3(0, 1, 0);
    function frame(t) {
      const p = positions(match, winner, track, t, M, 0, scale);
      const bones = joints.map(() => new Matrix4());
      poseRig(bones, joints, p);
      const point = (j, offset = new Vector3()) =>
        joints[j]
          .clone()
          .add(offset)
          .applyMatrix4(bones[j])
          .multiply(scale)
          .applyAxisAngle(axis, p.yaw + (sign * Math.PI) / 2)
          .add(new Vector3(sign * p.x, p.y * scale.y, sign * p.z));
      const sole = (j) =>
        soleOutline.map(([x, z]) => point(j, new Vector3(j === 10 ? x : -x, -soleDepth, z)));
      return { p, point, sole };
    }

    const catchRopes = frame(17.34);
    assert.ok(Math.cos(catchRopes.p.yaw) < -0.99);
    for (const i of [0, 1]) {
      const hand = catchRopes.point(i ? 13 : 7);
      assert.ok(catchRopes.p.grips[i].weight > 0.95 && catchRopes.p.curl[i] > 0.6);
      assert.ok(Math.abs(hand.y - 1.3) < 0.12 && hand.z * sign * (i ? -1 : 1) > 0.4);
      assert.ok(hand.distanceTo(frame(17.36).point(i ? 13 : 7)) < 0.01, "gripping wrist slid");
    }
    // Each strand runs diagonally along |x| + |z| = 3.454 m in the smallest ring.
    for (const [j, y, from, to] of [
      [16, 0.428, 17.34, 17.52],
      [10, 0.852, 17.59, 17.74],
      [16, 0.852, 17.83, 18.03],
    ]) {
      const start = frame(from);
      const gap = Math.min(
        ...start
          .sole(j)
          .map((v) =>
            Math.hypot((Math.abs(v.x) + Math.abs(v.z) - 3.454 - ring.corner) / Math.SQRT2, v.y - y),
          ),
      );
      assert.ok(Math.abs(gap - 0.016) < 0.014, "boot missed the rope");
      assert.ok(start.point(j).distanceTo(frame(to).point(j)) < 0.01, "supporting foot moved");
    }

    assert.ok(Math.cos(frame(18.45).p.yaw) > 0.99, "still facing the post");
    let prev = frame(16.33);
    for (let k = 1; k <= 135; k++) {
      const t = 16.33 + k / 60;
      const current = frame(t);
      for (const j of [6, 7, 9, 10, 12, 13, 15, 16]) {
        const limit = j === 6 || j === 12 ? 0.165 : 0.19;
        assert.ok(prev.point(j).distanceTo(current.point(j)) < limit, "joint " + j + " snapped at " + t);
      }
      if (t > 17.94 && t < 18.5) {
        const load = Math.min(1, (t - 17.63) / 0.76);
        const height = 1.403 - 0.034 * load ** 2 * (3 - 2 * load);
        for (const j of [10, 16])
          for (const v of current.sole(j)) {
            if (Math.abs(v.x + sign * pads.out) < 0.171 && Math.abs(v.z) < 0.145)
              assert.ok(v.y > height - 0.003, "toe clipped the pad at " + t);
          }
      }
      prev = current;
    }
    assert.deepEqual(frame(17.34).point(7), catchRopes.point(7));
  }
  await inRing(16);
});

test("corner sound follows the turn, steps and release only on an aerial finish", () => {
  const window = {};
  vm.runInNewContext(fs.readFileSync("ui/js/ringside-match.js", "utf8"), { window });
  const M = window.RingsideMatch;
  const match = { winner: 0, move: "aerial", finish: "Pin" };
  const sounds = (m) => Array.from(M.cues(m)).filter((x) => x.sound === "corner");
  assert.deepEqual(
    sounds(match).map((x) => x.options.kind),
    ["grip", "rope", "rope", "rope", "pad", "pad", "release"],
  );
  assert.equal(sounds(match).at(-1).at, 19.155);
  assert.equal(sounds({ ...match, move: "power" }).length, 0);
  assert.equal(sounds({ ...match, winner: -1 }).length, 0);
});
