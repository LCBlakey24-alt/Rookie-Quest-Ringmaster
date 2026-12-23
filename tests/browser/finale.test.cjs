const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

// What happens after the bell: the official raises the winner's arm, or
// fetches the title and hands it over. It only ever follows the result.

function career() {
  const storage = new Map();
  const window = {
    localStorage: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
      removeItem: (key) => storage.delete(key),
    },
  };
  const context = vm.createContext({ window });
  for (const script of [
    "ringmaster-state",
    "commercial",
    "ringmaster-sim",
    "talent",
    "roster",
    "locker",
    "broadcast",
    "ringside-art",
    "ringside-context",
    "ringside-ai",
    "ringside-match",
    "ringside-cut",
  ])
    vm.runInContext(fs.readFileSync("ui/js/" + script + ".js", "utf8"), context);
  window.RingmasterState.startCampaign({ brand_name: "Nova Wrestling", mode: "booker" });
  return window;
}
const plain = (value) => JSON.parse(JSON.stringify(value));

const page = career();
const M = page.RingsideMatch;
const actor = (uid, style = "Powerhouse", fatigue = 40) => ({ uid, name: uid, look: { style }, fatigue });
function fight({ winner = 0, finish = "Pin", tags = false, belt = null, minutes = 3 } = {}) {
  const teams = [[actor("Ash")], [actor("Cole", "Striker")]];
  if (tags) {
    teams[0].push(actor("Bree"));
    teams[1].push(actor("Drew", "Striker"));
  }
  const move = finish === "Submission" ? "submission" : "kick";
  return { teams, tags, minutes, move, winner, finish, belt, label: "A vs B", result: "THE RESULT" };
}
const gold = (champions = [1], more = {}) => ({
  level: 7,
  champions,
  awarded: true,
  news: "new champion",
  ...more,
});

test("the celebration follows the finish and changes nothing before it", () => {
  for (const tags of [false, true])
    for (const winner of [0, 1])
      for (const finish of ["Pin", "Submission", "DQ"]) {
        const bare = fight({ winner, finish, tags });
        const run = M.program(bare, true);
        const title = M.program({ ...bare, belt: gold() }, true);
        const start = run.closing - run.celebration;
        assert.ok(run.celebration >= 9 && run.celebration < 10);
        assert.ok(title.celebration > 11 && title.celebration < 15);
        assert.equal(title.closing - title.celebration, start);
        assert.equal(run.duration - run.celebration, title.duration - title.celebration);
        assert.equal(run.bell, title.bell);
        // The same frame, caption, camera cue and desk line right up to the join.
        for (let t = 0; t < start; t += 0.37) assert.deepEqual(plain(title.at(t)), plain(run.at(t)));
        const heard = (r) => plain(r.sounds.filter((cue) => cue.at < start));
        assert.deepEqual(heard(title), heard(run));
        assert.equal(run.at(start - 1e-6).beat, null);
        assert.equal(run.at(start + 1e-6).beat.finale.length, run.celebration);
        // Then the result card, exactly as before.
        assert.equal(run.at(run.closing).t, M.closing);
        assert.equal(run.at(run.duration).t, M.duration);
        // The list of moments is on screen from the start of a match.
        const names = title.chapters.map((c) => c.title);
        assert.deepEqual(plain(names), plain(run.chapters.map((c) => c.title)));
        assert.equal(names.at(-1), "After the bell");
      }
});

test("a draw has no celebration, and the short programme stays at 27 seconds", () => {
  const draw = M.program(fight({ winner: -1, finish: "Time Limit Draw", belt: gold() }), true);
  assert.equal(M.victory({ winner: -1 }), null);
  assert.equal(draw.celebration, 0);
  assert.ok(!draw.chapters.some((c) => c.title === "After the bell"));
  assert.equal(draw.at(draw.closing).t, M.closing);
  const short = M.program(fight({ belt: gold() }));
  assert.equal(short.duration, 27);
  assert.equal(short.celebration, 0);
});

test("the caption names the champion only once the belt is in hand", () => {
  const m = fight({ tags: true, belt: gold([1]) });
  const run = M.program(m, true);
  const start = run.closing - run.celebration;
  const { lift, hand } = M.victory(m);
  assert.equal(run.at(start + hand).label, "THE RESULT");
  assert.equal(run.at(start + lift - 0.01).label, "THE RESULT");
  assert.equal(run.at(start + lift + 0.01).label, "Ash & Bree · new champions");
  // Nothing to announce without a title.
  const plainRun = M.program(fight(), true);
  assert.equal(plainRun.at(plainRun.closing - 0.1).label, "THE RESULT");
});

// Belts in a report come from the title as it stood when the doors opened.
const bout = {
  type: "Match",
  participants: "Kayla Stone vs. Raven Blade",
  winner: "Raven Blade",
  finish: "Clean Pinfall",
  mins: 9,
};
test("the belt on the night comes from the real title, and a disqualification never moves it", () => {
  const { RingmasterState: S, RingsideContext: C, RingsideMatch } = career();
  const roster = S.getRoster();
  const [title] = S.getTitles().filter((t) => t.type !== "Tag Team");
  const tonight = (change = {}, segment = {}) => {
    const titles = [{ ...title, champion: "Kayla Stone", status: "Active", interim: "", ...change }];
    const card = [{ ...bout, titleMatch: true, titleId: title.id, ...segment }];
    const [s] = C.snapshot(card, roster, 3, S.studio(), titles);
    return { stamp: s.matchContext.belt, belt: RingsideMatch.bouts([s], roster)[0].belt };
  };
  const taken = tonight();
  assert.deepEqual(plain(taken.stamp.champions), [0]);
  assert.deepEqual(plain(taken.belt.champions), [0]);
  assert.equal(taken.belt.awarded, true);
  assert.equal(taken.belt.news, "new champion");
  assert.equal(tonight({ champion: "Raven Blade" }).belt.news, "still champion");
  // Ring names never decide it, and a vacant or interim title starts with nobody.
  assert.deepEqual(plain(tonight({ champion: "KAYLA STONE" }).belt.champions), [0]);
  assert.deepEqual(plain(tonight({ status: "Vacant" }).belt.champions), []);
  const interim = tonight({}, { interim: true });
  assert.deepEqual(plain(interim.belt.champions), []);
  assert.equal(interim.belt.news, "interim champion");
  const both = tonight({ interim: "Raven Blade" }).belt;
  assert.deepEqual(plain(both.champions), [0, 1]);
  assert.equal(both.news, "undisputed champion");

  // The challenger wins by disqualification or count-out: no belt.
  for (const finish of ["DQ", "Count-out"]) {
    const { belt } = tonight({}, { finish });
    assert.equal(belt.awarded, false, finish);
    assert.equal(belt.news, "");
    assert.ok(!RingsideMatch.victory({ winner: 1, belt }).title);
    // A champion who wins that way keeps it and still gets it back.
    const kept = tonight({ champion: "Raven Blade" }, { finish }).belt;
    assert.equal(kept.awarded, true);
    assert.equal(kept.news, "still champion");
  }
  assert.equal(tonight({}, { titleMatch: false }).stamp, undefined);
  assert.equal(tonight({}, { titleMatch: false }).belt, null);
  assert.equal(tonight({}, { titleId: "gone" }).stamp, undefined);
});

test("the physical belt follows the grade bought in the shop, and tag titles find both partners", () => {
  const { RingmasterState: S, RingsideContext: C, RingsideMatch } = career();
  const roster = S.getRoster();
  const tag = S.getTitles().find((t) => t.type === "Tag Team");
  const [a, b] = S.holders({ ...tag, status: "Active" }, roster);
  const others = roster.map((w) => w.name).filter((n) => n !== a && n !== b);
  const card = [
    {
      ...bout,
      matchType: "Tag Team Match",
      participants: `${others[0]} & ${others[1]} vs. ${a} & ${b}`,
      winner: a,
      titleMatch: true,
      titleId: tag.id,
    },
  ];
  const levels = [];
  for (const quality of ["Unknown", ...grades()]) {
    const [s] = C.snapshot(card, roster, 3, S.studio(), [{ ...tag, status: "Active", quality }]);
    const [m] = RingsideMatch.bouts([s], roster);
    assert.deepEqual(plain(s.matchContext.belt.champions), [2, 3]);
    assert.deepEqual(plain(m.belt.champions), [1]);
    levels.push(m.belt.level);
  }
  assert.deepEqual(levels, [1, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  for (const level of levels) assert.ok(fs.existsSync(`assets/quality/belt-${level}.webp`));
});
function grades() {
  const context = vm.createContext({ window: { RingmasterState: {} } });
  vm.runInContext(
    fs.readFileSync("ui/js/commercial.js", "utf8") + ";globalThis.grades=Commercial.grades",
    context,
  );
  return plain(context.grades);
}

test("a report from before the stamp, or with a damaged one, still plays", () => {
  const { RingmasterState: S, RingsideMatch } = career();
  const roster = S.getRoster();
  const read = (more) => RingsideMatch.bouts([{ ...bout, titleMatch: true, ...more }], roster)[0].belt;
  const old = read({ titleChampionBefore: "Kayla Stone" });
  assert.deepEqual(plain(old), { level: 5, champions: [0], awarded: true, news: "new champion" });
  assert.deepEqual(plain(read({}).champions), []);
  assert.equal(read({}).news, "champion");
  for (const belt of [null, 7, "x", {}, { level: 99, champions: "no" }]) {
    const { level, champions } = read({ matchContext: { version: 1, belt } });
    assert.equal(level, 5);
    assert.deepEqual(plain(champions), []);
  }
  const odd = read({ matchContext: { version: 1, belt: { level: 3, champions: [-1, 9, 1.5, "0", 1, 1] } } });
  assert.deepEqual(plain(odd.champions), [1]);
  assert.equal(odd.level, 3);
});

// The people and the belts, solved from the frame exactly as the arena does.
async function company() {
  const { Vector3, Matrix4 } = await import("../../ui/vendor/three/three.module.min.js");
  const { activePoses } = await import("../../ui/js/ringside-contact.mjs");
  const { poseRig, official, positions } = await import("../../ui/js/ringside-pose.mjs");
  const { afterBell, dejected, finaleShot } = await import("../../ui/js/ringside-finale.mjs");
  const { beltGrips } = await import("../../ui/js/ringside-belt.mjs");
  const { ringside } = await import("../../ui/js/ringside-corner.mjs");
  const rest = {};
  for (const name of ["male", "female"])
    rest[name] = require("../../assets/ringside/" + name + ".json").map((p) => new Vector3(...p));
  const rig = (name, bulk) => ({
    joints: rest[name],
    scale: new Vector3(bulk, name === "female" ? 0.93 : 1, 1),
  });
  const up = new Vector3(0, 1, 0);
  // Every joint in ring space.
  function joints(p, r, side) {
    const g = side ? -1 : 1;
    const matrices = r.joints.map(() => new Matrix4());
    poseRig(matrices, r.joints, p);
    return r.joints.map((v, k) =>
      v
        .clone()
        .applyMatrix4(matrices[k])
        .multiply(r.scale)
        .applyAxisAngle(up, (g * Math.PI) / 2 + p.yaw)
        .add(new Vector3(g * p.x, p.y * r.scale.y, g * p.z)),
    );
  }
  function stage(
    m,
    [first, second, third] = [
      ["male", 1.14],
      ["male", 0.92],
      ["male", 0.92],
    ],
  ) {
    const run = M.program(m, true);
    const tracks = [M.timeline(m, 0), M.timeline(m, 1)];
    const rigs = [rig(...first), rig(...second)];
    const ref = rig(...third);
    const partner = rig(...(m.winner ? second : first));
    const active = Number(m.tags);
    const start = run.closing - run.celebration;
    return {
      run,
      start,
      party: M.victory(m),
      at(s) {
        const frame = run.at(start + s);
        const pair = activePoses(m, tracks, rigs, frame, M, active, { official: ref, partner });
        const f = pair.finale;
        const t = afterBell(frame, M).t;
        const who = {
          winner: joints(pair[m.winner], rigs[m.winner], m.winner),
          loser: joints(pair[1 - m.winner], rigs[1 - m.winner], 1 - m.winner),
          official: joints(f?.official ?? official(m, t, M, frame, ref.scale, pair), ref, 0),
        };
        if (m.tags) {
          const corner = ringside(pair, frame.time, frame.since);
          const waiting = positions(m, m.winner, tracks[m.winner], t, M, 0, partner.scale, corner);
          who.partner = joints(f?.partner ?? waiting, partner, m.winner);
        }
        const heading = (side) => (side ? -1 : 1) * (Math.PI / 2) + pair[side].yaw;
        return { who, pair, finale: f, heading, frame };
      },
    };
  }
  return { stage, beltGrips, finaleShot, dejected, Vector3 };
}
const casts = [
  [
    ["male", 1.14],
    ["male", 0.92],
    ["male", 0.92],
  ],
  [
    ["female", 0.92],
    ["female", 1.01],
    ["male", 1.14],
  ],
];
function* cards() {
  for (const winner of [0, 1])
    for (const tags of [false, true])
      for (const [finish, belt] of [
        ["Pin", null],
        ["Submission", null],
        ["DQ", null],
        ["Pin", gold([1 - winner])],
        ["DQ", gold([winner], { news: "still champion" })],
      ])
        yield [
          [winner, tags ? "tag" : "singles", finish, belt ? "title" : "plain"].join(" "),
          { winner, tags, finish, belt },
        ];
}

test("everyone leaves the finish without a jump, walks at a walking pace and keeps out of the others", async () => {
  const { stage } = await company();
  const parts = [
    ["torso", 0, 2, 0.13],
    ["chest", 2, 3, 0.12],
    ["head", 4, 4, 0.1],
    ["left arm", 5, 6, 0.045],
    ["right arm", 11, 12, 0.045],
    ["left forearm", 6, 7, 0.038],
    ["right forearm", 12, 13, 0.038],
    ["left thigh", 8, 9, 0.075],
    ["right thigh", 14, 15, 0.075],
    ["left shin", 9, 10, 0.05],
    ["right shin", 15, 16, 0.05],
  ];
  const clamp = (x) => Math.min(1, Math.max(0, x));
  function apart(a, b, c, d) {
    const u = b.clone().sub(a),
      v = d.clone().sub(c),
      w = a.clone().sub(c);
    const A = u.dot(u) + 1e-9,
      B = u.dot(v),
      C = v.dot(v) + 1e-9,
      D = u.dot(w),
      E = v.dot(w);
    let s = clamp((B * E - C * D) / Math.max(1e-9, A * C - B * B));
    const t = clamp((B * s + E) / C);
    s = clamp((B * t - D) / A);
    return a.clone().addScaledVector(u, s).distanceTo(c.clone().addScaledVector(v, t));
  }
  for (const [name, card] of cards())
    for (const cast of casts) {
      const { at, run } = stage(fight(card), cast);
      // The last frame of the finish and the first after it are one picture.
      const [last, first] = [at(-1e-4).who, at(1e-4).who];
      for (const person in last)
        last[person].forEach((joint, j) => {
          const jump = joint.distanceTo(first[person][j]);
          assert.ok(jump < 0.006, `${name} ${person} joint ${j} jumps ${jump.toFixed(3)} m at the join`);
        });
      let before = at(-1 / 30).who;
      const hz = 30;
      for (let k = 0; k < run.celebration * hz - 1; k++) {
        const s = k / hz;
        const { who, finale } = at(s);
        for (const [person, joints] of Object.entries(who)) {
          const where = `${name} ${person} at ${s.toFixed(2)}`;
          const speed = (j) => joints[j].distanceTo(before[person][j]) * hz;
          assert.ok(speed(0) < 2.3, `${where} hips move ${speed(0).toFixed(2)} m/s`);
          for (const j of [4, 7, 13])
            assert.ok(speed(j) < 5, `${where} joint ${j} ${speed(j).toFixed(2)} m/s`);
          // Inside the ropes, once a partner has come through them.
          const [{ x, z }] = joints;
          const entry = person === "partner" && finale?.plan.entry;
          const through = !entry || s > entry.start + 0.75 * entry.length;
          if (through) assert.ok(Math.abs(x) + Math.abs(z) < 3.4, where + " leaves the ring");
          else assert.ok(Math.abs(x) + Math.abs(z) < 3.85, where + " is off the apron");
          assert.ok(joints.every((p) => Number.isFinite(p.x + p.y + p.z)));
        }
        if (k % 3 === 0) {
          const people = Object.keys(who);
          for (let i = 0; i < people.length; i++)
            for (let j = i + 1; j < people.length; j++)
              for (const [p, a, b, r] of parts)
                for (const [q, c, d, l] of parts) {
                  const [one, two] = [who[people[i]], who[people[j]]];
                  const overlap = r + l - apart(one[a], one[b], two[c], two[d]);
                  // An official's hand round a wrist is meant to touch.
                  assert.ok(
                    overlap < 0.095,
                    `${name} ${people[i]} ${p} in ${people[j]} ${q} by ${overlap.toFixed(3)} at ${s.toFixed(2)}`,
                  );
                }
        }
        before = who;
      }
    }
});

test("boots stay put while they carry weight", async () => {
  const { stage } = await company();
  let slide = 0,
    steps = 0,
    worst = 0;
  for (const [, card] of cards())
    for (const cast of casts) {
      const { at, run } = stage(fight(card), cast);
      const tracks = {};
      const hz = 60;
      for (let k = 0; k < run.celebration * hz - 1; k++) {
        const { who } = at(k / hz);
        for (const [person, joints] of Object.entries(who))
          for (const j of [10, 16]) {
            const key = person + j,
              foot = joints[j];
            const down = foot.y < 0.088;
            const run = (tracks[key] ??= { sum: 0 });
            if (down && run.last) run.sum += Math.hypot(foot.x - run.last.x, foot.z - run.last.z);
            if (!down && run.last && run.sum) {
              slide += run.sum;
              steps++;
              worst = Math.max(worst, run.sum);
              run.sum = 0;
            }
            run.last = down ? foot : null;
          }
      }
    }
  assert.ok(steps > 200, "the fixtures walk: " + steps);
  assert.ok(slide / steps < 0.05, `mean slide ${(slide / steps).toFixed(3)} m a step`);
  assert.ok(worst < 0.2, `one step slides ${worst.toFixed(3)} m`);
});

test("the winner ends up facing the cameras from either corner, with the official's hand on the wrist", async () => {
  const { stage } = await company();
  for (const [name, card] of cards()) {
    if (card.belt) continue;
    const { at, party } = stage(fight(card));
    const top = at(party.raised + 0.3);
    const away = Math.atan2(Math.sin(top.heading(card.winner)), Math.cos(top.heading(card.winner)));
    assert.ok(Math.abs(away) < 0.5, `${name} winner faces ${away.toFixed(2)}`);
    for (const who of card.tags ? ["winner", "partner"] : ["winner"]) {
      const joints = top.who[who];
      const wrists = [7, 13].map((j) => joints[j]);
      const raised = wrists.filter((w) => w.y > joints[4].y + 0.15);
      assert.ok(raised.length >= 1, `${name} ${who} arm is up`);
      const reach = Math.min(...raised.flatMap((w) => [7, 13].map((j) => top.who.official[j].distanceTo(w))));
      assert.ok(reach < 0.2, `${name} official ${reach.toFixed(2)} m from the ${who}'s wrist`);
    }
  }
});

test("the belt goes from the official's hands to the winner's and ends overhead", async () => {
  const { stage, beltGrips } = await company();
  for (const [name, card] of cards()) {
    if (!card.belt) continue;
    for (const cast of casts) {
      const { at, party, run } = stage(fight(card), cast);
      const count = card.tags ? 2 : 1;
      const holding = (joints, belt, spread) =>
        Math.max(
          ...beltGrips(belt, spread).map((g, i) => Math.abs(joints[i ? 13 : 7].distanceTo(g) - 0.088)),
        );
      // Beside the bell until the official picks them up.
      const waiting = at(party.collect - 0.1).finale.belts;
      assert.equal(waiting.length, count);
      for (const b of waiting) assert.ok(b.flat && Math.hypot(b.at.x, b.at.z) > 4.5);
      for (let s = party.collect + 0.05; s < party.hand; s += 0.1) {
        const { who, finale } = at(s);
        const off = holding(who.official, finale.belts.at(-1), 0.37);
        assert.ok(off < 0.02, `${name} official loses the belt by ${off.toFixed(3)} at ${s.toFixed(2)}`);
      }
      for (let k = 0; k < count; k++)
        for (let s = party.hand + 1.1 + k * party.second; s < run.celebration - 0.01; s += 0.2) {
          const { who, finale } = at(s);
          const off = holding(k ? who.partner : who.winner, finale.belts[k]);
          assert.ok(
            off < 0.02,
            `${name} champion ${k} loses the belt by ${off.toFixed(3)} at ${s.toFixed(2)}`,
          );
        }
      const { who, finale } = at(run.celebration - 0.1);
      finale.belts.forEach((b, k) => {
        const head = (k ? who.partner : who.winner)[4];
        assert.ok(b.at.y > head.y + 0.25, name + " belt is overhead");
      });
    }
  }
});

test("the same moment is the same picture from any direction, and nothing is written to the match", async () => {
  const { stage } = await company();
  for (const [, card] of cards()) {
    const m = fight(card);
    const saved = JSON.stringify(m);
    const forward = stage(m),
      back = stage(m);
    const times = Array.from({ length: 24 }, (_, i) => (i + 0.5) * (forward.run.celebration / 24));
    const picture = (s, from) => plain(from.at(s).who);
    const seen = times.map((s) => picture(s, forward));
    for (let i = times.length - 1; i >= 0; i--) assert.deepEqual(picture(times[i], back), seen[i]);
    assert.equal(JSON.stringify(m), saved);
  }
});

test("a beaten wrestler stays down after a fall and stands after a disqualification", async () => {
  const { stage } = await company();
  for (const winner of [0, 1]) {
    const fallen = stage(fight({ winner }));
    const cheated = stage(fight({ winner, finish: "DQ" }));
    for (const s of [0.5, 4, 8.5]) {
      assert.ok(fallen.at(s).who.loser[4].y < 0.6, "down");
      assert.ok(cheated.at(s).who.loser[4].y > 1.4, "standing");
    }
  }
});
