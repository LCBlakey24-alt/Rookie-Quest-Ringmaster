const { test } = require("node:test");
const assert = require("node:assert/strict");
const { comparePixels, assertRasterRepeat, assertFrameRepeat } = require("./frame-repeat-helpers.cjs");
test("strict full-region pixel repeat guard accepts isolated 8-bit rounding only", () => {
  const original = new Uint8ClampedArray(10000 * 4).fill(100);
  const tiny = original.slice(); tiny[4] += 3; tiny[9] -= 1;
  assert.doesNotThrow(() => assertRasterRepeat(comparePixels(original, tiny), "tiny"));
  const singleVisible = original.slice(); singleVisible[4] += 4;
  assert.throws(() => assertRasterRepeat(comparePixels(original, singleVisible), "single changed channel"));
  const global = original.slice(); for(let i = 0; i < global.length; i += 4) global[i]++;
  assert.throws(() => assertRasterRepeat(comparePixels(original, global), "region shift"));
  const equalSum = original.slice(); equalSum[4] += 80; equalSum[8] -= 80;
  assert.throws(() => assertRasterRepeat(comparePixels(original, equalSum), "same aggregate but different pixels"));
  const alpha = original.slice(); alpha[7]++;
  assert.throws(() => assertRasterRepeat(comparePixels(original, alpha), "alpha"));
  assert.throws(() => comparePixels(original, original.slice(4)));
  assert.throws(() => assertFrameRepeat({diff:comparePixels(original, original),before:{scene:"3d",shot:"pose"},after:{scene:"3d",shot:"different"}}, "metadata changed"));
});

test("localized raster equivalence requires exact scene plus local edge evidence and rejects material shifts", () => {
  const width=400, height=250, a=new Uint8ClampedArray(width*height*4);
  for(let y=0;y<height;y++) for(let x=0;x<width;x++){
    const i=(y*width+x)*4, level=x<200?20:120;
    a.set([level,level,level,255],i);
  }
  const edge=a.slice(); edge[(100*width+199)*4]=120;
  const exact={state:{camera:[1,0,0],bone:[0,1,0]},caption:"same"};
  const delta=comparePixels(a,edge,width);
  assert.equal(delta.edge,1); assert.equal(delta.nonEdge,0);
  assert.throws(()=>assertRasterRepeat(delta,"unverified local edge"));
  assert.doesNotThrow(()=>assertFrameRepeat({diff:delta,before:exact,after:structuredClone(exact)},"verified edge"));
  assert.throws(()=>assertFrameRepeat({diff:delta,before:exact,after:{...exact,state:{camera:[1,0,0],bone:[0,1,1]}}},"changed actual pose"));
  const flat=a.slice(); flat[(100*width+100)*4]+=80;
  assert.throws(()=>assertRasterRepeat(comparePixels(a,flat,width),"flat-region material change",true));
  const large=a.slice(); for(let y=100;y<120;y++) for(let x=195;x<205;x++) large[(y*width+x)*4]=90;
  assert.throws(()=>assertRasterRepeat(comparePixels(a,large,width),"large localized distortion",true));
  const global=a.slice(); for(let i=0;i<global.length;i+=4) global[i]+=1;
  assert.throws(()=>assertRasterRepeat(comparePixels(a,global,width),"global color drift",true));
});
