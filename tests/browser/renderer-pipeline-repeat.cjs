// Read-only pipeline diagnosis. Does not alter render output or release gates.
// Controlled shader experiments ONLY. The production modules remain unchanged.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { installFrameProbe } = require("./frame-repeat-helpers.cjs");
const base = process.env.RINGMASTER_URL || "http://127.0.0.1:3000/ui/";

function replaceExact(src, before, after) {
  assert.equal(src.split(before).length,2, "unique diagnostic shader anchor: "+before);
  return src.replace(before,after);
}
function deferModelDiscard(src) {
  // GLSL ES 3.00 §6.4: derivatives following non-uniform discard
  // are undefined. Delay only the kill, keeping exactly its conditions.
  const start=src.indexOf("const fragmentShader = ");
  const stop=src.indexOf("const castShader = ",start);
  const prefix=src.slice(0,start), tail=src.slice(stop);
  let fs=src.slice(start,stop);
  fs=replaceExact(fs,"  #ifdef HAIR\n  if(tucked>0.)discard;\n  #endif","  // cutouts applied after all derivative-dependent shading");
  fs=replaceExact(fs,"  if(covered>.009)discard;","  // covered skin discarded at the end");
  fs=replaceExact(fs,"    if(solid<.05)discard;","    // alpha cutout discarded at the end");
  fs=replaceExact(fs,"  gl_FragColor=vec4(lit,1.);",`  #ifdef HAIR
  if(tucked>0.)discard;
  #endif
  #if defined(BODY) && !defined(CLOTH) && !defined(SCULPT)
  if(covered>.009)discard;
  #endif
  #if !defined(BODY) && !defined(BOOTS) && !defined(GEAR) && (!defined(LOCKS) || defined(RIBBONS))
  if(solid<.05)discard;
  #endif
  gl_FragColor=vec4(lit,1.);`);
  // The cast material must likewise sample texture before the tucked kill.
  let cast=replaceExact(tail,"  #ifdef HAIR\n  if(tucked>0.)discard;\n  #endif","  // tucked cutout deferred");
  cast=replaceExact(cast,"  gl_FragColor=vec4(1.);","  #ifdef HAIR\n  if(tucked>0.)discard;\n  #endif\n  gl_FragColor=vec4(1.);");
  return prefix+fs+cast;
}
function hoistJacketDerivatives(src) {
  // Every seam's derivative in coherent main() control flow. Keep the
  // expressions and all original material selection, light/colour values.
  const begin=src.indexOf("const fragmentShader = "), end=src.indexOf("const castShader = ",begin);
  let fs=src.slice(begin,end);
  const point="  float x=abs(flat3.x), y=flat3.y;";
  const start=fs.indexOf(point)+point.length;
  const lines=[];
  // Capture every line(...) after the fixed initial declarations and hoist
  // these purely geometric inputs. Nested parentheses are balanced.
  const re=/\bline\(/g; re.lastIndex=start;
  const hits=[];let match;
  while((match=re.exec(fs))) {
    const p=match.index;let depth=0,i=p+4;
    do {if(fs[i]==="(")depth++;if(fs[i]===")")depth--;i++} while(depth>0 && i<fs.length);
    const expr=fs.slice(p,i), variable="seamDerivative"+hits.length;
    hits.push({p,i,expr,variable});re.lastIndex=i;
  }
  assert.ok(hits.length>=10,"seam derivatives identified");
  for(const h of hits.reverse())fs=fs.slice(0,h.p)+h.variable+fs.slice(h.i);
  const declarations=hits.reverse().map(h=>"  float "+h.variable+"="+h.expr+";").join("\n");
  fs=replaceExact(fs,point,point+"\n"+declarations+`
    float zipWidth=fwidth(y*1300.);
    vec2 logoRun=flat3.xy/BACK, logoDx=dFdx(logoRun), logoDy=dFdy(logoRun);
    vec2 discGrid=vec2(flat3.x+flat3.z*.8,y)*150.;
    float discWidth=max(fwidth(discGrid.x),fwidth(discGrid.y));
  `);
  fs=replaceExact(fs,"fwidth(y*1300.))));","zipWidth)));");
  fs=replaceExact(fs,"dFdx(run),dFdy(run)","logoDx,logoDy");
  fs=replaceExact(fs,"max(fwidth(grid.x),fwidth(grid.y))","discWidth");
  return src.slice(0,begin)+fs+src.slice(end);
}
async function installPipelineProbe(page, sampleControl) {
  await installFrameProbe(page);
  const heightControl=sampleControl==="height"||sampleControl==="height-mark";
  const markControl=sampleControl==="mark"||sampleControl==="height-mark";
  if(heightControl||markControl||sampleControl==="no-cloth-bump") {
    await page.route("**/js/ringside-model.mjs",async route=>{
      const response=await route.fetch();let src=await response.text();
      const anchor="  c=cloth(bind,vec3(.055,.061,.082),h,sheen,detail);\n  N=raised(N,h);";
      let replacement="  c=cloth(bind,vec3(.055,.061,.082),h,sheen,detail);";
      const prefix=markControl?"  clothBindDx=dFdx(bind); clothBindDy=dFdy(bind);\n":"";
      if(heightControl)replacement+=`
      // Separate physical height from screen-space colour antialiasing.
      // Smooth analytic footprint from distance, never a nested derivative.
      clothHeightPixel=max(.0008,length(cameraPosition-world)*.0009);
      clothPhysicalHeight=true;
      float physicalH=0.,physicalSheen=.36;
      cloth(bind,vec3(.055,.061,.082),physicalH,physicalSheen,detail);
      clothPhysicalHeight=false;
      N=raised(N,physicalH);`;
      else if(sampleControl!=="no-cloth-bump")replacement+="\n  N=raised(N,h);";
      src=replaceExact(src,anchor,prefix+replacement);
      await route.fulfill({response,body:src});
    });
  }
  if(heightControl)await page.route("**/js/ringside-wear.mjs",async route=>{
    const response=await route.fetch();let src=await response.text();
    src=replaceExact(src,"float band(float v,float r){return 1.-smoothstep(r,r+max(.0008,fwidth(v)),abs(v));}",`
#ifdef CLOTH
bool clothPhysicalHeight=false;
float clothHeightPixel=.0008;
#endif
float band(float v,float r){
#ifdef CLOTH
  if(clothPhysicalHeight)return 1.-smoothstep(r,r+clothHeightPixel,abs(v));
#endif
  return 1.-smoothstep(r,r+max(.0008,fwidth(v)),abs(v));
}`);
    src=replaceExact(src,"float near=1.-smoothstep(.6,2.4,fwidth(along)*900.);","float near=1.-smoothstep(.6,2.4,(clothPhysicalHeight?clothHeightPixel:fwidth(along))*900.);");
    src=replaceExact(src,"pixel=max(max(length(dFdx(p)),length(dFdy(p))),1e-5);","pixel=clothPhysicalHeight?clothHeightPixel:max(max(length(dFdx(p)),length(dFdy(p))),1e-5);");
    src=replaceExact(src,"fwidth(around)*2100.","(clothPhysicalHeight?clothHeightPixel:fwidth(around))*2100.");
    await route.fulfill({response,body:src});
  });
  if(heightControl||markControl)await page.route("**/js/ringside-marks.mjs",async route=>{
    const response=await route.fetch();let src=await response.text();
    if(markControl) {
      src=replaceExact(src,"uniform float marked;","uniform float marked;\nvec3 clothBindDx,clothBindDy;");
      src=replaceExact(src,"vec2 at,run;","vec2 at,run,runDx,runDy;");
      src=replaceExact(src,"run=vec2(p.z,p.y);","run=vec2(p.z,p.y);runDx=clothBindDx.zy;runDy=clothBindDy.zy;");
      src=replaceExact(src,"run=p.xy;","run=p.xy;runDx=clothBindDx.xy;runDy=clothBindDy.xy;");
    }
    let sample=markControl?"return textureGrad(marks,at*size,runDx*size,runDy*size);":"return textureGrad(marks,at*size,dFdx(run),dFdy(run));";
    if(heightControl)sample=`
    if(clothPhysicalHeight){
      vec2 footprint=vec2(textureSize(marks,0))*size*clothHeightPixel;
      return textureLod(marks,at*size,max(0.,log2(max(1.,max(footprint.x,footprint.y)))));
    }
    `+sample;
    src=replaceExact(src,"return textureGrad(marks,at*size,dFdx(run),dFdy(run));",sample);
    await route.fulfill({response,body:src});
  });
  // One diagnostic control at a time. Flat colour only replaces the final
  // lit RGB, not skinning, depth, clipping, alpha/cutout or geometry. Never
  // used by the production source.
  const materialGroups={
    "flat-model":"1","flat-both":"1","flat-body":"defined(BODY) && !defined(CLOTH)",
    "flat-cloth":"defined(CLOTH)","flat-boots":"defined(BOOTS)","flat-gear":"defined(GEAR)",
    "flat-hair":"!defined(BODY) && !defined(BOOTS) && !defined(GEAR)",
  };
  if(materialGroups[sampleControl])
    await page.route("**/js/ringside-model.mjs",async route=>{
      const response=await route.fetch();
      const output="#if "+materialGroups[sampleControl]+"\n  gl_FragColor=vec4(.5,.5,.5,1.);\n#else\n  gl_FragColor=vec4(lit,1.);\n#endif";
      await route.fulfill({response,body:replaceExact(await response.text(),"  gl_FragColor=vec4(lit,1.);",output)});
    });
  if(sampleControl==="flat-jacket"||sampleControl==="flat-both")
    await page.route("**/js/ringside-jacket.mjs",async route=>{
      const response=await route.fetch();
      await route.fulfill({response,body:replaceExact(await response.text(),"  gl_FragColor=vec4(lit,1.);","  gl_FragColor=vec4(.5,.5,.5,1.);")});
    });
  await page.route("**/js/ringside-keylight.mjs", async route=>{
    const response=await route.fetch();
    let src=await response.text();
    const init="  const shadow = { map, matrix: new T.Matrix4() };";
    const draw="    renderer.render(scene, camera);";
    src=replaceExact(src,init,init+`
      const diagTarget=new T.WebGLRenderTarget(texels,texels,{depthBuffer:false});
      const diagCamera=new T.OrthographicCamera(-1,1,1,-1,0,1);
      const diagPlane=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
        uniforms:{mapDepth:{value:map}},depthTest:false,depthWrite:false,
        vertexShader:"varying vec2 uv0; void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}",
        fragmentShader:\`uniform sampler2D mapDepth;
          varying vec2 uv0;
          #include <packing>
          void main(){gl_FragColor=packDepthToRGBA(texture2D(mapDepth,uv0).r);}
        \`
      }));
      diagPlane.frustumCulled=false;
    `);
    src=replaceExact(src,draw,draw+`
      if(window.__pipelineCapture){
        renderer.setRenderTarget(diagTarget);
        renderer.render(diagPlane,diagCamera);
        const keyDepth=new Uint8Array(texels*texels*4);
        renderer.readRenderTargetPixels(diagTarget,0,0,texels,texels,keyDepth);
        window.__keyLightCaptured={keyDepth,keyMatrix:shadow.matrix.elements.slice(),keyError:renderer.getContext().getError()};
      }
    `);
    await route.fulfill({response,body:src});
  });
  if(sampleControl==="model"||sampleControl==="both") await page.route("**/js/ringside-model.mjs",async route=>{
    const response=await route.fetch();await route.fulfill({response,body:deferModelDiscard(await response.text())});
  });
  if(sampleControl==="jacket"||sampleControl==="both") await page.route("**/js/ringside-jacket.mjs",async route=>{
    const response=await route.fetch();await route.fulfill({response,body:hoistJacketDerivatives(await response.text())});
  });
  await page.route("**/js/ringside-focus.mjs", async route => {
    const response = await route.fetch();
    let src = await response.text();
    const init = "  const plane = pass(fragmentShader),\n    contacts = pass(contactShader);";
    const after = "    renderer.render(plane, view);";
    assert.equal(src.split(init).length,2);
    assert.equal(src.split(after).length,2);
    if(sampleControl==="no-msaa") {
      const msaa = "depthTexture: depth, samples: 4";
      assert.equal(src.split(msaa).length,2);
      src=src.replace(msaa,"depthTexture: depth, samples: 0");
    }
    src=src.replace(init, init+`
    const diagnosticTarget = new T.WebGLRenderTarget(1280,720,{depthBuffer:false});
    const diagnosticDepth = pass(\`
      uniform sampler2D depths;
      varying vec2 uv0;
      #include <packing>
      void main(){ gl_FragColor = packDepthToRGBA(texture2D(depths,uv0).r); }
    \`);
    `);
    src=src.replace(after,after+`
    if(window.__pipelineCapture){
      const read = rt => {
        const bytes = new Uint8Array(rt.width*rt.height*4);
        renderer.readRenderTargetPixels(rt,0,0,rt.width,rt.height,bytes);
        return bytes;
      };
      const gl = renderer.getContext(), final = new Uint8Array(1280*720*4);
      // Default framebuffer is captured before any offscreen observation.
      gl.readPixels(0,0,1280,720,gl.RGBA,gl.UNSIGNED_BYTE,final);
      const colour=read(target), contact=read(shading);
      renderer.setRenderTarget(diagnosticTarget);
      renderer.render(diagnosticDepth,view);
      const packedDepth=read(diagnosticTarget);
      renderer.setRenderTarget(null);
      window.__pipelineCaptured={colour,contact,packedDepth,final,
        glErrors:gl.getError(), samples:target.samples,
        uniforms:{focus:uniforms.focus.value, aperture:uniforms.aperture.value,
          lens:uniforms.lens.value.toArray(), house:uniforms.house.value.toArray(),
          drift:uniforms.drift.value, lift:uniforms.lift.value,spot:uniforms.spot.value.toArray()}};
    }
    `);
    await route.fulfill({response,body:src});
  });
}

async function walkout(browser, control, still) {
  const page=await browser.newPage({reducedMotion:still?"reduce":"no-preference"});
  page.setDefaultTimeout(120000);
  const faults=[];
  page.on("pageerror",e=>faults.push(e.message));
  page.on("console",e=>{if(/GL_INVALID|shader error/i.test(e.text()))faults.push(e.text())});
  await installPipelineProbe(page,control);
  await page.goto(base+"main_menu.html");
  for (const file of ["motion", "talent-photos", "talent", "ringside-art", "ringside-context", "ringside-ai", "ringside-match", "ringside-cut", "ringside-stage"])
    await page.addScriptTag({url:base+"js/"+file+".js"});
  const result=await page.evaluate(async()=>{
    const {walkoutWear}=await import(new URL("js/ringside-jacket.mjs",location.href).href);
    const person=(uid,role)=>({uid,name:uid,role,fatigue:20,look:RingsideArt.appearance(uid,role)});
    const roster=Array.from({length:40},(_,i)=>person("RM"+String(i+1).padStart(3,"0"),"Showman"));
    const long=roster.find(p=>["robe","coat","hood"].includes(walkoutWear(p)?.cut??""));
    const plain=Array.from({length:40},(_,i)=>person("RM"+String(i+1).padStart(3,"0"),"Powerhouse")).find(p=>p.uid!==long.uid&&!walkoutWear(p)?.cut);
    const match={index:0,format:"Singles",teams:[[long],[plain]],tags:false,cage:false,minutes:3,
      move:"kick",winner:0,finish:"Pin",label:"A vs B",result:"A wins",titleName:"x",
      belt:{level:1,champions:[0],awarded:true,news:"still champion"}};
    const canvas=Object.assign(document.createElement("canvas"),{width:1280,height:720});
    document.body.replaceChildren(canvas);
    const program=RingsideMatch.program(match,true);
    const draw=RingsideStage(canvas,{name:"Test Night",week:7,colour:"#d4af37",venueTier:"arena"},()=>{});
    canvas.dataset.angle="broadcast";canvas.dataset.quality="full";
    function shoot(t,q="full",capture=false){
      canvas.dataset.quality=q;
      const sample=program.at(t);
      window.__pipelineCapture=capture;
      window.__pipelineCaptured=null;
      window.__keyLightCaptured=null;
      draw(match,sample.t,0,1,sample,true);
      window.__pipelineCapture=false;
      if(!capture)return;
      if(!window.__pipelineCaptured||!window.__keyLightCaptured)throw Error("pipeline/key capture missing");
      return {...window.__pipelineCaptured,...window.__keyLightCaptured, copy:canvas.getContext("2d").getImageData(0,0,1280,720).data,
        state:window.__frameSceneStates.get(canvas)};
    }
    for(let i=0;i<600&&canvas.dataset.scene!=="3d";i++){
      shoot(4);await new Promise(r=>setTimeout(r,100));
      if(canvas.dataset.scene==="cards")throw Error("3D unavailable");
    }
    if(canvas.dataset.scene!=="3d")throw Error("3D never initialized");
    // Compare all channels and exact position of differences. These are
    // measurements, not permissive regression thresholds.
    function diff(a,b){
      let pixels=0,max=0,sum=0,first=[];
      for(let i=0;i<a.length;i+=4){
        let m=0,d=0;
        for(let c=0;c<4;c++){const v=Math.abs(a[i+c]-b[i+c]);m=Math.max(m,v);d+=v}
        if(m){pixels++;if(first.length<12)first.push([i/4,m])}
        max=Math.max(max,m);sum+=d;
      }
      return {pixels,max,sum,first};
    }
    function compare(a,b,label){
      const out={label,sceneExact:JSON.stringify(a.state)===JSON.stringify(b.state),
        uniformsExact:JSON.stringify(a.uniforms)===JSON.stringify(b.uniforms),
        glErrors:[a.glErrors,b.glErrors,a.keyError,b.keyError],keyMatrixExact:JSON.stringify(a.keyMatrix)===JSON.stringify(b.keyMatrix),samples:b.samples};
      for(const p of ["keyDepth","colour","packedDepth","contact","final","copy"])out[p]=diff(a[p],b[p]);
      return out;
    }
    const original=shoot(3.4,"full",true), appearance=canvas.toDataURL("image/png"), repeatImmediate=shoot(3.4,"full",true);
    const moved=shoot(5.6,"full",true), material=compare(original,moved,"material");
    const result=[compare(original,repeatImmediate,"immediate")];
    for(let i=0;i<3;i++){
      shoot(5.6,"half");shoot(12);shoot(17);
      const back=shoot(3.4,"full",true);
      result.push(compare(original,back,"seek-"+i));
    }
    return {result,material,appearance};
  });
  assert.deepEqual(faults,[]);
  await page.close();
  for(const r of result.result){
    assert.equal(r.sceneExact,true,"real pose/camera state must be identical");
    assert.equal(r.uniformsExact,true,"focus uniforms must be identical");
    assert.deepEqual(r.glErrors,[0,0,0,0]);
    assert.equal(r.keyMatrixExact,true,"actual key-light camera matrix must repeat");
  }
  assert.equal(result.material.sceneExact,false,"actual different scene must differ");
  assert.ok(result.material.copy.pixels>1000,"different image must be materially different");
  const {appearance,...measurements}=result;
  if(process.env.PIPELINE_SCREENSHOTS){const fs=require('node:fs'), path=require('node:path');fs.mkdirSync(process.env.PIPELINE_SCREENSHOTS,{recursive:true});fs.writeFileSync(path.join(process.env.PIPELINE_SCREENSHOTS,control+'-'+(still?'reduce':'motion')+'.png'),Buffer.from(appearance.split(',')[1],'base64'));}
  return {control,still,...measurements};
}

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||"/usr/bin/chromium",args:["--no-sandbox","--enable-unsafe-swiftshader"]});
  try {
    for(const control of ["original","no-cloth-bump","mark","height","height-mark"]){
      const results=await Promise.all([walkout(browser,control,false),walkout(browser,control,true)]);
      for(const r of results)console.log("PIPELINE EVIDENCE",JSON.stringify(r));
    }
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
