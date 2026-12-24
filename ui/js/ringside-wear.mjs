// What the ring gear is made of and how it is decorated. The garments themselves
// are cut in ringside-outfit.mjs. Trim is placed in the body's rest coordinates,
// so it stays sewn to the cloth as the wrestler moves.
// The ways the second colour can be laid over the first. "" is in panels.
export const prints = [
  "halves",
  "split",
  "fade",
  "flames",
  "tiger",
  "splatter",
  "sash",
  "hoops",
  "diamonds",
  "shards",
  "tears",
  "waves",
  "stars",
];
export const wears = ["Singlet", "Trunks", "Tights", "Shorts", "Top and tights"];

export const wearUniforms = `
// 0 singlet, 1 trunks, 2 tights, 3 shorts, 4 top and tights. Then how defined
// the muscles are and how full a beard is.
uniform float wear, brawn, whiskers;
`;

// Where the cropped top ends. ringside-outfit.mjs cuts it there.
const crop = "(eyeLine>.8?.256:.212)";

// A full beard stands off the chin.
export const wearVertex = `
  if(whiskers>0.){
    float under=origin.y-eyeLine;
    float chin=(1.-smoothstep(-.098,-.08,under))*smoothstep(-.168,-.142,under)*
               smoothstep(.045,.09,origin.z)*(1.-smoothstep(.066,.088,abs(origin.x)));
    shaped+=(normal*.009+vec3(0.,-.006,.003))*chin*smoothstep(.5,1.,whiskers);
  }
`;

// Turn a height in metres into a lit surface. Shared by cloth, boots and skin.
export const raisedFragment = `
vec3 raised(vec3 N,float h){
  vec3 a=dFdx(world),b=dFdy(world),u=cross(b,N),v=cross(N,a);
  float size=dot(a,u);
  vec3 slope=sign(size)*(dFdx(h)*u+dFdy(h)*v);
  // Never steeper than a stitched edge, or single pixels catch the lamps.
  return normalize(abs(size)*N-slope*min(1.,.8*abs(size)/max(length(slope),1e-9)));
}
float band(float v,float r){return 1.-smoothstep(r,r+max(.0008,fwidth(v)),abs(v));}
float span(float v,float a,float b,float soft){return smoothstep(a-soft,a+soft,v)*(1.-smoothstep(b-soft,b+soft,v));}
`;

// The boot, whether at this point it is the moulded foot or the shaft on the leg.
export const bootFragment = `
vec3 leatherwork(vec3 p,inout float h,inout float sheen){
  float x=abs(p.x),y=p.y,z=p.z;
  vec3 ink=vec3(.055,.061,.082);
  sheen=.5;
  if(kind==5.)return ink*.8;
  // Down the shin, then forward over the instep towards the toes.
  float foot=smoothstep(-.86,-.9,y);
  float centre=.181-.1235*(max(y,-.93)+.446)+.011*foot*smoothstep(.06,.14,z);
  float side=x-centre;
  float down=y-.8*foot*max(z-.066,0.);
  vec3 c=kind==1.?ink*1.5:mix(ink,primary,.86);
  float outer_=side-.034-.05*foot*smoothstep(.06,.2,z);
  if(outer_>0.)c=kind==1.?primary:second;
  float seam=band(outer_,.0028);
  c=mix(c,accent,seam);
  h+=.0008*seam;
  // A padded tongue, eyelets either side of it and laces crossed over the top.
  float front=smoothstep(.03,.05,z)*step(y,-.55)*(1.-smoothstep(.148,.152,z));
  float open_=front*(1.-smoothstep(.0135,.0155,abs(side)));
  float stay=front*band(abs(side)-.0185,.0035);
  c=mix(c,ink*1.5,open_);
  h-=.0016*open_;
  c=mix(c,ink,stay);
  h+=.0009*stay;
  float step_=down*36.;
  float hole=front*(1.-smoothstep(.0014,.0024,length(vec2(abs(side)-.0185,(fract(step_)-.5)/36.))));
  c=mix(c,vec3(.72),hole);
  float cross_=min(abs(fract(step_+side*26.)-.5),abs(fract(step_-side*26.)-.5))/36.;
  float lace=front*(1.-smoothstep(.0017,.0026,cross_))*(1.-smoothstep(.0175,.019,abs(side)));
  c=mix(c,kind==1.?vec3(.75):accent*.92+.05,lace);
  h+=.0019*lace;
  sheen=mix(sheen,.12,lace);
  // A cap over the toes and a stiffened heel, each with its row of stitching.
  float cap_=foot*(z-.2+3.5*side*side);
  float heel=foot*(.004-z-.35*max(y+.96,0.));
  float turned=max(band(cap_,.0011),band(heel,.0011)*step(y,-.88))*foot;
  c=mix(c,mix(c,ink,.6),step(0.,cap_)*foot);
  h-=.0011*turned;
  c*=1.-.3*turned;
  // Creases where the ankle bends.
  float bend=span(y,-.9,-.78,.02);
  h+=.0011*bend*sin(y*330.+x*40.+z*90.)*(1.-front*.7);
  return c;
}
`;

export const clothFragment = `
varying vec3 cut; // Which garment, metres in from its hem, metres off the skin.
uniform vec4 flexed; // How far the left and right hips, then knees, are bent.
float hash(vec3 p){p=fract(p*.3183099+vec3(.71,.113,.419));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float soften(vec3 p){
  vec3 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
}
// Cloth folds in ridges, not in waves.
float crease(vec3 p){float n=1.-abs(2.*soften(p)-1.);return n*n*(3.-2.*n);}
float folds(vec3 p,float piece){
  float x=abs(p.x),y=p.y,z=p.z;
  vec3 q=p+.03*vec3(soften(p*9.),soften(p*9.+7.),soften(p*9.+13.));
  float hip=p.x>0.?flexed.x:flexed.y,knee=p.x>0.?flexed.z:flexed.w;
  float round_=crease(vec3(q.x*9.,q.y*46.+q.x*14.*sign(p.x),q.z*9.));
  float hang=crease(vec3(q.x*31.,q.y*5.,q.z*31.));
  // Where stretch cloth gathers: the groin, under the seat, behind the knee,
  // above the hips and in front of the armpit.
  float groin=(1.-smoothstep(.035,.1,length(vec2(x-.1,(y+.03+.35*(x-.1))*1.3))))*smoothstep(.0,.06,z);
  float seat=(1.-smoothstep(.02,.055,abs(y+.115)))*smoothstep(.0,-.05,z);
  float bent=(1.-smoothstep(.03,.09,abs(y+.45)))*(.35+.65*smoothstep(.05,-.02,z));
  float gather=.0016*groin*(.45+hip)+.0008*seat*(1.1-.8*hip)+.0021*bent*(.25+1.2*knee);
  if(piece==0.)gather+=.0006*(1.-smoothstep(.0,.05,cut.y-.044))*step(.0,y);
  if(piece==1.){
    gather+=.0013*span(y,.07,.2,.04)*smoothstep(.05,.15,x);
    gather+=.0012*(1.-smoothstep(.02,.1,.29-x-.16*y))*step(.2,y);
  }
  float h=gather*round_;
  if((piece==0.&&wear==3.)||piece==8.)h+=.0032*hang*smoothstep(.0,-.12,y)+.0012*round_;
  if(piece==7.)h+=.0021*hang*span(y,.05,.3,.08)+.0026*crease(q*vec3(16.,22.,16.));
  return h;
}
// Two rows of thread, and the edge of the folded hem they hold down.
float stitched(float d,float along,inout vec3 c){
  float near=1.-smoothstep(.6,2.4,fwidth(along)*900.);
  float row=band(d,.0006)*near*step(.3,fract(along*330.));
  c*=1.-.22*band(d,.0016)*near;
  c+=.12*row;
  return .0005*row-.0006*band(d,.0014);
}
float outerSeam(float x,float y,float z){return band(z-.022,.0016)*step(.15,x+.12*min(y,0.));}
// Which of the prints the second colour is laid on in, if not in panels.
uniform float pattern;
// One where 'd' metres is inside, with an edge a pixel wide. The pixel is measured
// on the body, for a print is full of places where 'd' itself jumps.
float pixel;
float clean(float d){return clamp(.5+d/pixel,0.,1.);}
float zigzag(float v){return abs(fract(v)-.5)*4.-1.;}
// Below nought inside a five-pointed star.
float starred(vec2 v,float r){
  float a=abs(mod(atan(v.x,v.y)+.6283,1.2566)-.6283);
  vec2 q=length(v)*vec2(cos(a),sin(a))-vec2(r,0.),e=vec2(-.6602,.2469)*r;
  return (q.y*-e.x+q.x*e.y)/length(e);
}
// How much of the second colour is at this point of the resting body: nought or
// one but for a fade. 'rim' is the edge between the two, for a line of piping.
float printed(vec3 p,out float rim){
  float x=abs(p.x),y=p.y,z=p.z-.02;
  pixel=max(max(length(dFdx(p)),length(dFdy(p))),1e-5);
  // Metres round the leg or the body from its outer side, towards the front.
  float legs=smoothstep(.0,-.12,y);
  float u=mix(atan(z,x)*.15,atan(z,x-.1+.18*min(y,0.))*.08,legs);
  // Each side of the body has its own.
  float own=p.x>0.?0.:3.7;
  // From the bottom of this garment to the top.
  float low=wear<.5?(kind>0.?-.26:-.09):wear<1.5?-.1:wear<2.5?-.56:wear<3.5?-.258:-.56,high=wear<.5?.5:.12;
  if(wear>3.5&&y>.18){low=${crop};high=.52;}
  float up=(y-low)/(high-low),room=high-low;
  rim=0.;
  if(pattern==1.){rim=band(p.x,.0035);return clean(p.x);}
  if(pattern==2.){
    // Quarters. On anything short, the front of one side and the back of the other.
    float cut_=wear<.5?y-.13:wear>1.5&&wear<2.5||wear>3.5?(y>.18?y-.33:y+.27):z;
    float a=p.x*cut_;
    rim=max(band(p.x,.0025),band(cut_,.0025));
    return clean(sign(a)*min(abs(p.x),abs(cut_)));
  }
  if(pattern==3.)return smoothstep(.12,.88,1.-up+.22*(soften(p*vec3(34.,19.,34.))-.5));
  if(pattern==4.){
    // Tongues of fire from the hem, two rows of them.
    float tall=0.;
    for(int i=0;i<2;i++){
      float n=i==0?13.:21.;
      float a=u*n+own+float(i)*.43+.32*sin(y*(i==0?31.:47.)+own);
      float tip=.55+.45*hash(vec3(floor(a),own,float(i)+2.));
      float t=1.-abs(fract(a)-.5)*2.;
      tall=max(tall,(i==0?.34:.24)+(i==0?.5:.34)*tip*t*t);
    }
    float d=(tall-up)*room;
    rim=band(d,.0035);
    return clean(d);
  }
  if(pattern==5.){
    // Stripes that come in from the side and run out before the front.
    float v=y*13.+.8*sin(u*17.+own)+.7*soften(vec3(u*31.,y*24.,own));
    float thick=.62-2.7*abs(u)+.5*(hash(vec3(floor(v),own,3.))-.5);
    return clean((thick-abs(fract(v)-.5)*2.)*.035);
  }
  if(pattern==6.){
    vec3 q=p+.02*soften(p*30.);
    float blot=soften(q*23.+own)+.42*soften(q*61.);
    return clean((blot-.86)*.05);
  }
  if(pattern==7.){
    // One broad band, from a shoulder to the other hip or across the front.
    vec2 q=wear<.5||y>.2?vec2(p.x,y-.27):vec2(p.x,y-.045+.24*legs);
    float d=.052-abs(dot(q,wear<.5||y>.2?vec2(.8,-.6):vec2(.55,-.835))*(p.z>0.?1.:-1.));
    rim=band(d,.0045);
    return clean(d);
  }
  if(pattern==8.){
    float v=y*(wear>.5&&wear<1.5?17.:10.);
    float d=(abs(fract(v)-.5)-.29)*.1;
    rim=band(d,.0022);
    return clean(d);
  }
  if(pattern==9.){
    float a=zigzag(u*7.+.25),b=zigzag(y*(wear>.5&&wear<1.5?7.5:5.));
    float d=a+b;
    rim=band(abs(a-b)*.5,.045)*.6;
    return clean(d*.03);
  }
  if(pattern==10.){
    // Broken glass.
    vec2 q=vec2(u*(p.x>0.?1.:-1.)+.7,y);
    vec3 d=vec3(zigzag(dot(q,vec2(3.1,5.3))),zigzag(dot(q,vec2(-6.1,2.3))+.3),zigzag(dot(q,vec2(4.7,-4.1))+.1));
    vec3 far=abs(d)*.04;
    return clean(sign(d.x*d.y*d.z)*min(far.x,min(far.y,far.z)));
  }
  if(pattern==11.){
    // Three rakes of a claw, one below the other round the leg or the ribs.
    float cell=floor(y/.2+own*.13),lift=(fract(y/.2+own*.13)-.5)*.2;
    vec2 d=vec2(u-.075+.05*mod(cell,2.),lift);
    d=vec2(d.x*.86+d.y*.5,d.y*.86-d.x*.5);
    d.x+=.9*d.y*d.y;
    float n=d.x/.032+.5;
    if(n<-1.||n>2.)return 0.;
    float reach=.075+.02*hash(vec3(floor(n),cell,own));
    float gap=.0105*(1.-d.y*d.y/(reach*reach))*(1.-.25*sin(d.y*90.+n))-abs(fract(n)-.5)*.032;
    rim=band(gap,.0011);
    return clean(gap);
  }
  if(pattern==12.){
    float v=y*8.+.55*sin(u*24.+own)+.2*sin(u*53.);
    float d=(abs(fract(v)-.5)-.25+.13*sin(u*17.+y*19.))*.12;
    rim=band(d,.0022);
    return clean(d);
  }
  vec2 at=vec2(u*(p.x>0.?1.:-1.)+.5,y)/.062;
  at.x+=.5*mod(floor(at.y),2.);
  vec2 home=floor(at);
  float size=hash(vec3(home,own+1.));
  return size<.22?0.:clean(-starred((fract(at)-.5)*.062,.012+.013*size));
}
vec3 bottoms(vec3 p,vec3 ink,inout float h,inout float sheen){
  float x=abs(p.x),y=p.y,z=p.z;
  float side=1.-smoothstep(.0,.004,abs(z-.022)-.021-.05*max(0.,y));
  float outer=smoothstep(.1,.13,x+.12*min(y,0.)-.02*y);
  float around=atan(z-.03,p.x)*.17;
  vec3 c=primary;
  float seam=0.;
  if(pattern>0.)c=mix(primary,second,printed(p,seam));
  if(wear<1.5){
    // Trunks: side panels, a slash across the hip or a band along the leg.
    sheen=.58;
    if(pattern>0.){}
    else if(kind==0.){
      if(x>.137)c=second;
      seam=band(x-.137,.004);
    }
    else if(kind==1.)seam=band(p.x*.8+y,.013);
    else if(cut.y<.03)c=second;
    if(cut.y<.0075&&y<.05)c=accent;
    h+=stitched(cut.y-.0095,around,c);
  }else if(wear>2.5&&wear<3.5){
    sheen=.24;
    if(pattern==0.){
      if(side*outer>.5)c=kind==1.?accent:second;
      if(kind==2.)seam=band(y+.11-.5*abs(x-.14),.015);
    }
    if(cut.y<.024&&y<0.)c=second;
    if(abs(cut.y-.027)<.003&&y<0.)c=accent;
    if(y<0.)h+=stitched(cut.y-.02,atan(z-.03,x-.15)*.1,c);
    seam=max(seam,0.);
  }else{
    float down=-y;
    sheen=.46;
    if(pattern>0.){}
    else if(kind==0.){
      seam=side*outer;
      if(abs(z-.022)>.021&&abs(z-.022)<.034&&outer>.5)c=second;
    }else if(kind==1.){
      float bolt=abs(fract(down*5.2)-.5)*.07;
      if(x<.1&&y<-.1)c=second;
      seam=outer*band(z-.004-bolt,.018);
    }else{
      float a=abs(x-.13+.113*y);
      float chevron=fract((down+.62*a)*5.4);
      if(down>.16&&chevron>.24&&chevron<.36)c=second;
      seam=down>.16?1.-step(.24,chevron):0.;
    }
  }
  c=mix(c,accent,seam);
  h+=.0006*seam;
  if(y>0.&&cut.y<.0452){
    // Woven elastic, with the wearer's stripe along both edges.
    float v=cut.y;
    c=ink*1.15;
    float trim=max(band(v-.005,.0032),band(v-.0385,.0032));
    c=mix(c,accent,trim);
    float rib=sin(around*2100.);
    h+=.00035*rib*(1.-smoothstep(1.,2.6,fwidth(around)*2100.));
    sheen=.3+.2*trim;
  }
  return c;
}
vec3 upper(vec3 p,vec3 ink,inout float h,inout float sheen){
  float x=abs(p.x),y=p.y,z=p.z;
  vec3 c=primary;
  float seam=0.;
  sheen=.46;
  if(pattern>0.){
    c=mix(primary,second,printed(p,seam));
    if(wear>3.5&&y-${crop}<.028)c=ink;
  }else if(wear>3.5){
    float v=y-${crop};
    float cross_=y-.3-.62*x;
    if(kind==1.){
      if(x>.11)c=second;
      seam=band(x-.098-.09*(y-.3),.01);
    }else if(kind==2.){
      if(cross_>.066)c=mix(primary,second,.5);
      seam=band(cross_-.05,.013);
    }else seam=band(cross_,.008);
    if(v<.028)c=ink;
    seam=max(seam,band(v-.03,.0035));
  }else if(costume>0.){
    // The studio sets.
    float panel=abs(x-(.137-.02*sin(10.*y)-.065*min(y,0.)));
    if(panel<.025)c=ink;
    seam=band(panel,.007);
    if(costume==2.)seam=max(seam,max(band(abs(x-.12-.035*sin(10.*y)),.015),band(x,.004)));
    if(costume==3.){
      c=ink;
      float edge=x-.153-.028*sin(y*41.);
      if(edge>0.&&y<.04)c=mix(primary,ink,.42);
      seam=0.;
      if(abs(edge)<.005&&y<.04)c=primary;
      if(y>.556&&abs(y-.57-x*.48)<.011)c=primary;
    }
  }else{
    // Down the ribs, over the hip and along the outside of the leg.
    float edge=x-.146-.3*clamp(-y,0.,.24);
    float panel=smoothstep(-.001,.001,edge)*step(y,.4);
    if(kind==1.){
      // The colour up the middle and a bolt on each leg.
      float middle=.075+.05*smoothstep(.05,.42,y)-.075*smoothstep(-.02,-.12,y);
      c=mix(primary,second,smoothstep(-.001,.001,x-middle));
      seam=band(x-middle,.0045)*step(-.12,y);
      float bolt=abs(fract(-y*5.2)-.5)*.07;
      seam=max(seam,step(y,-.08)*smoothstep(.13,.15,x)*band(z-.004-bolt,.016));
    }else if(kind==2.){
      float vine=abs(x-.081-.031*sin(6.*y))+.012*cos(71.*y+x*66.);
      c=mix(primary,second,panel);
      seam=max(band(vine-.023,.003),band(edge,.004)*step(y,.4))*step(-.5,y);
      if(y<-.1)seam=band(edge,.004);
    }else{
      float chevron=y-.289-.72*x;
      c=mix(primary,second,panel);
      seam=band(edge,.004)*step(chevron,-.059);
      if(abs(chevron)<.059)c=second;
      seam=max(seam,band(chevron-.032,.024));
    }
  }
  c=mix(c,accent,seam);
  h+=.0006*seam;
  if(cut.y<.0125){
    // Bound collar, armholes and leg openings.
    c=mix(ink,primary,.18);
    c=mix(c,accent,band(cut.y-.0125,.0015));
    h+=stitched(cut.y-.0095,p.y+x*.7+z*.7,c);
  }
  return c;
}
vec3 cloth(vec3 p,vec3 ink,inout float h,inout float sheen,float detail){
  float piece=floor(cut.x+.5);
  float x=abs(p.x),y=p.y,z=p.z;
  vec3 c=ink;
  bool stretch=true;
  if(piece==0.)c=bottoms(p,ink,h,sheen);
  else if(piece==1.)c=upper(p,ink,h,sheen);
  else if(piece==2.){
    // Neoprene, with the shaped pad stitched on over the kneecap.
    float v=(y+.446)/.074;
    float shell=length(vec2((x-.18)*13.,(y+.446)/.056));
    float on=smoothstep(.02,.03,z);
    c=ink*1.3;
    c=mix(c,mix(primary,ink,.18),on*(1.-smoothstep(.76,.78,shell)));
    c=mix(c,ink*.55,on*band(shell-.8,.035));
    h-=.0018*on*band(shell-.8,.05);
    h+=.0009*on*(1.-smoothstep(.2,.75,shell))*cos((y+.446)*190.);
    c=mix(c,accent,band(abs(v)-.86,.05));
    sheen=.2;
    stretch=false;
  }else if(piece==3.){
    float out_=length(vec3(x,y,z)-elbow);
    c=mix(ink*1.4,accent,band(cut.y-.009,.0035));
    c=mix(c,mix(primary,ink,.35),1.-smoothstep(.031,.033,out_));
    h-=.0014*band(out_-.034,.002);
    sheen=.2;
    stretch=false;
  }else if(piece==4.){
    // Wound tape. Each turn laps the last, a little off square.
    float along=dot(vec3(x,y,z)-wrist,forearm);
    float turn=fract(along*46.+.35*(x-y)+.12*sin(z*30.));
    c=tape*(.9+.1*detail);
    h+=.0011*turn-.0004*crease(p*60.);
    c*=.84+.16*smoothstep(.0,.13,turn);
    if(along<-.081||along>.05)c=mix(c,ink,.86);
    if(band(along+.073,.0035)>.5)c=accent;
    sheen=.1;
    stretch=false;
  }else if(piece==5.){
    c=leatherwork(p,h,sheen);
    if(cut.y<.0265&&y>-.6){
      c=mix(accent,ink,.06);
      h+=stitched(cut.y-.02,x+z,c);
      h+=stitched(cut.y-.006,x+z,c);
    }
    stretch=false;
  }else if(piece==6.){
    float face=y-eyeLine;
    c=primary;
    if(z>.1){
      float eye=length(vec2((x-.034)/.027,face/.013));
      float mouth=length(vec2(x/.037,(face+.061)/.023));
      if(eye<1.34||mouth<1.24)c=ink;
      float wing=face-1.14*x+.004;
      if(face>.002&&wing<.015&&wing>-.049)c=second;
      if(face>.008&&wing<.009&&wing>-.038)c=accent;
      if(abs(face+.054-.38*x)<.006&&x>.041)c=accent;
    }
    if(z<.11&&abs(face+.012)<.005)c=accent;
    h-=.0008*band(x,.0012);
    // Piped eye, mouth and neck openings.
    float rim=1.-smoothstep(.0028,.0042,cut.y);
    if(face<-.09||z<.1)c=mix(c,ink,rim);
    h+=.0011*rim;
    sheen=mix(.62,.3,rim);
    stretch=false;
  }else if(piece==7.){
    // The referee: a striped cotton shirt with a collar, placket and badge.
    c=mix(vec3(.085,.086,.108),vec3(.93),smoothstep(-.1,.1,cos(118.*x)));
    float collar=y>.45&&x<.2?1.-smoothstep(.0205,.0215,cut.y):0.;
    c=mix(c,vec3(.93),collar);
    h+=.0014*collar;
    if(cut.y<.02&&x>.25){h+=stitched(cut.y-.014,y+z,c);c*=.95;}
    if(z>.02&&x<.013){c=mix(c,vec3(.93),.9);h+=.0009;}
    if(z>.02&&x<.0045)h+=.0012*(1.-smoothstep(.002,.0045,length(vec2(x,(fract(y*15.)-.5)/15.))));
    if(p.x>.072&&p.x<.135&&abs(y-.43)<.036&&z>.0){c=vec3(.85,.66,.26);h+=.0015;}
    sheen=.1;
    stretch=false;
  }else{
    // Black trousers, pressed, on a leather belt.
    c=ink*.8;
    sheen=.12;
    h+=.0014*band(x-.16-.075*clamp(-y,0.,.9),.002)*step(.02,z)*step(y,-.1);
    h-=.0007*outerSeam(x,y,z);
    if(cut.y<.038&&y>0.){
      c=vec3(.05,.046,.045);
      sheen=.5;
      h+=stitched(cut.y-.004,x,c)+stitched(cut.y-.033,x,c);
      if(z>.05&&x<.021){c=x>.015||abs(cut.y-.019)>.012?vec3(.72,.71,.68):c;h+=.0016;}
    }
    stretch=false;
  }
  if(marked>0.&&(piece<2.5||piece==5.)){
    // Printed on in a skin of vinyl that catches the light.
    vec4 mark=markAt(p);
    c=c*(1.-mark.a)+mark.rgb;
    h+=.0006*mark.a;
    sheen=mix(sheen,.62,mark.a);
  }
  h+=folds(p,piece);
  if(stretch){
    // Fine four-way stretch weave, gone before it can shimmer in a wide shot.
    float weave=y*560.+x*210.;
    c*=.955+.07*detail+.03*sin(weave)*(1.-smoothstep(1.,3.,fwidth(weave)));
  }else c*=.93+.1*detail;
  return c;
}
`;
