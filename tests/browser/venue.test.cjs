const assert = require("node:assert/strict");
const test = require("node:test");

// Build the actual Three.js room without a GPU. Only 2D texture paint commands
// and the browser's motion preference are replaced.
async function setup(t) {
  const T = await import("../../ui/vendor/three/three.module.min.js");
  const { venue } = await import("../../ui/js/ringside-venue.mjs");
  const ctx = {
    save() {},
    restore() {},
    translate() {},
    scale() {},
    rotate() {},
    fillRect() {},
    fillText() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    stroke() {},
    createLinearGradient: () => ({ addColorStop() {} }),
    createRadialGradient: () => ({ addColorStop() {} }),
  };
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  t.after(() => {
    delete globalThis.document;
    delete globalThis.window;
  });
  function build(show, motion = true) {
    globalThis.window = { RingmasterMotion: { enabled: () => motion } };
    const scene = new T.Scene();
    const house = venue(scene, { name: "North Star", week: 7, ...show });
    scene.updateMatrixWorld();
    return { scene, house };
  }
  return { T, build };
}

test("booked rooms scale from training school to stadium with a clear wide shot", async (t) => {
  const { T, build } = await setup(t);
  let count = 0,
    width = 0;
  for (const [tier, rows] of Object.entries({
    school: 3,
    hall: 6,
    fieldhouse: 9,
    theatre: 12,
    arena: 30,
    stadium: 40,
  })) {
    const { house, scene } = build({ venueTier: tier, image: "school" });
    assert.equal(house.tier, tier);
    assert.equal(house.rows, rows);
    assert.ok(house.count > count);
    count = house.count;
    const screen = scene.getObjectByName("Main screen");
    assert.ok(screen.geometry.parameters.width > width);
    width = screen.geometry.parameters.width;
    const scenery = scene.children.filter((obj) => obj.isInstancedMesh);
    const origin = new T.Vector3(3.85, 6.47, 15.08);
    for (const target of [new T.Vector3(0, 1.8, 0), screen.position]) {
      const vector = target.clone().sub(origin);
      const ray = new T.Raycaster(origin, vector.clone().normalize(), 5.31, vector.length() - 0.02);
      assert.equal(ray.intersectObjects(scenery).length, 0, tier + " blocks the arena camera");
    }
  }
  assert.equal(build({ image: "theatre" }).house.tier, "theatre");
  assert.equal(build({ image: "data:image/webp;base64,", venueTier: "__proto__" }).house.tier, "arena");
});

test("big rooms seat fans on the floor and keep the ringside crew clear of the ramp and the ring", async (t) => {
  const { build } = await setup(t);
  for (const [tier, floorFans] of [
    ["school", false],
    ["arena", true],
    ["stadium", true],
  ]) {
    const { scene } = build({ venueTier: tier });
    const seats = scene.children
      .filter((obj) => obj.geometry?.attributes.part && obj.geometry.attributes.seat)
      .flatMap((obj) => {
        const { seat } = obj.geometry.attributes;
        return Array.from({ length: seat.count }, (_, i) => [
          seat.getX(i),
          seat.getY(i),
          seat.getZ(i),
          obj.name,
        ]);
      });
    const crew = seats.filter(([, , , name]) => name);
    const fans = seats.filter(([, , , name]) => !name);
    // A commentary desk of three, a timekeeper and announcer, two camera
    // operators and two security staff.
    assert.equal(crew.filter(([, , , n]) => n === "Commentary team").length, 5);
    assert.equal(crew.filter(([, , , n]) => n === "Ringside crew").length, 4);
    for (const [x, y, z] of crew) {
      const r = Math.hypot(x, z);
      assert.ok(r > 4.4 && r < 6.2, tier + " crew between the apron and the barricade");
      assert.ok(Math.abs(x) > 2.3 || z > -3, tier + " crew clear of the ramp");
      assert.ok(Math.abs(y + 1.03) < 1e-6, tier + " crew on the floor");
    }
    // Floor seats sit inside the first riser of the bowl, on the flat floor.
    const floor = fans.filter(([x, y, z]) => Math.abs(y + 1.03) < 1e-6 && Math.hypot(x, z) > 7.5);
    assert.equal(floor.length > 150, floorFans, tier + " floor seats");
    for (const [x, , z] of fans) assert.ok(Math.hypot(x, z) > 6.9, tier + " fans behind the barricade");
  }
});

test("entrance lamps stay on the ramp, seek exactly, and respect reduced motion", async (t) => {
  const { T, build } = await setup(t);
  const { rampHeight } = await import("../../ui/js/ringside-footwork.mjs");
  for (const motion of [true, false]) {
    const { scene, house } = build({}, motion);
    const lamps = scene.getObjectByName("Entrance edge lights");
    const matrix = new T.Matrix4(),
      point = new T.Vector3();
    for (let i = 0; i < lamps.count; i++) {
      lamps.getMatrixAt(i, matrix);
      point.setFromMatrixPosition(matrix);
      assert.ok(Math.abs(point.y - rampHeight(point.z)) < 0.04);
      assert.ok(Math.abs(point.x) > 1.4);
    }
    // From the stage down to the ring, neither rail can cut across the
    // outside light strips at the transition into the round barricade.
    const scenery = scene.children.filter((obj) => obj.isInstancedMesh);
    for (const x of [-1.77, 1.77]) {
      const start = new T.Vector3(x, rampHeight(-14) + 0.15, -14);
      const end = new T.Vector3(x, rampHeight(-5) + 0.15, -5);
      const ray = new T.Raycaster(start, end.clone().sub(start).normalize(), 0, start.distanceTo(end));
      assert.equal(ray.intersectObjects(scenery).length, 0);
    }
    function frame(time, beat) {
      house.animate(time, 0.75, { beat, u: time / 7 });
      return lamps.instanceColor.array.slice();
    }
    const idle = frame(0, {});
    const entrance = frame(2, { walk: 0 });
    assert.equal(
      scene.children.some((obj) => obj.isPointLight && obj.intensity > 0),
      motion,
    );
    if (motion) assert.notDeepEqual(entrance, idle);
    else assert.deepEqual(entrance, idle);
    assert.deepEqual(frame(11, {}), idle);
    assert.deepEqual(frame(2, { walk: 0 }), entrance);
  }
});

test("only today's supported production modules build steady supported fixtures", async (t) => {
  const {T,build}=await setup(t);
  const {rampHeight}=await import("../../ui/js/ringside-footwork.mjs");
  const items=[{id:"side-banners",mode:"hire"},{id:"ramp-lights",mode:"owned"},{id:"ramp-lights",mode:"hire"},{id:"unknown",mode:"owned"}];
  const manifest=(venueTier,week=7)=>({version:1,venueTier,week,items});
  for(const motion of [true,false]){
    const {scene,house}=build({venueTier:"fieldhouse",productionModules:manifest("fieldhouse")},motion);
    assert.deepEqual(house.productionModules,["ramp-lights","side-banners"]);
    const ramp=scene.getObjectByName("Supplemental ramp lights"), banners=scene.getObjectByName("Supplemental portrait banners");
    assert.equal(ramp.children.length,6);assert.equal(banners.children.length,2);
    const swatches=[];
    for(const fixture of ramp.children){
      assert.ok(Math.abs(fixture.position.x)-.27/2>1.4,"walk lane clear");
      assert.ok(Math.abs(fixture.position.y-rampHeight(fixture.position.z)-.075)<1e-8);
      const lens=fixture.getObjectByName("Steady ramp light lens");
      assert.equal(lens.material.userData.selfLit,true);
      swatches.push(lens.material.color.getHex());
    }
    for (const banner of banners.children) {
      const panel=banner.getObjectByName("Steady portrait display");
      assert.equal(panel.material.userData.selfLit,true);
      assert.ok(Math.abs(panel.geometry.parameters.width/panel.geometry.parameters.height-9/16)<1e-10);
      assert.equal(panel.material.map.image.width/panel.material.map.image.height,9/16);
      const bounds=new T.Box3().setFromObject(banner);
      assert.ok(bounds.min.y>1 && bounds.max.y<3,"inside the side flat");
      assert.ok(Math.min(Math.abs(bounds.min.x),Math.abs(bounds.max.x))>2.4,"entrance opening and center lamps clear continuously");
      swatches.push(panel.material.color.getHex());
    }
    for(const tick of [0,1,2,5,15]){
      house.animate(tick,.8,{beat:{walk:0},u:tick/7});
      assert.deepEqual([...ramp.children.map(f=>f.getObjectByName("Steady ramp light lens").material.color.getHex()),...banners.children.map(f=>f.getObjectByName("Steady portrait display").material.color.getHex())],swatches,"supplemental LEDs are steady");
    }
  }
  for(const show of [
    {venueTier:"fieldhouse"},
    {venueTier:"fieldhouse",productionModules:manifest("hall")},
    {venueTier:"fieldhouse",productionModules:manifest("fieldhouse",6)},
    {venueTier:"fieldhouse",productionModules:{...manifest("fieldhouse"),version:2}},
    {venueTier:"fieldhouse",productionModules:{...manifest("fieldhouse"),items:[{id:"ramp-lights",mode:"preview"}]}},
    {venueTier:"school",productionModules:manifest("school")}
  ]){
    const {scene,house}=build(show);
    assert.deepEqual(house.productionModules,[]);
    assert.equal(scene.getObjectByName("Supplemental ramp lights"),undefined);
    assert.equal(scene.getObjectByName("Supplemental portrait banners"),undefined);
  }
  const {scene,house}=build({venueTier:"hall",productionModules:manifest("hall")});
  assert.deepEqual(house.productionModules,["ramp-lights"]);
  assert.equal(scene.getObjectByName("Supplemental portrait banners"),undefined);
});

test("hired stage lights hang clear of the walk and ease on to each wrestler in their colour", async (t) => {
  const { T, build } = await setup(t);
  const { stageCue } = await import("../../ui/js/ringside-stagefx.mjs");
  const { walkPosition, rampHeight } = await import("../../ui/js/ringside-footwork.mjs");
  const looks = [{ gear: "#8d1d2c", style: "Powerhouse" }, { gear: "#1c6f8f", style: "Striker" }];
  const match = { teams: looks.map((look) => [{ look }]), winner: 0 };
  const manifest = (venueTier) => ({ version: 1, venueTier, week: 7, items: [{ id: "stage-lamps", mode: "hire" }] });
  for (const venueTier of ["hall", "fieldhouse", "theatre", "arena", "stadium"])
    for (const motion of [true, false]) {
      const { scene, house } = build({ venueTier, productionModules: manifest(venueTier) }, motion);
      assert.deepEqual(house.productionModules, ["stage-lamps"]);
      const rack = scene.getObjectByName("Supplemental stage lights");
      assert.equal(rack.children.length, 2);
      const heads = rack.children.map((fixture) => fixture.getObjectByName("Moving head"));
      const beam = heads[0].getObjectByName("Stage light beam").material.uniforms;
      const header = { front: -16.43, bottom: 3.405, top: 3.695 };
      for (const fixture of rack.children) {
        // The solid parts, without the beam: inside the portal's width, over
        // everyone's head and the banner tops, and touching the header.
        const solid = new T.Box3();
        fixture.traverse((o) => o.isMesh && o.name !== "Stage light beam" && solid.expandByObject(o));
        const portal = 6.38 + { hall: 2, fieldhouse: 3, theatre: 4, arena: 5, stadium: 6 }[venueTier] * 0.61;
        assert.ok(Math.max(Math.abs(solid.min.x), Math.abs(solid.max.x)) < portal / 2 - 0.1, venueTier);
        assert.ok(Math.min(Math.abs(solid.min.x), Math.abs(solid.max.x)) > 2.3, "clear of the doorway");
        assert.ok(solid.min.y > 2.8, "above the side banners");
        assert.ok(solid.min.z < header.front && solid.max.y > header.bottom && solid.max.y < header.top);
      }
      function frame(at) {
        const walk = Math.floor(at / 7);
        const beat = walk < 2 ? { walk, length: 7 } : null;
        const sample = beat ? { beat, u: (at % 7) / 7 } : {};
        const cue = stageCue(match, sample, 0, { motion });
        const z = walkPosition((at % 7) - 1.3);
        if (cue.aim) Object.assign(cue.aim, { x: 0, z, y: rampHeight(z) + 1 });
        house.animate(at, 0.5, sample, cue);
        scene.updateMatrixWorld();
        const ways = heads.map((head) => new T.Vector3(0, -1, 0).transformDirection(head.matrixWorld));
        return { ways, glow: beam.glow.value, tint: beam.tint.value.clone(), z };
      }
      let before = frame(0);
      const start = before;
      for (let i = 1; i <= 60 * 16; i++) {
        const now = frame(i / 60);
        assert.ok(Math.abs(now.glow - before.glow) < 0.012, "brightness only eases");
        now.ways.forEach((way, k) => {
          const turn = way.angleTo(before.ways[k]);
          assert.ok(turn < (motion ? 0.05 : 1e-9), `${venueTier} head turned ${turn} at ${i / 60}`);
        });
        before = now;
      }
      // On the pose each beam meets the wrestler, in their colour and nobody else's.
      for (const [at, high, low] of [[1.9, "r", "b"], [8.9, "b", "r"]]) {
        const now = frame(at);
        assert.ok(now.tint[high] > 0.9 && now.tint[low] < 0.45, venueTier + " colour");
        if (!motion) continue;
        const chest = new T.Vector3(0, rampHeight(now.z) + 1.35, now.z);
        rack.children.forEach((fixture, k) => {
          const miss = new T.Ray(fixture.position, now.ways[k]).distanceToPoint(chest);
          assert.ok(miss < 0.2, `${venueTier} beam misses by ${miss}`);
        });
      }
      const again = frame(0);
      assert.deepEqual(again.ways, start.ways);
      assert.equal(again.glow, start.glow);
    }
  // Without the hire the hall is exactly as it was.
  assert.equal(build({ venueTier: "hall" }).scene.getObjectByName("Supplemental stage lights"), undefined);
});

test("the wide entrance camera passes over the ring posts, ropes and cage", async () => {
  const { wideEntrance } = await import("../../ui/js/ringside-stagefx.mjs");
  const { walkPosition, rampHeight } = await import("../../ui/js/ringside-footwork.mjs");
  let last;
  for (let i = 0; i <= 420; i++) {
    const z = walkPosition(i / 60 - 1.3);
    const at = wideEntrance(z, rampHeight(z));
    // The cage and its posts stand 3.84 high, 3.8 from the centre.
    if (Math.abs(at[0]) + Math.abs(at[2]) < 4) assert.ok(at[1] > 4.1, `camera at ${at}`);
    if (last) assert.ok(Math.hypot(...at.map((n, k) => n - last[k])) < 0.06, "one smooth move");
    last = at;
  }
});
