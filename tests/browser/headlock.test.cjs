const test = require("node:test");
const assert = require("node:assert/strict");

// The side headlock, frame by frame: the head goes round the front of the
// chest into the crook of the arm, stays there, and comes out the same way.
const { M, booked, beatsOf, stage } = require("./pair-stage.cjs");

const m = booked(["Technician", "Brawler"], 3);
for (let week = 1; week < 30; week++) {
  m.context.week = week;
  if (beatsOf(M.program(m, true), "hold").length) break;
}
const cases = async () => [...(await stage(m, "hold"))()];
const steps = (from, to, by = 0.01) =>
  Array.from({ length: Math.round((to - from) / by) + 1 }, (_, i) => from + i * by);
const between = (p, a, b) => {
  const ab = b.clone().sub(a);
  const t = Math.max(0, Math.min(1, p.clone().sub(a).dot(ab) / ab.lengthSq()));
  return p.distanceTo(a.clone().addScaledVector(ab, t));
};
const crown = (body) => body[4].clone().addScaledVector(body[4].clone().sub(body[3]).normalize(), 0.075);
const middle = (body) => body[5].clone().lerp(body[11], 0.5);

test("the hold is called what it is", () => {
  const beats = beatsOf(M.program(m, true), "hold");
  assert.ok(beats.length);
  for (const beat of beats) assert.equal(beat.title, "Side headlock");
});

test("the neck stays in the crook of the near arm, with the hands clasped in front", async () => {
  for (const { label, beat, pair } of await cases())
    for (const u of steps(0.34, 0.7, 0.02)) {
      const { lead, opponent } = pair(u * beat.length);
      const at = `${label} at ${u.toFixed(2)}`;
      // Corner 1 is the mirror image, so the hold goes on with the other arm.
      const near = beat.offense ? 11 : 5;
      const [shoulder, elbow, wrist] = [lead[near], lead[near + 1], lead[near + 2]];
      const nape = middle(opponent).lerp(opponent[3], 0.7);
      const caught = Math.min(between(nape, shoulder, elbow), between(nape, elbow, wrist));
      assert.ok(caught < 0.2, `${at}: neck ${caught.toFixed(2)} from the arm`);
      assert.ok(
        lead[7].distanceTo(lead[13]) < 0.24,
        `${at}: hands ${lead[7].distanceTo(lead[13]).toFixed(2)}`,
      );
      assert.ok(lead[4].y - opponent[4].y > 0.3, `${at}: the head is under the arm`);
      // Facing the hard camera, the left shoulder is on its right.
      assert.ok(lead[5].x - lead[11].x > 0.15, `${at}: chest to the camera`);
    }
});

test("the head never goes through the chest on the way in or out", async () => {
  for (const { label, beat, pair } of await cases())
    for (const u of steps(0.02, 0.98)) {
      const { lead, opponent } = pair(u * beat.length);
      const chest = lead[2].clone().lerp(lead[3], 0.55);
      const gap = between(crown(opponent), lead[0], chest);
      assert.ok(gap > 0.17, `${label} at ${u.toFixed(2)}: ${gap.toFixed(2)}`);
    }
});

test("the attacker cranks the hold, and the opponent pushes back up in between", async () => {
  for (const { label, beat, pair } of await cases()) {
    const head = (u) => pair(u * beat.length).opponent[4].y;
    const [first, up, second] = [head(0.415), head(0.52), head(0.625)];
    assert.ok(up - first > 0.02 && up - second > 0.02, `${label}: ${[first, up, second]}`);
  }
});
