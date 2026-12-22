const assert=require("node:assert/strict");
const test=require("node:test");
const fs=require("node:fs");
const vm=require("node:vm");
const window={};
vm.runInNewContext(fs.readFileSync("ui/js/ringside-match.js","utf8"),{window});
const M=window.RingsideMatch;
async function setup(models=["male","female"]) {
  const {Vector3,Matrix4}=await import("../../ui/vendor/three/three.module.min.js");
  const {poseRig}=await import("../../ui/js/ringside-pose.mjs");
  const {makePreview,decodeGroundMesh}=await import("../../ui/js/ringside-ragdoll-preview.mjs");
  const rigs=models.map((m,i)=>({
    joints:JSON.parse(fs.readFileSync("assets/ringside/"+m+".json")).map(p=>new Vector3(...p)),
    scale:new Vector3(i?.92:1.14,m==="female"?.93:1,1),
  }));
  const meshes=models.map(m=>{const b=fs.readFileSync("assets/ringside/"+m+".bin");return decodeGroundMesh(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))});
  const preview=makePreview(M,rigs,meshes),side=preview.span.receiver,rig=rigs[side];
  function points(p) {
    const a=rig.joints.map(()=>new Matrix4());poseRig(a,rig.joints,p);
    return rig.joints.slice(0,17).map((q,j)=>q.clone().applyMatrix4(a[j]).multiply(rig.scale)
      .applyAxisAngle(new Vector3(0,1,0),p.yaw+(side?-1:1)*Math.PI/2)
      .add(new Vector3(p.x*(side?-1:1),p.y*rig.scale.y,p.z*(side?-1:1))));
  }
  const difference=({authored,physical})=>{
    const a=points(authored[side]),b=points(physical[side]);
    return Math.max(...a.map((q,j)=>q.distanceTo(b[j])));
  };
  return {...preview,difference};
}

test("one viewer-only receiver owns a detached landing after contact, and returns with no snap",async()=>{
  const {span,compare,difference}=await setup();
  const at=(dt,mode)=>compare(span.cue+dt,mode);
  for(const dt of [-.45,-.1,-.00001,0,.72,.73,1.45]){
    const r=at(dt);assert.equal(r.weight,0);assert.deepEqual(r.physical,r.authored);
  }
  // The solver carries the booked body right up to the contact, so even
  // without the lab's guard nothing jumps when the physics takes over.
  const raw=difference(at(.00001,"raw"));
  const softened=difference(at(.00001));
  assert.ok(raw<.0002,raw);
  assert.ok(softened<.0001,softened);
  assert.ok(difference(at(1/60))<.013);
  const active=at(.2);
  assert.ok(active.weight>.99 && difference(active)>.2,"new visible settle is not just a copy");
  assert.deepEqual(active.physical[1-span.receiver],active.authored[1-span.receiver],"other actor did not move");
  // The settled legs lie well away from the script, so what is left over
  // shrinks frame by frame. The last frame before the recovery takes over
  // is under a centimetre out, slower than half a metre a second.
  const left=[.6,.64,.68,.7,.71].map(dt=>difference(at(dt)));
  for(let i=1;i<left.length;i++) assert.ok(left[i]<left[i-1],left);
  assert.ok(difference(at(.72-1/60))<.0085,left);
  assert.ok(at(.6).weight<.4);
});

test("actual skin and boot surface does not gain mat penetration across the 60 Hz settle",async()=>{
  for(const models of [["male","female"],["female","male"]]){
    const {span,compare}=await setup(models);
    let rawWorst=0,guardedWorst=0,lift=0;
    for(let k=1;k<=44;k++){
      const at=span.cue+k/60, raw=compare(at,"raw"),g=compare(at);
      rawWorst=Math.max(rawWorst,Math.min(raw.baseline,0)-raw.raw);
      guardedWorst=Math.max(guardedWorst,Math.min(g.baseline,0)-g.corrected);
      lift=Math.max(lift,g.lift);
      assert.ok(Number.isFinite(g.corrected+g.raw+g.lift+g.weight));
      assert.deepEqual(g.physical[1-span.receiver],g.authored[1-span.receiver]);
    }
    if(models[0]==="male") assert.ok(rawWorst>.003,models+" unguarded floor regression");
    assert.ok(guardedWorst<.001,models+" extra penetration "+guardedWorst);
    assert.ok(lift<.05,models+" visible lifting too high");
    console.log(models.join("/"),"additional penetration raw",rawWorst.toFixed(4),"guarded",guardedWorst.toFixed(4));
  }
});

test("forward/reverse seeks and different sample cadences reconstruct the same settle",async()=>{
  const {span,compare}=await setup();
  const offsets=[-.2,0,.04,.16,.3,.52,.69,.72,.9];
  const at=t=>compare(span.cue+t);
  const results=offsets.map(at);
  for(let i=0;i<80;i++) at((i%13)/19);
  assert.deepEqual([...offsets].reverse().map(at).reverse(),results);
  // A separate viewer starts with a cold physics cache, not playback history.
  const next=await setup();
  assert.deepEqual(offsets.map(t=>next.compare(next.span.cue+t)),results);
});
