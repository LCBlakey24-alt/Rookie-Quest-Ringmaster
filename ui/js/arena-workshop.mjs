import * as T from "../vendor/three/three.module.min.js";
import { apronPlan, hasArt, panel, printPanel } from "./ring-art.mjs";
import { graphics } from "./show-graphics.mjs";
import { TIERS, OPTIONS, PRESETS, available, choose, presetOptions, layout, containMedia } from "./arena-kit.mjs";

const $ = (id) => document.getElementById(id);
let tier = "hall", preset = "local", selected = presetOptions(tier,preset), ringSides = 4, sponsor = null, plan, angle = "arena", viewer;
const money = new Intl.NumberFormat("en-US",{style:"currency", currency:"USD", maximumFractionDigits:0});
const venue=$("venue"), styles=$("preset");
for(const [id,item] of Object.entries(TIERS)) venue.add(new Option(item.name,id));
for(const [id,item] of Object.entries(PRESETS)) styles.add(new Option(item.name,id));
styles.add(new Option("Custom selection","custom"));
venue.value=tier; styles.value=preset;
// The list of invented brands only. No career is read here.
const brands=window.RingmasterSponsors;
for(const item of brands.SPONSORS)if(hasArt(item))$("apron-art").add(new Option(item.name,item.id));

// The Ring view looks at the second side.
const aprons=()=>apronPlan(ringSides,sponsor,1);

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
  $("preview-summary").textContent=plan.room.name+" · "+plan.ringFeet+"-foot, "+plan.ringSides+"-sided ring · "+plan.pieces.length+" modular placements · "+selected.length+" equipment sets"+(sponsor?" · "+sponsor.name+" on "+aprons().filter(side=>side==="sponsor").length+" apron panels":"")+". Fictional preview, not a live arena.";
  if(viewer)viewer.rebuild(plan,preset==="underground"||selected.includes("fence"),angle);
}
venue.onchange=()=>{
  tier=venue.value;const previous=selected;
  selected=previous.filter(id=>OPTIONS.some(o=>o.id===id&&available(tier,o)));
  if(preset!=="custom") selected=presetOptions(tier,preset);
  $("notice").textContent=previous.filter(id=>!available(tier,OPTIONS.find(o=>o.id===id))).length?"Equipment that doesn't fit the smaller venue was removed from the draft.":"";
  update();
};
$("ring-shape").onchange=()=>{ringSides=Number($("ring-shape").value);update(false)};
$("apron-art").onchange=()=>{sponsor=brands.byId($("apron-art").value);update(false)};
styles.onchange=()=>{preset=styles.value;if(preset!=="custom")selected=presetOptions(tier,preset);$("notice").textContent="";update()};
document.querySelectorAll("[data-angle]").forEach(b=>b.onclick=()=>{angle=b.dataset.angle;cameraButtons();viewer?.look(angle)});
function cameraButtons(){document.querySelectorAll("[data-angle]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.angle===angle)))}
$("export").onclick=()=>{
  const file=new Blob([JSON.stringify({prototype:"ringmaster-arena-kit",apronSponsor:sponsor?.id??"",...plan},null,2)],{type:"application/json"});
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
  function reel(width,height,card="title"){
    const key=card+width+"x"+height;
    if(!prints.has(key)){
      const c=document.createElement("canvas");c.width=width;c.height=height;
      const art=graphics({name:"Your Promotion",colour:"#d4af37",ringSponsor:sponsor},null,{motion:false});
      art.paint(c.getContext("2d"),width,height,{card,s:0});
      const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;t.wrapS=T.RepeatWrapping;
      const m=new T.MeshBasicMaterial({map:t});screenTextures.push(t,m);prints.set(key,m);
    }
    return prints.get(key);
  }
  // One printed panel in the proportions of this ring's sides. The print keeps
  // its shape; the cloth beyond it repeats the print's outermost column.
  function apronPrint(kind,aspect){
    if(!prints.has(kind)){
      const art=document.createElement("canvas");art.width=panel.width;art.height=panel.height;
      printPanel(art,kind==="sponsor"?{sponsor}:{name:"YOUR PROMOTION",accent:"#d4af37"});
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
    if(p.kind==="ring-prism")return ringPrism(p,p.asset==="ring-mat"?0xcbd0d5:0x171d28);
    if(p.kind==="ring-apron"){
      const item=box(p.at,[p.length,p.height,p.depth],0x101720);item.rotation.y=p.yaw;
      // The print faces away from the ring, whichever way this side was wound.
      const out=Math.hypot(p.at[0],p.at[2]),u=p.at[0]/out,v=p.at[2]/out;
      const kind=aprons()[p.side];
      const face=new T.Mesh(planeGeo,p.lit?reel(1216,192,kind==="sponsor"?"sponsor":"title"):apronPrint(kind,p.length/p.height));
      face.name=p.slot;face.position.set(p.at[0]+u*(p.depth/2+.006),p.at[1],p.at[2]+v*(p.depth/2+.006));
      face.scale.set(p.length,p.height,1);face.rotation.y=Math.atan2(u,v);group.add(face);
      // A gold welt and dark inset make this visibly one fabric panel per side.
      const trim=box([p.at[0],p.at[1]+p.height/2-.045,p.at[2]],[p.length,.042,p.depth+.008],0xc19d48);trim.rotation.y=p.yaw;
      return;
    }
    if(p.kind==="ring-cylinder"){
      const color=p.asset==="ring-turnbuckle-pad"?0xceb35a:p.asset==="ring-post"?0x758599:0x343c4b;
      const item=new T.Mesh(cylinderGeo,mat(color));item.position.set(...p.at);item.scale.set(p.radius,p.size[1],p.radius);group.add(item);
      if(p.lit)litPost(p);
      return;
    }
    if(p.kind==="ring-segment"){
      beam(p.from,p.to,p.radius,p.asset==="ring-rope"?0xc4b778:0x758599);
    }
  }
  // The picture runs up a post's screen, from the floor to the top.
  function litPost(p){
    const out=Math.hypot(p.at[0],p.at[2]),u=p.at[0]/out,v=p.at[2]/out,turn=Math.atan2(u,v);
    const top=p.at[1]+p.size[1]/2-.04,wide=.27,at=(back)=>[p.at[0]+u*back,top/2,p.at[2]+v*back];
    const shell=box(at(.09),[wide+.02,top,.14],0x0d1118);shell.rotation.y=turn;
    const geometry=new T.PlaneGeometry(wide,top),uv=geometry.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getY(i)*top/(10*wide),1-uv.getX(i));
    ringGeometries.push(geometry);
    const face=new T.Mesh(geometry,reel(1280,128));face.name="POST";face.position.set(...at(.166));face.rotation.y=turn;group.add(face);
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
