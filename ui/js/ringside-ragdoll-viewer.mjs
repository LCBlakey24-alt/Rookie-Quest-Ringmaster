// Same fictional rig assets as the match viewer; this lab owns no career.
import * as T from "../vendor/three/three.module.min.js";
import { wrestler } from "./ringside-model.mjs";
import { canvasWidth } from "./ringside-canvas.mjs";
import { makePreview, meshFor } from "./ringside-ragdoll-preview.mjs";

const $=(id)=>document.getElementById(id);
const looks=[
  {frame:"male",build:"Heavy",hair:"Shaved",skin:"#d39a75",gear:"#26324a"},
  {frame:"female",build:"Lean",hair:"Crop",skin:"#8d5a3b",gear:"#1f8fb3"},
];
const controls=[...document.querySelectorAll(".controls button"),$("scrub")];
controls.forEach(b=>b.disabled=true);
try {
  const view=$("view");
  const renderer=new T.WebGLRenderer({canvas:view,antialias:true,preserveDrawingBuffer:true});
  renderer.setPixelRatio(1);renderer.setSize(view.width,view.height,false);renderer.setScissorTest(true);
  const half=view.width/2;

  function studio(){
    const scene=new T.Scene();
    scene.background=new T.Color(0x0b1324);
    scene.add(new T.HemisphereLight(0xfffaff,0x5b6f94,1.45));
    const light=new T.DirectionalLight(0xfff5e8,2.1);light.position.set(-1.5,5,3);scene.add(light);
    const box=(size,color,at)=>{const mat=new T.Mesh(new T.BoxGeometry(...size),new T.MeshLambertMaterial({color}));mat.position.set(...at);scene.add(mat);};
    box([canvasWidth,.06,canvasWidth],0xd9dde3,[0,-.03,0]);
    box([canvasWidth+.04,.9,canvasWidth+.04],0x11151c,[0,-.51,0]);
    box([30,.02,30],0x0e1829,[0,-.97,0]);
    for (const x of [-canvasWidth/2,canvasWidth/2]){
      box([.1,1.52,.1],0x425371,[x,.7,-canvasWidth/2]);
      box([.1,1.52,.1],0x425371,[x,.7,canvasWidth/2]);
    }
    for (const y of [.434,.858,1.307]) box([canvasWidth,.044,.044],0x9b7a20,[0,y,-canvasWidth/2]);
    return scene;
  }
  const panes=await Promise.all([false,true].map(async physical=>{
    const scene=studio(),cast=await Promise.all(looks.map((look,i)=>wrestler({uid:"VW"+(i+9)+"10",look})));
    cast.forEach(actor=>scene.add(actor.body));
    return {physical,scene,cast};
  }));
  const rigs=panes[0].cast.map(a=>a.rig);
  const meshes=await Promise.all(looks.map(l=>meshFor(l.frame)));
  const {span,compare}=makePreview(window.RingsideMatch,rigs,meshes);
  const camera=new T.PerspectiveCamera(29,half/view.height,.1,60);
  const impact=compare(span.cue).authored;
  const x=(impact[0].x-impact[1].x)/2,z=(impact[0].z-impact[1].z)/2;
  camera.position.set(x+.9,1.55,z+7.1);camera.lookAt(x,.73,z);
  const share=t=>(t-span.from)/(span.to-span.from);
  function mark(t,text){
    const node=document.createElement("div");node.className="mark";node.style.left=100*share(t)+"%";node.textContent=text;$("marks").append(node);
  }
  mark(span.cue,"contact");mark(span.releaseEnd,"authored recovery");
  let now=span.from,playing=false,last=0,speed=1,raf=0;
  function render(t){
    const result=compare(t);
    panes.forEach(({physical,scene,cast},i)=>{
      const poses=physical?result.physical:result.authored;
      cast.forEach((actor,side)=>{actor.update(poses[side],side,result.t,true);actor.light(1,0,null);});
      renderer.setViewport(i*half,0,half,view.height);renderer.setScissor(i*half,0,half,view.height);renderer.render(scene,camera);
    });
    now=result.t;
    $("scrub").value=String(Math.round(share(now)*1000));
    $("clock").textContent=(now-span.cue).toFixed(2)+" s relative to contact";
    $("weight").textContent="Physics ownership "+Math.round(result.weight*100)+"%";
    $("support").textContent="Mat support "+(result.lift*1000).toFixed(1)+" mm";
    return {time:now,weight:result.weight,raw:result.raw,corrected:result.corrected,lift:result.lift};
  }
  function setSpeed(value){
    speed=value;
    $("normal").setAttribute("aria-pressed",String(value===1));$("quarter").setAttribute("aria-pressed",String(value===.25));
    $("speedText").textContent=value===1?"1× speed":"¼× speed";
  }
  function toggle(on){
    if(raf)cancelAnimationFrame(raf);
    playing=on;last=performance.now();
    $("play").textContent=playing?"Pause":"Play";
    if(playing){if(now>=span.to)render(span.from);raf=requestAnimationFrame(tick);}
  }
  function tick(t){
    if(!playing)return;
    const next=now+Math.max(0,t-last)*speed/1000;last=t;
    render(next);
    if(now>=span.to)toggle(false);
    else raf=requestAnimationFrame(tick);
  }
  function seek(t){toggle(false);return render(t);}
  $("play").onclick=()=>toggle(!playing);
  $("normal").onclick=()=>setSpeed(1);
  $("quarter").onclick=()=>setSpeed(.25);
  $("scrub").oninput=()=>seek(span.from+Number($("scrub").value)/1000*(span.to-span.from));
  $("contact").onclick=()=>seek(span.cue);
  $("backFrame").onclick=()=>seek(now-1/60);
  $("nextFrame").onclick=()=>seek(now+1/60);
  const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  setSpeed(reduced?.25:1);
  render(now);
  controls.forEach(b=>b.disabled=false);
  $("status").textContent=reduced?"Reduced motion: paused. Scrub or step frames, or explicitly play at quarter speed.":"Ready, paused. Scrub or use Play.";
  // Capture/test hooks only, exposing no live match state.
  window.ragdollViewer=Object.freeze({span,render:seek,state:()=>({now,speed,playing,reduced})});
} catch(error){
  $("status").textContent="3D preview is unavailable. This lab needs an active WebGL context and its model assets.";
  console.warn(error);
}
