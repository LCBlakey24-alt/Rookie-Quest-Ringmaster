const test = require("node:test");
const assert = require("node:assert/strict");

// A ring of 16, 18 or 20 feet. Every move is written for the smallest. In a
// bigger one the ropes, posts and everything outside them stand further out,
// and whoever goes to the ropes or a corner has further to go.
const { booked, sizes, inRing, stage, finishStage } = require("./pair-stage.cjs");
const foot = 0.3048;
// A show in an arena with one of them booked, the way the booking board stamps it.
const showWith = (size, more = {}) => ({
  week: 7,
  venueTier: "arena",
  productionModules: {
    version: 1,
    week: 7,
    venueTier: "arena",
    items: size === 16 ? [] : [{ id: `ring-${size}`, mode: "hire" }],
  },
  ...more,
});

test("each size measures what it says inside the ropes, and keeps the same surround", async (t) => {
  t.after(() => inRing(16));
  const { wallFor } = await import("../../ui/js/hall-plan.mjs");
  const seen = [];
  for (const size of sizes) {
    const plan = await inRing(size);
    assert.equal(plan.ring.size, size);
    assert.ok(Math.abs((2 * plan.ropeLine) / foot - size) < 0.03, `${(2 * plan.ropeLine) / foot} ft`);
    const corner = plan.ropeLine * Math.SQRT2;
    seen.push({
      apron: plan.apronEdge - plan.ropeLine,
      canvas: plan.canvasWidth / 2 - plan.ropeLine,
      post: plan.post.out - corner,
      pads: plan.pads.out - corner,
      top: plan.post.top,
      room: wallFor(showWith(size)) - plan.apronEdge,
    });
    // A post stands on the corner of the frame, outside the pads.
    assert.ok(plan.post.out - plan.post.radius > plan.pads.out + plan.pads.depth / 2);
    for (const spot of plan.postSpots()) assert.ok(Math.abs(Math.hypot(...spot) - plan.post.out) < 1e-9);
  }
  for (const one of seen)
    for (const key in one) assert.ok(Math.abs(one[key] - seen[0][key]) < 0.001, `${key} ${one[key]}`);
});

test("a show from before there was a choice has the smallest ring", async (t) => {
  t.after(() => inRing(16));
  const { ringSize, ring, useRing } = await import("../../ui/js/ring-plan.mjs");
  for (const show of [undefined, {}, { arena: {} }, { venueTier: "arena", week: 7 }, showWith(17)])
    assert.equal(ringSize(show), 16);
  for (const size of sizes) assert.equal(ringSize(showWith(size)), size);
  // One that was booked for another night, or that the building is too small for.
  assert.equal(ringSize(showWith(20, { week: 8 })), 16);
  assert.equal(ringSize(showWith(20, { venueTier: "stadium" })), 16);
  const small = showWith(20, { venueTier: "hall" });
  small.productionModules.venueTier = "hall";
  assert.equal(ringSize(small), 16);
  useRing(20);
  useRing();
  assert.deepEqual({ ...ring }, { frame: "ropes", size: 16, grow: 0, corner: 0 });
});

// Both skeletons through an exchange, at the same moments in every size. The
// first and last eighth belong to the step over from the move before and into the
// next, which may be on their way back from the ropes.
async function sizesOf(key, form, times) {
  const shown = [];
  for (const size of sizes) {
    const { ropeLine } = await inRing(size);
    const each = await stage(booked(["Powerhouse", "Brawler"], 1), key);
    const takes = [];
    for (const { label, beat, pair } of each(form)) {
      const from = -(beat.landing ?? 0) * beat.length;
      const at = times ?? Array.from({ length: 25 }, (_, i) => from + (0.13 + 0.74 * (i / 24)) * beat.length);
      takes.push({ label, beat, frames: at.map((dt) => pair(dt)) });
    }
    shown.push({ size, ropeLine, takes });
  }
  await inRing(16);
  return shown;
}
const apart = (a, b) =>
  Math.max(...["lead", "opponent"].flatMap((who) => a[who].map((q, i) => q.distanceTo(b[who][i]))));

test("what happens in the middle of the ring is the same in every size", async () => {
  for (const [key, form] of [
    ["suplex"],
    ["chokeslam"],
    ["powerbomb", "driver"],
    ["powerbomb", "cutter"],
    ["dropkick"],
    ["cover"],
  ]) {
    const [small, ...others] = await sizesOf(key, form);
    for (const { size, takes } of others)
      for (const [n, { label, frames }] of takes.entries())
        for (const [i, frame] of frames.entries())
          assert.ok(apart(frame, small.takes[n].frames[i]) < 1e-9, `${key} ${label}, ${size} ft, ${i}`);
  }
});

test("a run to the ropes gets to them in every size, and the blow lands where it always did", async () => {
  const near = (body, line) => line - Math.SQRT1_2 * (Math.abs(body[0].x) + Math.abs(body[0].z));
  for (const [key, form, who] of [
    ["rebound", undefined, "lead"],
    ["powerbomb", "spinebuster", "opponent"],
    ["wristlock", undefined, "opponent"],
  ]) {
    const [small, ...others] = await sizesOf(key, form);
    const closest = ({ ropeLine }, frames) => Math.min(...frames.map((f) => near(f[who], ropeLine)));
    for (const other of others)
      for (const [n, { label, frames }] of other.takes.entries()) {
        const same = small.takes[n];
        const name = `${key} ${label}, ${other.size} ft`;
        const gap = closest(other, frames),
          was = closest(small, same.frames);
        assert.ok(Math.abs(gap - was) < 0.03, `${name}: ${gap} m from the ropes, not ${was}`);
        // It starts where it does in the smallest, so the match goes on as booked.
        assert.ok(apart(frames[0], same.frames[0]) < 0.01, `${name}: starts elsewhere`);
      }
    if (key === "wristlock") continue;
    // From the blow to the mat.
    const [one, ...more] = await sizesOf(key, form, [0, 0.3, 0.8]);
    for (const { size, takes } of more)
      for (const [n, { label, frames }] of takes.entries())
        for (const [i, frame] of frames.entries())
          assert.ok(apart(frame, one.takes[n].frames[i]) < 0.02, `${key} ${label}, ${size} ft, landing ${i}`);
  }
});

test("a dive off the top reaches the opponent from a corner that is further away", async (t) => {
  t.after(() => inRing(16));
  for (const winner of [0, 1]) {
    const m = { ...booked(["High Flyer", "Brawler"], 4), move: "aerial", winner };
    const landed = [];
    for (const size of sizes) {
      const { pads } = await inRing(size);
      const each = await finishStage(m);
      const takes = [];
      for (const { label, pair } of each()) {
        // Balanced on the pad, both boots over it.
        const top = pair(18.7).lead;
        for (const ankle of [10, 16]) {
          assert.ok(top[ankle].y > 1.3, `${label}, ${size} ft: off the top at ${top[ankle].y}`);
          const out = Math.hypot(top[ankle].x, top[ankle].z);
          assert.ok(Math.abs(out - pads.out) < 0.16, `${label}, ${size} ft: ${out} m out`);
        }
        // No foot that carries weight is dragged along on the way there.
        let last = pair(16.4).lead;
        for (let s = 16.4 + 1 / 60; s < 17.4; s += 1 / 60) {
          const now = pair(s).lead;
          for (const ankle of [10, 16]) {
            const slip = Math.hypot(now[ankle].x - last[ankle].x, now[ankle].z - last[ankle].z);
            if (now[ankle].y < 0.1 && last[ankle].y < 0.1)
              assert.ok(slip < 0.055, `${label}, ${size} ft: a boot slides ${slip} m at ${s}`);
          }
          const hips = 60 * last[0].distanceTo(now[0]);
          assert.ok(hips < 5, `${label}, ${size} ft: running at ${hips} m/s`);
          last = now;
        }
        takes.push(pair(20.3));
      }
      landed.push(takes);
    }
    for (const takes of landed.slice(1))
      for (const [n, take] of takes.entries())
        assert.ok(apart(take, landed[0][n]) < 0.01, `lands ${apart(take, landed[0][n])} m away`);
  }
});
