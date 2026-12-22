// Ring wear other than the singlet, with the bare skin that shows around it.
// Everything is painted in the body's rest coordinates, like the singlet, so it
// stays put as the wrestler moves. Pads, hems and beards also lift the mesh a
// few millimetres, which gives them an edge in profile.
export const wears = ["Singlet", "Trunks", "Tights", "Shorts", "Top and tights"];

export const wearUniforms = `
// 0 singlet, 1 trunks, 2 tights, 3 shorts, 4 top and tights. Then how defined
// the muscles are, elbow pads (0 none, 1 both, 2 one) and how full a beard is.
uniform float wear, brawn, pads, whiskers;
uniform vec3 elbow;
float kneePad(float y){return wear>.5&&(wear<1.5||(wear>2.5&&wear<3.5)||kind==1.)?1.-smoothstep(.068,.074,abs(y+.446)):0.;}
float elbowPad(vec3 p){
  if(wear<.5||pads<.5||(pads>1.5&&p.x<0.))return 0.;
  return 1.-smoothstep(.06,.066,length(vec3(abs(p.x),p.yz)-elbow));
}
float trunkHem(float x){return -.142+.4*max(x-.02,0.);}
`;

export const wearVertex = `
  if(wear>.5){
    float wx=abs(position.x),wy=position.y;
    float lift=.007*kneePad(wy)*step(wx,.33)+.005*elbowPad(position);
    // Loose shorts stand away from the thigh, more towards the hem.
    if(wear>2.5&&wear<3.5&&wx<.3){
      float drop=clamp((.05-wy)/.31,0.,1.);
      lift+=(1.-smoothstep(.258,.264,-wy))*step(wy,.07)*(.002+.017*drop*smoothstep(.03,.12,wx));
    }
    shaped+=normal*lift;
  }
  if(whiskers>0.){
    float under=position.y-eyeLine;
    float chin=(1.-smoothstep(-.098,-.08,under))*smoothstep(-.168,-.142,under)*
               smoothstep(.045,.09,position.z)*(1.-smoothstep(.066,.088,abs(position.x)));
    shaped+=(normal*.009+vec3(0.,-.006,.003))*chin*smoothstep(.5,1.,whiskers);
  }
`;

export const wearFragment = `
float crease(float d,float r){return exp(-d*d/(r*r));}
float span(float v,float a,float b,float soft){return smoothstep(a-soft,a+soft,v)*(1.-smoothstep(b-soft,b+soft,v));}
// Muscle lines the mesh is too coarse to carry. Returns depth in millimetres.
float anatomy(vec3 p){
  float x=abs(p.x),y=p.y,z=p.z;
  float front=smoothstep(.0,.075,z),back=1.-smoothstep(-.055,.0,z);
  float cut=0.;
  if(y>.06){
    float under=.347+3.1*(x-.055)*(x-.055);
    cut+=front*3.0*crease(y-under,.013)*span(x,.018,.185,.014);
    cut+=front*2.6*crease(x,.009)*span(y,.36,.49,.02);
    cut+=front*2.6*crease(x,.008)*span(y,.135,.34,.015);
    float rows=crease(y-.188,.0075)+crease(y-.241,.0075)+crease(y-.294,.0075);
    cut+=front*2.3*rows*(1.-smoothstep(.055,.074,x))*smoothstep(.002,.012,x);
    cut+=front*2.6*crease(x-.078-.08*(y-.2)*(y-.2),.011)*span(y,.13,.325,.02);
    float ribs=sin((y+.62*x)*165.);
    cut+=1.3*smoothstep(.2,1.,ribs)*span(x,.118,.168,.012)*span(y,.235,.345,.015)*smoothstep(-.02,.05,z);
    cut+=front*2.4*crease(y-.052-.62*(x-.05),.011)*span(x,.06,.158,.012);
    cut+=4.*crease(length(vec2(x,(y-.132)*.75)),.0085)*front;
    cut+=back*4.2*crease(x,.013)*span(y,.1,.5,.03);
    cut+=back*2.2*crease(y-.235-.95*x,.016)*span(x,.045,.165,.02);
    cut+=back*2.*crease(length(vec2(x-.098,y-.44))-.062,.013)*(1.-smoothstep(.44,.47,y));
    cut+=back*1.8*crease(y-.545+.95*x,.015)*span(x,.03,.15,.02);
  }else{
    float mid=.13-.113*y,off=x-mid;
    cut+=front*1.9*crease(abs(off+.004)-.035,.0095)*span(y,-.36,-.13,.03);
    cut+=back*2.1*crease(off,.012)*span(y,-.37,-.16,.03);
    cut+=back*2.3*crease(off,.011)*span(y,-.77,-.62,.03);
  }
  return cut*brawn;
}
vec3 pressed(vec3 N,float h){
  vec3 a=dFdx(world),b=dFdy(world),r1=cross(b,N),r2=cross(N,a);
  float det=dot(a,r1);
  vec3 slope=sign(det)*(dFdx(h)*r1+dFdy(h)*r2);
  return normalize(max(abs(det),1e-12)*N-slope);
}
vec3 boot(vec3 p,vec3 ink){
  float x=abs(p.x),y=p.y;
  vec3 c=kind==1.?ink*1.5:mix(ink,primary,.86);
  if(x>.247)c=kind==1.?primary:ink;
  if(abs(x-.247)<.004)c=accent;
  if(y>-.553)c=accent;
  if(p.z>.062&&abs(x-.214)<.027){
    c=ink;
    if(abs(sin(150.*y+22.*x))<.42)c=accent*.92;
  }
  return y<-.96?ink:c;
}
// The garment at this point, or bare skin when it returns zero.
float dress(vec3 p,vec3 ink,inout vec3 c,inout float sheen,float detail){
  float x=abs(p.x),y=p.y,z=p.z;
  if(y<-.526){c=boot(p,ink);sheen=.5;return 1.;}
  if(kneePad(y)>.5){
    float v=(y+.446)/.07;
    c=ink*1.35;
    if(abs(abs(v)-.86)<.075)c=accent;
    else if(z>.0){
      float shell=length(vec2((x-.178)*13.,v*1.25));
      if(shell<.78)c=mix(primary,ink,.18);
      if(abs(shell-.8)<.05)c=ink*.6;
    }
    c*=.93+.1*detail;
    sheen=.24;
    return 1.;
  }
  float side=1.-smoothstep(.0,.004,abs(z-.022)-.021-.05*max(0.,y)); // outer seam
  if(wear>3.5&&y>.226){
    c=primary;
    float v=y-.226;
    if(v<.028)c=ink;
    if(abs(v-.03)<.0045)c=accent;
    float cross=y-.3-.62*x;
    if(kind==1.){if(abs(x-.098-.09*(y-.3))<.012)c=accent;else if(x>.11)c=ink;}
    else if(kind==2.){if(abs(cross-.05)<.016)c=accent;if(cross>.066)c=mix(primary,ink,.5);}
    else if(abs(cross)<.01)c=accent;
    sheen=.46;
    return 1.;
  }
  float hem=wear<1.5?trunkHem(x):wear>2.5&&wear<3.5?-.258:-9.;
  if(y>.082||y<hem)return 0.;
  c=primary;
  sheen=wear>2.5&&wear<3.5?.3:.5;
  float outer=smoothstep(.1,.13,x+.12*min(y,0.)-.02*y);
  if(wear<1.5){
    // Trunks: side panels, a slash across the hip or a band along the leg.
    if(kind==0.&&x>.137)c=ink;
    if(kind==0.&&abs(x-.137)<.005)c=accent;
    if(kind==1.&&abs(p.x*.8+y-.0)<.016)c=accent;
    if(kind==2.&&y-hem<.03)c=ink;
    if(y-hem<.007)c=accent;
  }else if(wear>2.5&&wear<3.5){
    if(side*outer>.5)c=kind==1.?accent:ink;
    if(kind==2.&&abs(y+.11-.5*abs(x-.14))<.018)c=accent;
    if(y-hem<.024)c=ink;
    if(abs(y-hem-.027)<.004)c=accent;
  }else{
    float down=-y;
    if(kind==0.){
      if(side*outer>.5)c=accent;
      if(abs(z-.022)>.021&&abs(z-.022)<.034&&outer>.5)c=ink;
    }else if(kind==1.){
      float bolt=abs(fract(down*5.2)-.5)*.07;
      if(outer>.5&&abs(z-.004-bolt)<.02)c=accent;
      if(x<.1&&y<-.1)c=ink;
    }else{
      float a=abs(x-.13+.113*y);
      float chevron=fract((down+.62*a)*5.4);
      if(down>.16&&chevron<.24)c=accent;
      else if(down>.16&&chevron<.36)c=ink;
    }
  }
  if(y>.03){
    c=ink;
    if(abs(y-.034)<.004||abs(y-.077)<.004)c=accent;
  }
  // Fine four-way stretch weave, gone before it can shimmer in a wide shot.
  float weave=y*560.+x*210.;
  c*=.955+.07*detail+.03*sin(weave)*(1.-smoothstep(1.,3.,fwidth(weave)));
  return 1.;
}
`;
