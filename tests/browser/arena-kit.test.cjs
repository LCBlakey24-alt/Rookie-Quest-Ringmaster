const test=require("node:test"),assert=require("node:assert/strict");
const api=()=>import("../../ui/js/arena-kit.mjs");
test("tier restrictions, supported modular equipment, no duplicate placements and nonnegative cost",async()=>{
  const {TIERS,OPTIONS,available,presetOptions,layout,RING_SIDES}=await api();
  for(const [tier,room] of Object.entries(TIERS)){
    const open=OPTIONS.filter(o=>available(tier,o)),ids=open.filter(o=>!o.ring).map(o=>o.id),rings=open.filter(o=>o.ring).map(o=>[o.id]);
    // Every mix of equipment, with each shape of ring in one of its sizes.
    for(const [turn,sides] of RING_SIDES.entries())for(let mask=0;mask<(1<<ids.length);mask++){
      const ring=[[],...rings][(mask+turn)%(rings.length+1)];
      const selected=[...ids.filter((id,i)=>mask&(1<<i)),...ring],plan=layout(tier,selected,sides),placed=new Set(["floor"]);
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
  assert.deepEqual(p.pieces.filter(x=>x.kind==="screen").map(x=>x.slot),["MAIN","BANNER_LEFT","BANNER_RIGHT"]);
  assert.ok(!p.pieces.some(x=>x.lit||x.kind==="led-wall"),"nothing electronic unless it was chosen");
  // Electronic aprons and posts light the ring's own parts, one for each side
  // and corner. The barricade leaves the ramp's side open.
  for(const n of RING_SIDES){
    const lit=layout("arena",["led-apron","led-posts","led-barricade"],n).pieces;
    assert.equal(lit.filter(x=>x.kind==="ring-apron"&&x.lit).length,n);
    assert.equal(lit.filter(x=>x.asset==="ring-post"&&x.lit).length,n);
    const walls=lit.filter(x=>x.kind==="led-wall");
    assert.deepEqual(walls.map(x=>x.slot),["BARRICADE_LEFT","BARRICADE_RIGHT","BARRICADE_FRONT"]);
    for(const wall of walls)for(const other of lit)if(other!==wall)
      assert.ok(wall.at.some((x,i)=>Math.abs(x-other.at[i])>=wall.size[i]/2+other.size[i]/2-1e-9)||other.kind==="led-wall",wall.id+" overlaps "+other.id);
    assert.ok(walls.every(x=>x.at[2]-x.size[2]/2>-4.9),"clear of the ramp");
  }
  assert.throws(()=>layout("hall",["led-barricade"]));assert.throws(()=>layout("fieldhouse",["over-ring"]));assert.throws(()=>layout("hall",["led-apron"]));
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

test("square, pentagon and hexagon share inradius, repeatable corner kit, side-specific aprons, and connected ropes",async()=>{
  const {layout,ringKit,ringVertices,RING_SIDES,RING_SIZE}=await api();
  const near=(a,b,eps=1e-8)=>assert.ok(Math.abs(a-b)<eps, a+" != "+b);
  const length=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
  const vertexRadius=(v)=>Math.hypot(...v);
  assert.throws(()=>ringKit(3));assert.throws(()=>ringKit(7));assert.throws(()=>ringKit("6"));assert.throws(()=>ringKit(4.5));
  assert.equal(layout("hall").ringSides,4);
  for(const n of RING_SIDES){
    const verts=ringVertices(n),pieces=ringKit(n),byId=new Map(pieces.map(p=>[p.id,p]));
    const assets=(family)=>pieces.filter(p=>p.asset===family);
    const count=(family,expected)=>assert.equal(assets(family).length,expected);
    count("ring-deck",1);count("ring-mat",1);count("ring-apron-panel",n);
    count("ring-post-base",n);count("ring-post",n);count("ring-turnbuckle-pad",3*n);
    count("ring-turnbuckle",3*n);count("ring-rope",3*n);
    assert.equal(new Set(pieces.map(p=>p.id)).size,pieces.length);
    const apothem=RING_SIZE.apothem;
    near(verts[0][1],-apothem);near(verts[1][1],-apothem);
    const ap=assets("ring-apron-panel");
    for(let i=0;i<n;i++){
      const a=verts[i],b=verts[(i+1)%n],v=verts[(i+2)%n];
      near(vertexRadius(a),apothem/Math.cos(Math.PI/n));
      near(length(a,b),length(b,v));
      near(Math.hypot(...a.map((k,j)=>(k+b[j])/2)),apothem);
      near(ap[i].length,length(a,b)-.18);
      // Even across the narrowest angle the skirt gap leaves each side separate.
      assert.ok(.18 > ap[i].depth*2);
      assert.equal(ap[i].slot,"APRON_"+(i+1));
      const post=byId.get("ring-post-"+i),base=byId.get("ring-post-base-"+i);
      near(post.at[1]-post.size[1]/2,base.at[1]+base.size[1]/2);
      // Floor-mounted post bases do not intersect either neighboring apron.
      const postDistance=(Math.hypot(post.at[0],post.at[2])-vertexRadius(a))*Math.cos(Math.PI/n);
      assert.ok(postDistance>RING_SIZE.postBaseRadius+.036+ap[i].depth/2);
      for(let j=0;j<3;j++){
        const pad=byId.get("ring-pad-"+i+"-"+j),rope=byId.get("ring-rope-"+i+"-"+j),other=byId.get("ring-pad-"+((i+1)%n)+"-"+j);
        const bracket=byId.get("ring-turnbuckle-"+i+"-"+j);
        near(length(rope.from,pad.at),RING_SIZE.padRadius);
        near(length(rope.to,other.at),RING_SIZE.padRadius);
        near(bracket.from[1],pad.at[1]);near(bracket.to[1],pad.at[1]);
        assert.ok(length(bracket.from,bracket.to)>.08);
        assert.equal(bracket.support,post.id);
        near(Math.hypot(bracket.from[0]-post.at[0],bracket.from[2]-post.at[2]),RING_SIZE.postRadius);
        near(length(bracket.to,pad.at),RING_SIZE.padRadius);
        assert.equal(pad.support,bracket.id);
      }
    }
    for(const [feet,size] of [[16,[]],[18,["ring-18"]],[20,["ring-20"]]]){
    const p=layout("arena",["over-ring","fence","ramp-lights",...size],n);
    assert.equal(p.version,2);assert.equal(p.ringSides,n);assert.equal(p.ringFeet,feet);
    const deck=p.pieces.find(x=>x.id==="ring-deck");
    near(-Math.min(...deck.vertices.map(v=>v[1])),apothem+(feet-16)*RING_SIZE.foot);
    // Room-fit tests include all ring options. Keep the approach, floor
    // barriers and overhead rig's posts clear of all ring-piece bounds.
    const ring=p.pieces.filter(x=>x.kind.startsWith("ring-"));
    const others=p.pieces.filter(x=>["ramp","fence","lightbar"].includes(x.kind)||x.id.startsWith("rig-post-"));
    // The deck and mat are polygons, and aprons and ropes run at an angle.
    // Something stands clear of one when all of it is outside one of the sides.
    const outline=(a)=>{
      if(a.vertices)return a.vertices;
      if(a.yaw===undefined&&!a.from)return [];
      const [dx,dz]=a.from?[a.to[0]-a.from[0],a.to[2]-a.from[2]]:[a.length*Math.cos(a.yaw),-a.length*Math.sin(a.yaw)];
      const wide=(a.from?a.radius:a.depth/2)/Math.hypot(dx,dz);
      return [[-.5,-1],[.5,-1],[.5,1],[-.5,1]].map(([s,t])=>[a.at[0]+s*dx-t*wide*dz,a.at[2]+s*dz+t*wide*dx]);
    };
    const beyond=(a,b)=>outline(a).some(([x,z],i,all)=>{
      const [p,q]=all[(i+1)%all.length],out=[z-q,p-x],sign=Math.sign(out[0]*(x-a.at[0])+out[1]*(z-a.at[2]));
      return [-1,1].every(s=>[-1,1].every(t=>sign*(out[0]*(b.at[0]+s*b.size[0]/2-x)+out[1]*(b.at[2]+t*b.size[2]/2-z))>=0));
    });
    for(const a of ring)for(const b of others){
      assert.ok(beyond(a,b)||a.at.some((x,i)=>Math.abs(x-b.at[i])>=a.size[i]/2+b.size[i]/2),a.id+" overlaps "+b.id+" in a "+feet+"-foot ring");
    }
    }
  }
});
