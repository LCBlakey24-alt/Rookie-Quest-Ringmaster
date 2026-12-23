const test = require("node:test");
const assert = require("node:assert/strict");

// A match that ends in a submission shows a cross armbar: the arm stretched
// between the winner's legs, a hand that taps before the bell, and a winner who
// lets go and stands up again. It follows every finishing move and both corners.
const { M, plain, booked, finishStage, hz } = require("./pair-stage.cjs");

const ended = (move, winner, finish = "Submission") => ({
  ...booked(["Technician", "Brawler"], 3),
  move,
  winner,
  finish,
});
const all = ["kick", "power", "aerial"].flatMap((move) => [0, 1].map((w) => ended(move, w)));
const palm = (joints, i) => joints[7 + 6 * i].clone().lerp(joints[23 + 15 * i], 0.7);
const bend = (joints, a, b, c) =>
  180 - (joints[a].clone().sub(joints[b]).angleTo(joints[c].clone().sub(joints[b])) * 180) / Math.PI;
const metres = (n) => n.toFixed(3);

test("the arm is stretched across the hips, with both hands on the wrist and both legs over", async () => {
  for (const m of all) {
    const each = await finishStage(m);
    for (const { label, pair } of each()) {
      // The opponent's far side, where the boots must come down.
      const far = m.winner ? 1 : -1;
      for (let t = 22.06; t < M.bell; t += 0.08) {
        const { lead, opponent } = pair(t);
        const at = `${label} at ${t.toFixed(2)}`;
        assert.ok(lead[0].y < 0.2, `${at}: seat ${metres(lead[0].y)}`);
        for (const i of [0, 1]) {
          const gap = palm(lead, i).distanceTo(opponent[7]);
          assert.ok(gap < 0.12, `${at}: hand ${i} is ${metres(gap)} from the wrist`);
          assert.ok(far * lead[10 + 6 * i].z > 0.25, `${at}: boot ${i} is not across`);
        }
        assert.ok(bend(opponent, 5, 6, 7) < 18, `${at}: the held elbow bends`);
        // One leg over the chest and one over the neck, the arm in between.
        const [chest, neck, held] = [lead[10].x, lead[16].x, opponent[7].x].map((x) => -far * x);
        assert.ok(chest < held - 0.1 && neck > held + 0.1, `${at}: the arm is outside the legs`);
        assert.ok(opponent[3].y < 0.27, `${at}: shoulders ${metres(opponent[3].y)}`);
      }
    }
  }
});

test("the free hand taps the canvas three times before the bell", async () => {
  assert.equal(M.taps.length, 3);
  assert.ok(M.taps[0] > M.locked && M.taps.at(-1) < M.bell);
  for (const m of all) {
    const each = await finishStage(m);
    for (const { label, pair, run, offset } of each()) {
      const height = (t) => pair(t).opponent[13].y;
      for (const [k, at] of M.taps.entries()) {
        assert.ok(height(at) < 0.1, `${label}: tap ${k + 1} stops at ${metres(height(at))}`);
        if (k) assert.ok(height((at + M.taps[k - 1]) / 2) > 0.17, `${label}: no lift before tap ${k + 1}`);
      }
      const heard = (sound) => plain(run.sounds.filter((s) => s.sound === sound).map((s) => s.at - offset));
      assert.deepEqual(
        heard("tap").map((t) => t.toFixed(3)),
        plain(M.taps).map((t) => t.toFixed(3)),
      );
      assert.deepEqual(heard("mat"), []);
    }
  }
});

test("nobody jerks, folds a joint too far or drops through the canvas from the landing to the celebration", async () => {
  const parts = { 0: "hips", 4: "head", 6: "elbow", 12: "elbow", 7: "hand", 13: "hand" };
  Object.assign(parts, { 9: "knee", 15: "knee", 10: "boot", 16: "boot" });
  for (const m of all) {
    const each = await finishStage(m);
    for (const { label, pair } of each()) {
      let last;
      for (let t = 20.6; t < M.closing + 0.5; t += 1 / hz) {
        const now = pair(t);
        for (const who of ["lead", "opponent"]) {
          const at = `${label}: ${who} at ${t.toFixed(2)}`;
          for (const [joint, name] of Object.entries(parts)) {
            const speed = last ? now[who][joint].distanceTo(last[who][joint]) * hz : 0;
            assert.ok(speed < 9, `${at}: ${name} moves at ${speed.toFixed(1)} m/s`);
            assert.ok(now[who][joint].y > 0.02, `${at}: ${name} ${metres(now[who][joint].y)}`);
          }
          for (const i of [0, 6]) {
            assert.ok(bend(now[who], 8 + i, 9 + i, 10 + i) < 139, `${at}: knee`);
            assert.ok(bend(now[who], 5 + i, 6 + i, 7 + i) < 149, `${at}: elbow`);
          }
        }
        last = now;
      }
      // On both feet again, clear of the opponent.
      const { lead, opponent } = pair(M.closing);
      assert.ok(lead[0].y > 0.8, `${label}: hips ${metres(lead[0].y)}`);
      const apart = Math.hypot(lead[0].x - opponent[0].x, lead[0].z - opponent[0].z);
      assert.ok(apart > 0.6, `${label}: ${metres(apart)} apart`);
    }
  }
});

test("the caption and the desk follow the hold, and the result does not change", () => {
  for (const m of all) {
    const run = M.program(m, true);
    const offset = run.bell - M.bell;
    const said = (t) => run.at(offset + t);
    const who = (side) => m.teams[side][0].name;
    assert.match(said(21.2).label, /looking for the submission/i);
    assert.match(said(21.2).desk.line, /goes after the arm/);
    assert.match(said(22.1).label, /submission locked in/i);
    assert.match(said(22.1).desk.line, new RegExp(who(m.winner) + " leans back on a cross armbar"));
    assert.match(said(M.taps[0] + 0.05).label, /tap out/i);
    assert.match(said(M.taps[0] + 0.05).desk.line, new RegExp(who(1 - m.winner) + " taps out"));
    // Booked times are those of the same match with a pinfall.
    const pin = M.program({ ...m, finish: "Pin" }, true);
    for (const key of ["bell", "duration", "closing"]) assert.equal(run[key], pin[key]);
    assert.deepEqual(plain(M.program(m, true).sounds), plain(run.sounds));
  }
});
