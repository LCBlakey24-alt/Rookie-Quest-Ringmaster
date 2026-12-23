const assert = require("node:assert/strict");
const test = require("node:test");

// Build the actual Three.js room without a GPU. Only 2D texture paint commands
// and the browser's motion preference are replaced.
async function setup(t) {
  const T = await import("../../ui/vendor/three/three.module.min.js");
  const { venue } = await import("../../ui/js/ringside-venue.mjs");
  const ctx = new Proxy(
    {},
    { get: (_, key) => (String(key).startsWith("create") ? () => ({ addColorStop() {} }) : () => {}) },
  );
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

// Everything in a scene. The stage and what is on it are a group of their own.
function parts(scene) {
  const list = [];
  scene.traverse((o) => list.push(o));
  return list;
}
// The camera behind the ring that takes in the stage, set up as in a match but
// in the hall's own axes.
async function wideCamera(T, house) {
  const { wideMatch } = await import("../../ui/js/ringside-stagefx.mjs");
  const { distance, angle, height, aim, lens } = wideMatch(house.room, house.screenTop);
  const camera = new T.PerspectiveCamera(lens, 16 / 9, 2.6, 160);
  camera.position.set(Math.sin(angle) * distance, height, Math.cos(angle) * distance);
  camera.lookAt(0, aim, 0);
  camera.updateMatrixWorld();
  return camera;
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
    stadium: 71,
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
    const origin = (await wideCamera(T, house)).position;
    for (const target of [new T.Vector3(0, 1.8, 0), screen.getWorldPosition(new T.Vector3())]) {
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
  const { clearance } = await import("../../ui/js/hall-plan.mjs");
  for (const [tier, floorFans] of [
    ["school", false],
    ["arena", true],
    ["stadium", true],
  ]) {
    const { scene, house } = build({ venueTier: tier });
    const { shape, wall } = house.room;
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
      assert.ok(Math.max(Math.abs(x), Math.abs(z)) > 3.6, tier + " crew clear of the ring");
      assert.ok(clearance(shape, wall, x, z) < -0.2, tier + " crew inside the barricade");
      assert.ok(Math.abs(x) > 2.3 || z > -3, tier + " crew clear of the ramp");
      assert.ok(Math.abs(y + 1.03) < 1e-6, tier + " crew on the floor");
    }
    // Floor seats sit inside the first riser of the bowl, on the flat floor.
    const floor = fans.filter(([x, y, z]) => Math.abs(y + 1.03) < 1e-6 && Math.hypot(x, z) > 7.5);
    assert.equal(floor.length > 150, floorFans, tier + " floor seats");
    for (const [x, , z] of fans) assert.ok(clearance(shape, wall, x, z) > 0.6, tier + " fans behind the barricade");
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
      parts(scene).some((obj) => obj.isPointLight && obj.intensity > 0),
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
      const {map,level}=panel.material.uniforms;
      assert.equal(map.value.image.width/map.value.image.height,9/16);
      const shown=()=>[panel.material.uniforms.map.value===map.value,level.value];
      assert.deepEqual(shown(),[true,0.86]);
      const bounds=new T.Box3().setFromObject(banner);
      assert.ok(bounds.min.y>1 && bounds.max.y<3,"inside the side flat");
      assert.ok(Math.min(Math.abs(bounds.min.x),Math.abs(bounds.max.x))>2.4,"entrance opening and center lamps clear continuously");
      swatches.push(shown());
    }
    for(const tick of [0,1,2,5,15]){
      house.animate(tick,.8,{beat:{walk:0},u:tick/7});
      assert.deepEqual([...ramp.children.map(f=>f.getObjectByName("Steady ramp light lens").material.color.getHex()),...banners.children.map(f=>{const u=f.getObjectByName("Steady portrait display").material.uniforms;return [u.map.value===banners.children[0].getObjectByName("Steady portrait display").material.uniforms.map.value,u.level.value]})],swatches,"supplemental LEDs are steady");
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
      // Measure from the stage, which stands further off on a long ramp. The
      // wrestler is there too until the cut.
      const { run, rise } = house.room;
      scene.position.set(0, -rise, run);
      scene.updateMatrixWorld();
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
        if (cue.aim) Object.assign(cue.aim, { x: 0, z: z - run, y: rampHeight(z) + 1 + rise });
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
    const { from: at, aim } = wideEntrance(z, rampHeight(z));
    if (i === 0) {
      // It starts far enough back for the wrestler's boots and the tallest
      // screen a hall can hold, and finishes on the wrestler.
      const pitch = Math.atan2(aim[1] - at[1], at[2] - aim[2]);
      const boots = Math.atan2(rampHeight(z) - at[1], at[2] - z);
      const top = Math.atan2(8.7 - at[1], at[2] + 16.67);
      assert.ok(boots > pitch - Math.PI / 10 && top < pitch + Math.PI / 10, "the whole stage is in frame");
    }
    if (i === 420) assert.ok(Math.abs(aim[1] - rampHeight(z) - 0.95) < 1e-9 && at[2] - z < 10.01);
    // The cage and its posts stand 3.84 high, 3.8 from the centre.
    if (Math.abs(at[0]) + Math.abs(at[2]) < 4) assert.ok(at[1] > 4.1, `camera at ${at}`);
    if (last) assert.ok(Math.hypot(...at.map((n, k) => n - last[k])) < 0.06, "one smooth move");
    last = at;
  }
});

test("the wide entrance camera opens on the whole of a tall stage, then closes in without a jolt", async () => {
  const { wideEntrance, usualLens } = await import("../../ui/js/ringside-stagefx.mjs");
  const { walkPosition, rampHeight } = await import("../../ui/js/ringside-footwork.mjs");
  for (const top of [0, 7.4, 9.1, 10.4, 12.2]) {
    let last;
    for (let i = 0; i <= 420; i++) {
      const z = walkPosition(i / 60 - 1.3),
        ground = rampHeight(z);
      const { from: at, aim, lens } = wideEntrance(z, ground, top);
      const pitch = Math.atan2(aim[1] - at[1], at[2] - aim[2]),
        half = (lens * Math.PI) / 360;
      if (i === 0) {
        assert.ok(Math.atan2(ground - at[1], at[2] - z) > pitch - half, "boots under " + top);
        assert.ok(Math.atan2(top - at[1], at[2] + 16.67) < pitch + half, "the top of " + top);
      }
      assert.ok(lens >= usualLens && lens < 50, `a ${lens} lens`);
      if (last) {
        assert.ok(Math.abs(lens - last.lens) < 0.35, `${top}: the lens jumps at ${i}`);
        assert.ok(Math.abs(aim[1] - last.aim[1]) < 0.09, `${top}: the camera jerks at ${i}`);
      }
      last = { lens, aim };
    }
    assert.equal(last.lens, usualLens);
    assert.deepEqual(last.aim, wideEntrance(walkPosition(5.7), rampHeight(walkPosition(5.7))).aim);
  }
});

// The four modules a stage can carry above and beside the ramp, over every
// room they can be booked into.
const everything = (venueTier) => ({
  version: 1,
  venueTier,
  week: 7,
  items: ["main-screen", "over-ring", "fence", "side-banners"].map((id) => ({ id, mode: "hire" })),
});
// The height of what is over the stage: the ceiling, or the canopy's own trusses.
const roofOver = ({ room }) => (room.outdoors ? 25 : room.roof);
const steps = (from, to, count) => Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * i) / count);

test("a hired video wall is a true 16:9 screen that fits the room and stays in the wide shot", async (t) => {
  const { T, build } = await setup(t);
  for (const venueTier of ["fieldhouse", "theatre", "arena", "stadium"]) {
    const { scene, house } = build({ venueTier, productionModules: everything(venueTier) });
    const plain = build({ venueTier });
    const wall = scene.getObjectByName("Main screen"),
      board = plain.scene.getObjectByName("Main screen");
    const { width, height } = wall.geometry.parameters;
    assert.ok(Math.abs(width / height - 16 / 9) < 1e-9, venueTier + " shape");
    assert.ok(height > board.geometry.parameters.height * 1.2, venueTier + " wall is taller than the stage's own board");
    const { map } = wall.material.uniforms;
    assert.equal(map.value.image.width / map.value.image.height, 16 / 9, "the picture is not stretched");
    assert.equal(wall.material.userData.selfLit, true);
    // It stands on the portal header, clear of the doorway and under the roof.
    const ceiling = roofOver(house);
    const top = wall.position.y + height / 2;
    assert.ok(wall.position.y - height / 2 > 3.695 && top + 0.1 < ceiling, venueTier + " fits under the roof");
    assert.ok(house.screenTop > top && house.screenTop < top + 0.2);
    assert.ok(plain.house.screenTop < house.screenTop);
    // Nothing hangs between the wide camera and the wall: no truss, no lamp.
    const eye = (await wideCamera(T, house)).position;
    const scenery = parts(scene).filter((o) => o.isInstancedMesh && !/Seat|fans/.test(o.name));
    const source = scene.children.find((o) => o.geometry?.attributes?.source).geometry.attributes.source;
    const middle = wall.getWorldPosition(new T.Vector3());
    for (const u of [-0.48, 0, 0.48])
      for (const v of [-0.46, 0, 0.46]) {
        const target = new T.Vector3(u * width, middle.y + v * height, middle.z + 0.02);
        const ray = new T.Raycaster(eye, target.clone().sub(eye).normalize(), 2.7, eye.distanceTo(target) - 0.05);
        assert.equal(ray.intersectObjects(scenery).length, 0, `${venueTier} wall is blocked at ${u}, ${v}`);
        for (let i = 0; i < source.count; i++) {
          const lamp = new T.Vector3(source.getX(i), source.getY(i), source.getZ(i));
          if (lamp.z < 0) continue;
          assert.ok(ray.ray.distanceToPoint(lamp) > source.getW(i) * 0.12, venueTier + " lamp in front of the wall");
        }
      }
  }
  // A room too small for the wall keeps its board.
  const hall = build({ venueTier: "hall", productionModules: everything("hall") });
  assert.deepEqual(hall.house.productionModules, ["fence"]);
  const { image } = hall.scene.getObjectByName("Main screen").material.uniforms.map.value;
  assert.ok(image.width / image.height > 2.2);
});

test("the opening shot of an entrance sees the whole stage from inside every room, then cuts away", async (t) => {
  const { T, build } = await setup(t);
  const { openingEntrance, openingShot } = await import("../../ui/js/ringside-stagefx.mjs");
  // The cut comes after the pyro fires at 1.28 and leaves half a second of the
  // held pose, which starts to drop at 2.09.
  assert.ok(openingShot > 1.5 && openingShot < 1.7);
  const { eachSeat } = await import("../../ui/js/ringside-crowd.mjs");
  for (const venueTier of ["school", "hall", "fieldhouse", "theatre", "arena", "stadium"])
    for (const hired of [false, true]) {
      const { scene, house } = build({ venueTier, ...(hired && { productionModules: everything(venueTier) }) });
      const screen = scene.getObjectByName("Main screen");
      const { width, height } = screen.geometry.parameters;
      // This shot has the stage where every room has it, and the ring further off.
      const { run, rise, stands } = house.room;
      scene.position.set(0, -rise, run);
      scene.updateMatrixWorld();
      const scenery = parts(scene).filter((o) => o.isInstancedMesh);
      const camera = new T.PerspectiveCamera(36, 16 / 9, 0.075, 66);
      const heads = [];
      for (const stand of stands)
        eachSeat(stand, ({ x, z }, { y }) => {
          if (Math.abs(x) < 5 && Math.abs(z + run) < 14) heads.push([x, y - rise, z + run]);
        });
      for (const side of [0, 1]) {
        let last;
        for (const s of steps(0, openingShot - 1e-6, 40)) {
          const { from, aim } = openingEntrance(s, side, true, house.screenTop);
          assert.equal(Math.sign(from[0]), side ? -1 : 1, "each corner has its own side");
          if (last) assert.ok(Math.hypot(...from.map((n, k) => n - last[k])) < 0.12, "a slow push");
          last = from;
          // Above the ropes, the cage and the heads of anyone seated there.
          assert.ok(from[1] > 4.6);
          for (const [x, y, z] of heads)
            if (Math.hypot(x - from[0], z - from[2]) < 0.8)
              assert.ok(from[1] > y + 2.3, venueTier + " above the seats");
          camera.position.set(...from);
          camera.lookAt(...aim);
          camera.updateMatrixWorld();
          const corners = [-1, 1].flatMap((x) =>
            [-1, 1].map((y) => new T.Vector3((x * width) / 2, screen.position.y + (y * height) / 2, screen.position.z)),
          );
          const walker = [new T.Vector3(0, 0.29, -16.01), new T.Vector3(0, 2.3, -16.01)];
          for (const point of [...corners, ...walker]) {
            const seen = point.clone().project(camera);
            assert.ok(Math.abs(seen.x) < 0.98 && Math.abs(seen.y) < 0.98, `${venueTier} cuts off ${point.toArray()}`);
          }
          // The lower captions start two thirds of the way down the picture.
          assert.ok(walker[1].clone().project(camera).y > -0.5, venueTier + " wrestler above the captions");
          for (const point of [walker[1], screen.position.clone().setZ(screen.position.z + 0.02)]) {
            const eye = camera.position;
            const ray = new T.Raycaster(eye, point.clone().sub(eye).normalize(), 0, eye.distanceTo(point) - 0.05);
            assert.equal(ray.intersectObjects(scenery).length, 0, venueTier + " stage is hidden");
          }
        }
        assert.equal(openingEntrance(openingShot, side, true, house.screenTop), null);
        // Without motion the camera holds one framing until the cut.
        assert.deepEqual(
          openingEntrance(0, side, false, house.screenTop),
          openingEntrance(openingShot - 0.01, side, false, house.screenTop),
        );
      }
    }
});

test("the over-ring frame is square to the ropes, hangs from the roof and stays out of the ring cameras", async (t) => {
  const { T, build } = await setup(t);
  for (const venueTier of ["arena", "stadium"])
    for (const motion of [true, false]) {
      const { scene, house } = build({ venueTier, productionModules: everything(venueTier) }, motion);
      const rig = scene.getObjectByName("Over-ring lighting frame");
      // As in a match, with the hall turned to the ring.
      scene.rotation.y = Math.PI / 4;
      scene.updateMatrixWorld();
      const solids = [];
      rig.traverse((o) => o.isInstancedMesh && solids.push(o));
      const points = solids.flatMap((set) => {
        const list = [];
        const matrix = new T.Matrix4();
        for (let i = 0; i < set.count; i++) {
          set.getMatrixAt(i, matrix);
          for (let k = 0; k < 8; k++)
            list.push(
              new T.Vector3(k & 1 ? 0.5 : -0.5, k & 2 ? 0.5 : -0.5, k & 4 ? 0.5 : -0.5)
                .applyMatrix4(matrix)
                .applyMatrix4(set.matrixWorld),
            );
        }
        return list;
      });
      const box = new T.Box3().setFromPoints(points);
      assert.ok(box.min.y > 7.7, "far over the wrestlers, even in a powerbomb or on the top rope");
      if (house.room.outdoors) assert.ok(box.max.y < 12, "hung from the masts, not from the sky");
      else assert.ok(Math.abs(box.max.y - house.room.roof) < 0.01, "the cables reach the roof");
      // Square to the ring: its corners sit over the posts, on the centre lines.
      const far = points.reduce((a, b) => (Math.hypot(b.x, b.z) > Math.hypot(a.x, a.z) ? b : a));
      assert.ok(Math.min(Math.abs(far.x), Math.abs(far.z)) < 0.5, "corners over the ring posts");
      const views = {
        overhead: [36, [Math.sin(0.7) * 1.5, 11.79, Math.cos(0.7) * 1.5], [0, 0.39, 0]],
        hard: [36, [-Math.SQRT1_2 * 7.56, 3.43, Math.SQRT1_2 * 7.56], [0, 1.08, 0]],
        mat: [36, [-1.2, 1.435, 4.3], [0, 1.35, 0]],
      };
      for (const [name, [fov, from, to]] of Object.entries(views)) {
        const camera = new T.PerspectiveCamera(fov, 16 / 9, 0.075, 66);
        camera.position.set(...from);
        camera.lookAt(...to);
        camera.updateMatrixWorld();
        for (const p of points) {
          const q = p.clone().project(camera);
          assert.ok(Math.abs(q.x) > 1 || Math.abs(q.y) > 1 || Math.abs(q.z) > 1, `${name} camera sees the frame`);
        }
      }
      // Four shafts meet over the middle and stop above head height.
      const lamps = [1, 2, 3, 4].map((n) => scene.getObjectByName("Over-ring lamp " + n));
      for (const lamp of lamps) {
        const way = new T.Vector3(0, -1, 0).transformDirection(lamp.matrixWorld);
        const start = new T.Vector3().setFromMatrixPosition(lamp.matrixWorld);
        assert.ok(new T.Ray(start, way).distanceToPoint(new T.Vector3(0, 0, 0)) < 0.35, "aimed at the canvas");
        const end = start.clone().addScaledVector(way, 6.3);
        assert.ok(end.y > 2.1, "shaft ends over the wrestlers' heads");
      }
      const strip = rig.getObjectByName("Over-ring light strip").material;
      const beam = lamps[0].getObjectByName("Over-ring beam").material.uniforms;
      const glow = beam.glow.value;
      const cue = (wash) => ({ colour: [0.2, 0.4, 1], wash, haze: 0, pyro: null, aim: null });
      house.animate(3, 0.5, {}, cue(0));
      assert.equal(strip.color.getHexString(), "d4af37", "the show's colour until someone's cue");
      let before = strip.color.b;
      for (const wash of steps(0, 1, 50)) {
        house.animate(30 + wash, 0.5, {}, cue(wash));
        assert.equal(beam.glow.value, glow, "brightness never changes");
        assert.ok(Math.abs(strip.color.b - before) < 0.03, "colour only eases");
        before = strip.color.b;
      }
      assert.ok(strip.color.b > 0.99 && beam.tint.value.r < 0.5, "the winner's colour");
      house.animate(3, 0.5, {}, cue(0));
      assert.equal(strip.color.getHexString(), "d4af37", "a seek back restores it");
    }
});

test("the standing area keeps its fans behind the barriers, off the ramp, the stage and the seats", async (t) => {
  const { build } = await setup(t);
  const { pit } = await import("../../ui/js/ringside-venue.mjs");
  const { ramp } = await import("../../ui/js/ringside-footwork.mjs");
  const list = (mesh) =>
    Array.from({ length: mesh.geometry.attributes.seat.count }, (_, i) =>
      ["getX", "getY", "getZ", "getW"].map((get) => mesh.geometry.attributes.seat[get](i)),
    );
  for (const venueTier of ["hall", "fieldhouse", "theatre", "arena", "stadium"]) {
    const { scene, house } = build({ venueTier, productionModules: everything(venueTier) });
    const plain = build({ venueTier });
    assert.equal(house.count, plain.house.count, "the pit is extra to the seats, not more ticket sales");
    assert.equal(plain.scene.getObjectByName("Standing fans"), undefined);
    const fans = list(scene.getObjectByName("Standing fans"));
    assert.ok(fans.length >= 40 && fans.length <= 110, `${venueTier} has ${fans.length} standing`);
    assert.equal(fans.filter(([x]) => x < 0).length, fans.length / 2, "both sides of the ramp");
    const seats = plain.scene.children
      .filter((o) => o.geometry?.attributes.part && o.geometry.attributes.seat && !o.name)
      .flatMap(list);
    const near = seats.filter(([x, , z]) => z < -8 && Math.abs(x) < 9);
    for (const [x, y, z, facing] of fans) {
      assert.ok(Math.abs(x) > pit.inner + 0.25, "behind the ramp barrier");
      const from = z + house.room.run;
      assert.ok(from < pit.front && from > pit.back + 0.25, "between the stands and the stage barrier");
      assert.ok(Math.abs(y + 1.03) < 1e-6, "on the floor");
      assert.ok(Math.sin(facing) * -Math.sign(x) > 0.6, "facing the ramp");
      for (const [sx, , sz] of near) assert.ok(Math.hypot(x - sx, z - sz) > 0.5, venueTier + " fan in a seat");
    }
    for (let i = 0; i < fans.length; i++)
      for (let j = 0; j < i; j++)
        assert.ok(Math.hypot(fans[i][0] - fans[j][0], fans[i][2] - fans[j][2]) > 0.3, "room to stand");
    assert.ok(pit.inner > 2 && pit.back > ramp.edge + 0.4, "clear of the walk and the stage front");
    const rails = scene.getObjectByName("Standing-area barriers");
    const at = Array.from({ length: rails.count }, (_, i) => rails.instanceMatrix.array.slice(i * 16 + 12, i * 16 + 15));
    for (const [x, , z] of at)
      assert.ok(Math.abs(x) > 2.1 && z + house.room.run > ramp.edge + 0.3, "barrier clear of the ramp and stage");
  }
});

test("the stands are closed beside the stage and their aisles are lit in the larger rooms", async (t) => {
  const { T, build } = await setup(t);
  const { openingEntrance } = await import("../../ui/js/ringside-stagefx.mjs");
  const { inSection } = await import("../../ui/js/ringside-crowd.mjs");
  const { bayPoint } = await import("../../ui/js/hall-plan.mjs");
  for (const venueTier of ["school", "hall", "fieldhouse", "theatre", "arena", "stadium"]) {
    const { scene, house } = build({ venueTier });
    const solid = [];
    scene.traverse((o) => {
      // Beams, haze and the crowd do not hide what is behind them.
      if (o.isMesh && !o.geometry.isInstancedBufferGeometry && o.geometry.type !== "ConeGeometry")
        solid.push(o);
    });
    // From the shot that opens each entrance, a line through the picture ends
    // on the set, the stands or a wall, not outside the building.
    const camera = new T.PerspectiveCamera(36, 16 / 9, 0.075, 66),
      ray = new T.Raycaster();
    for (const side of [0, 1]) {
      const { from, aim } = openingEntrance(1.1, side, true, house.screenTop);
      camera.position.set(...from);
      camera.lookAt(...aim);
      camera.updateMatrixWorld();
      let out = 0;
      for (let x = -0.98; x < 1; x += 0.056)
        for (let y = 0.6; y > -0.7; y -= 0.056) {
          ray.setFromCamera(new T.Vector2(x, y), camera);
          if (!ray.intersectObjects(solid, false).length) out++;
        }
      assert.ok(out <= 3, `${venueTier} side ${side} shows outside at ${out} points`);
    }
    const lamps = scene.getObjectByName("Aisle lights");
    assert.equal(!!lamps, house.rows >= 9, venueTier);
    if (!lamps) continue;
    assert.equal(lamps.material.userData.selfLit, true, "the house lights leave them on");
    const m = new T.Matrix4(),
      p = new T.Vector3();
    // Both sides of every aisle, on a step's edge. In the stadium, the middle of
    // each gangway, every third step.
    const { stands, outdoors } = house.room;
    const edges = stands.slice(outdoors ? 1 : 0).flatMap(({ rows, bays }) =>
      rows.flatMap(({ distance, y }) =>
        bays.flatMap((bay) =>
          outdoors
            ? [{ ...bayPoint(bay, distance - 0.2, 0), y: y + 0.06 }]
            : [0.063, 0.937].map((u) => ({ ...bayPoint(bay, distance - 0.42, u), y: y - 0.09 })),
        ),
      ),
    );
    assert.ok(lamps.count > (outdoors ? 500 : 20 * (house.rows - (venueTier === "arena" ? 4 : 0))));
    for (let i = 0; i < lamps.count; i++) {
      lamps.getMatrixAt(i, m);
      p.setFromMatrixPosition(m);
      assert.ok(outdoors ? stands.slice(1).some(({ open }) => open(p.x, p.z)) : inSection(p.x, p.z), "clear of the ramp and stage");
      assert.ok(
        edges.some((e) => Math.hypot(e.x - p.x, e.y - p.y, e.z - p.z) < 1e-4),
        "in an aisle, not under a seat",
      );
    }
  }
});

test("phones come up for an entrance with the stage light and go down with it", async (t) => {
  const { build } = await setup(t);
  const { scene, house } = build({ venueTier: "arena" });
  const phones = scene.children.find((o) => o.isPoints && o.material.uniforms?.phones).material;
  const cue = (wash) => ({ colour: [1, 0.2, 0.3], wash, haze: 0, pyro: null, aim: null });
  const up = (sample, wash) => {
    house.animate(3, 0.5, sample, cue(wash));
    return phones.uniforms.phones.value;
  };
  for (const wash of [0, 0.25, 1, 0.4, 0]) assert.equal(up({ beat: { walk: 0 }, u: 0.3 }, wash), wash);
  // The winner's colour is not an entrance, and nor is a match in progress.
  assert.equal(up({}, 1), 0);
  assert.equal(up({ beat: { key: "suplex" }, u: 0.3 }, 1), 0);
  // Without the display pass, the crowd itself is drawn dimmer.
  const { level } = phones.uniforms;
  house.dimmed(false);
  assert.ok(level.value > 0.4 && level.value < 0.7);
  house.dimmed(true);
  assert.equal(level.value, 1);
  // Steady: neither the clock nor the noise of the crowd reaches them.
  assert.doesNotMatch(phones.vertexShader + phones.fragmentShader, /time|roar|motion/);
});
