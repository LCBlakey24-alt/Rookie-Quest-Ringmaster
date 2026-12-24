const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("node:fs");
const vm = require("node:vm");

// The printed ring apron: one piece of artwork for each sponsor on the list,
// which side of the ring it hangs on, and the opening shot that shows it.
const art = () => import("../../ui/js/ring-art.mjs");
function brands() {
  const context = { window: { RingmasterState: { getShowHistory: () => [] } } };
  vm.runInNewContext(fs.readFileSync(require.resolve("../../ui/js/sponsors.js"), "utf8"), context);
  return context.window.RingmasterSponsors;
}
function match() {
  const context = { window: {} };
  vm.runInNewContext(fs.readFileSync(require.resolve("../../ui/js/ringside-match.js"), "utf8"), context);
  return context.window.RingsideMatch;
}
// A 2D context that measures text by its length and records what it draws.
function recorder() {
  const drawn = [];
  let depth = 0;
  const ctx = {
    font: "",
    save: () => depth++,
    restore: () => depth--,
    createLinearGradient: () => ({ addColorStop() {} }),
    measureText: (text) => ({ width: text.length * 0.66 * Number(ctx.font.match(/(\d+)px/)[1]) }),
    fillText(text, x, y, most) {
      drawn.push({
        text,
        x,
        y,
        most,
        font: ctx.font,
        colour: ctx.fillStyle,
        wide: ctx.measureText(text).width,
      });
    },
  };
  const quiet =
    "translate scale rotate transform rect roundRect clip strokeRect clearRect fillRect beginPath closePath";
  for (const name of `${quiet} moveTo lineTo arc ellipse quadraticCurveTo bezierCurveTo setLineDash fill stroke`.split(
    " ",
  ))
    ctx[name] = () => {};
  ctx.strokeText = () => {};
  return { ctx, drawn, depth: () => depth };
}

test("every sponsor on the list has its own artwork, and nothing else does", async (t) => {
  const { emblems, hasArt } = await art();
  const { SPONSORS } = brands();
  assert.deepEqual(Object.keys(emblems).sort(), Array.from(SPONSORS, (s) => s.id).sort());
  const seen = new Set(Object.values(emblems).map((shapes) => shapes.join("|")));
  assert.equal(seen.size, SPONSORS.length, "no two brands share an emblem");
  for (const s of SPONSORS) assert.equal(hasArt(s), true, s.id);
  for (const other of [null, undefined, {}, { id: "" }, { id: "gone" }, { id: "constructor" }])
    assert.equal(hasArt(other), false, JSON.stringify(other));
});

test("emblems stay inside their box and start with ink", async () => {
  const { emblems } = await art();
  const size = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, A: 7, a: 7, Z: 0 };
  for (const [id, shapes] of Object.entries(emblems)) {
    assert.notEqual(shapes[0][0], "~", id + " starts by cutting nothing");
    for (const shape of shapes) {
      const path = shape.replace("~", "");
      assert.match(path, /^M.*Z$/, id);
      let x = 0,
        y = 0,
        commands = 0;
      for (const [, op, rest] of path.matchAll(/([A-Za-z])([^A-Za-z]*)/g)) {
        assert.ok(op in size, `${id}: ${op}`);
        const n = (rest.match(/-?\d*\.?\d+/g) || []).map(Number);
        assert.ok(size[op] ? n.length && n.length % size[op] === 0 : !n.length, `${id}: ${op}${rest}`);
        commands++;
        for (let i = 0; i < n.length; i += size[op]) {
          const end = n.slice(i, i + size[op]).slice(-2);
          if (op === "H") x = end[0];
          else if (op === "V") y = end[0];
          else if (op === "a") [x, y] = [x + end[0], y + end[1]];
          else [x, y] = end;
          assert.ok(x >= 0 && x <= 100 && y >= 0 && y <= 100, `${id} reaches ${x}, ${y}`);
        }
      }
      assert.ok(commands >= 3, id);
    }
  }
});

test("names and slogans read against the cloth, and no apron outshines the canvas", async () => {
  const { apronInks, contrast, luminance, readable } = await art();
  const canvas = luminance("#a6b1bf");
  const colours = [...brands().SPONSORS.map((s) => s.colour), "#000000", "#ffffff", "#808080", "#ff0000"];
  for (const colour of colours) {
    const { field, shade, ink, trim, small } = apronInks(colour);
    for (const c of [field, shade, ink, trim, small]) assert.match(c, /^#[0-9a-f]{6}$/);
    assert.ok(contrast(ink, field) >= readable, `${colour} name ${contrast(ink, field)}`);
    assert.ok(contrast(small, field) >= readable, `${colour} slogan ${contrast(small, field)}`);
    assert.ok(contrast(ink, shade) >= readable, `${colour} name over its darker edge`);
    assert.ok(luminance(field) < canvas * 0.4, `${colour} cloth ${luminance(field)}`);
  }
});

test("each panel prints the sponsor's name and slogan inside its lettering", async (t) => {
  const { printSponsor, printPromotion, twoLines, lettering, panel } = await art();
  globalThis.Path2D = class {};
  t.after(() => delete globalThis.Path2D);
  for (const s of brands().SPONSORS) {
    const { ctx, drawn, depth } = recorder();
    printSponsor(ctx, panel.width, panel.height, s);
    const slogan = drawn.pop();
    assert.equal(slogan.text, s.tagline.toUpperCase());
    assert.equal(drawn.map((d) => d.text).join(" "), s.name.toUpperCase());
    assert.ok(drawn.length <= 2, s.id);
    for (const line of [...drawn, slogan]) {
      assert.equal(line.x, panel.width / 2);
      assert.equal(line.most, lettering);
      assert.ok(line.wide <= lettering * 1.1 + 1, `${s.id} squeezes "${line.text}" from ${line.wide}`);
      assert.ok(line.y > 60 && line.y < panel.height - 30, s.id);
    }
    assert.equal(depth(), 0, "drawing state is put back");
  }
  assert.deepEqual(twoLines("Harbor Light Hotels"), ["Harbor Light", "Hotels"]);
  assert.deepEqual(twoLines("Kestrel Regional Air"), ["Kestrel", "Regional Air"]);
  assert.deepEqual(twoLines("Solo"), ["Solo"]);
  const { ctx, drawn } = recorder();
  printPromotion(ctx, panel.width, panel.height, { name: "NORTH STAR", accent: "#d4af37" });
  // The name of the show between the promotion's initials.
  assert.deepEqual(
    drawn
      .slice(0, 3)
      .map((d) => d.text)
      .sort(),
    ["NORTH STAR", "NS", "NS"],
  );
});

test("a sponsor takes every other side, whatever the ring's shape", async () => {
  const { apronPlan } = await art();
  assert.deepEqual(apronPlan(4, null), Array(4).fill("promotion"));
  assert.deepEqual(apronPlan(4, {}), ["sponsor", "promotion", "sponsor", "promotion"]);
  assert.deepEqual(apronPlan(4, {}, 1), ["promotion", "sponsor", "promotion", "sponsor"]);
  for (const sides of [4, 5, 6, 8])
    for (const first of [0, 1]) {
      const plan = apronPlan(sides, {}, first);
      assert.equal(plan[first], "sponsor");
      const alike = plan.filter((side, i) => side === plan[(i + 1) % sides]).length;
      assert.equal(alike, sides % 2, `${sides} sides`);
    }
});

test("the ring hangs the sponsor on two sides and the promotion on the others", async (t) => {
  const { ringKit } = await import("../../ui/js/ringside-ring.mjs");
  const { apronCloth } = await import("../../ui/js/ringside-apron.mjs");
  const { ctx } = recorder();
  const paint = new Proxy(ctx, {
    get: (o, key) =>
      String(key).startsWith("create") ? () => ({ addColorStop() {} }) : (o[key] ?? (() => {})),
  });
  globalThis.document = { createElement: () => ({ getContext: () => paint }) };
  globalThis.Path2D = class {};
  t.after(() => {
    delete globalThis.document;
    delete globalThis.Path2D;
  });
  const show = { name: "North Star", colour: "#d4af37", venueTier: "hall" };
  const levels = [0.434, 0.858, 1.307];
  for (const ringSponsor of [undefined, null, { id: "gone", name: "Gone", colour: "#112233", tagline: "" }]) {
    const kit = ringKit({ ...show, ringSponsor }, levels);
    assert.equal(kit.sponsor, "");
    assert.equal(new Set(kit.apron[1]).size, 1, "the promotion's print on every side");
    assert.equal(kit.apron[1].length, 4);
  }
  const kit = ringKit({ ...show, ringSponsor: brands().byId("copperline") }, levels);
  assert.equal(kit.sponsor, "copperline");
  const [, prints] = kit.apron;
  assert.equal(prints[0], prints[2]);
  assert.equal(prints[1], prints[3]);
  assert.notEqual(prints[0], prints[1]);
  const hung = [];
  apronCloth(kit.apron, (g, m, x, y, z) => hung.push({ m, x, z }));
  // Side one faces the Arena camera at (3.85, 6.47, 15.08) most squarely.
  const facing = hung.map(({ x, z }) => x * 3.85 + z * 15.08);
  assert.equal(hung[facing.indexOf(Math.max(...facing))].m, prints[0], "the sponsor faces the camera");
  // Then the sides alternate all the way round the ring.
  const round = hung.sort((a, b) => Math.atan2(a.x, a.z) - Math.atan2(b.x, b.z)).map(({ m }) => m);
  assert.equal(round.length, 4);
  round.forEach((m, i) => assert.notEqual(m, round[(i + 1) % 4], "neighbouring sides differ"));
});

test("the opening bell holds on the whole ring, with both near aprons above the name strip", async (t) => {
  const T = await import("../../ui/vendor/three/three.module.min.js");
  const { openingBell } = await import("../../ui/js/ringside-stagefx.mjs");
  const { hold } = match().opening;
  const { skirt } = await import("../../ui/js/ringside-apron.mjs");
  const { venue } = await import("../../ui/js/ringside-venue.mjs");
  const { tiers } = await import("../../ui/js/ringside-rooms.mjs");
  const ctx = new Proxy(
    {},
    { get: (_, key) => (String(key).startsWith("create") ? () => ({ addColorStop() {} }) : () => {}) },
  );
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  globalThis.window = { RingmasterMotion: { enabled: () => true } };
  t.after(() => {
    delete globalThis.document;
    delete globalThis.window;
  });
  const camera = new T.PerspectiveCamera(36, 16 / 9, 0.075, 66);
  const place = (time) => {
    const { distance, angle, height, aim } = openingBell(time, hold);
    camera.position.set(Math.sin(angle) * distance, height, Math.cos(angle) * distance);
    camera.lookAt(0, aim, 0);
    camera.updateMatrixWorld();
  };
  const pixel = (p) => {
    const q = p.clone().project(camera);
    return [(q.x + 1) * 640, (1 - q.y) * 360];
  };
  // Points along the top and hem of the two sides nearest the camera.
  const cloth = [];
  for (const a of [Math.PI / 4, -Math.PI / 4])
    for (const along of [-2.6, -1.3, 0, 1.3, 2.6])
      for (const drop of [0.05, skirt.drop])
        cloth.push(
          new T.Vector3(
            Math.sin(a) * skirt.offset + Math.cos(a) * along,
            skirt.top - drop,
            Math.cos(a) * skirt.offset - Math.sin(a) * along,
          ),
        );
  const heads = [-1.6, 1.6].map((x) => new T.Vector3(x, 1.95, 0));
  for (const time of [0, 1.5, hold]) {
    place(time);
    for (const p of [...cloth, ...heads]) {
      const [x, y] = pixel(p);
      // The strip's panels start at 622 and the title bar ends at 60.
      assert.ok(x > 20 && x < 1260 && y > 70 && y < 612, `${p.toArray()} at ${x}, ${y}`);
    }
    for (const venueTier of tiers) {
      const scene = new T.Scene();
      venue(scene, { name: "North Star", week: 7, colour: "#d4af37", venueTier });
      scene.updateMatrixWorld();
      const solid = scene.children.filter((o) => o.isMesh && !o.material.transparent);
      for (const p of [...cloth, ...heads]) {
        const way = p.clone().sub(camera.position);
        const ray = new T.Raycaster(camera.position, way.clone().normalize(), 0.075, way.length() - 0.3);
        const [hit] = ray.intersectObjects(solid, false);
        assert.ok(
          !hit,
          `${venueTier}: ${hit?.object.name || hit?.object.geometry.type} hides ${p.toArray()}`,
        );
      }
    }
  }
  // One smooth push that ends where the shot always ended.
  let last = openingBell(hold, hold);
  assert.deepEqual(last, openingBell(0, hold), "the frame is still while it holds");
  for (let time = hold; time < 4.6; time += 0.02) {
    const now = openingBell(time, hold);
    assert.ok(now.distance <= last.distance && last.distance - now.distance < 0.1, `${time}`);
    last = now;
  }
  for (const [key, value] of Object.entries({ distance: 6.26, angle: 0.054, height: 2.38, aim: 1.1 }))
    assert.ok(Math.abs(openingBell(4.59, hold)[key] - value) < 1e-9, key);
});

test("the ring is held, and its sponsor credited, once at the start of a match", () => {
  const M = match();
  const worker = (uid) => ({ uid, name: uid, look: { style: "Powerhouse" }, fatigue: 20 });
  for (const minutes of [3, 12, 30])
    for (const tags of [false, true])
      for (const full of [false, true]) {
        const label = `${minutes} minutes, ${tags ? "tag" : "singles"}, ${full ? "full" : "highlights"}`;
        const teams = tags
          ? [["a", "b"].map(worker), ["c", "d"].map(worker)]
          : [[worker("a")], [worker("b")]];
        const run = M.program({ teams, tags, minutes, move: "kick", winner: 1, finish: "Pin" }, full);
        // The title card has the first second and a half to itself.
        const shown = [];
        for (let i = 150; i < run.duration * 100; i++) {
          const { t, beat } = run.at(i / 100);
          if (beat?.walk == null && t < M.opening.credit) shown.push([i, t]);
        }
        assert.equal(shown.at(-1)[0] - shown[0][0], shown.length - 1, label + " is one shot");
        const held = shown.filter(([, t]) => t <= M.opening.hold).length / 100;
        assert.ok(held > 1, `${label} holds for ${held}`);
        assert.ok(shown.length > 180 && shown.length < 220, `${label} credits for ${shown.length / 100}`);
      }
});

test("a settled show remembers whose name was on the ring", () => {
  const { onRing } = brands();
  const line = (placement, sponsorId) => ({ placement, sponsorId, amount: 1 });
  assert.equal(
    onRing({ lines: [line("segment", "big-ottos"), line("ring", "copperline")] }).id,
    "copperline",
  );
  for (const saved of [
    undefined,
    null,
    {},
    { lines: null },
    { lines: "ring" },
    { lines: [null, 4] },
    { lines: [line("segment", "big-ottos")] },
    { lines: [line("ring", "gone")] },
    { lines: [line("ring", undefined)] },
  ])
    assert.equal(onRing(saved), null, JSON.stringify(saved));
});
