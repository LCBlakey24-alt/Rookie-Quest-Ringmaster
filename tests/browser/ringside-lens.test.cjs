const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const window = {};
vm.runInNewContext(fs.readFileSync("ui/js/ringside-match.js", "utf8"), { window });
const M = window.RingsideMatch;
const three = import("../../ui/vendor/three/three.module.min.js");
const lens = import("../../ui/js/ringside-lens.mjs");

function visible(camera, point) {
  const { x, y, z } = point.clone().project(camera);
  assert.ok(Math.abs(x) <= 0.91 && y >= -0.625 && y <= 0.8 && Math.abs(z) <= 1, [x, y, z].join(", "));
}

test("both corners fit between the clock and lower third at different depths", async () => {
  const { PerspectiveCamera, Vector3 } = await three;
  const { framePair } = await lens;
  const camera = new PerspectiveCamera(36, 16 / 9, 0.075, 66);
  for (const side of [-1, 1]) {
    const points = [
      { point: new Vector3(-1.61 * side, 1.79, -0.26), radius: 0.2 },
      { point: new Vector3(0.75 * side, 0.17, 0.89), radius: 0.16 },
    ];
    framePair(camera, new Vector3(0, 1, 0), 0.42 * side, 0.28, 1, points);
    camera.updateMatrixWorld();
    for (const { point, radius } of points) {
      for (const axis of ["x", "y", "z"]) {
        for (const sign of [-1, 1]) {
          const edge = point.clone();
          edge[axis] += sign * radius;
          visible(camera, edge);
        }
      }
    }
  }
});

test("the Impact lens anticipates lifts and returns to the same landing after a seek", async () => {
  const T = await three;
  const { ringsideLens } = await lens;
  const { activePoses } = await import("../../ui/js/ringside-contact.mjs");
  const { poseRig } = await import("../../ui/js/ringside-pose.mjs");
  const m = {
    format: "Singles Match",
    index: 0,
    minutes: 13,
    move: "power",
    winner: 0,
    finish: "Clean Pinfall",
    teams: [
      [{ name: "A", uid: "A", look: { style: "Striker" }, fatigue: 22 }],
      [{ name: "B", uid: "B", look: { style: "Powerhouse" }, fatigue: 22 }],
    ],
  };
  const full = M.program(m, true);
  const beats = full.chapters.map((c) => full.at(c.at).beat);
  const camera = new T.PerspectiveCamera(36, 16 / 9, 0.075, 66);
  const tracks = [M.timeline(m, 0), M.timeline(m, 1)];
  const actors = ["male", "female"].map((name, i) => {
    const body = new T.Object3D();
    body.scale.set(i ? 0.92 : 1.14, i ? 0.93 : 1, 1);
    const joints = require("../../assets/ringside/" + name + ".json").map((p) => new T.Vector3(...p));
    const bones = joints.map(() => new T.Matrix4());
    const sign = i ? -1 : 1;
    return {
      body,
      rig: { joints, scale: body.scale },
      joint: (j) => joints[j].clone().applyMatrix4(bones[j]),
      set(p) {
        body.position.set(sign * p.x, body.scale.y * p.y, sign * p.z);
        body.rotation.y = p.yaw + (sign * Math.PI) / 2;
        poseRig(bones, joints, p);
      },
    };
  });
  const rigs = actors.map((a) => a.rig);
  function shoot(time) {
    const sample = full.at(time);
    const poses = activePoses(m, tracks, rigs, sample, M);
    actors.forEach((actor, i) => actor.set(poses[i]));
    const { distance, shot } = ringsideLens(camera, actors, m, sample, M, true);
    assert.equal(shot, "landing");
    camera.updateMatrixWorld();
    for (const a of actors) {
      a.body.updateMatrixWorld();
      visible(camera, a.body.position);
      visible(camera, a.body.localToWorld(a.joint(4)));
    }
    return { distance, view: camera.matrixWorld.toArray() };
  }
  for (const key of ["chokeslam", "powerbomb", "suplex", "dropkick", "cover"]) {
    const beat = beats.find((b) => b?.key === key);
    const at = beat.start + beat.length * beat.landing;
    const landing = shoot(at);
    let prev = shoot(at - 1.5);
    for (let frame = -89; frame <= 48; frame++) {
      const next = shoot(at + frame / 60);
      assert.ok(Math.abs(next.distance - prev.distance) < 0.1, key + " zoomed abruptly at frame " + frame);
      prev = next;
    }
    assert.deepEqual(shoot(at), landing);
  }
});
