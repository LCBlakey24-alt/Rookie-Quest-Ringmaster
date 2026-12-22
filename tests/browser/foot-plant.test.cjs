const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm");
const window={};
vm.runInNewContext(fs.readFileSync("ui/js/ringside-match.js","utf8"),{window});
const M=window.RingsideMatch;

test("horizontal step waits until boot lift, then the boot returns to the mat",async()=>{
  const {transitionSteps}=await import("../../ui/js/ringside-footwork.mjs");
  const {stance}=await import("../../ui/js/ringside-pose.mjs");
  const from=stance(),to=stance();
  to.x+=.6;
  const at=(w)=>{
    const p=stance(),q=stance();q.x+=.6;
    transitionSteps(p,q,w,{x:1,y:1});
    return p.feet.map(f=>[f.z+.6*w,f.y+p.y]);
  };
  for(const i of [0,1]){
    const w=.5*i,early=at(w+.05)[i],middle=at(w+.25)[i],late=at(w+.45)[i];
    const start=at(w)[i],end=at(w+.5)[i];
    assert.ok(Math.abs(start[0]-early[0])<1e-8,"boot still over source before transfer");
    assert.ok(early[1]>start[1]+.03,"boot rises before transfer");
    assert.ok(Math.abs(middle[0]-start[0])>.2,"boot transfers");
    assert.ok(Math.abs(late[0]-end[0])<1e-8,"boot over landing before returning");
    assert.ok(late[1]>end[1]+.03,"boot above landing");
    assert.ok(Math.abs(end[1]-start[1])<1e-8);
  }
  assert.deepEqual(at(.31),at(.31),"no elapsed-frame state");
});

test("planted slide stays below measured thresholds over three style pairings",async()=>{
  const {Matrix4,Vector3}=await import("../../ui/vendor/three/three.module.min.js");
  const {activePoses}=await import("../../ui/js/ringside-contact.mjs");
  const {poseRig}=await import("../../ui/js/ringside-pose.mjs");
  const rigs=["female","male"].map((name,i)=>({
    joints:JSON.parse(fs.readFileSync("assets/ringside/"+name+".json")).map(p=>new Vector3(...p)),
    scale:new Vector3(i?1.14:.92,i?1:.93,1),
  }));
  for(const styles of [["Striker","Technician"],["Powerhouse","High flyer"],["Brawler","Powerhouse"]]){
    const m={teams:styles.map((style,i)=>[{uid:String(i),look:{style},fatigue:20}]),winner:0,finish:"Clean Pinfall",minutes:5,move:"kick"};
    const run=M.program(m,true), tracks=[M.timeline(m,0),M.timeline(m,1)];
    const beats=[...new Set(run.chapters.map(c=>run.at(c.at).beat).filter(b=>b?.key))];
    const read=t=>activePoses(m,tracks,rigs,run.at(t),M).map((p,i)=>{
      const {joints,scale}=rigs[i],sign=i?-1:1,mat=joints.map(()=>new Matrix4());
      poseRig(mat,joints,p);
      return [10,16].map(j=>joints[j].clone().applyMatrix4(mat[j]).multiply(scale)
        .applyAxisAngle(new Vector3(0,1,0),p.yaw+sign*Math.PI/2)
        .add(new Vector3(p.x*sign,p.y*scale.y,p.z*sign)));
    });
    let slide=0,boots=0,worst=0;
    for(let j=1;j<beats.length;j++){
      const a=beats[j-1],b=beats[j];
      if(Math.abs(a.start+a.length-b.start)>1e-6)continue;
      const frames=[];
      for(let t=b.start-.12*a.length;t<=b.start+.12*b.length;t+=1/60)frames.push(read(t));
      for(let side=0;side<2;side++)for(let boot=0;boot<2;boot++){
        const low=Math.min(...frames.map(f=>f[side][boot].y));
        let drag=0;
        for(let k=1;k<frames.length;k++){
          const p=frames[k-1][side][boot],q=frames[k][side][boot];
          if(p.y<low+.012&&q.y<low+.012)drag+=Math.hypot(q.x-p.x,q.z-p.z);
        }
        worst=Math.max(worst,drag);slide+=drag;boots++;
      }
    }
    assert.equal(boots,120);
    const mean=slide/boots;
    console.log(styles.join("/"),"mean low-ankle slide",mean.toFixed(4),"worst",worst.toFixed(4));
    // Baseline means: 0.06876, 0.06671, 0.07096 m. New means: 0.04932,
    // 0.04782, 0.05083. Existing stricter continuity/contact tests still run.
    assert.ok(mean<.056,"low-ankle movement exceeds improved threshold");
    assert.ok(worst<.365,"one handover slides too far");
  }
});
