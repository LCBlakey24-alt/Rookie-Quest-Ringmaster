const test = require("node:test");
const assert = require("node:assert/strict");
const { M, plain, booked, beatsOf, stage, opposite, hz } = require("./pair-stage.cjs");

// The sunset flip: which matches show it, and what the two bodies do from the
// vault to the count and the escape.
const styles = [
  ["High Flyer", "Powerhouse"],
  ["Powerhouse", "Technician"],
  ["Powerhouse", "Brawler"],
  ["Technician", "High Flyer"],
];
const match = (pair, moves, week = 3) => {
  const m = booked(pair, moves);
  // Both fresh enough to go for a leg hook, which is the pin this replaces.
  for (const team of m.teams) team[0].fatigue = 25;
  Object.assign(m.context, { week });
  return m;
};
const flips = (run) => beatsOf(run, "cover").filter((b) => b.form === "sunset");
const find = () => {
  for (let week = 1; week < 9; week++) {
    const m = match(styles[0], 3, week);
    if (flips(M.program(m, true)).length) return m;
  }
};

test("only quick and technical wrestlers use it, only from the third move book, and not every week", () => {
  let shown = 0,
    kept = 0;
  for (const pair of styles)
    for (let week = 1; week < 9; week++) {
      for (const book of [undefined, 1, 2])
        assert.equal(
          flips(M.program(match(pair, book, week), true)).length,
          0,
          "an older report keeps its pins",
        );
      const m = match(pair, 3, week);
      const before = plain(m);
      const run = M.program(m, true);
      assert.deepEqual(plain(m), before, "playing a match never changes it");
      for (const beat of beatsOf(run, "cover")) {
        const { style } = m.teams[beat.offense][0].look;
        if (beat.form !== "sunset") {
          kept++;
          continue;
        }
        shown++;
        assert.match(style, /Flyer|Technician/);
        assert.equal(beat.attempt.coverStyle, undefined, "there is no leg to hook");
      }
    }
  assert.ok(shown > 3, shown + " sunset flips");
  assert.ok(kept > 3, kept + " ordinary pins");
});

test("the third book changes the pin and nothing else about the match", () => {
  let compared = 0;
  for (const pair of styles)
    for (let week = 1; week < 9; week++) {
      const [current, archived] = [3, 2].map((book) => M.program(match(pair, book, week), true));
      const spans = flips(current).map((b) => [b.start, b.start + b.length]);
      const inside = (at) => spans.some(([a, b]) => at >= a - 1e-6 && at < b - 1e-6);
      assert.equal(current.duration, archived.duration);
      assert.deepEqual(
        current.chapters.map((c) => c.at),
        archived.chapters.map((c) => c.at),
      );
      const [now, then] = [current, archived].map((run) => plain(run.sounds).filter((s) => !inside(s.at)));
      assert.deepEqual(now, then);
      // A neighbouring exchange blends to and from the pin, so it carries a
      // copy of its beat. Everything else about the frame has to match.
      const frame = (run, at) => {
        const { prev, next, ...rest } = plain(run.at(at));
        return [rest, ...[prev, next].map((b) => (b?.key === "cover" ? b.start : b))];
      };
      for (let at = 0; at < current.duration; at += 1.7) {
        if (inside(at)) continue;
        assert.deepEqual(frame(current, at), frame(archived, at), `week ${week} at ${at.toFixed(1)}`);
        compared++;
      }
      // Two counts and an escape either way. A near fall is never the finish.
      for (const [a, b] of spans) {
        const calls = (run) => run.sounds.filter((s) => s.sound === "count" && s.at > a && s.at < b).length;
        assert.equal(calls(current), 2);
        assert.equal(calls(archived), 2);
      }
    }
  assert.ok(compared > 1000);
});

test("the captions, the label and the count follow the move", () => {
  const run = M.program(find(), true);
  for (const beat of flips(run)) {
    const at = (sec) => run.at(beat.start + (beat.attempt.impact + sec / beat.length) * beat.length);
    assert.match(at(-2.4).desk.line, /charges at/);
    assert.match(at(-0.8).desk.line, /goes over the top/);
    assert.equal(at(0.3).label, "Sunset flip!");
    assert.match(at(0.6).desk.line, /folded up/);
    const [one, two] = beat.attempt.counts.map((f) => (f - beat.attempt.impact) * beat.length);
    assert.ok(Math.abs(two - one - 0.78) < 1e-9);
    assert.equal(at(one + 0.02).label, "One…");
    assert.equal(at(two + 0.02).label, "Two…");
    const out = (beat.attempt.escape - beat.attempt.impact) * beat.length;
    assert.ok(out > two + 0.5 && out < two + 0.7, "never reaches three");
    assert.equal(at(out + 0.02).label, "Kickout!");
    assert.match(at(out + 0.1).desk.line, /rolls through/);
  }
});

test("the attacker vaults over the opponent and folds them on to their shoulders for the count", async () => {
  const each = await stage(find(), "cover", "sunset");
  for (const { label, beat, pair } of each()) {
    // Over the top: the attacker's seat above the opponent's bent back.
    const { lead, opponent } = pair(-1.1);
    assert.ok(lead[0].y > opponent[3].y + 0.35, label + ": over the top");
    for (const ankle of [10, 16]) assert.ok(lead[ankle].y > 0.25, label + ": both feet off the mat");
    // Down the back, head first, holding the waist.
    const dive = pair(-0.5);
    assert.ok(dive.lead[4].y < dive.lead[0].y - 0.4, label + ": head first");
    for (const wrist of [7, 13]) {
      const reach = dive.lead[wrist].distanceTo(dive.opponent[1]);
      assert.ok(reach < 0.32, `${label}: hand ${reach.toFixed(3)} from the waist`);
    }
    // Shoulders down, hips up and the attacker sat upright on both counts.
    for (const count of beat.attempt.counts) {
      const pin = pair((count - beat.attempt.impact) * beat.length);
      for (const i of [5, 11])
        assert.ok(pin.opponent[i].y < 0.2, `${label}: shoulder at ${pin.opponent[i].y.toFixed(3)}`);
      assert.ok(pin.opponent[0].y > pin.opponent[3].y + 0.15, label + ": folded");
      assert.ok(pin.lead[0].y < 0.2 && pin.lead[3].y > 0.55, label + ": sat upright");
      for (const wrist of [7, 13]) {
        const thigh = Math.min(
          ...[8, 14].map((hip) =>
            pin.lead[wrist].distanceTo(pin.opponent[hip].clone().lerp(pin.opponent[hip + 1], 0.4)),
          ),
        );
        assert.ok(thigh < 0.26, `${label}: hand ${thigh.toFixed(3)} from the thigh`);
      }
    }
    // Both get up facing each other with room between them.
    const up = pair(4.3);
    for (const set of [up.lead, up.opponent]) assert.ok(set[0].y > 0.75, label + ": standing");
    const gap = up.lead[0].distanceTo(up.opponent[0]);
    assert.ok(gap > 0.9 && gap < 1.8, `${label}: ${gap.toFixed(2)} apart`);
  }
});

test("it mirrors exactly from the other corner, never jumps and gives the same pose in any seek order", async () => {
  const each = await stage(find(), "cover", "sunset");
  for (const { label, beat, poses, pair } of each()) {
    const first = Math.ceil(-beat.landing * beat.length * hz),
      last = Math.floor((1 - beat.landing) * beat.length * hz) - 1;
    let before;
    const forward = [];
    for (let k = first; k <= last; k++) {
      const now = pair(k / hz);
      const where = `${label} at ${(k / hz).toFixed(2)}`;
      if (!((k - first) % 40)) forward.push([k, JSON.stringify(poses(k / hz))]);
      // The blends to and from the neighbouring exchanges are not mirrored.
      const twin = k > -120 && k < 4.4 * hz && !(k % 4) && pair(k / hz, -beat.variant);
      for (const who of ["lead", "opponent"])
        for (const [i, q] of now[who].entries()) {
          assert.ok(q.y > (i < 17 ? 0.02 : 0), `${where}: ${who} ${i} is under the canvas`);
          if (before) {
            const step = q.distanceTo(before[who][i]);
            assert.ok(step < (i < 17 ? 0.21 : 0.3), `${where}: ${who} ${i} moved ${step.toFixed(3)}`);
          }
          if (twin) {
            const other = twin[who][opposite(i)].clone();
            other.z *= -1;
            assert.ok(q.distanceTo(other) < 0.001, `${where}: ${who} ${i} is not mirrored`);
          }
        }
      before = now;
    }
    for (const [k, pose] of forward.reverse()) assert.equal(JSON.stringify(poses(k / hz)), pose);
  }
});
