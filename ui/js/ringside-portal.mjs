// What stands behind a wrestler at the top of the ramp. Rooms with a proper
// rig have a wall of light in the doorway, and each wrestler has a design of
// their own on it. The others hang a curtain and light it from the floor. Both
// take the colour of whoever is walking out and ease with the stage wash. The
// designs only drift: nothing here blinks.
import * as T from "../vendor/three/three.module.min.js";
import { rampHeight } from "./ringside-footwork.mjs";
import { designs } from "./ringside-stagefx.mjs";

const wide = 4.5,
  tall = 3.66;
const walls = new Set(["led", "rising", "truss"]);

const vertexShader = `varying vec2 at;void main(){
  at=vec2((uv.x-.5)*${wide.toFixed(2)},uv.y*${tall.toFixed(2)});
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;

// Drawn with alpha at a half, the feed's mark for a surface with its own light.
const curtain = `
uniform vec3 tint, shade, fold;
uniform float wash;
varying vec2 at;
void main(){
  float px=(at.x/${wide.toFixed(2)}+.5)*512., a=px*.157+sin(px*.077);
  float pleat=.54+.34*sin(a)+.12*cos(2.*a);
  vec3 cloth=(shade+fold*pleat*(.13+.87*abs(at.x)*2./${wide.toFixed(2)}))*.42*smoothstep(${tall.toFixed(2)},1.2,at.y);
  float light=.34*exp(-2.6*at.y);
  for(int i=0;i<4;i++){
    float w=.15+.22*at.y, d=(at.x-(float(i)-1.5)*1.12)/w;
    light+=.2/(w+.12)*exp(-d*d)*exp(-.36*at.y);
  }
  light*=(.3+.85*pleat)*wash;
  vec3 c=cloth*(1.-.5*wash)+mix(tint,vec3(1.),.12*smoothstep(.5,1.1,light))*light*.78;
  gl_FragColor=vec4(min(c,vec3(.86)),.5);
}`;
const wall = `
uniform vec3 tint;
uniform float wash, own, time, design;
varying vec2 at;
float wave(float x){ return .5+.5*sin(x); }
// Every design is soft and broad, so none of them reads as stripes.
float art(vec2 p){
  float x=abs(p.x), y=p.y;
  if(design<.5){ // Arches, one inside the other
    float r=length(vec2(x,max(0.,y-1.35)*.82))+.12*(1.35-min(y,1.35));
    return pow(wave(4.4*r-.5*time),1.6)*smoothstep(.1,1.1,r);
  }
  if(design<1.5){ // Shafts fanning up from the floor
    float a=atan(p.x,y+.75);
    return (.65*pow(wave(10.*a+.25*time),2.5)+.35*pow(wave(17.*a-.18*time+1.),3.))*exp(-.22*y)*1.25;
  }
  if(design<2.5){ // Columns rising to different heights
    float col=floor(p.x/.3+.5), inside=smoothstep(.5,.34,abs(p.x/.3-col));
    float top=1.5+.55*sin(col*1.9)+.5*sin(col*.83+.45*time)+.22*x*x;
    return (.35+.65*inside)*(.25+.75*smoothstep(top+.35,top-1.5,y));
  }
  if(design<3.5){ // Square frames, one inside the other
    float v=max(x,abs(y-1.4)*.8);
    return pow(wave(5.2*v-.55*time),1.8);
  }
  if(design<4.5){ // Smoke
    vec2 q=p*1.15+vec2(.12*time,-.16*time);
    float n=sin(q.x+1.3*sin(q.y*1.4+.5))+.6*sin(2.1*q.x-1.2*q.y+1.6*sin(q.y-.6*q.x));
    return smoothstep(-1.1,1.5,n);
  }
  // Diamond lattice
  vec2 q=abs(fract(vec2(p.x+y,p.x-y)/.9+vec2(-.04*time,.04*time))-.5);
  float line=max(smoothstep(.36,.5,q.x),smoothstep(.36,.5,q.y));
  return .2+.8*line*(.45+.55*wave(1.7*y-.5*time));
}
void main(){
  // One lamp every 18 mm, resolved only in the closest shots.
  vec2 cell=(floor(at/.018)+.5)*.018, off=(at-cell)/.018;
  float close=1.-smoothstep(.14,.42,max(fwidth(at.x),fwidth(at.y))/.018);
  vec2 body=(cell-vec2(0.,1.25))/vec2(1.15,1.55);
  float halo=exp(-dot(body,body)), side=smoothstep(2.35,1.1,abs(cell.x))*smoothstep(3.9,2.7,cell.y);
  // The design belongs to the entrance. The rest of the night it is a plain glow.
  float glow=(.13+.34*halo+.42*art(cell)*(.45+.55*side)*own)*(.6+.4*side);
  // Panel joints, half a metre apart.
  vec2 joint=.25-abs(fract(at/.5)-.5)*.5;
  glow*=1.-.3*(1.-smoothstep(.002,.006,min(joint.x,joint.y)))*close;
  glow*=mix(1.,.72+.5*smoothstep(.56,.3,length(off)),close);
  vec3 lamp=mix(tint*tint,tint,.35+glow)+.3*halo*halo;
  gl_FragColor=vec4(min(vec3(.012,.018,.032)+lamp*glow*wash,vec3(.86)),.5);
}`;

// Its light on the two sides of the doorway and on the floor in front of it.
const spillAt = `varying vec2 at;void main(){
  at=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const spill = `
uniform vec3 tint;
uniform float wash;
varying vec2 at;
void main(){
  float fall=(1.-at.x)*(1.-at.x), ends=smoothstep(0.,.12,at.y)*smoothstep(1.,.88,at.y);
  gl_FragColor=vec4(tint*(.3+.1*tint),fall*ends*wash);
}`;

const byte = (list) => new T.Color(...list.map((x) => x / 255));

// How much light the doorway keeps between entrances.
export const resting = 0.26;

export function portal(scene, look, cloth, showColour = "#d4af37") {
  const lit = walls.has(look.stage);
  const uniforms = {
    tint: { value: new T.Color(...look.lamp) },
    wash: { value: resting },
    own: { value: 0 },
    time: { value: 0 },
    design: { value: 0 },
    shade: { value: byte(cloth.slice(0, 3)) },
    fold: { value: byte(cloth.slice(3, 6)) },
  };
  const mesh = new T.Mesh(
    new T.PlaneGeometry(wide, tall),
    new T.ShaderMaterial({ uniforms, vertexShader, fragmentShader: lit ? wall : curtain }),
  );
  mesh.name = lit ? "Entrance light wall" : "Lit entrance curtain";
  mesh.position.set(0, 2.09, -17.61);
  scene.add(mesh);
  const glow = new T.ShaderMaterial({
    uniforms,
    vertexShader: spillAt,
    fragmentShader: spill,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
  });
  const reveal = 0.95,
    apron = 2.4,
    floor = rampHeight(-17) + 0.012;
  for (const side of [-1, 0, 1]) {
    const panel = new T.Mesh(
      side ? new T.PlaneGeometry(reveal, tall) : new T.PlaneGeometry(apron, wide),
      glow,
    );
    panel.name = side ? "Doorway side light" : "Doorway floor light";
    if (side) {
      panel.rotation.y = -side * (Math.PI / 2);
      if (side < 0) panel.geometry.attributes.uv.array.forEach((n, i, uv) => i % 2 || (uv[i] = 1 - n));
      panel.position.set(side * (wide / 2), mesh.position.y, mesh.position.z + reveal / 2);
    } else {
      panel.rotation.set(-Math.PI / 2, 0, -Math.PI / 2);
      panel.position.set(0, floor, mesh.position.z + apron / 2);
    }
    scene.add(panel);
  }
  const house = new T.Color(showColour).convertLinearToSRGB(),
    theirs = new T.Color();
  // `time` stands still with reduced motion. The colour still comes and goes.
  return (time, colour, wash, design) => {
    // Rest in the show's colour, then ease to whoever has the stage.
    const share = colour ? wash : 0;
    uniforms.tint.value.copy(house);
    if (colour) uniforms.tint.value.lerp(theirs.setRGB(...colour), share);
    if (design) uniforms.design.value = designs.indexOf(design);
    uniforms.wash.value = resting + (1 - resting) * share;
    uniforms.own.value = share;
    uniforms.time.value = time;
  };
}
