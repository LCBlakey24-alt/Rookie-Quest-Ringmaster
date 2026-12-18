const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const window = {};
vm.runInNewContext(fs.readFileSync("ui/js/ringside-match.js", "utf8"), { window });
const M = window.RingsideMatch;
const m = { teams: [[{ fatigue: 13 }], [{ fatigue: 45 }]], move: "kick", winner: 0, finish: "Pin" };
const tracks = [M.timeline(m, 0), M.timeline(m, 1)];

test("strikes meet the receiving surface on cue, then pull clear with the other hand up", async () => {
  const { Vector3, Matrix4 } = await import("../../ui/vendor/three/three.module.min.js");
  const { poseRig } = await import("../../ui/js/ringside-pose.mjs");
  const { activePoses } = await import("../../ui/js/ringside-contact.mjs");
  const { soleOutline, soleDepth } = await import("../../ui/js/ringside-boots.mjs");
  const rigs = ["male", "female"].map((name, i) => ({
    joints: require("../../assets/ringside/" + name + ".json").map((v) => new Vector3(...v)),
    scale: new Vector3(i ? 0.92 : 1.14, i ? 0.93 : 1, 1),
    mesh: fs.readFileSync("assets/ringside/" + name + ".bin"),
  }));

  // Project the skinned vertices onto the line of attack. This catches
  // knuckles or toes passing the target despite a plausible pivot gap.
  function actor(p, side) {
    const { joints, scale, mesh } = rigs[side];
    const matrices = joints.map(() => new Matrix4());
    poseRig(matrices, joints, p);
    const sign = side ? -1 : 1;
    function world(v) {
      return v
        .multiply(scale)
        .applyAxisAngle(new Vector3(0, 1, 0), p.yaw + (sign * Math.PI) / 2)
        .add(new Vector3(sign * p.x, p.y * scale.y, sign * p.z));
    }
    function point(j, x = 0, y = 0, z = 0) {
      return world(
        joints[j]
          .clone()
          .add(new Vector3(x, y, z))
          .applyMatrix4(matrices[j]),
      );
    }
    function extent(axis, select) {
      let front = -Infinity;
      for (let i = 0; i < mesh.readUInt32LE(0); i++) {
        const off = 4 + i * 24;
        if (!select(mesh[off + 16])) continue;
        const v = new Vector3(...[0, 2, 4].map((k) => mesh.readInt16LE(off + k) / 12000));
        const posed = new Vector3();
        for (let k = 0; k < 4; k++) {
          const weight = mesh[off + 20 + k] / 255;
          if (weight) posed.addScaledVector(v.clone().applyMatrix4(matrices[mesh[off + 16 + k]]), weight);
        }
        front = Math.max(front, world(posed).dot(axis));
      }
      return front;
    }
    return { point, extent };
  }

  for (let pass = 0; pass < 2; pass++) {
    rigs.reverse();
    for (const [t, s, type] of M.events(m)) {
      const boot = type === "kick" || type === "high",
        jab = type === "jab";
      for (const dt of [-0.1, 0, 0.12]) {
        const pair = activePoses(m, tracks, rigs, { t: t + dt }, M).map(actor);
        const a = pair[s],
          b = pair[1 - s];
        const dir = b.point(0).sub(a.point(0)).setY(0).normalize();
        const strike = boot
          ? Math.max(...soleOutline.map(([x, z]) => a.point(16, -x, -soleDepth, z).dot(dir)))
          : a.extent(dir, (j) => (jab ? j === 7 || (j >= 17 && j < 32) : j === 13 || j >= 32));
        const overlap = strike + b.extent(dir.negate(), (j) => (type === "kick" ? j < 4 : j === 4));
        if (dt === 0) {
          assert.ok(overlap >= -0.015 && overlap < 0.039, type + " depth " + overlap);
          assert.ok(a.point(4).y - a.point(jab ? 13 : 7).y < 0.23, type + " lost guard");
        } else assert.ok(overlap < -0.02, type + " still touching at " + dt);
      }
    }
  }
});
