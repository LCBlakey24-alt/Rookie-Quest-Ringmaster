const fs = require("node:fs");
const vm = require("node:vm");

// Shared by the tests of paired moves: booked matches with a move book, and
// both skeletons of an exchange in ring metres.
const window = {};
for (const file of ["ai", "match"])
  vm.runInNewContext(fs.readFileSync("ui/js/ringside-" + file + ".js", "utf8"), { window });
const M = window.RingsideMatch;
const plain = (x) => JSON.parse(JSON.stringify(x ?? null));

const booked = (styles, book) => {
  const workers = styles.map((style, i) => ({
    style,
    technique: 60,
    momentum: 60,
    morale: 60,
    fatigue: 20 + 10 * i,
  }));
  return {
    teams: workers.map(({ style, fatigue }, i) => [
      { name: "Wrestler " + i, uid: "w" + i, look: { style }, fatigue },
    ]),
    winner: 0,
    finish: "Pin",
    minutes: 13,
    move: "power",
    context: { version: 1, week: 3, workers, ...(book && { moves: book }) },
  };
};
const beatsOf = (run, key) => {
  const seen = new Map();
  for (const c of run.chapters) {
    const { beat } = run.at(c.at);
    if (beat?.key === key) seen.set(beat.start, beat);
  }
  return [...seen.values()];
};
// Attacker and opponent as [model, girth, height].
const builds = [
  [
    ["male", 1, 1],
    ["male", 1, 1],
  ],
  [
    ["male", 0.92, 1],
    ["male", 1.14, 1],
  ],
  [
    ["male", 1.14, 1.06],
    ["female", 0.92, 0.93],
  ],
  [
    ["female", 0.92, 0.93],
    ["female", 1.01, 0.93],
  ],
];
const hz = 60;
// Sets up the ring in one of its sizes, in feet, with the barricade round it.
// Every test starts in the smallest. Hand the ring back in that one. An
// underground league has no ropes, or a cage: "open" and "cage".
const sizes = [16, 18, 20];
async function inRing(size, frame) {
  const plan = await import("../../ui/js/ring-plan.mjs");
  const { barricade, useFloorPlan, wall } = await import("../../ui/js/hall-plan.mjs");
  plan.useRing(size, frame);
  const out = wall + plan.ring.grow;
  useFloorPlan({ shape: barricade("circle", out), wall: out });
  return plan;
}
// The same pivot on the other side of the body.
const opposite = (i) => {
  if (i < 5) return i;
  return i < 17 ? (i < 11 ? i + 6 : i - 6) : i < 32 ? i + 15 : i - 15;
};

// Solves both skeletons of a frame in ring metres.
async function skeletons() {
  const { Matrix4, Vector3 } = await import("../../ui/vendor/three/three.module.min.js");
  const { poseRig } = await import("../../ui/js/ringside-pose.mjs");
  const up = new Vector3(0, 1, 0);
  const rigsOf = (order) =>
    order.map(([name, girth, height]) => ({
      joints: require("../../assets/ringside/" + name + ".json").map((p) => new Vector3(...p)),
      scale: new Vector3(girth, height, 1),
    }));
  const solve = (poses, rigs) =>
    poses.map((p, side) => {
      const { joints, scale } = rigs[side];
      const matrices = joints.map(() => new Matrix4());
      poseRig(matrices, joints, p);
      const s = side ? -1 : 1;
      return joints.map((v, i) => {
        const q = v.clone().applyMatrix4(matrices[i]);
        q.y += p.y;
        q.multiply(scale).applyAxisAngle(up, p.yaw + (s * Math.PI) / 2);
        q.x += s * p.x;
        q.z += s * p.z;
        return q;
      });
    });
  return { rigsOf, solve };
}

// Replays the end of a match by its own clock, for every pairing.
async function finishStage(m) {
  const { activePoses } = await import("../../ui/js/ringside-contact.mjs");
  const { rigsOf, solve } = await skeletons();
  const run = M.program(m, true);
  const tracks = [M.timeline(m, 0), M.timeline(m, 1)];
  const offset = run.bell - M.bell;
  return function* each() {
    for (const build of builds) {
      const rigs = rigsOf(m.winner ? [build[1], build[0]] : build);
      const poses = (t) => activePoses(m, tracks, rigs, run.at(offset + t), M);
      const pair = (t) => {
        const out = solve(poses(t), rigs);
        return { lead: out[m.winner], opponent: out[1 - m.winner] };
      };
      const label = `${m.move} for side ${m.winner}, ${build.map((b) => b.join(" ")).join(" on ")}`;
      yield { label, run, offset, poses, pair };
    }
  };
}

// Replays one exchange of a match for every pairing, from both corners. Name a
// form to start from a beat that has it, or pass one to each() to put it there.
async function stage(m, key, form) {
  const { activePoses } = await import("../../ui/js/ringside-contact.mjs");
  const { rigsOf, solve } = await skeletons();
  const run = M.program(m, true);
  const tracks = [M.timeline(m, 0), M.timeline(m, 1)];
  const source = beatsOf(run, key).find((b) => !form || b.form === form);
  return function* each(form = source.form) {
    for (const build of builds)
      for (const offense of [0, 1]) {
        const beat = { ...source, form, offense, variant: offense ? -1 : 1 };
        const rigs = rigsOf(offense ? [build[1], build[0]] : build);
        const poses = (dt, variant = beat.variant) => {
          // A hold has no landing, so its clock starts with the exchange.
          const u = (beat.landing ?? 0) + dt / beat.length;
          const frame = { ...run.at(beat.start + u * beat.length), beat: { ...beat, variant }, u };
          return activePoses(m, tracks, rigs, frame, M);
        };
        // Pivots of both wrestlers in ring metres: 17 for the body, 30 for fingers.
        const pair = (dt, variant) => {
          const out = solve(poses(dt, variant), rigs);
          return { lead: out[offense], opponent: out[1 - offense] };
        };
        const label = `${form} ${build.map((b) => b.join(" ")).join(" on ")} from side ${offense}`;
        yield { label, beat, poses, pair };
      }
  };
}

// The bodies as rounded sticks, thinner than they are drawn.
const parts = [
  ["trunk", 0, 2, 0.13],
  ["chest", 2, 3, 0.13],
  ["head", 3, 4, 0.1],
  ["arm", 5, 6, 0.05],
  ["forearm", 6, 7, 0.04],
  ["arm", 11, 12, 0.05],
  ["forearm", 12, 13, 0.04],
  ["thigh", 8, 9, 0.08],
  ["shin", 9, 10, 0.055],
  ["thigh", 14, 15, 0.08],
  ["shin", 15, 16, 0.055],
];
function between(p, q, r, s) {
  const clamp = (x) => Math.max(0, Math.min(1, x));
  const d = q.clone().sub(p),
    e = s.clone().sub(r),
    f = p.clone().sub(r);
  const a = d.lengthSq(),
    b = d.dot(e),
    c = e.lengthSq(),
    h = d.dot(f),
    k = e.dot(f);
  let u = clamp((b * k - h * c) / Math.max(1e-9, a * c - b * b));
  const v = clamp((b * u + k) / c);
  u = clamp((b * v - h) / a);
  return p.clone().addScaledVector(d, u).distanceTo(r.clone().addScaledVector(e, v));
}
function overlap(one, two) {
  let most = { by: -9 };
  for (const [a, i, j, r] of parts)
    for (const [b, k, l, s] of parts) {
      const by = r + s - between(one[i], one[j], two[k], two[l]);
      if (by > most.by) most = { by, what: `${a} and ${b}` };
    }
  return most;
}

module.exports = {
  M,
  AI: window.RingsideAI,
  plain,
  booked,
  beatsOf,
  builds,
  skeletons,
  sizes,
  inRing,
  stage,
  finishStage,
  opposite,
  hz,
  between,
  overlap,
};
