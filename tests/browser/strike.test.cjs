const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const window = {};
vm.runInNewContext(fs.readFileSync("ui/js/ringside-match.js", "utf8"), { window });
const M = window.RingsideMatch;
const m = { teams: [[{ fatigue: 13 }], [{ fatigue: 45 }]], move: "kick", winner: 0, finish: "Pin" };
const tracks = [M.timeline(m, 0), M.timeline(m, 1)];

test("strikes meet the receiving surface on cue with a straight arm, then pull clear with the other hand up", async () => {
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
    function extent(axis, select, out) {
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
        const at = world(posed);
        if (out) {
          out.low = Math.min(out.low ?? Infinity, at.y);
          out.high = Math.max(out.high ?? -Infinity, at.y);
        }
        if (at.dot(axis) > front) {
          front = at.dot(axis);
          if (out) out.front = at;
        }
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
        const fist = {},
          face = {};
        const strike = boot
          ? Math.max(...soleOutline.map(([x, z]) => a.point(16, -x, -soleDepth, z).dot(dir)))
          : a.extent(dir, (j) => (jab ? j === 7 || (j >= 17 && j < 32) : j === 13 || j >= 32), fist);
        const overlap = strike + b.extent(dir.negate(), (j) => (type === "kick" ? j < 4 : j === 4), face);
        if (dt === 0) {
          assert.ok(overlap >= -0.015 && overlap < 0.039, type + " depth " + overlap);
          assert.ok(a.point(4).y - a.point(jab ? 13 : 7).y < 0.23, type + " lost guard");
          if (!boot) {
            // A jab or cross lands with the elbow almost straight, whatever
            // the two builds, and the knuckles meet the nose or cheekbone.
            const j = jab ? 5 : 11;
            const upper = a.point(j + 1).sub(a.point(j)),
              lower = a.point(j + 2).sub(a.point(j + 1));
            const elbow = 180 - (upper.angleTo(lower) * 180) / Math.PI;
            assert.ok(elbow > 152 && elbow < 168, type + " elbow " + elbow.toFixed(1));
            const height = (fist.front.y - face.low) / (face.high - face.low);
            assert.ok(height > 0.2 && height < 0.5, type + " lands at " + height.toFixed(2) + " of the head");
          }
        } else assert.ok(overlap < -0.02, type + " still touching at " + dt);
      }
    }
  }
});
