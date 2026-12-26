// Renderer comparison only: compare EVERY RGBA channel in the existing
// frame region. Permit narrowly bounded 8-bit raster rounding; no averaging
// that could cancel a shifted pose, and alpha/match readouts stay exact.
const assert = require("node:assert/strict");
function comparePixels(a, b, width = a.length / 4) {
  if (a.length !== b.length || !a.length || a.length % 4 || !Number.isInteger(width) || (a.length / 4) % width) throw Error("Frame dimensions differ");
  const height = a.length / 4 / width;
  let edge = 0, nonEdge = 0, edgeMax = 0, nonEdgeMax = 0, tileMax = 0;
  const tiles = new Uint32Array(Math.ceil(width / 16) * Math.ceil(height / 16));
  // A large change may only be a local raster-edge switch: both values
  // must be present within the other frame's immediate 5x5 neighbourhood; the post-filter samples nearby depth/color.
  // This does NOT allow a broad brightness, pose or colour shift.
  const local = (source, x, y, c, value) => {
    let lo = 255, hi = 0;
    for(let dy = -2; dy <= 2; dy++) for(let dx = -2; dx <= 2; dx++) {
      if(x+dx < 0 || x+dx >= width || y+dy < 0 || y+dy >= height) continue;
      const v = source[((y+dy)*width+x+dx)*4+c]; lo=Math.min(lo,v); hi=Math.max(hi,v);
    }
    return hi-lo >= 12 && value >= lo-3 && value <= hi+3;
  };
  let max = 0, changed = 0, totalDelta = 0, alpha = 0;
  for (let i = 0; i < a.length; i += 4) {
    let pixel = 0, largest = 0, localEdge = true;
    const x = (i / 4) % width, y = Math.floor(i / 4 / width);
    for (let c = 0; c < 4; c++) {
      const delta = Math.abs(a[i + c] - b[i + c]);
      if (c === 3) alpha += delta;
      max = Math.max(max, delta); largest=Math.max(largest,delta);
      if (c < 3 && delta > 3 && !(local(a,x,y,c,b[i+c]) && local(b,x,y,c,a[i+c]))) localEdge=false;
      pixel += delta;
    }
    totalDelta += pixel;
    changed += Number(pixel !== 0);
    if(pixel) {
      const ti = Math.floor(y / 16) * Math.ceil(width / 16) + Math.floor(x / 16);
      tileMax = Math.max(tileMax, tiles[ti] += pixel);
    }
    if(largest > 3) {
      if(localEdge) { edge++; edgeMax=Math.max(edgeMax,largest); }
      else { nonEdge++; nonEdgeMax=Math.max(nonEdgeMax,largest); }
    }
  }
  return { max, changed, totalDelta, alpha, pixels: a.length / 4, edge, nonEdge, edgeMax, nonEdgeMax, tileMax };
}
function isRasterRepeat(diff, localVerified = false) {
  if (!diff || diff.pixels <= 0 || diff.alpha !== 0 || diff.changed / diff.pixels > .001) return false;
  if (diff.max <= 3 && diff.totalDelta / diff.pixels <= .003) return true;
  // Only an EXACT match of actual rendered scene matrices/readouts permits
  // this narrow local raster-edge equivalence: all >6 channel-level changes
  // must be edge-correspondent in BOTH frames, in an immediate 5x5 window.
  // In the same-run pristine main baseline the largest edge delta was 101;
  // absolute pixel-area and a spatial 16x16 tile cap prevent broad or
  // concentrated distortions being accepted. Flat-area rounding stays tiny.
  return localVerified &&
    diff.edgeMax <= 112 && diff.nonEdgeMax <= 6 &&
    diff.edge / diff.pixels <= .0002 && diff.nonEdge / diff.pixels <= .00002 &&
    diff.totalDelta / diff.pixels <= .006 && diff.tileMax <= 800;
}
function assertRasterRepeat(diff, label, localVerified = false) {
  assert.ok(isRasterRepeat(diff, localVerified), `${label}: ${JSON.stringify(diff)}`);
}
async function installFrameProbe(page) {
  // Observe actual matrices in the browser renderer, after film has drawn;
  // the checked-out production files remain byte-identical on both trees.
  // Intercept strictly this local module, once; never substitute scene logic.
  await page.route("**/js/ringside-arena.mjs", async route => {
    const response = await route.fetch();
    const source = await response.text();
    const marker = "    c.drawImage(canvas, 0, 0, 1280, 720);\n    return true;\n  }\n  // The Workshop's own calls";
    assert.equal(source.split(marker).length, 2, "exact arena draw observation anchor");
    const observation = `
    window.__frameSceneStates?.set(screen, {
      clock, t, width, active, mode, focus,
      camera: [camera.matrixWorld.elements.slice(),camera.matrixWorldInverse.elements.slice(),camera.projectionMatrix.elements.slice()],
      hall: hall.matrixWorld.elements.slice(), platform: platform.matrixWorld.elements.slice(),
      actors: cast.map(actor => actor.body.visible ? {
        visible: true, body: actor.body.matrixWorld.elements.slice(),
        bones: actor.rig.bones.map(matrix => matrix.elements.slice()),
      } : {visible:false}),
      belts: belts.map(({body}) => body.visible ? body.matrixWorld.elements.slice() : null),
      worn: worn.map(body => body.visible && body.parent.visible ? body.matrixWorld.elements.slice() : null),
      broken: screen.dataset.broken, showing: screen.dataset.showing,
    });
    `;
    await route.fulfill({response,body:source.replace(marker, observation + marker)});
  });
  await page.addInitScript({content: `
    (() => {
      const comparePixels = ${comparePixels.toString()};
      const frames = new Map();
      window.__frameSceneStates = new WeakMap();
      window.__frameProbe = (key, data, meta, fresh = false, width, canvas) => {
        const state = window.__frameSceneStates.get(canvas);
        if (!state) throw Error("Actual rendered scene matrix observation missing");
        meta = {...meta, state};
        if (fresh || !frames.has(key)) {
          frames.set(key, {data: new Uint8ClampedArray(data), meta});
          return null;
        }
        const before = frames.get(key);
        return {diff: comparePixels(before.data, data, width), before: before.meta, after: meta};
      };
    })();
  `});
}
function assertFrameRepeat(report, label) {
  assert.ok(report, label + " reference missing");
  assert.ok(report.before.state && report.after.state, label + " actual scene observation missing");
  assert.deepEqual(report.after, report.before, label + " exact scene/action/pose/readout");
  assertRasterRepeat(report.diff, label, true);
  console.log("RASTER REPEAT", label, JSON.stringify(report.diff));
}
function assertMaterialChange(report, label) {
  assert.ok(report, label + " reference missing");
  // This is intentionally the pixel-only comparator to prove a visibly
  // changed frame fails even if its metadata is unchanged.
  assert.throws(() => assertRasterRepeat(report.diff, label, true));
  assert.notDeepEqual(report.after.state, report.before.state, label + " actual scene matrices differ");
  console.log("MATERIAL FRAME REJECTED", label, JSON.stringify(report.diff));
}
module.exports = { comparePixels, isRasterRepeat, assertRasterRepeat, installFrameProbe, assertFrameRepeat, assertMaterialChange };
