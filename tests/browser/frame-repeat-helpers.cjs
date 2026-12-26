// Strict renderer regression: compare every RGBA channel with no tolerance.
// Keep exact actual scene/pose/camera matrices, not an opaque image hash.
const assert = require("node:assert/strict");
function comparePixels(a,b,width=a.length/4){
  if(a.length!==b.length||!a.length||a.length%4||!Number.isInteger(width)||(a.length/4)%width)
    throw Error("Frame dimensions differ");
  let max=0,changed=0,totalDelta=0,alpha=0;
  for(let i=0;i<a.length;i+=4){
    let sum=0;
    for(let c=0;c<4;c++){
      const d=Math.abs(a[i+c]-b[i+c]);
      max=Math.max(max,d); sum+=d; if(c===3)alpha+=d;
    }
    changed+=Number(sum!==0);totalDelta+=sum;
  }
  return {max,changed,totalDelta,alpha,pixels:a.length/4};
}
function isRasterRepeat(diff){
  return !!diff && diff.pixels>0 && diff.max===0 && diff.changed===0 && diff.totalDelta===0 && diff.alpha===0;
}
function assertRasterRepeat(diff,label){
  assert.ok(isRasterRepeat(diff), "non-identical frame: "+label+": "+JSON.stringify(diff));
}
async function installFrameProbe(page) {
  // Observe actual matrices in the browser renderer, after film has drawn;
  // the checked-out production files are untouched by the observation.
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
  assertRasterRepeat(report.diff, label);
  console.log("RASTER REPEAT", label, JSON.stringify(report.diff));
}
function assertMaterialChange(report, label) {
  assert.ok(report, label + " reference missing");
  // This is intentionally the pixel-only comparator to prove a visibly
  // changed frame fails even if its metadata is unchanged.
  assert.throws(() => assertRasterRepeat(report.diff, label));
  assert.notDeepEqual(report.after.state, report.before.state, label + " actual scene matrices differ");
  console.log("MATERIAL FRAME REJECTED", label, JSON.stringify(report.diff));
}
module.exports = { comparePixels, isRasterRepeat, assertRasterRepeat, installFrameProbe, assertFrameRepeat, assertMaterialChange };
