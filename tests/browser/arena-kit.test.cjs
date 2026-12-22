const test=require("node:test"),assert=require("node:assert/strict");
const api=()=>import("../../ui/js/arena-kit.mjs");
test("tier restrictions, supported modular equipment, no duplicate placements and nonnegative cost",async()=>{
  const {TIERS,OPTIONS,available,presetOptions,layout}=await api();
  for(const [tier,room] of Object.entries(TIERS)){
    const ids=OPTIONS.filter(o=>available(tier,o)).map(o=>o.id);
    for(let mask=0;mask<(1<<ids.length);mask++){
      const selected=ids.filter((id,i)=>mask&(1<<i)),plan=layout(tier,selected),placed=new Set(["floor"]);
      assert.equal(plan.cost,OPTIONS.filter(o=>selected.includes(o.id)).reduce((n,o)=>n+o.cost,0));
      for(const p of plan.pieces){
        assert.ok(!placed.has(p.id));for(const s of [].concat(p.support))assert.ok(placed.has(s),p.id+" unsupported");
        assert.ok(p.size.every(n=>n>0));
        for(let i=0;i<3;i++)assert.ok(Number.isFinite(p.at[i])&&Number.isFinite(p.size[i]));
        assert.ok(p.at[1]+p.size[1]/2<=room.height+.001,p.id+" exceeds ceiling");
        assert.ok(p.at[1]-p.size[1]/2>=-.001,p.id+" below floor");
        assert.ok(Math.abs(p.at[0])+p.size[0]/2<=room.width/2+.001,p.id+" exceeds room width");
        assert.ok(Math.abs(p.at[2])+p.size[2]/2<=room.depth/2+.001,p.id+" exceeds room depth");
        if(p.slot==="MAIN")assert.ok(p.at[1]-p.size[1]/2>=2.45,"main screen blocks entrance");
        placed.add(p.id);
      }
    }
    for(const id of ["local","underground","broadcast"])assert.doesNotThrow(()=>layout(tier,presetOptions(tier,id)));
  }
  assert.throws(()=>layout("hall",["over-ring"]));assert.throws(()=>layout("school",["main-screen"]));
  assert.throws(()=>layout("arena",["stage-lamps","stage-lamps"]));assert.throws(()=>layout("__proto__",[]));
  const p=layout("arena",["over-ring","main-screen","side-banners","ramp-lights","stage-lamps"]);
  assert.equal(p.pieces.filter(x=>x.kind==="moving-head").length,6);
  assert.equal(p.pieces.filter(x=>x.kind==="lightbar").length,6);
  assert.deepEqual(p.pieces.filter(x=>x.slot).map(x=>x.slot),["MAIN","BANNER_LEFT","BANNER_RIGHT"]);
});
test("media slots preserve source aspect when resized, including letterbox and pillarbox",async()=>{
  const {containMedia}=await api();
  for(const [w,h,aspect] of [[16,9,16/9],[9,16,9/16],[12,2,16/9],[2,4,16/9],[16,9,9/16]]){
    const r=containMedia(w,h,aspect);
    assert.ok(Math.abs(w*r.w/(h*r.h)-aspect)<1e-9);
    assert.ok(r.x>=0&&r.y>=0&&r.x+r.w<=1&&r.y+r.h<=1);
  }
  assert.throws(()=>containMedia(0,9,16/9));
});
