const test = require("node:test");
const assert = require("node:assert/strict");

// Underground there are no ropes to hang on to. One ring is a bare platform that
// somebody can be thrown off, on to concrete. The other has eight sides and a cage,
// which stops whoever is thrown into it, and which can be climbed.
const { M, plain, booked, beatsOf, builds, skeletons, inRing, hz } = require("./pair-stage.cjs");
const styles = ["Striker", "Technician", "Powerhouse", "High flyer", "Brawler", "Showboat"];
const moves = ["aerial", "kick", "power"];
function fight(frame, week, more = {}) {
  const m = booked([styles[week % 6], styles[(week * 5 + 2) % 6]], 5);
  const move = moves[week % 3];
  Object.assign(m, {
    minutes: 18,
    winner: week % 2,
    frame,
    concrete: true,
    move: frame === "open" && move === "aerial" ? "kick" : move,
    ...more,
  });
  Object.assign(m.context, { week, frame, concrete: true });
  return m;
}
const weeks = Array.from({ length: 40 }, (_, i) => i + 1);
const beats = (run) => {
  const seen = new Map();
  for (const { at } of run.chapters) {
    const { beat } = run.at(at + 1e-6);
    if (beat?.key) seen.set(beat.start, beat);
  }
  return [...seen.values()];
};
// Everybody's joints in ring metres, all through a match.
async function filmed(m, build = 0) {
  const { activePoses } = await import("../../ui/js/ringside-contact.mjs");
  const { rigsOf, solve } = await skeletons();
  const run = M.program(m, true),
    tracks = [M.timeline(m, 0), M.timeline(m, 1)],
    rigs = rigsOf(builds[build % builds.length]);
  const poses = (t) => activePoses(m, tracks, rigs, run.at(t), M);
  return { run, poses, at: (t) => solve(poses(t), rigs) };
}
const joints = { hips: 0, chest: 2, head: 4, wrists: [7, 13], ankles: [10, 16] };

test("nothing that needs ropes happens where there are none", () => {
  let thrown = 0;
  for (const week of weeks) {
    const open = beats(M.program(fight("open", week), true));
    for (const b of open) {
      assert.ok(b.key !== "rebound", "nobody runs the ropes");
      assert.ok(
        !b.trade || b.trade.to === "middle" || !b.trade.to,
        `a trade that ends at the ${b.trade?.to}`,
      );
      assert.ok(!["spinebuster", "wristlock"].includes(b.form ?? b.key), b.form);
    }
    if (open.some((b) => b.key === "outside")) thrown++;
    const caged = beats(M.program(fight("cage", week), true));
    for (const b of caged) {
      assert.ok(b.key !== "outside", "nobody leaves the cage");
      assert.ok(!b.chase, "nobody runs the ropes in a cage");
      if (b.key === "rebound") assert.match(b.charge?.way, /crash|dodge/);
      assert.ok(b.trade?.to !== "ropes");
    }
  }
  assert.ok(thrown > 30, `thrown off the edge in ${thrown} of 40 matches`);
});

test("the ring changes neither the result, the length nor the finish that was booked", () => {
  for (const week of weeks.slice(0, 12))
    for (const frame of ["open", "cage"]) {
      const m = fight(frame, week);
      const before = JSON.stringify(m);
      const run = M.program(m, true),
        usual = M.program({ ...m, frame: "ropes" }, true);
      assert.equal(JSON.stringify(m), before);
      assert.deepEqual([run.duration, run.bell], [usual.duration, usual.bell]);
    }
});

test("nobody mentions ropes that are not there", () => {
  for (const frame of ["open", "cage"])
    for (const week of weeks) {
      const run = M.program(fight(frame, week), true);
      const said = new Set();
      for (let t = run.bell - 4; t < run.duration; t += 0.5) {
        const f = run.at(t);
        for (const words of [f.desk?.line, f.desk?.view, f.label, f.event]) said.add(words);
      }
      for (const line of said) assert.doesNotMatch(String(line), /\brope|turnbuckle/i, `${frame} ${line}`);
    }
});

test("on a bare platform nobody steps over the edge until they are thrown off it", async (t) => {
  t.after(() => inRing(16));
  const { canvasWidth } = await inRing(16, "open");
  const edge = canvasWidth / 2;
  for (const week of [1, 2, 3, 4]) {
    const { run, at } = await filmed(fight("open", week), week);
    for (let s = 16; s < run.closing; s += 0.5) {
      const { beat } = run.at(s);
      if (beat?.key === "outside") continue;
      for (const body of at(s))
        for (const i of [joints.hips, joints.chest, ...joints.ankles]) {
          const out =
            Math.max(Math.abs(body[i].x + body[i].z), Math.abs(body[i].x - body[i].z)) * Math.SQRT1_2;
          assert.ok(out < edge - 0.05, `joint ${i} is ${out} m out at ${s}, during ${beat?.key}`);
        }
    }
  }
});

test("thrown off the platform, they fall past the edge to the concrete and climb back on", async (t) => {
  t.after(() => inRing(16));
  await inRing(16, "open");
  const { outsideClock } = await import("../../ui/js/ringside-outside.mjs");
  for (const week of [1, 2, 3, 4, 5, 6]) {
    const m = fight("open", week);
    const { run, at } = await filmed(m, week);
    const [beat] = beatsOf(run, "outside");
    if (!beat) continue;
    assert.equal(beat.open, true);
    let before,
      landed = 0;
    for (let s = 0; s < beat.length; s += 1 / 30) {
      const T = outsideClock(beat, s / beat.length);
      if (T < 1.2 || T > 15.4) continue;
      const now = at(beat.start + s);
      for (const [k, body] of now.entries()) {
        const out = (q) => Math.max(Math.abs(q.x + q.z), Math.abs(q.x - q.z)) * Math.SQRT1_2;
        for (const i of [joints.hips, joints.head, ...joints.ankles, ...joints.wrists]) {
          const q = body[i],
            room = i === joints.hips ? 0.1 : 0.015;
          const under = out(q) > 2.8 ? -1.02 : out(q) < 2.6 ? 0 : -2;
          assert.ok(q.y - under > room, `${k}, joint ${i} is ${(q.y - under).toFixed(3)} m up at ${T}`);
          if (q.y < -0.1)
            assert.ok(out(q) > 2.63, `${k}, joint ${i} is inside the platform, ${out(q)} at ${T}`);
        }
        const speed = before?.[k][0].distanceTo(body[0]) * 30;
        if (before) assert.ok(speed < 8.5, `${k}, hips at ${speed} m/s at ${T}`);
        if (k !== beat.offense && body[0].y < -0.75) landed ||= T;
      }
      before = now;
    }
    assert.ok(landed > 2.3 && landed < 3.4, `on the concrete at ${landed}`);
    const [a, b] = at(beat.start + 0.985 * beat.length);
    for (const body of [a, b]) assert.ok(body[0].y > 0.6 && Math.hypot(body[0].x, body[0].z) < 2.4);
  }
});

test("nobody goes through the wire or a post of the cage", async (t) => {
  t.after(() => inRing(16));
  await inRing(16, "cage");
  const { through } = await import("../../ui/js/ringside-cage.mjs");
  for (const week of [1, 2, 3, 4, 5, 6]) {
    const { run, at } = await filmed(fight("cage", week), week);
    let near = 0;
    for (const b of beats(run))
      if (b.trade || b.charge)
        for (let s = 0; s < b.length; s += 0.1)
          for (const [k, body] of at(b.start + s).entries())
            for (let i = 0; i < 17; i++) {
              // The middle of a joint, and the least there is round one.
              const past = through(body[i], 0.03);
              assert.ok(past < 0.01, `${k}, joint ${i} is ${past} m into the cage at ${b.start + s}`);
              near = Math.max(near, through(body[i], 0.2));
            }
    assert.ok(near > 0.05, "somebody does get driven into it");
  }
});

test("the climb goes up the wire to the cap of a post, and the dive starts from there", async (t) => {
  t.after(() => inRing(16));
  const { cage } = await inRing(16, "cage");
  for (const [build, winner] of [
    [0, 0],
    [1, 1],
    [3, 0],
  ]) {
    const m = fight("cage", 3, { move: "aerial", finish: "Pin", winner });
    const { run, at } = await filmed(m, build);
    const last = run.bell - M.bell;
    const sole = 0.09;
    const boots = (t) => joints.ankles.map((i) => at(last + t)[winner][i]);
    // Standing on the cap, on both feet, over the post.
    const up = boots(18.95);
    for (const q of up) {
      assert.ok(Math.abs(q.y - cage.cap - sole) < 0.05, `a boot ${q.y - cage.cap} m over the cap`);
      assert.ok(Math.abs(Math.hypot(q.x, q.z) - cage.post) < 0.3, `${Math.hypot(q.x, q.z)} m out`);
    }
    // Lower all the way there, and no faster than somebody climbs.
    let was = at(last + 16.8)[winner][0];
    for (let t = 16.8; t < 19; t += 1 / hz) {
      const hips = at(last + t)[winner][0];
      assert.ok(hips.distanceTo(was) * hz < 5, `the climb jumps at ${t}`);
      assert.ok(hips.y < cage.cap + 1.15);
      was = hips;
    }
    // Down on them from there.
    const [a, b] = [winner, 1 - winner].map((k) => at(last + 20.3)[k][2]);
    assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 0.6 && a.y < 0.75, "lands across the chest");
  }
});

test("a seek shows the same frame, in either ring", async (t) => {
  t.after(() => inRing(16));
  for (const frame of ["open", "cage"]) {
    await inRing(16, frame);
    const { run, poses } = await filmed(fight(frame, 5), 1);
    const wanted = [0.2, 0.41, 0.63, 0.88].map((u) => 16 + u * (run.closing - 16));
    const first = wanted.map((s) => plain(poses(s)));
    assert.deepEqual(
      wanted
        .slice()
        .reverse()
        .map((s) => plain(poses(s)))
        .reverse(),
      first,
    );
  }
});
