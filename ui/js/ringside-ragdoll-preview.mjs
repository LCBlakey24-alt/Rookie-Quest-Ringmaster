// Viewer-only comparison of one scripted landing with the full-body solver.
// Never imported by match playback, booking, or settlement. After an unheld contact the
// receiver blends into the simulated motion, then back into the same poses.
import { Matrix4, Vector3 } from "../vendor/three/three.module.min.js";
import { activePoses } from "./ringside-contact.mjs";
import { falling, ragdoll, fallPlan } from "./ringside-fall.mjs";
import { poseRig } from "./ringside-pose.mjs";
import { soleDepth, soleOutline } from "./ringside-boots.mjs";

const clamp = (x) => Math.max(0, Math.min(1, x));
const ease = (x) => { const t = clamp(x); return t*t*(3-2*t); };

// The binary body's bind coordinates and weights, sampled against the
// actual pose rig rather than only its joint pivots. Gear and hair are
// not covered; the separate boot sole contour is included.
export function decodeGroundMesh(buffer) {
  const view = new DataView(buffer);
  const count = view.getUint32(0, true);
  if (!count || 4 + count*24 > buffer.byteLength) throw Error("Invalid body mesh");
  const points = new Float32Array(count*3), indices = new Uint8Array(count*4), weights = new Float32Array(count*4);
  for (let j=0;j<count;j++) {
    const at=4+j*24;
    for (let k=0;k<3;k++) points[j*3+k]=view.getInt16(at+2*k,true)/12000;
    for (let k=0;k<4;k++) {
      indices[j*4+k]=view.getUint8(at+16+k);
      weights[j*4+k]=view.getUint8(at+20+k)/255;
    }
  }
  return {count,points,indices,weights};
}

export const meshFor = async (name) => {
  const response=await fetch(new URL("../../assets/ringside/"+name+".bin",import.meta.url));
  if (!response.ok) throw Error("Unable to read the scripted rig's body mesh");
  return decodeGroundMesh(await response.arrayBuffer());
};
const matrices = new WeakMap();
export function groundY(p,rig,mesh) {
  let palette=matrices.get(rig.joints);
  if (!palette) matrices.set(rig.joints,palette=rig.joints.map(()=>new Matrix4()));
  poseRig(palette,rig.joints,p);
  let min=Infinity;
  const {points,indices,weights,count}=mesh;
  for(let j=0;j<count;j++){
    const [x,y,z]=[points[j*3],points[j*3+1],points[j*3+2]];
    let q=0;
    for(let k=0;k<4;k++){
      const w=weights[j*4+k];
      if(!w) continue;
      const m=palette[indices[j*4+k]].elements;
      q+=w*(m[1]*x+m[5]*y+m[9]*z+m[13]);
    }
    min=Math.min(min,q);
  }
  const v=new Vector3();
  for(let i=0;i<2;i++){
    const j=i?16:10;
    for(const [x,z] of soleOutline){
      v.set(i?-x:x,-soleDepth,z).add(rig.joints[j]).applyMatrix4(palette[j]);
      min=Math.min(min,v.y);
    }
  }
  return (p.y+min)*rig.scale.y;
}

// A fixed fictional, unheld dropkick fixture: no catch, no pin, no paired
// control. Selecting a beat does not change the match or sound programme.
export function makePreview(M, rigs, meshes) {
  const m = {
    teams: [{style:"Powerhouse"},{style:"High flyer"}].map((look,i)=>[{uid:String(i),look,fatigue:20}]),
    winner:0,finish:"Pin",minutes:5,move:"power",
  };
  const program=M.program(m,true);
  const tracks=[M.timeline(m,0),M.timeline(m,1)];
  const beat=program.chapters.map(c=>program.at(c.at).beat).find(b=>b?.key==="dropkick"&&!b.attempt);
  if(!beat) throw Error("No detached landing fixture");
  const receiver=1-beat.offense;
  const cue=beat.start+beat.landing*beat.length;
  if(!program.sounds.some(s=>s.sound==="slam"&&Math.abs(s.at-cue)<1e-6)) throw Error("Fixture landing sound is missing");
  const span={from:cue-0.45,to:cue+1.45,cue,releaseEnd:cue+fallPlan.tail.dropkick,receiver};
  // Match playback now uses the same solver. Compare against the script.
  const sample=(f)=>activePoses(m,tracks,rigs,{...f,scriptedLandings:true},M);

  function compare(time, mode="guarded") {
    const t=Math.max(span.from,Math.min(span.to,time)), frame=program.at(t);
    const authored=sample(frame);
    const physical=sample(frame);
    const baseline=groundY(authored[receiver],rigs[receiver],meshes[receiver]);
    let raw=baseline, corrected=baseline, weight=0, lift=0;
    const dt=t-cue, fall=falling(frame);
    // Only one actor and only AFTER the booked contact, and never during
    // a hold or cover. The parked solver's pre-contact history is sampled
    // internally but never takes ownership until the visible cue.
    if(frame.beat===beat && fall && dt>0 && (fall.receiver===receiver)){
      weight=ragdoll(physical,rigs,{...fall,sides:[receiver]},m,frame,sample,{
        weightScale:mode==="raw"?1:ease(dt/0.18),
      })[receiver];
      raw=groundY(physical[receiver],rigs[receiver],meshes[receiver]);
      if(mode!=="raw" && weight>0){
        // The fit can sink the skinned mesh even though the physics pivots
        // are above the surface. Apply only the required vertical support,
        // never dragging the free body below the authored baseline.
        corrected=raw;
        // A lifted trunk leaves planted limbs behind, so this takes a few goes.
        for(let pass=0;pass<8;pass++) {
          const push=Math.max(0,Math.min(0,baseline)-corrected);
          if(push<1e-5) break;
          lift+=push;
          physical[receiver].y+=push/rigs[receiver].scale.y;
          corrected=groundY(physical[receiver],rigs[receiver],meshes[receiver]);
        }
      } else corrected=raw;
    }
    return {t,authored,physical,baseline,raw,corrected,weight,lift,frame};
  }
  return {span,compare};
}
