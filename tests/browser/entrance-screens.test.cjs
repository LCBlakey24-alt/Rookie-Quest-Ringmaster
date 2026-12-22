const assert = require("node:assert/strict");
const test = require("node:test");

// The hired screens: what they show at each moment, and how a match's
// pictures are loaded and drawn. Images and 2D paint commands are stand-ins
// that record what they were asked for; nothing needs a GPU.
const brick = { uid: "RM004", name: "Brick Hollow", look: { style: "Powerhouse", gear: "#8d1d2c" } };
const kit = { uid: "RM108", name: "Kit Sable", look: { style: "Striker", gear: "#1c6f8f" } };
const walking = (s, side = 0) => ({ beat: { walk: side, length: 7 }, u: s / 7 });

async function setup(t, { fail = [] } = {}) {
  const drawn = [];
  const ctx = (canvas) =>
    new Proxy(
      {
        fillText: (text) => drawn.push({ canvas, text }),
        drawImage: (img, ...at) => drawn.push({ canvas, src: img.src, at }),
      },
      {
        get: (own, key) =>
          own[key] ?? (String(key).startsWith("create") ? () => ({ addColorStop() {} }) : () => {}),
        set: () => true,
      },
    );
  globalThis.document = {
    createElement: () => {
      const canvas = {};
      canvas.getContext = () => ctx(canvas);
      return canvas;
    },
  };
  globalThis.Image = class {
    set src(value) {
      this.url = value;
      const bad = fail.find((f) => value.includes(f.src));
      if (bad?.never) return;
      setTimeout(() => {
        this.naturalWidth = bad ? 0 : value.includes("page-") ? 1600 : 438;
        this.naturalHeight = this.naturalWidth;
        (bad ? this.onerror : this.onload)();
      });
    }
    get src() {
      return this.url;
    }
  };
  globalThis.window = {
    RingmasterTalent: {
      numberOf: (id) => Number(id.slice(2)),
      portrait: (id) =>
        id === "RM004"
          ? { photo: true, sheet: `talent/${id}.webp` }
          : { sheet: `page-${Math.floor((Number(id.slice(2)) - 1) / 100)}.webp` },
    },
  };
  t.after(() => ["document", "Image", "window"].forEach((key) => delete globalThis[key]));
  const video = await import("../../ui/js/ringside-video.mjs");
  const fx = await import("../../ui/js/ringside-stagefx.mjs");
  const T = await import("../../ui/vendor/three/three.module.min.js");
  return { ...video, ...fx, T, drawn };
}

test("screens show whoever is on the ramp, then only the winner, and never early", async (t) => {
  const { screenCue, finishTiming } = await setup(t);
  for (const winner of [0, 1]) {
    const m = { teams: [[brick], [kit]], winner };
    for (const side of [0, 1])
      for (const motion of [true, false]) {
        let last = 0;
        for (let i = 0; i <= 420; i++) {
          const cue = screenCue(m, walking(i / 60, side), 0, motion);
          assert.equal(cue.team, side);
          assert.ok(cue.weight >= 0 && cue.weight <= 1);
          assert.ok(Math.abs(cue.weight - last) < 0.045, "wipes on and off, never cuts");
          if (i / 60 > 0.6 && i / 60 < 6.1) assert.equal(cue.weight, 1);
          assert.ok(motion || cue.sweep === 0, "no moving light without motion");
          last = cue.weight;
        }
        assert.equal(last, 0, "back to the event before the next entrance");
      }
    // Nothing on the screens gives the result away before the bell.
    for (let at = 0; at < finishTiming.bell; at += 0.1) assert.equal(screenCue(m, { t: at }, at, true), null);
    for (const beat of [{ key: "suplex" }, { key: "cover", attempt: {} }])
      assert.equal(screenCue(m, { beat, u: 0.9 }, 30, true), null);
    assert.equal(screenCue(m, { practice: {} }, 30, true), null);
    assert.deepEqual(screenCue(m, { t: finishTiming.bell }, finishTiming.bell, true), {
      team: winner,
      weight: 0,
      sweep: 0,
    });
    assert.equal(screenCue(m, {}, finishTiming.bell + finishTiming.wash, true).weight, 1);
  }
  assert.equal(screenCue({ teams: [[brick], [kit]], winner: -1 }, {}, 60, true), null, "a draw names nobody");
});

test("each screen gets art in its own shape with that team's names and pictures", async (t) => {
  const { videoFeed, screenMaterial, T, drawn } = await setup(t);
  const feed = videoFeed({ colour: "#d4af37" });
  const event = [new T.Texture(), new T.Texture()];
  const wall = feed.add(screenMaterial(event[0]), "wall");
  const banner = feed.add(screenMaterial(event[1], 0.86), "banner");
  const commit = await feed.load({ teams: [[brick], [kit]], winner: 1 });
  // Until the match is chosen to go on air the event's art stays up.
  feed.animate({ team: 0, weight: 1, sweep: 0 });
  assert.equal(wall.uniforms.weight.value, 0);
  commit();
  const seen = [];
  for (const [team, name, picture] of [
    [0, "HOLLOW", "talent/RM004.webp"],
    [1, "SABLE", "page-1.webp"],
  ]) {
    feed.animate({ team, weight: 0.5, sweep: 0.2 });
    for (const [material, width, height] of [
      [wall, 1280, 720],
      [banner, 288, 512],
    ]) {
      const { art, idle, weight } = material.uniforms;
      assert.equal(weight.value, 0.5);
      assert.notEqual(art.value, idle.value);
      const canvas = art.value.image;
      assert.deepEqual([canvas.width, canvas.height], [width, height]);
      const mine = drawn.filter((d) => d.canvas === canvas);
      assert.ok(
        mine.some((d) => d.text === name),
        name,
      );
      assert.ok(!mine.some((d) => d.text === (team ? "HOLLOW" : "SABLE")), "nobody else's name");
      const shot = mine.find((d) => d.src);
      assert.equal(shot.src, picture);
      // Cropped to fill, never stretched: source and target keep one scale.
      const [sx, sy, sw, sh, , , w, h] = shot.at;
      assert.ok(Math.abs(sw / w - sh / h) < 1e-9, "same scale both ways");
      // RM108 is the eighth cell of the second directory sheet.
      const [left, top, size] = team ? [1120, 0, 160] : [0, 0, 438];
      assert.ok(sx >= left - 1e-9 && sx + sw <= left + size + 1e-9, "inside the picture");
      assert.ok(sy >= top - 1e-9 && sy + sh <= top + size + 1e-9, "inside the picture");
      seen.push(art.value);
    }
  }
  // Partners' pictures are wider than they are tall on a banner. Same rule.
  const pair = videoFeed({});
  const shared = pair.add(screenMaterial(new T.Texture()), "banner");
  (await pair.load({ teams: [[brick, kit], [kit]], winner: 0 }))();
  pair.animate({ team: 0, weight: 1, sweep: 0 });
  const shots = drawn.filter((d) => d.canvas === shared.uniforms.art.value.image && d.src);
  assert.equal(shots.length, 2);
  for (const { at } of shots) {
    assert.ok(at[6] > at[7] && at[2] > at[3], "a wide crop of a square picture");
    assert.ok(Math.abs(at[2] / at[6] - at[3] / at[7]) < 1e-9, "same scale both ways");
  }
  // Between entrances and through the match the event's own art is up.
  feed.animate(null);
  assert.deepEqual([wall.uniforms.weight.value, wall.uniforms.art.value === event[0]], [0, true]);
  // The next match replaces the art and frees the last one's textures.
  let freed = 0;
  for (const map of seen) map.addEventListener("dispose", () => freed++);
  const next = await feed.load({ teams: [[kit], [brick]], winner: 0 });
  assert.equal(freed, 0, "still on air while the next match loads");
  next();
  assert.equal(freed, 4);
});

test("tag partners share a screen, and a missing or slow picture never stops the match", async (t) => {
  const { videoFeed, screenMaterial, portraitOf, nameLines, T, drawn } = await setup(t, {
    fail: [{ src: "RM004" }, { src: "page-1", never: true }],
  });
  assert.equal(await portraitOf("RM004"), null, "a broken picture");
  assert.equal(await portraitOf("RM108", 20), null, "a picture that never arrives");
  assert.equal(await portraitOf(""), null, "nobody to look up");
  const feed = videoFeed({});
  const wall = feed.add(screenMaterial(new T.Texture()), "wall");
  (await feed.load({ teams: [[brick, { ...brick, name: "Kuro" }], [brick]], winner: 0 }))();
  feed.animate({ team: 0, weight: 1, sweep: 0 });
  const names = drawn.filter((d) => d.canvas === wall.uniforms.art.value.image).map((d) => d.text);
  assert.deepEqual(names, ["HOLLOW", "KURO"]);
  assert.deepEqual(nameLines("The Iron Duke"), ["THE IRON", "DUKE"]);
  assert.deepEqual(nameLines("Kuro"), ["", "KURO"]);
  assert.deepEqual(nameLines(undefined), ["", ""]);
  // No hired screen, no work and nothing to load.
  assert.equal(await videoFeed({}).load({ teams: [[brick], [kit]] }), undefined);
});
