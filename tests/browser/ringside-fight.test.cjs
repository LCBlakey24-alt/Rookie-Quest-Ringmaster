const test = require("node:test");
const assert = require("node:assert/strict");

// A fight at ringside: one wrestler is clotheslined over the top rope, both
// fight at the barricade, and both beat the count back. This checks which
// matches get one, that it changes nothing else, and where the bodies are.
const { M, plain, booked, beatsOf, inRing, stage, hz } = require("./pair-stage.cjs");

const brawl = ["Brawler", "Powerhouse"];
const night = (week, styles = brawl, book = 4, more = {}) => {
  const m = { ...booked(styles, book), format: "Singles Match", ...more };
  m.context.week = week;
  return m;
};
const fightIn = (m) => beatsOf(M.program(m, true), "outside");
const weeks = Array.from({ length: 60 }, (_, i) => i + 1);
const firstFight = (styles, more) =>
  weeks.map((w) => night(w, styles, 4, more)).find((m) => fightIn(m).length);
// Every exchange of a match in order.
const cardOf = (m) => {
  const run = M.program(m, true);
  return run.chapters.map((c) => ({ at: c.at, beat: plain(run.at(c.at).beat) }));
};

test("some matches spill out of the ring, and brawls do it more often", () => {
  const share = (styles, more) =>
    weeks.filter((w) => fightIn(night(w, styles, 4, more)).length).length / weeks.length;
  const brawls = share(["Brawler", "Brawler"]),
    others = share(["High flyer", "Technician"]);
  assert.ok(others > 0.15 && others < 0.5, `${others} of the matches without a brawler`);
  assert.ok(brawls > others + 0.2 && brawls < 0.95, `${brawls} of the brawls`);
  assert.ok(share(brawl, { format: "Hardcore Match" }) > 0.75, "hardcore matches rarely leave the ring");
});

test("it happens once, away from the edges and the reset in the middle", () => {
  for (const minutes of [6, 10, 13, 20, 30])
    for (const week of weeks) {
      const m = night(week, brawl, 4, { minutes });
      const run = M.program(m, true);
      const fights = beatsOf(run, "outside");
      assert.ok(fights.length <= 1, `${fights.length} fights in week ${week}`);
      if (!fights.length) continue;
      const [beat] = fights;
      const beats = run.chapters
        .filter(({ at }) => at <= run.duration)
        .map(({ at }) => run.at(at + 0.01).beat)
        .filter((b) => b?.ai);
      const i = beats.findIndex((b) => b.key === "outside");
      assert.ok(i >= 2 && i < beats.length - 1, `exchange ${i + 1} of ${beats.length}`);
      const reset = run.chapters.find((c) => c.title === "Circling").at;
      assert.ok(beat.start + beat.length < reset || beat.start > reset, "runs over the reset");
      // Its script never plays faster than it was written.
      assert.ok(beat.length >= 16.1, `${beat.length} seconds for the script`);
    }
});

test("a fight never leaves a cage, a tag match or a match that has to stay inside", () => {
  for (const format of ["Steel Cage Match", "Ladder Match", "Battle Royal", "Squash Match"])
    for (const week of weeks)
      assert.equal(
        fightIn(night(week, brawl, 4, { format, cage: /cage/i.test(format) })).length,
        0,
        `${format} in week ${week}`,
      );
  for (const week of weeks) {
    const m = night(week);
    m.tags = true;
    m.format = "Tag Team Match";
    m.teams = m.teams.map(([a]) => [a, { ...a, uid: a.uid + "b" }]);
    m.context.workers = [0, 0, 1, 1].map((i) => ({ ...m.context.workers[i] }));
    assert.equal(fightIn(m).length, 0, `tag match in week ${week}`);
  }
});

test("reports booked before it keep every exchange they had", () => {
  let fights = 0;
  for (const week of weeks) {
    const was = night(week, brawl, 3),
      now = night(week);
    assert.equal(fightIn(was).length, 0);
    if (fightIn(now).length) fights++;
    // Without a fight, the new book plays the same match as the old one.
    else assert.deepEqual(cardOf(now), cardOf(was), `week ${week}`);
  }
  assert.ok(fights);
});

test("it changes neither the booked result nor the length of the match", () => {
  for (const week of weeks) {
    const m = night(week);
    const before = JSON.stringify(m);
    const run = M.program(m, true),
      old = M.program(night(week, brawl, 3), true);
    assert.equal(JSON.stringify(m), before, "the match was written to");
    assert.equal(run.duration, old.duration);
    assert.equal(run.bell, old.bell);
    for (const [k, t] of [run.bell, run.duration].entries())
      assert.equal(run.at(t).label, old.at(t).label, `ending ${k} in week ${week}`);
  }
});

test("the referee's count is even, reaches eight and stops once both are back", async () => {
  const { outsideClock } = await import("../../ui/js/ringside-outside.mjs");
  const m = firstFight();
  const run = M.program(m, true);
  const [beat] = beatsOf(run, "outside");
  const calls = [];
  for (let s = 0; s < beat.length; s += 1 / hz) {
    const { label } = run.at(beat.start + s);
    const n = +(/count: (\d+)/.exec(label)?.[1] ?? 0);
    if (n && calls.at(-1)?.n !== n) calls.push({ n, s });
  }
  assert.deepEqual(
    calls.map((c) => c.n),
    [1, 2, 3, 4, 5, 6, 7, 8],
  );
  const gaps = calls.slice(1).map((c, i) => c.s - calls[i].s);
  assert.ok(Math.max(...gaps) - Math.min(...gaps) < 0.04, `uneven count ${gaps}`);
  assert.ok(gaps[0] > 0.95 && gaps[0] < 1.4, `a number every ${gaps[0]} s`);
  // It starts when the second one is down there, and nobody is counted out.
  const at = (s) => outsideClock(beat, s / beat.length);
  assert.ok(at(calls[0].s) > 5.66);
  assert.ok(beat.count.start + beat.count.every * 9 > beat.safe * beat.length);
  assert.equal(run.at(beat.start + beat.safe * beat.length + 0.1).label, "Back in the ring");
  // The count and the return stay on the 3D picture. The blows are not named.
  const words = Array.from({ length: 160 }, (_, i) => run.at(beat.start + (i / 160) * beat.length));
  const shown = words.map((f) => f.event + f.desk.view).join("\n");
  assert.match(shown, /Referee’s count: 3/);
  assert.match(shown, /Back in the ring/);
  assert.match(words.map((f) => f.desk.line).join("\n"), /clothesline/);
  assert.doesNotMatch(shown, /clothesline|\bchop\b|knee|\bjab\b/i);
  // No count where a match has no count-out.
  for (const format of ["Hardcore Match", "No DQ Match", "Falls Count Anywhere"]) {
    const [open] = fightIn(firstFight(brawl, { format }));
    assert.equal(open.count, undefined, format);
    const lines = [0.3, 0.5, 0.7, 0.9].map((u) => {
      const f = M.program(firstFight(brawl, { format }), true).at(open.start + u * open.length);
      return f.label + f.desk.line;
    });
    assert.doesNotMatch(lines.join(), /count/i, format);
  }
});

const J = { pelvis: 0, head: 4, knees: [9, 15], ankles: [10, 16], wrists: [7, 13] };
const mats = -0.995,
  floor = -1.02;

// The smallest ring, which the fight is written for, and the largest.
function inEachRing(name, run) {
  for (const size of [16, 20])
    test(`${name} (${size} ft ring)`, async () => {
      try {
        await inRing(size);
        await run();
      } finally {
        await inRing(16);
      }
    });
}

async function scene() {
  const out = await import("../../ui/js/ringside-outside.mjs");
  const { Vector3 } = await import("../../ui/vendor/three/three.module.min.js");
  const each = await stage(firstFight(), "outside");
  const { knots } = beatsOf(M.program(firstFight(), true), "outside")[0];
  // The exchange's own second for a second of the script.
  const when = (T) => {
    let k = 1;
    while (k < knots.length - 1 && T > knots[k][1]) k++;
    const [a, from] = knots[k - 1],
      [b, to] = knots[k];
    return a + ((b - a) * (T - from)) / (to - from);
  };
  // Metres out through the middle of those ropes, and along them. They are the
  // script's own, which is written for the smallest ring and moved out with it.
  const frame = (offense) => {
    const from = out.toRing(offense, 0, 0);
    const [x, z] = [
      [1, 0],
      [0, 1],
    ].map(([a, b]) => {
      const to = out.toRing(offense, a, b);
      return { x: to.x - from.x, z: to.z - from.z };
    });
    return (q) => {
      const [u, w] = [q.x - from.x, q.z - from.z];
      return new Vector3(u * x.x + w * x.z, q.y, u * z.x + w * z.z);
    };
  };
  return { ...out, each, when, frame, Vector3 };
}

inEachRing("both go over or through the ropes, stand on the floor and come back in", async () => {
  const { each, when, frame } = await scene();
  for (const { label, beat, pair } of each()) {
    const local = frame(beat.offense);
    const at = (T) => {
      const p = pair(when(T));
      return { lead: p.lead.map(local), opponent: p.opponent.map(local) };
    };
    const start = at(1);
    for (const who of ["lead", "opponent"])
      assert.ok(start[who][0].x < 2.1, `${label}: ${who} starts inside`);
    // Over the top rope, upside down.
    const over = at(2.46).opponent;
    assert.ok(over[0].y > 1.35 && over[4].y < over[0].y, `${label}: not over the top rope`);
    // Both standing down there, on the mats and then on the floor beyond them.
    for (const [T, who, level] of [
      [6.3, "lead", mats],
      [7.7, "opponent", mats],
      [9.5, "lead", floor],
      [9.5, "opponent", floor],
    ]) {
      const body = at(T)[who];
      assert.ok(body[0].x > 2.85, `${label}: ${who} is ${body[0].x} m out at ${T}`);
      for (const i of J.ankles) {
        const height = body[i].y - level;
        assert.ok(height > 0.05 && height < 0.2, `${label}: ${who}'s boot ${height} m up at ${T}`);
      }
    }
    // Flat on the canvas, under the bottom rope, then up again inside.
    for (const [T, who] of [
      [13.5, "opponent"],
      [13.9, "lead"],
    ])
      assert.ok(at(T)[who][3].y < 0.4, `${label}: ${who} does not go under the rope`);
    const end = at(15.6);
    for (const who of ["lead", "opponent"]) {
      assert.ok(end[who][0].x < 2 && end[who][0].y > 0.6, `${label}: ${who} is not up again inside`);
      for (const i of J.ankles) assert.ok(end[who][i].x < 2.3, `${label}: ${who}'s boot is still outside`);
    }
  }
});

inEachRing("nobody passes through the apron, the floor, the barricade or a planted boot", async () => {
  const { each, when, frame, barricade } = await scene();
  for (const { label, beat, pair } of each()) {
    const local = frame(beat.offense);
    let before;
    for (let s = when(1.2); s <= when(15.4); s += 1 / 30) {
      const now = pair(s);
      const bodies = [now.lead, now.opponent].map((b) => b.map(local));
      for (const [k, body] of bodies.entries()) {
        const who = `${label}: ${k ? "opponent" : "attacker"} ${(s / when(16.1)).toFixed(3)}`;
        for (const [i, room] of [
          [J.pelvis, 0.1],
          [J.head, 0.06],
          ...J.knees.map((n) => [n, 0.045]),
          ...J.ankles.map((n) => [n, 0.045]),
          ...J.wrists.map((n) => [n, 0.015]),
        ]) {
          const q = body[i];
          const under = q.x > 4.11 ? floor : q.x > 2.76 ? mats : q.x < 2.6 ? 0 : -2;
          assert.ok(q.y - under > room, `${who}, joint ${i} is ${q.y - under} m above the floor`);
          // Below the edge of the canvas there is a cloth and a frame.
          if (q.y < -0.08) assert.ok(q.x > 2.64 + room, `${who}, joint ${i} in the apron at ${q.x}`);
          if (q.y < barricade.top - 0.05)
            assert.ok(q.x < barricade.x + 0.02, `${who}, joint ${i} in the barricade at ${q.x}`);
        }
        const hips = before?.[k][0].distanceTo(body[0]) * 30;
        if (before) assert.ok(hips < 8.5, `${who}, the hips move at ${hips} m/s`);
      }
      before = bodies;
    }
  }
});

inEachRing("a boot that is down stays down", async () => {
  const { each, when, frame } = await scene();
  // Standing still through these seconds of the script: attacker, opponent.
  const still = [
    [0, 2.75, 3.3],
    [0, 6.6, 7.6],
    [0, 9.45, 10.85],
    [1, 9.2, 11.3],
  ];
  for (const { label, beat, pair } of each())
    for (const [k, from, to] of still) {
      const local = frame(beat.offense);
      const boots = [];
      for (let T = from; T <= to; T += 0.05) {
        const now = pair(when(T));
        boots.push(J.ankles.map((i) => local((k ? now.opponent : now.lead)[i])));
      }
      for (const i of [0, 1]) {
        const slip = Math.max(
          ...boots.map((b) => Math.hypot(b[i].x - boots[0][i].x, b[i].z - boots[0][i].z)),
        );
        assert.ok(slip < 0.035, `${label}: a boot slips ${slip} m between ${from} and ${to}`);
      }
    }
});

inEachRing("each blow lands: the clothesline, the barricade and both chops", async () => {
  const { each, when, frame, barricade, Vector3 } = await scene();
  for (const { label, beat, pair } of each()) {
    const local = frame(beat.offense);
    const right = beat.offense ? 0 : 1;
    const arm = (b) => [5 + 6 * right, 6 + 6 * right, 7 + 6 * right].map((i) => b[i]);
    const gap = (q, a, b) => {
      const line = b.clone().sub(a);
      const w = Math.max(0, Math.min(1, q.clone().sub(a).dot(line) / line.lengthSq()));
      return a.clone().addScaledVector(line, w).distanceTo(q);
    };
    const hit = pair(when(1.95));
    const [, elbow, wrist] = arm(hit.lead);
    const throat = gap(hit.opponent[3], elbow, wrist);
    assert.ok(throat < 0.265, `${label}: the clothesline is ${throat} m from the neck`);
    const wall = pair(when(8.72)).opponent.map(local);
    const back = barricade.x - wall[0].x;
    assert.ok(back > 0.08 && back < 0.24, `${label}: the hips are ${back} m from the barricade`);
    for (const chop of [9.75, 10.6]) {
      const { lead, opponent } = pair(when(chop));
      const palm = lead[7 + 6 * right].clone().lerp(lead[23 + 15 * right], 0.7);
      const chest = opponent[2].clone().lerp(opponent[3], 0.4);
      assert.ok(palm.distanceTo(chest) < 0.27, `${label}: chop ${palm.distanceTo(chest)} m from the chest`);
      // Thrown across the body, not pushed.
      const wound = pair(when(chop - 0.17)).lead;
      const travel = wound[7 + 6 * right].distanceTo(lead[7 + 6 * right]);
      assert.ok(travel > 0.45, `${label}: the chop travels only ${travel} m`);
    }
    assert.ok(new Vector3().distanceTo(wall[0]) > 5);
  }
});

test("no arm goes through the other wrestler's head", async () => {
  const { each, when } = await scene();
  for (const { label, pair } of each())
    for (let s = when(6.4); s <= when(13.4); s += 1 / 30) {
      const now = pair(s);
      for (const [a, b] of [
        [now.lead, now.opponent],
        [now.opponent, now.lead],
      ]) {
        // The middle of the skull is above the joint at its base.
        const skull = b[4].clone().add(b[4].clone().sub(b[3]).setLength(0.075));
        for (const [from, to] of [
          [5, 6],
          [6, 7],
          [11, 12],
          [12, 13],
        ])
          for (let i = 0; i <= 6; i++) {
            const d = a[from]
              .clone()
              .lerp(a[to], i / 6)
              .distanceTo(skull);
            assert.ok(d > 0.075, `${label}: an arm ${d} m from the middle of the head, second ${s}`);
          }
      }
    }
});

test("a seek, a pause or a replay shows the same frame", async () => {
  const { each, when } = await scene();
  const [{ poses }] = each();
  const wanted = [2.3, 5, 7.9, 9.75, 13.3];
  const first = wanted.map((T) => plain(poses(when(T))));
  for (let T = 16; T > 0; T -= 0.7) poses(when(T));
  assert.deepEqual(
    wanted.map((T) => plain(poses(when(T)))),
    first,
  );
});

inEachRing("the cameras keep both wrestlers in the picture and stay out of the set", async () => {
  const { each, when, outsideShot, outsideClock, frame } = await scene();
  const { PerspectiveCamera } = await import("../../ui/vendor/three/three.module.min.js");
  const camera = new PerspectiveCamera(39, 16 / 9, 0.1, 60);
  for (const { label, beat, pair } of each())
    for (const angle of ["broadcast", "mat"]) {
      let shown = 0;
      for (let T = 1.3; T < 14.9; T += 0.1) {
        const u = when(T) / beat.length;
        assert.ok(Math.abs(outsideClock(beat, u) - T) < 1e-6);
        const view = outsideShot(beat, u, angle);
        assert.ok(view, `${angle} has no shot at ${T}`);
        camera.position.set(...view.from);
        camera.lookAt(...view.aim);
        camera.updateMatrixWorld();
        const eye = frame(beat.offense)(camera.position);
        assert.ok(eye.x > 2.9 && eye.y > floor + 0.5, `${label}: the camera is in the ring or the floor`);
        const { lead, opponent } = pair(when(T));
        for (const body of [lead, opponent]) {
          const p = body[2].clone().project(camera);
          assert.ok(p.z < 1, `${label}: ${angle} films away from them at ${T}`);
          if (Math.abs(p.x) < 0.95 && Math.abs(p.y) < 0.95) shown++;
        }
      }
      assert.ok(shown / (2 * 136) > 0.97, `${label}: ${angle} shows them ${shown / 272} of the time`);
    }
});

inEachRing("the posts stand clear of a fight at ringside", async () => {
  const { each } = await scene();
  const { post } = await import("../../ui/js/ring-plan.mjs");
  const spots = [0, 1, 2, 3].map((i) => (i * Math.PI) / 2);
  for (const { label, beat, pair } of each())
    for (let s = 0; s <= beat.length; s += 1 / 15) {
      const now = pair(s);
      for (const who of ["lead", "opponent"])
        for (const [i, q] of now[who].slice(0, 23).entries())
          for (const a of spots) {
            const gap = Math.hypot(q.x - Math.sin(a) * post.out, q.z - Math.cos(a) * post.out);
            assert.ok(
              gap > post.radius + 0.12,
              `${label}: ${who}, joint ${i} is ${gap} m from a post at ${s}`,
            );
          }
    }
});
