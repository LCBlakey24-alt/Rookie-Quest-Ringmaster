import * as T from "../vendor/three/three.module.min.js";
import { apronInks, apronPlan, hasArt, panel, printPanel, printSponsor } from "./ring-art.mjs";
import { onMat, outline, reach, ringShape, spotsOn } from "./ring-spots.mjs";
import { emblem } from "./sponsor-emblems.mjs";
import { printLoop, printMat, printPadSponsor, printPostSponsor } from "./sponsor-prints.mjs";
import { farOut, spotPicker } from "./spot-picker.mjs";
import { graphics } from "./show-graphics.mjs";
import { TIERS, OPTIONS, PRESETS, available, choose, presetOptions, layout, containMedia } from "./arena-kit.mjs";

const $ = (id) => document.getElementById(id);
let tier = "hall", preset = "local", selected = presetOptions(tier,preset), ringSides = 4, sponsor = null, owners = {}, plan, angle = "arena", viewer;
const money = new Intl.NumberFormat("en-US",{style:"currency", currency:"USD", maximumFractionDigits:0});
const venue=$("venue"), styles=$("preset");
for(const [id,item] of Object.entries(TIERS)) venue.add(new Option(item.name,id));
for(const [id,item] of Object.entries(PRESETS)) styles.add(new Option(item.name,id));
styles.add(new Option("Custom selection","custom"));
venue.value=tier; styles.value=preset;
// The list of invented brands only. No career is read here.
const brands=window.RingmasterSponsors;
for(const item of brands.SPONSORS)if(hasArt(item))$("apron-art").add(new Option(item.name,item.id));

// Who has every place on the ring, as { spot: brand ID }. A place the ring in use
// doesn't have keeps its brand for when the shape changes back.
const kinds=[...onMat,"apron","pad","post"], cloth="#cbd0d5";
const shapeNow=(apothem=768)=>ringShape(ringSides,apothem);
const here=()=>Object.fromEntries(spotsOn(shapeNow(),kinds).filter(({id})=>owners[id]).map(({id})=>[id,owners[id]]));
const brandsOn=()=>Object.fromEntries(Object.entries(here()).map(([id,brand])=>[id,brands.byId(brand)]));
// The apron artwork fills every other side, starting with the second, which the Ring view faces.
function spreadApron(){
  for(const id of Object.keys(owners))if(id.startsWith("apron-"))delete owners[id];
  apronPlan(ringSides,sponsor,1).forEach((kind,i)=>{if(kind==="sponsor")owners["apron-"+(i+1)]=sponsor.id});
}

// What each side and post is made of when the ring has screens for it, as { spot: "cloth", "scroll" or "still" }.
let made={};
const screened={apron:"led-apron",post:"led-posts"};
const lit=(kind)=>selected.includes(screened[kind]);
function faceOf(id,brand){
  if(!lit(id.split("-")[0])||made[id]==="cloth")return "cloth";
  return made[id]==="still"?"still":brand?"scroll":"programme";
}
function screenChoices(){
  const spots=spotsOn(shapeNow(),["apron","post"]).filter(({kind})=>lit(kind)),on=here();
  $("ring-screens").hidden=!spots.length;
  $("ring-screen-list").replaceChildren(...spots.map(({id,name,kind})=>{
    const label=document.createElement("label"),pick=document.createElement("select");pick.dataset.screen=id;
    const own=on[id]?"Scrolls":"Follows the show";
    pick.append(new Option(own,"scroll"),new Option("Stays still","still"),new Option(kind==="apron"?"Printed cloth":"Printed cover","cloth"));
    pick.value=made[id]??"scroll";
    pick.onchange=()=>{made[id]=pick.value;update(false)};
    label.append(name+(on[id]?" · "+brands.byId(on[id]).name:""),pick);return label;
  }));
}
const facesHere=()=>Object.fromEntries(spotsOn(shapeNow(),["apron","post"]).map(({id})=>[id,faceOf(id,here()[id])]));

// Everybody on the ring in words: " · Redline Auto Parts on 3 apron panels".
function told(){
  const tally=new Map();
  for(const [id,brand] of Object.entries(here())){const kind=id.split("-")[0],of=tally.get(brand)??tally.set(brand,{}).get(brand);of[kind]=(of[kind]??0)+1}
  const words={corner:"corner",side:"side of the mat",apron:"apron panel",pad:"corner's pads",post:"ring post"};
  const count=(kind,n)=>kind==="middle"?"the middle":n+" "+(n===1?words[kind]:kind==="side"?"sides of the mat":kind==="pad"?"corners' pads":words[kind]+"s");
  return [...tally].map(([brand,of])=>" · "+brands.byId(brand).name+" on "+Object.entries(of).map(([kind,n])=>count(kind,n)).join(", ")).join("");
}

// The ring from above, with everybody on it.
function drawPlan(){
  const canvas=$("ring-plan"),c=canvas.getContext("2d"),w=canvas.width,shape=shapeNow(),scale=w/across(shape),on=brandsOn();
  const path=(inset)=>{c.beginPath();for(const [x,y] of outline(shape,inset))c.lineTo(x,y);c.closePath()};
  c.clearRect(0,0,w,w);c.save();c.translate(w/2,w/2);c.scale(scale,scale);
  path(-250);c.fillStyle="#101720";c.fill();
  path(0);c.fillStyle=cloth;c.fill();
  printMat(c,shape,on,cloth);
  for(const [i,rope] of [30,58,86].entries()){path(-rope);c.strokeStyle=["#c4b778","#e8e2cf","#c4b778"][i];c.lineWidth=11;c.stroke()}
  const far=farOut(shape),long=shape.side*.86;
  for(const {id,kind,heading} of spotsOn(shape,["apron","pad","post"])){
    const brand=on[id],inks=brand&&apronInks(brand.colour),[x,y]=reach(heading,far[kind]);
    c.save();c.translate(x,y);
    if(kind==="apron"){
      c.rotate(heading);c.fillStyle=inks?.field??"#1b2740";c.fillRect(-long/2,-56,long,112);c.fillStyle="#c19d48";c.fillRect(-long/2,44,long,12);
      if(brand){c.rotate(-heading);emblem(c,brand.id,0,0,92,inks.ink,inks.field)}
    }else{c.fillStyle=inks?.field??(kind==="post"?"#758599":"#ceb35a");c.beginPath();c.arc(0,0,58,0,7);c.fill();if(brand)emblem(c,brand.id,0,0,84,inks.ink,inks.field)}
    c.restore();
  }
  c.restore();
}
const across=(shape)=>2.72*shape.out;
const picker=spotPicker($("ring-spots"),$("ring-plan").parentElement,{
  state:()=>({shape:shapeNow(),kinds,brands:brands.SPONSORS.filter(hasArt).map(({id,name})=>({id,name})),owners:here(),across:across(shapeNow())}),
  change(next){
    for(const {id} of spotsOn(shapeNow(),kinds)){if(next[id])owners[id]=next[id];else delete owners[id]}
    update(false);
  },
});
$("clear-spots").onclick=()=>{owners={};made={};sponsor=null;$("apron-art").value="";update(false);picker.draw();picker.say("The ring is clear.")};

function controls(){
  $("parts").replaceChildren();
  for(const item of OPTIONS){
    const open=available(tier,item);
    const label=document.createElement("label"); label.className="arena-part"+(open?"":" is-locked");
    const check=document.createElement("input");check.type="checkbox";check.value=item.id;check.checked=selected.includes(item.id);check.disabled=!open;
    const text=document.createElement("span"); const title=document.createElement("b");title.textContent=item.name;
    const note=document.createElement("small"); note.textContent=open?item.description:"Locked: requires "+Object.values(TIERS).find(t=>t.rank===item.minimum).name+" or higher.";
    text.append(title,note); const price=document.createElement("em");price.textContent=open?money.format(item.cost):"LOCKED";
    label.append(check,text,price); $("parts").append(label);
    check.onchange=()=>{selected=check.checked?choose(selected,item.id):selected.filter(id=>id!==item.id);preset="custom";styles.value=preset;for(const box of $("parts").querySelectorAll("input"))box.checked=selected.includes(box.value);update(false)};
  }
}
function update(refresh=true){
  plan=layout(tier,selected,ringSides);
  if(refresh)controls();
  $("cost").textContent=money.format(plan.cost);
  $("preview-summary").textContent=plan.room.name+" · "+plan.ringFeet+"-foot, "+plan.ringSides+"-sided ring · "+plan.pieces.length+" modular placements · "+selected.length+" equipment sets"+told()+". Fictional preview, not a live arena.";
  drawPlan();screenChoices();
  if(viewer)viewer.rebuild(plan,preset==="underground"||selected.includes("fence"),angle);
}
venue.onchange=()=>{
  tier=venue.value;const previous=selected;
  selected=previous.filter(id=>OPTIONS.some(o=>o.id===id&&available(tier,o)));
  if(preset!=="custom") selected=presetOptions(tier,preset);
  $("notice").textContent=previous.filter(id=>!available(tier,OPTIONS.find(o=>o.id===id))).length?"Equipment that doesn't fit the smaller venue was removed from the draft.":"";
  update();
};
$("ring-shape").onchange=()=>{ringSides=Number($("ring-shape").value);if(sponsor)spreadApron();update(false);picker.draw()};
$("apron-art").onchange=()=>{sponsor=brands.byId($("apron-art").value);spreadApron();update(false);picker.draw()};
styles.onchange=()=>{preset=styles.value;if(preset!=="custom")selected=presetOptions(tier,preset);$("notice").textContent="";update()};
document.querySelectorAll("[data-angle]").forEach(b=>b.onclick=()=>{angle=b.dataset.angle;cameraButtons();viewer?.look(angle)});
function cameraButtons(){document.querySelectorAll("[data-angle]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.angle===angle)))}
$("export").onclick=()=>{
  const file=new Blob([JSON.stringify({prototype:"ringmaster-arena-kit",apronSponsor:sponsor?.id??"",sponsors:here(),ringFaces:facesHere(),...plan},null,2)],{type:"application/json"});
  const url=URL.createObjectURL(file),a=document.createElement("a");
  a.href=url;a.download="ringmaster-"+tier+"-arena-draft.json";a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);$("notice").textContent="Layout draft downloaded. Your career hasn't changed.";
};

function makeViewer(canvas){
  // One static render per explicit change or resize; no animation loop.
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));
  renderer.setClearColor(0x0b1324); renderer.outputColorSpace=T.SRGBColorSpace;
  const scene=new T.Scene(); scene.add(new T.HemisphereLight(0xcbe0ff,0x44332d,2.1));
  const key=new T.DirectionalLight(0xffe8bc,2.4);key.position.set(6,12,9);scene.add(key);
  const fill=new T.DirectionalLight(0x6b9fff,1.4);fill.position.set(-6,7,-8);scene.add(fill);
  const camera=new T.PerspectiveCamera(40,1,0.1,150);
  const boxGeo=new T.BoxGeometry(1,1,1), planeGeo=new T.PlaneGeometry(1,1), cylinderGeo=new T.CylinderGeometry(1,1,1,10);
  const materials=new Map();let group,room,activeAngle="arena",screenTextures=[],ringGeometries=[],prints=new Map();
  const mat=(c,emit=false)=>{const k=c+":"+emit;if(!materials.has(k))materials.set(k,emit?new T.MeshBasicMaterial({color:c}):new T.MeshStandardMaterial({color:c,roughness:.72,metalness:c===0x758599?.62:.1}));return materials.get(k)};
  function box(at,size,color,emit=false,parent=group){
    const item=new T.Mesh(boxGeo,mat(color,emit));item.position.set(...at);item.scale.set(...size);parent.add(item);return item;
  }
  function beam(a,b,r,c,parent=group){
    const va=new T.Vector3(...a),vb=new T.Vector3(...b),diff=vb.clone().sub(va);
    const o=new T.Mesh(cylinderGeo,mat(c));o.scale.set(r,diff.length(),r);o.position.copy(va.addScaledVector(diff,.5));
    o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),diff.normalize());parent.add(o);
  }
  // One truss recipe. Every post, lintel and rig rail uses the same rails/diagonals.
  function truss(p){
    const [x,y,z]=p.at; const axis=p.axis, L=p.size[axis==="x"?0:axis==="y"?1:2], S=.13;
    const to=(u,v,w)=>axis==="y"?[x+v,y+u,z+w]:axis==="x"?[x+u,y+v,z+w]:[x+v,y+w,z+u];
    for(const v of [-S,S])for(const w of [-S,S])beam(to(-L/2,v,w),to(L/2,v,w),.023,0x758599);
    const n=Math.max(1,Math.ceil(L/.7));
    for(const w of [-S,S])for(let i=0;i<n;i++){
      const a=-L/2+i*L/n,b=-L/2+(i+1)*L/n;
      beam(to(a,i%2?S:-S,w),to(b,i%2?-S:S,w),.018,0x758599);
      beam(to(a,-S,w),to(a,S,w),.015,0x657286);
    }
    for(const u of [-L/2,L/2])for(const v of [-S,S])beam(to(u,v,-S),to(u,v,S),.018,0x657286);
  }
  function screen(p){
    const [x,y,z]=p.at,[w,h,d]=p.size;
    box(p.at,p.size,0x202733);
    // Display art is letterboxed to the declared slot. A portrait screen never
    // shares the main video source or stretches its artwork.
    const c=document.createElement("canvas");c.width=Math.round(512*Math.min(1,w/h));c.height=Math.round(512*Math.min(1,h/w));
    const ctx=c.getContext("2d");ctx.fillStyle="#090d1a";ctx.fillRect(0,0,c.width,c.height);
    const rect=containMedia(w,h,p.aspect),rx=rect.x*c.width,ry=rect.y*c.height,rw=rect.w*c.width,rh=rect.h*c.height;
    ctx.fillStyle=p.slot==="MAIN"?"#242c43":"#512745";ctx.fillRect(rx,ry,rw,rh);
    ctx.strokeStyle="#d4af37";ctx.lineWidth=6;ctx.strokeRect(rx+6,ry+6,rw-12,rh-12);
    ctx.fillStyle="#f2d779";ctx.textAlign="center";ctx.textBaseline="middle";ctx.font=p.slot==="MAIN"?"bold 48px Arial":"bold 32px Arial";
    ctx.fillText(p.slot==="MAIN"?"MAIN VIDEO":"BANNER",c.width/2,c.height/2,rw-18);
    const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;screenTextures.push(t);
    const m=new T.MeshBasicMaterial({map:t});screenTextures.push(m);
    const plane=new T.Mesh(boxGeo,m);plane.position.set(x,y,z+d/2+.007);plane.scale.set(w*.95,h*.95,.014);group.add(plane);
    // Brackets visibly tie side panels to stage posts; main screen hangs below lintel.
    if(p.slot!=="MAIN"){const sign=Math.sign(x);for(const dy of [-h*.32,h*.32])box([x+sign*.4,y+dy,z-.14],[.8,.09,.12],0x758599)}
  }
  // What an electronic part plays: the show's graphics, held on one picture.
  function reel(width,height,card="title",brand=sponsor){
    const key=card+width+"x"+height+(brand?.id??"");
    if(!prints.has(key)){
      const c=document.createElement("canvas");c.width=width;c.height=height;
      const art=graphics({name:"Your Promotion",colour:"#d4af37",ringSponsor:brand},null,{motion:false});
      art.paint(c.getContext("2d"),width,height,{card,s:0});
      const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;t.wrapS=T.RepeatWrapping;
      const m=new T.MeshBasicMaterial({map:t});screenTextures.push(t,m);prints.set(key,m);
    }
    return prints.get(key);
  }
  // A sponsor's own screen: its name as it runs along, caught at one moment, or its artwork standing still.
  function ownScreen(brand,face,kind,aspect){
    const key="own/"+kind+face+brand.id+aspect.toFixed(2);
    if(!prints.has(key)){
      const c=document.createElement("canvas"),high=kind==="post"?160:192;
      if(face==="scroll")printLoop(c,high,brand);
      else if(kind==="post"){c.width=high*10;c.height=high;printPostSponsor(c.getContext("2d"),c.width,high,brand)}
      else{c.height=panel.height;c.width=Math.round(panel.height*aspect);const ctx=c.getContext("2d"),fit=Math.min(1,c.width/panel.width);ctx.scale(fit,1);printSponsor(ctx,c.width/fit,panel.height,brand,false)}
      const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;t.wrapS=T.RepeatWrapping;
      if(face==="scroll")t.repeat.x=aspect*c.height/c.width;
      const m=new T.MeshBasicMaterial({map:t});screenTextures.push(t,m);prints.set(key,m);
    }
    return prints.get(key);
  }
  // A brand's cover, up the whole of a post.
  function postPrint(brand){
    const key="post/"+brand.id;
    if(!prints.has(key)){
      const c=document.createElement("canvas");c.width=1600;c.height=160;printPostSponsor(c.getContext("2d"),1600,160,brand);
      const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;t.wrapS=T.RepeatWrapping;
      const m=new T.MeshStandardMaterial({map:t,roughness:.7});screenTextures.push(t,m);prints.set(key,m);
    }
    return prints.get(key);
  }
  // One printed panel in the proportions of this ring's sides. The print keeps
  // its shape; the cloth beyond it repeats the print's outermost column.
  function apronPrint(brand,aspect){
    const kind="apron/"+(brand?.id??"");
    if(!prints.has(kind)){
      const art=document.createElement("canvas");art.width=panel.width;art.height=panel.height;
      printPanel(art,brand?{sponsor:brand}:{name:"YOUR PROMOTION",accent:"#d4af37"});
      const c=document.createElement("canvas");c.height=panel.height;c.width=Math.round(panel.height*aspect);
      const ctx=c.getContext("2d"),fit=containMedia(c.width,c.height,panel.width/panel.height);
      const x=fit.x*c.width,y=fit.y*c.height,w=fit.w*c.width,h=fit.h*c.height;
      ctx.fillStyle="#0b1324";ctx.fillRect(0,0,c.width,c.height);
      ctx.drawImage(art,0,0,1,panel.height,0,y,x+1,h);ctx.drawImage(art,panel.width-1,0,1,panel.height,x+w-1,y,x+1,h);
      ctx.drawImage(art,x,y,w,h);
      const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
      const m=new T.MeshStandardMaterial({map:t,roughness:.8});screenTextures.push(t,m);prints.set(kind,m);
    }
    return prints.get(kind);
  }
  // The names on the mat, laid over it on a sheet of its own shape.
  function matPrint(p){
    const on=brandsOn();if(!Object.keys(on).some((id)=>onMat.includes(id.split("-")[0])))return;
    const c=document.createElement("canvas");c.width=c.height=1536;
    const wide=2*Math.max(...p.vertices.map((v)=>Math.hypot(...v))),apothem=Math.abs(p.vertices[0][1]);
    const ctx=c.getContext("2d");ctx.translate(768,768);ctx.scale(2*apothem/wide,2*apothem/wide);printMat(ctx,shapeNow(),on,cloth);
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    const material=new T.MeshStandardMaterial({map,transparent:true,roughness:.72,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
    const sheet=new T.ShapeGeometry(new T.Shape(p.vertices.map(([x,z])=>new T.Vector2(x,-z)))),{position,uv}=sheet.attributes;
    for(let i=0;i<position.count;i++)uv.setXY(i,.5+position.getX(i)/wide,.5+position.getY(i)/wide);
    const mesh=new T.Mesh(sheet,material);mesh.name="Sponsors on the mat";mesh.rotation.x=-Math.PI/2;mesh.position.y=p.at[1]+p.size[1]/2+.004;
    screenTextures.push(map,material);ringGeometries.push(sheet);group.add(mesh);
  }
  // A brand's cover on the pads of one corner, with its emblem towards the middle of the ring and away from it.
  function padPrint(brand){
    const kind="pad/"+brand.id;
    if(!prints.has(kind)){
      const c=document.createElement("canvas");c.width=512;c.height=160;const ctx=c.getContext("2d");
      for(let i=0;i<2;i++){ctx.save();ctx.translate(i*256,0);printPadSponsor(ctx,256,160,brand);ctx.restore()}
      const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.wrapS=T.RepeatWrapping;map.offset.x=.25;
      const material=new T.MeshStandardMaterial({map,roughness:.6});screenTextures.push(map,material);prints.set(kind,material);
    }
    return prints.get(kind);
  }
  // Build one closed polygonal prism per deck/mat. Everything else
  // uses the same reusable box, cylinder and line-segment geometry.
  function ringPrism(p,color){
    const n=p.vertices.length, vertices=[], indices=[];
    for(const y of [-p.size[1]/2,p.size[1]/2])for(const [x,z] of p.vertices)vertices.push(x,y,z);
    for(let i=1;i<n-1;i++){indices.push(0,i,i+1);indices.push(n,n+i+1,n+i)}
    for(let i=0;i<n;i++){const j=(i+1)%n;indices.push(i,n+i,j,j,n+i,n+j)}
    const geometry=new T.BufferGeometry();
    geometry.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
    geometry.setIndex(indices);
    // Split normals at the deck's faces for a clean, faceted padded edge.
    const solid=geometry.toNonIndexed();solid.computeVertexNormals();geometry.dispose();
    const mesh=new T.Mesh(solid,mat(color));mesh.position.set(...p.at);group.add(mesh);ringGeometries.push(solid);
  }
  function ringPart(p){
    if(p.kind==="ring-prism"){ringPrism(p,p.asset==="ring-mat"?0xcbd0d5:0x171d28);if(p.asset==="ring-mat")matPrint(p);return}
    if(p.kind==="ring-apron"){
      const item=box(p.at,[p.length,p.height,p.depth],0x101720);item.rotation.y=p.yaw;
      // The print faces away from the ring, whichever way this side was wound.
      const out=Math.hypot(p.at[0],p.at[2]),u=p.at[0]/out,v=p.at[2]/out;
      const brand=brandsOn()["apron-"+(p.side+1)]??null;
      const what=faceOf("apron-"+(p.side+1),brand),aspect=p.length/p.height;
      const face=new T.Mesh(planeGeo,what==="cloth"?apronPrint(brand,aspect):brand?ownScreen(brand,what,"apron",aspect):reel(1216,192));
      face.name=p.slot;face.position.set(p.at[0]+u*(p.depth/2+.006),p.at[1],p.at[2]+v*(p.depth/2+.006));
      face.scale.set(p.length,p.height,1);face.rotation.y=Math.atan2(u,v);group.add(face);
      // A gold welt and dark inset make this visibly one fabric panel per side.
      const trim=box([p.at[0],p.at[1]+p.height/2-.045,p.at[2]],[p.length,.042,p.depth+.008],0xc19d48);trim.rotation.y=p.yaw;
      return;
    }
    if(p.kind==="ring-cylinder"){
      const color=p.asset==="ring-turnbuckle-pad"?0xceb35a:p.asset==="ring-post"?0x758599:0x343c4b;
      // Corner 1 stands after the first side, so it is the second post in the kit.
      const corner=Number(p.id.split("-")[2]),brand=p.asset==="ring-turnbuckle-pad"&&brandsOn()["pad-"+(corner||ringSides)];
      const item=new T.Mesh(cylinderGeo,brand?padPrint(brand):mat(color));if(brand)item.rotation.y=Math.atan2(p.at[0],p.at[2]);
      item.position.set(...p.at);item.scale.set(p.radius,p.size[1],p.radius);group.add(item);
      if(p.asset==="ring-post"){
        const id="post-"+(corner||ringSides),owner=brandsOn()[id],what=faceOf(id,owner);
        if(what!=="cloth")dressPost(p,owner?ownScreen(owner,what,"post",10):reel(1280,128));
        else if(owner)dressPost(p,postPrint(owner));
      }
      return;
    }
    if(p.kind==="ring-segment"){
      beam(p.from,p.to,p.radius,p.asset==="ring-rope"?0xc4b778:0x758599);
    }
  }
  // The picture runs up a post's screen or its cover, from the floor to the top.
  function dressPost(p,look){
    const out=Math.hypot(p.at[0],p.at[2]),u=p.at[0]/out,v=p.at[2]/out,turn=Math.atan2(u,v);
    const top=p.at[1]+p.size[1]/2-.04,wide=.27,at=(back)=>[p.at[0]+u*back,top/2,p.at[2]+v*back];
    const shell=box(at(.09),[wide+.02,top,.14],0x0d1118);shell.rotation.y=turn;
    const geometry=new T.PlaneGeometry(wide,top),uv=geometry.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getY(i)*top/(10*wide),1-uv.getX(i));
    ringGeometries.push(geometry);
    const face=new T.Mesh(geometry,look);face.name="POST";face.position.set(...at(.166));face.rotation.y=turn;group.add(face);
  }
  function litWall(p){
    box(p.at,p.size,0x121b2d);
    const long=Math.max(p.size[0],p.size[2]),high=p.size[1]-.16,deep=Math.min(p.size[0],p.size[2]);
    const geometry=new T.PlaneGeometry(long-.1,high),uv=geometry.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)*long/(16*high));
    ringGeometries.push(geometry);
    const face=new T.Mesh(geometry,reel(2048,128));face.name=p.slot;face.rotation.y=p.facing;
    face.position.set(p.at[0]+Math.sin(p.facing)*(deep/2+.006),p.at[1]-.02,p.at[2]+Math.cos(p.facing)*(deep/2+.006));group.add(face);
  }
  function piece(p){
    const [x,y,z]=p.at,[w,h,d]=p.size;
    if(p.kind==="led-wall")return litWall(p);
    if(p.kind.startsWith("ring-"))return ringPart(p);
    if(p.kind==="truss")return truss(p);
    if(p.kind==="bracket"){box(p.at,p.size,0x758599);return}
    if(p.kind==="backdrop"){
      box(p.at,p.size,0x121923);
      if(!p.lit){box([x,y+h/2-.1,z+.10],[w,.10,.06],0x524738);return}
      const geometry=new T.PlaneGeometry(w-.08,h-.08);ringGeometries.push(geometry);
      const face=new T.Mesh(geometry,reel(1024,Math.round(1024*(h-.08)/(w-.08)),"title"));face.name="Scenery screen";
      face.position.set(x,y,z+d/2+.006);group.add(face);return;
    }
    if(p.kind==="curtain"){box(p.at,p.size,0x0e111a);for(let i=0;i<15;i++)box([x-w/2+(i+.5)*w/15,y,z+.06],[w/25,h,.07],i%2?0x161923:0x20212a);return}
    if(p.kind==="screen")return screen(p);
    if(p.kind==="moving-head"){box([x,y-.16,z],[w,.14,d],0x313d4c);box([x,y,z],[w*.72,h*.65,d*.75],0x1c2331);box([x,y,z+d*.39],[w*.52,h*.34,.035],0xc8d9fa,true);return}
    if(p.kind==="lightbar"){box(p.at,p.size,0x293749);box([x,y+h*.5,z],[w*.68,.035,d*.9],0xefca72,true);return}
    if(p.kind==="fence"){for(const dy of [-h/2,h/2])box([x,y+dy,z],[.1,.08,d],0x758599);for(let i=0;i<=10;i++)beam([x,y-h/2,z-d/2+i*d/10],[x,y+h/2,z-d/2+i*d/10],.018,0x758599);for(let i=1;i<6;i++)beam([x,y-h/2+i*h/6,z-d/2],[x,y-h/2+i*h/6,z+d/2],.015,0x657286);return}
    box(p.at,p.size,p.kind==="ramp"?0x394658:0x283648);
    if(p.kind==="platform")box([x,y+h/2+.015,z],[w,.03,d],0x414e5f);
  }
  function render(){
    const rect=canvas.getBoundingClientRect();if(!rect.width||!rect.height)return;
    renderer.setSize(Math.round(rect.width),Math.round(rect.height),false);
    camera.aspect=rect.width/rect.height;camera.updateProjectionMatrix();renderer.render(scene,camera);
  }
  function look(a){
    activeAngle=a;const stageZ=-room.depth/2+3.1;
    if(a==="stage"){camera.fov=58;const distance=Math.min(room.stageWidth*.83+2,-5.3-stageZ);camera.position.set(room.stageWidth*.12,Math.min(5.2,room.height*.7),stageZ+distance);camera.lookAt(0,room.rank>=2?3.5:1.8,stageZ)}
    // From above the foot of the plan, the way the names on the mat stand.
    else if(a==="mat"){camera.fov=40;camera.position.set(0,11.6,6.4);camera.lookAt(0,.7,.1)}
    else if(a==="ring"){camera.fov=40;camera.position.set(11.4,7.4,2.8);camera.lookAt(0,1.25,0)}
    else{camera.fov=40;const span=Math.max(room.width,room.depth);camera.position.set(span*.55,span*.63,span*.64);camera.lookAt(0,1.4,-room.depth*.10)}
    render();
  }
  function rebuild(plan,gritty,a){
    room=plan.room;prints.clear();
    if(group)scene.remove(group);
    for(const t of screenTextures)t.dispose();screenTextures=[];
    for(const g of ringGeometries)g.dispose();ringGeometries=[];
    group=new T.Group();scene.add(group);
    box([0,-.13,0],[room.width,.24,room.depth],gritty?0x292b30:0x18253a);
    // Side bleachers are deliberately static; underground style uses floor fences.
    if(!gritty)for(const s of [-1,1])for(let i=0;i<Math.min(4,room.rank+1);i++){
      const x=s*(room.width/2-1.25-i*.7);
      box([x,.26+(3-i)*.13,2],[.62,.46+(3-i)*.26,Math.min(15,room.depth*.53)],0x26334a);
    }
    plan.pieces.forEach(piece);look(a);
  }
  new ResizeObserver(()=>room&&look(activeAngle)).observe(canvas);
  canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();canvas.hidden=true;$("fallback").hidden=false;viewer=null});
  return {rebuild,look};
}

try{viewer=makeViewer($("arena-canvas"))}catch{ $("arena-canvas").hidden=true;$("fallback").hidden=false; }
cameraButtons();update();
