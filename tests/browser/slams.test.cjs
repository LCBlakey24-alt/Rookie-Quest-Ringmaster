const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

// The spinebuster off the ropes, the caught kick into a back-to-back driver
// and the pop-up cutter: which matches show them, and what the bodies do.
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
const pairs = [
  ["Powerhouse", "Brawler"],
  ["Powerhouse", "High Flyer"],
  ["Striker", "Technician"],
];

// The slams each move book adds to the ones an unstamped report shows.
const books = [[], ["spinebuster", "driver"], ["spinebuster", "driver", "cutter"]];
const added = books.at(-1);

test("a match only shows moves from the book it was stamped with, and nothing else about it moves", () => {
  const shown = books.map(() => new Set());
  for (const styles of pairs)
    for (const book of [1, 2])
      for (const week of [3, 4, 5]) {
        const plan = (n) => {
          const m = booked(styles, n);
          m.context.week = week;
          return M.program(m, true);
        };
        const archived = plan();
        const current = plan(book);
        for (const b of beatsOf(archived, "powerbomb"))
          assert.ok(!added.includes(b.form), "an archived match keeps the throws it had");
        assert.equal(current.duration, archived.duration);
        // The kick that sets up a cutter is heard. It is not a strike landed.
        const kicks = beatsOf(current, "powerbomb")
          .filter((b) => b.form === "cutter")
          .map((b) => b.start + b.landing * b.length - 3.36);
        const sounds = plain(current.sounds).filter((s) => !(s.sound === "strike" && kicks.includes(s.at)));
        assert.equal(current.sounds.length - sounds.length, kicks.length);
        assert.deepEqual(sounds, plain(archived.sounds));
        assert.deepEqual(
          current.chapters.map((c) => c.at),
          archived.chapters.map((c) => c.at),
        );
        for (const { at } of archived.chapters) {
          const [now, before] = [current, archived].map((run) => {
            const { form, variant, title, ...rest } = plain(run.at(at).beat) ?? {};
            return rest;
          });
          assert.deepEqual(now, before);
        }
        for (const b of beatsOf(current, "powerbomb")) {
          if (added.includes(b.form)) shown[book].add(b.form);
          // The caption follows the move, even at the start of the exchange.
          const words = {
            spinebuster: { "-3": /into the ropes/, "-1": /catches/, 0.5: /spinebuster/ },
            driver: { "-3": /catches the kick/, "-1": /back to back/, 0.5: /sits out/ },
            cutter: { "-3": /doubles .* over/, "-1": /throws .* up/, 0.5: /with a cutter/ },
          };
          for (const [after, said] of Object.entries(words[b.form] ?? {}))
            assert.match(current.at(b.start + b.landing * b.length + Number(after)).desk.line, said);
        }
      }
  for (const [i, forms] of books.entries()) assert.deepEqual([...shown[i]].sort(), [...forms].sort());
});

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

async function stage() {
  const { Matrix4, Vector3 } = await import("../../ui/vendor/three/three.module.min.js");
  const { activePoses } = await import("../../ui/js/ringside-contact.mjs");
  const { poseRig } = await import("../../ui/js/ringside-pose.mjs");
  const m = booked(pairs[0], 1);
  const run = M.program(m, true);
  const tracks = [M.timeline(m, 0), M.timeline(m, 1)];
  const source = beatsOf(run, "powerbomb")[0];
  const up = new Vector3(0, 1, 0);
  return function* each(form) {
    for (const build of builds)
      for (const offense of [0, 1]) {
        const beat = { ...source, form, offense, variant: offense ? -1 : 1 };
        const order = offense ? [build[1], build[0]] : build;
        const rigs = order.map(([name, girth, height]) => ({
          joints: require("../../assets/ringside/" + name + ".json").map((p) => new Vector3(...p)),
          scale: new Vector3(girth, height, 1),
        }));
        const poses = (dt, variant = beat.variant) => {
          const u = beat.landing + dt / beat.length;
          const frame = { ...run.at(beat.start + u * beat.length), beat: { ...beat, variant }, u };
          return activePoses(m, tracks, rigs, frame, M);
        };
        // Pivots of both wrestlers in ring metres.
        const pair = (dt, variant) => {
          const out = poses(dt, variant).map((p, side) => {
            const { joints, scale } = rigs[side];
            const matrices = joints.map(() => new Matrix4());
            poseRig(matrices, joints, p);
            const s = side ? -1 : 1;
            return joints.slice(0, 17).map((v, i) => {
              const q = v.clone().applyMatrix4(matrices[i]);
              q.y += p.y;
              q.multiply(scale).applyAxisAngle(up, p.yaw + (s * Math.PI) / 2);
              q.x += s * p.x;
              q.z += s * p.z;
              return q;
            });
          });
          return { lead: out[offense], opponent: out[1 - offense] };
        };
        const label = `${form} ${build.map((b) => b.join(" ")).join(" on ")} from side ${offense}`;
        yield { label, beat, poses, pair };
      }
  };
}

test("a spinebuster lands the opponent flat with the attacker down on both knees", async () => {
  const each = await stage();
  for (const { label, pair } of each("spinebuster")) {
    const { lead, opponent } = pair(0);
    for (const knee of [9, 15]) assert.ok(lead[knee].y < 0.13, `${label}: knee ${lead[knee].y.toFixed(3)}`);
    assert.ok(opponent[0].y < 0.2, `${label}: hips ${opponent[0].y.toFixed(3)}`);
    assert.ok(opponent[3].y < 0.2, `${label}: shoulders ${opponent[3].y.toFixed(3)}`);
    // Kneeling between the legs, not beside them.
    const middle = opponent[9].clone().lerp(opponent[15], 0.5).setY(0);
    assert.ok(middle.distanceTo(lead[0].clone().setY(0)) < 0.45, label + ": between the legs");
    // The opponent came off his feet first and over the attacker's own hips.
    const carry = pair(-0.6);
    assert.ok(carry.opponent[0].y > carry.lead[0].y + 0.1, label + ": lifted");
    for (const ankle of [10, 16]) assert.ok(carry.opponent[ankle].y > 0.3, label + ": boots in the air");
  }
});

test("a back-to-back driver ends in a sit-out with the opponent upside down and clear of the canvas", async () => {
  const each = await stage();
  for (const { label, pair } of each("driver")) {
    const { lead, opponent } = pair(0);
    assert.ok(lead[0].y < 0.2, `${label}: seat ${lead[0].y.toFixed(3)}`);
    assert.ok(opponent[0].y > opponent[4].y + 0.4, label + ": upside down");
    for (let dt = -0.2; dt < 0.6; dt += 1 / hz) {
      const { opponent: o } = pair(dt);
      assert.ok(o[4].y > 0.09, `${label}: head ${o[4].y.toFixed(3)} at ${dt.toFixed(2)}`);
    }
    // Back to back on the way up: the shoulder lines face opposite ways.
    const hoist = pair(-1.1);
    const across = (set) => set[5].clone().sub(set[11]).setY(0).normalize();
    const line = across(hoist.lead).dot(across(hoist.opponent));
    assert.ok(line < -0.8, `${label}: ${line.toFixed(2)}`);
    assert.ok(hoist.opponent[10].y > 0.3 && hoist.opponent[16].y > 0.3, label + ": both feet off the mat");
  }
});

test("a pop-up cutter throws the opponent overhead and puts both of them down, heads together", async () => {
  const each = await stage();
  for (const { label, pair } of each("cutter")) {
    // The kick meets the body.
    const kick = pair(-3.35);
    const belly = kick.opponent[0].clone().lerp(kick.opponent[1], 0.6);
    const boot = Math.min(...[10, 16].map((i) => kick.lead[i].distanceTo(belly)));
    assert.ok(boot < 0.34, `${label}: boot ${boot.toFixed(3)} from the body`);
    // Up past the shoulders, upright, with nothing but the hands below.
    const top = pair(-0.7);
    assert.ok(top.opponent[0].y > top.lead[4].y, label + ": seat over the attacker's head");
    assert.ok(top.opponent[4].y > top.opponent[0].y + 0.4, label + ": upright");
    // Down on the front and the back, facing opposite ways.
    const { lead, opponent } = pair(0);
    for (const [who, set] of Object.entries({ lead, opponent }))
      for (const i of [0, 3]) assert.ok(set[i].y < 0.22, `${label}: ${who} ${i} at ${set[i].y.toFixed(3)}`);
    const line = (set) => set[3].clone().sub(set[0]).setY(0).normalize();
    assert.ok(line(lead).dot(line(opponent)) < -0.6, label + ": bodies point opposite ways");
    const heads = lead[4].distanceTo(opponent[4]);
    assert.ok(heads > 0.15 && heads < 0.42, `${label}: heads ${heads.toFixed(3)} apart`);
    for (const wrist of [7, 13]) {
      const reach = lead[wrist].distanceTo(opponent[4]);
      assert.ok(reach < 0.3, `${label}: hand ${reach.toFixed(3)} from the head`);
    }
  }
});

test("the exchange worked the other way round is its mirror image, hand for hand", async () => {
  const each = await stage();
  const swap = [0, 1, 2, 3, 4, 11, 12, 13, 14, 15, 16, 5, 6, 7, 8, 9, 10];
  for (const form of added)
    for (const { label, beat, pair } of each(form)) {
      // After its landing a spinebuster gets up with the classic recovery,
      // which leads with the same leg from either corner.
      const until = form === "spinebuster" ? 0 : 2.1;
      for (let dt = -4.2; dt <= until; dt += 0.05) {
        const [one, other] = [1, -1].map((side) => pair(dt, side * beat.variant));
        for (const who of ["lead", "opponent"])
          for (const [i, q] of one[who].entries()) {
            const twin = other[who][swap[i]].clone();
            twin.z *= -1;
            const off = q.distanceTo(twin);
            assert.ok(off < 0.001, `${label}: ${who} ${i} is ${off.toFixed(3)} out at ${dt.toFixed(2)}`);
          }
      }
    }
});

test("nobody jumps between frames, and a seek in any order gives the same pose", async () => {
  const each = await stage();
  for (const form of added)
    for (const { label, beat, poses, pair } of each(form)) {
      const first = Math.ceil(-beat.landing * beat.length * hz),
        last = Math.floor((1 - beat.landing) * beat.length * hz) - 1;
      let before;
      const forward = [];
      for (let k = first; k <= last; k++) {
        const now = pair(k / hz);
        if (!((k - first) % 40)) forward.push([k, JSON.stringify(poses(k / hz))]);
        if (before)
          for (const who of ["lead", "opponent"])
            for (const [i, limit] of [
              [0, 0.14],
              [3, 0.17],
              [9, 0.2],
              [15, 0.2],
              [7, 0.21],
              [13, 0.21],
            ]) {
              const step = now[who][i].distanceTo(before[who][i]);
              assert.ok(
                step < limit,
                `${label}: ${who} ${i} moved ${step.toFixed(3)} at ${(k / hz).toFixed(3)}`,
              );
            }
        before = now;
      }
      for (const [k, pose] of forward.reverse())
        assert.equal(JSON.stringify(poses(k / hz)), pose, `${label} at ${(k / hz).toFixed(2)}`);
    }
});
