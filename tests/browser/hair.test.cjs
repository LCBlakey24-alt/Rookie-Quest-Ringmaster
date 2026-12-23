const test = require("node:test");
const assert = require("node:assert/strict");

// Long hair leaves the scalp at the nape, rests on the back and hangs by its
// own weight. The free length must never be swung into the back.
const url = require("node:url").pathToFileURL;
const at = (file) => url(require("node:path").resolve(file)).href;

async function hair() {
  const { Matrix4, Euler, Vector3 } = await import(at("ui/vendor/three/three.module.min.js"));
  const { hairFall } = await import(at("ui/js/ringside-hair.mjs"));
  // Which way the free length points, in the room, for a chest turned by
  // `pitch` (forward) and `roll`, with the nape `height` above the mat.
  function hang(pitch, height = 1.4, roll = 0) {
    const chest = new Matrix4().makeRotationFromEuler(new Euler(pitch, 0, roll));
    const [x, z, angle, floor] = hairFall(chest, height);
    const strand = new Vector3(0, -1, 0).applyAxisAngle(new Vector3(x, 0, z).normalize(), angle);
    return { angle, floor, chest: strand.clone(), room: strand.transformDirection(chest) };
  }
  return hang;
}
const rad = Math.PI / 180;

test("hair rests on the back of a wrestler who stands or bends forward", async () => {
  const hang = await hair();
  for (const degrees of [0, 20, 45, 80])
    assert.ok(hang(degrees * rad).angle < 0.35 * Math.sin(degrees * rad) + 0.02, `bent ${degrees}`);
  assert.equal(hang(0).floor < -1, true, "a standing wrestler's hair is nowhere near the mat");
});

test("it hangs down when they are tipped back or held upside down", async () => {
  const hang = await hair();
  for (const degrees of [30, 60, 90, 120, 150])
    assert.ok(hang(-degrees * rad, 2).room.y < -0.9, `tipped ${degrees}: ${hang(-degrees * rad, 2).room.y}`);
  assert.ok(hang(Math.PI, 1.2).room.y < -0.9, "straight down over the head");
});

test("it spreads past the head on the mat instead of standing up or going through the back", async () => {
  const hang = await hair();
  const flat = hang(-Math.PI / 2, 0.14);
  assert.ok(flat.chest.y > 0.9, "out past the head");
  assert.ok(flat.floor > 0, "and no lower than the mat");
  // Folded over face down, with the head on the mat and the hips above it.
  for (const degrees of [95, 110, 130, 150]) {
    const folded = hang(degrees * rad, 0.2);
    assert.ok(folded.room.y < 0.35, `folded ${degrees}: points up ${folded.room.y.toFixed(2)}`);
  }
});

test("every turn of the body moves it smoothly, and never into the back", async () => {
  const hang = await hair();
  for (const height of [0.15, 0.4, 1.4])
    for (const roll of [-0.7, 0, 0.7]) {
      let last;
      for (let degrees = -180; degrees <= 180; degrees++) {
        const { chest } = hang(degrees * rad, height, roll);
        // The back is at negative z, so a strand going forward goes through it.
        assert.ok(chest.z < 0.02, `${degrees} at ${height}: ${chest.z.toFixed(2)} into the back`);
        if (last)
          assert.ok(chest.angleTo(last) < 0.26, `jumps ${chest.angleTo(last).toFixed(2)} at ${degrees}`);
        last = chest;
      }
    }
});
