const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

test("top-rope splash loads the pad, tucks, and lands on the receiver through the canvas rebound", async () => {
  const window = {};
  vm.runInNewContext(fs.readFileSync("ui/js/ringside-match.js", "utf8"), { window });
  const M = window.RingsideMatch;
  const { Vector3, Matrix4 } = await import("../../ui/vendor/three/three.module.min.js");
  const { poseRig } = await import("../../ui/js/ringside-pose.mjs");
  const { activePoses } = await import("../../ui/js/ringside-contact.mjs");
  const { soleDepth } = await import("../../ui/js/ringside-boots.mjs");
  const { landing, footprints, canvasDeck, followCanvas } = await import("../../ui/js/ringside-canvas.mjs");
  const deck = canvasDeck();
  const rigs = ["male", "female"].map((name, i) => ({
    scale: new Vector3(i ? 1.14 : 0.92, i ? 0.93 : 1, 1),
    joints: require("../../assets/ringside/" + name + ".json").map((p) => new Vector3(...p)),
  }));
  for (const winner of [0, 1]) {
    const match = { winner, move: "aerial", finish: "Pin" };
    const tracks = rigs.map((_, side) => M.timeline(match, side));
    function frame(t) {
      const sample = (f) => activePoses(match, tracks, rigs, f, M);
      const poses = sample({ t });
      const hit = landing(match, { t }, M);
      deck.update(hit, hit && footprints(hit, sample(hit.frame), rigs));
      return [winner, 1 - winner].map((side) => {
        const p = poses[side], { joints, scale } = rigs[side];
        if (hit) followCanvas(p, scale, side, deck.height);
        const bones = joints.map(() => new Matrix4());
        poseRig(bones, joints, p);
        const sign = side ? -1 : 1;
        const point = (j, dy = 0) =>
          joints[j].clone().add(new Vector3(0, dy, 0)).applyMatrix4(bones[j]).multiply(scale)
            .applyAxisAngle(new Vector3(0, 1, 0), p.yaw + sign * Math.PI / 2)
            .add(new Vector3(sign * p.x, p.y * scale.y, sign * p.z));
        return { point, floor: (p.floor || 0) * scale.y };
      });
    }
    const [perched] = frame(18.52), [loaded] = frame(19.01), [launch] = frame(19.155);
    for (const j of [10, 16]) {
      const foot = perched.point(j, -soleDepth);
      assert.ok(Math.abs(foot.y - 1.369) < 0.006, "boot missed the depressed top pad");
      assert.ok(foot.distanceTo(loaded.point(j, -soleDepth)) < 0.006, "foot slid in the squat");
      assert.ok(Math.abs(foot.x - launch.point(j, -soleDepth).x) < 0.01, "foot left the pad early");
    }
    const [tuck] = frame(19.52), [open] = frame(19.95);
    assert.ok(tuck.point(0).y > 2.8);
    assert.ok(tuck.point(8).distanceTo(tuck.point(10)) + 0.22 < open.point(8).distanceTo(open.point(10)));
    const [impact, back] = frame(20.25);
    assert.ok(frame(20.22)[0].point(0).y - impact.point(0).y > 0.18, "fall slowed before contact");
    const [pressed, receiver] = frame(20.30);
    assert.ok(pressed.floor < -0.07 && Math.abs(pressed.floor - receiver.floor) < 0.005);
    const gap = (a, b) => a.point(0).y - b.point(0).y;
    assert.ok(Math.abs(gap(impact, back) - gap(pressed, receiver)) < 0.025, "diver floated off the ribs");
    assert.ok(frame(20.36)[1].point(16).y > back.point(16).y + 0.12, "receiver did not recoil");
    const [cover, pinned] = frame(21.25);
    const [knee, elbow, wrist] = [pinned.point(15), cover.point(6), cover.point(7)];
    assert.ok(knee.y > pinned.point(9).y + 0.2, "the far leg should be the one raised");
    // The whole finish turns round with the winner.
    const across = (p) => (winner ? -1 : 1) * (p.z - knee.z);
    assert.ok(across(elbow) > 0.08 && across(wrist) < -0.06, "arm should pass behind the far knee");
    assert.ok(cover.point(25).distanceTo(knee) < 0.22, "fingers lost the hooked leg");
    assert.deepEqual(frame(20.25)[0].point(0), impact.point(0));
  }
});
