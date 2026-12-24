// Reusable arena parts and snap-point recipes. This is an isolated workshop,
// not a show purchase or a change to the Ringside match programme.
export const TIERS = Object.freeze({
  school: { name: "Training school", rank: 0, width: 12, depth: 24, height: 5, stageWidth: 6 },
  hall: { name: "Community hall", rank: 1, width: 15, depth: 27, height: 6, stageWidth: 8 },
  fieldhouse: { name: "Regional fieldhouse", rank: 2, width: 20, depth: 30, height: 8, stageWidth: 10 },
  theatre: { name: "Civic theatre", rank: 2, width: 20, depth: 32, height: 8, stageWidth: 10 },
  arena: { name: "Major arena", rank: 3, width: 27, depth: 38, height: 12, stageWidth: 14 },
  stadium: { name: "Stadium", rank: 4, width: 34, depth: 44, height: 16, stageWidth: 18 },
});
export const OPTIONS = Object.freeze([
  { id: "stage-lamps", name: "Moving-head stage lights", minimum: 0, count: 2, cost: 600, description: "Two reusable fixtures mounted on the stage frame." },
  { id: "ramp-lights", name: "Ramp light bars", minimum: 1, count: 6, cost: 900, description: "Six low-profile light bars outside the entrance path." },
  { id: "main-screen", name: "Main 16:9 video wall", minimum: 2, count: 1, cost: 4200, description: "A framed screen for the main entrance video, mounted above the portal." },
  { id: "side-banners", name: "Vertical banner screens", minimum: 2, count: 2, cost: 1800, description: "Two separately addressable portrait screens, not cropped copies of the main video." },
  { id: "over-ring", name: "Over-ring lighting frame", minimum: 3, count: 4, cost: 7500, description: "A supported four-sided truss with four separate light fixtures." },
  { id: "fence", name: "Standing-area fence", minimum: 0, count: 4, cost: 700, description: "Four modular fence panels around a standing-only spectator area." },
  { id: "led-apron", name: "Electronic ring aprons", minimum: 2, count: 4, cost: 3200, description: "A screen along every side of the ring in place of the printed cloth." },
  { id: "led-posts", name: "Electronic ring posts", minimum: 2, count: 4, cost: 1800, description: "Screens on every ring post, from the floor to the top." },
  { id: "led-barricade", name: "Electronic barricade", minimum: 2, count: 3, cost: 6000, description: "One long screen round three sides of ringside." },
  { id: "led-crest", name: "Screen-built centrepiece", minimum: 2, count: 1, cost: 3000, description: "A strip of screens along the header, for whatever stands over the doorway." },
  { id: "led-scenery", name: "Screen-built scenery", minimum: 2, count: 2, cost: 9000, description: "Screens in place of the painted flats on both sides of the entrance." },
  { id: "ring-18", name: "18-foot ring", minimum: 1, count: 1, cost: 1200, ring: 18, description: "Two feet bigger each way than the usual 16-foot ring." },
  { id: "ring-20", name: "20-foot ring", minimum: 2, count: 1, cost: 2400, ring: 20, description: "The full television size, four feet bigger each way than the usual ring." },
].map(Object.freeze));
export const PRESETS = Object.freeze({
  local: { name: "Local / minimal", options: ["stage-lamps"] },
  underground: { name: "Underground / Foundry", options: ["stage-lamps", "ramp-lights", "fence"] },
  broadcast: { name: "Broadcast / Main event", options: ["stage-lamps", "ramp-lights", "main-screen", "side-banners", "over-ring"] },
});
export const available = (tier, option) => Object.hasOwn(TIERS, tier) && TIERS[tier].rank >= option.minimum;
// A show has one ring. Choosing a size takes the place of any other.
export function choose(selection, id) {
  const { ring } = OPTIONS.find(o => o.id === id);
  return [...selection.filter(other => other !== id && !(ring && OPTIONS.find(o => o.id === other)?.ring)), id];
}
// The equipment a booked show has with it. The booking/settlement layer owns the
// manifest; this gives only recognized, eligible IDs for the exact date and
// booked venue. Old saves have no manifest and keep their original venue.
export function productionModuleIds(show, tier) {
  const manifest = show?.productionModules;
  if (manifest?.version !== 1 || manifest.venueTier !== tier ||
      !Number.isSafeInteger(manifest.week) || manifest.week !== show.week ||
      !Array.isArray(manifest.items)) return [];
  const ids = new Set(manifest.items.filter(item =>
    item && (item.mode === "owned" || item.mode === "hire")
  ).map(item => item.id));
  return OPTIONS.filter(option => ids.has(option.id) && available(tier, option)).map(option => option.id);
}
export function presetOptions(tier, preset) {
  if (!Object.hasOwn(PRESETS, preset)) throw Error("Unknown arena preset.");
  return PRESETS[preset].options.filter(id => OPTIONS.some(o => o.id === id && available(tier, o)));
}
// Source dimensions/aspect remain stable even when the panel is re-sized.
// Return normalized UV-space content rectangle; letterbox instead of stretching.
export function containMedia(panelWidth, panelHeight, contentAspect) {
  if (![panelWidth, panelHeight, contentAspect].every(n => Number.isFinite(n) && n > 0)) throw Error("Invalid screen dimensions.");
  const panelAspect = panelWidth / panelHeight;
  const w = Math.min(1, contentAspect / panelAspect), h = Math.min(1, panelAspect / contentAspect);
  return { x: (1-w)/2, y: (1-h)/2, w, h };
}

export const RING_SIDES = Object.freeze([4, 5, 6, 8]);
// `apothem` is the 16-foot ring's, and `foot` what half of each extra foot adds.
export const RING_SIZE = Object.freeze({ apothem: 3.2, foot: 0.15, deckHeight: 0.64, matHeight: 0.10, postRadius: 0.075, postBaseRadius: 0.13, padRadius: 0.13, ropeRadius: 0.025 });
const ROPE_HEIGHTS = Object.freeze([1.04, 1.49, 1.94]);
const POST_OFFSET = .32, PAD_OFFSET = .06, BRACKET_LENGTH = POST_OFFSET + PAD_OFFSET;

// A regular polygon with one flat, centered side facing the entrance ramp.
// Keep the inradius the same for each shape instead of shrinking the mat.
export function ringVertices(sides, inset = 0, feet = 16) {
  const apothem = RING_SIZE.apothem + (feet - 16) * RING_SIZE.foot;
  if (!RING_SIDES.includes(sides) || !Number.isFinite(inset) || inset >= apothem)
    throw Error("Invalid ring shape.");
  const radius = (apothem - inset) / Math.cos(Math.PI / sides);
  return Array.from({length:sides},(_,i)=>{
    const angle = ((2*i-1)*Math.PI)/sides;
    return [Math.sin(angle)*radius,-Math.cos(angle)*radius];
  });
}
const distance = (a,b) => Math.hypot(...b.map((v,i)=>v-a[i]));
const lerp = (a,b,t) => a.map((v,i)=>v+(b[i]-v)*t);
const radial = (v,offset) => {
  const scale=1+offset/Math.hypot(...v);
  return v.map(n=>n*scale);
};
const xyz = ([x,z],y) => [x,y,z];
const center = (a,b) => lerp(a,b,.5);
function segmentPlacement(id,kind,from,to,radius,support,asset) {
  return {id,kind,asset,at:center(from,to),size:from.map((v,i)=>Math.abs(v-to[i])+2*radius),support,from,to,radius};
}

// Every repeatable ring part has a stable asset family and support reference.
// Segment ends are deliberately trimmed to the pad surface, not run through it.
// Dimensions are scene units for fictional game art, not construction advice.
export function ringKit(sides = 4, feet = 16) {
  const v=ringVertices(sides,0,feet), pieces=[];
  const add=(id,kind,asset,at,size,support,extra={})=>pieces.push({id,kind,asset,at,size,support,...extra});
  const bound=Math.max(...v.flat().map(Math.abs))*2;
  add("ring-deck","ring-prism","ring-deck",[0,RING_SIZE.deckHeight/2,0],[bound,RING_SIZE.deckHeight,bound],"floor",{vertices:v});
  add("ring-mat","ring-prism","ring-mat",[0,RING_SIZE.deckHeight+RING_SIZE.matHeight/2,0],[bound,RING_SIZE.matHeight,bound],"ring-deck",{vertices:ringVertices(sides,.035,feet)});
  // Apron panels lie just outside the deck faces. A small corner gap keeps
  // each separately exported panel from overlapping its neighbours.
  for(let i=0;i<sides;i++){
    const a=v[i], b=v[(i+1)%sides], t=distance(a,b), middle=center(a,b);
    const depth=.07,height=.55,length=t-.18;
    const normal=radial(middle,.036),yaw=Math.atan2(-(b[1]-a[1]),b[0]-a[0]);
    const size=[Math.abs(Math.cos(yaw))*length+Math.abs(Math.sin(yaw))*depth,height,Math.abs(Math.sin(yaw))*length+Math.abs(Math.cos(yaw))*depth];
    add("ring-apron-"+i,"ring-apron","ring-apron-panel",xyz(normal,.325),size,"ring-deck",{yaw,length,height,depth,side:i,slot:"APRON_"+(i+1)});
  }
  const posts=v.map(p=>radial(p,POST_OFFSET)), pads=v.map(p=>radial(p,-PAD_OFFSET));
  for(let i=0;i<sides;i++){
    const base="ring-post-base-"+i,post="ring-post-"+i;
    add(base,"ring-cylinder","ring-post-base",xyz(posts[i],.055),[.26,.11,.26],"floor",{radius:RING_SIZE.postBaseRadius});
    add(post,"ring-cylinder","ring-post",xyz(posts[i],1.135),[.15,2.05,.15],base,{radius:RING_SIZE.postRadius});
    ROPE_HEIGHTS.forEach((y,j)=>{
      const from=xyz(lerp(posts[i],pads[i],RING_SIZE.postRadius/BRACKET_LENGTH),y);
      const to=xyz(lerp(pads[i],posts[i],RING_SIZE.padRadius/BRACKET_LENGTH),y);
      const bracket="ring-turnbuckle-"+i+"-"+j;
      pieces.push(segmentPlacement(bracket,"ring-segment",from,to,.035,post,"ring-turnbuckle"));
      add("ring-pad-"+i+"-"+j,"ring-cylinder","ring-turnbuckle-pad",xyz(pads[i],y),[.26,.19,.26],bracket,{radius:RING_SIZE.padRadius});
    });
  }
  for(let i=0;i<sides;i++)for(let j=0;j<ROPE_HEIGHTS.length;j++){
    const next=(i+1)%sides, a=pads[i], b=pads[next], trim=RING_SIZE.padRadius/distance(a,b);
    pieces.push(segmentPlacement("ring-rope-"+i+"-"+j,"ring-segment",xyz(lerp(a,b,trim),ROPE_HEIGHTS[j]),xyz(lerp(b,a,trim),ROPE_HEIGHTS[j]),RING_SIZE.ropeRadius,["ring-pad-"+i+"-"+j,"ring-pad-"+next+"-"+j],"ring-rope"));
  }
  return pieces;
}
export function layout(tier, selection = [], ringSides = 4) {
  if (!Object.hasOwn(TIERS, tier)) throw Error("Unknown venue.");
  if (!Array.isArray(selection) || new Set(selection).size !== selection.length) throw Error("Duplicate or invalid equipment.");
  const room = TIERS[tier], selected = new Set(selection);
  let cost = 0, ringFeet = 0;
  for (const id of selected) {
    const option = OPTIONS.find(o => o.id === id);
    if (!option || !available(tier, option)) throw Error("Equipment isn't available in this venue.");
    if (option.ring && ringFeet) throw Error("A show has one ring.");
    ringFeet = option.ring ?? ringFeet;
    cost += option.cost;
  }
  const pieces = ringKit(ringSides, ringFeet || 16);
  const add = (id, kind, at, size, support, extra = {}) => pieces.push({id, kind, at, size, support, ...extra});
  const stageZ = -room.depth / 2 + 3.1, stageW = room.stageWidth;
  const beamY = Math.min(room.height - 0.6, room.rank >= 3 ? 8.0 : room.rank === 2 ? 6.3 : 3.7);
  const postX = stageW/2 - 0.4;
  add("stage-deck","platform",[0,0.2,stageZ],[stageW,0.4,3.8],"floor");
  // Two backdrop flats share one design, with a recessed dark curtain in the portal.
  const flatW=(stageW-2.8)/2;
  for(const side of [-1,1])add("backdrop-"+side,"backdrop",[side*(1.4+flatW/2),1.9,stageZ-1.55],[flatW,3.0,.18],"stage-deck");
  add("entrance-curtain","curtain",[0,1.75,stageZ-1.7],[2.55,2.7,.08],"stage-deck");
  // The entrance remains clear, even when all options are enabled.
  const rampEnd = -4.9, rampStart = stageZ+1.9;
  add("ramp","ramp",[0,0.15,(rampStart+rampEnd)/2],[2.8,0.3,rampEnd-rampStart],"floor");
  for (const side of [-1,1]) {
    const tag = side < 0 ? "left" : "right";
    add("stage-post-"+tag,"truss",[side*postX,(beamY+0.4)/2,stageZ-1.05],[0.34,beamY-0.4,0.34],"stage-deck",{axis:"y"});
  }
  add("stage-header","truss",[0,beamY,stageZ-1.05],[2*postX+0.34,0.34,0.34],["stage-post-left","stage-post-right"],{axis:"x"});
  if(selected.has("stage-lamps")) for(const side of [-1,1]){
    const tag=side<0?"left":"right";
    add("stage-lamp-"+tag,"moving-head",[side*postX,2.35,stageZ-0.78],[0.38,0.5,0.43],"stage-post-"+tag);
  }
  if(selected.has("ramp-lights")) for(const side of [-1,1]) for(let i=0;i<3;i++)
    add("ramp-bar-"+side+"-"+i,"lightbar",[side*1.63,0.12,rampStart+(i+0.5)*(rampEnd-rampStart)/3],[0.23,0.24,0.65],"floor");
  if(selected.has("main-screen")){
    const w=Math.min(stageW*0.62,8), h=w*9/16;
    add("main-video","screen",[0,beamY-0.26-h/2,stageZ-0.77],[w,h,0.2],"stage-header",{slot:"MAIN",aspect:16/9});
    for(const side of [-1,1])add("main-hanger-"+side,"bracket",[side*w*.33,beamY-.17,stageZ-.91],[.10,.18,.42],"stage-header");
  }
  if(selected.has("side-banners")) for(const side of [-1,1]){
    const tag=side<0?"left":"right";
    add("banner-"+tag,"screen",[side*(postX-0.52),2.2,stageZ-0.77],[0.85,2.0,0.18],"stage-post-"+tag,{slot:side<0?"BANNER_LEFT":"BANNER_RIGHT",aspect:9/16});
  }
  if(selected.has("led-crest"))
    add("crest-screen","led-wall",[0,beamY,stageZ-.84],[2*postX,.3,.06],"stage-header",{slot:"CREST",facing:0});
  if(selected.has("led-scenery")) for(const p of pieces) if(p.kind==="backdrop")p.lit=true;
  if(selected.has("over-ring")){
    // The visible rig has four posts and no unsupported floating parts.
    const p=4.5, top=Math.min(8.5,room.height-1);
    for(const x of [-p,p]) for(const z of [-p,p])
      add("rig-post-"+x+"-"+z,"truss",[x,top/2,z],[0.38,top,0.38],"floor",{axis:"y"});
    for(const s of [-1,1]){
      add("rig-horizontal-"+s,"truss",[0,top,s*p],[2*p,0.38,0.38],["rig-post-"+(-p)+"-"+(s*p),"rig-post-"+p+"-"+(s*p)],{axis:"x"});
      add("rig-depth-"+s,"truss",[s*p,top,0],[0.38,0.38,2*p],["rig-post-"+(s*p)+"-"+(-p),"rig-post-"+(s*p)+"-"+p],{axis:"z"});
      add("ring-lamp-horizontal-"+s,"moving-head",[0,top-0.45,s*p],[0.4,0.5,0.43],"rig-horizontal-"+s);
      add("ring-lamp-depth-"+s,"moving-head",[s*p,top-0.45,0],[0.4,0.5,0.43],"rig-depth-"+s);
    }
  }
  if(selected.has("fence")) for(const side of [-1,1]) for(let i=0;i<2;i++)
    add("fence-"+side+"-"+i,"fence",[side*5.3,0.85,-1.55+3.1*i],[0.17,1.7,2.95],"floor");
  // Screens take the place of the cloth and stand on the posts already there.
  if(selected.has("led-apron")) for(const p of pieces) if(p.kind==="ring-apron")p.lit=true;
  if(selected.has("led-posts")) for(const p of pieces) if(p.asset==="ring-post")p.lit=true;
  if(selected.has("led-barricade")){
    // Three sides, outside the standing area, with the ramp's side open.
    const out=5.8,high=.95,deep=.2;
    for(const side of [-1,1])add("barricade-"+(side<0?"left":"right"),"led-wall",[side*out,high/2,1.2],[deep,high,2*out-2.4],"floor",{slot:"BARRICADE_"+(side<0?"LEFT":"RIGHT"),facing:-side*Math.PI/2});
    add("barricade-front","led-wall",[0,high/2,out+1.2-.2],[2*out-deep,high,deep],"floor",{slot:"BARRICADE_FRONT",facing:Math.PI});
  }
  return { version:2, tier, ringSides, ringFeet:ringFeet||16, selected:[...selected], cost, room, pieces };
}
