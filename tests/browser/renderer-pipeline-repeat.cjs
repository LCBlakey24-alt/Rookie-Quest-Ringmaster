// Bit-exact production pipeline replay, with an isolated legacy shader control.
// The control reintroduces only the formerly undefined mark gradient in test-browser routing.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { installFrameProbe } = require("./frame-repeat-helpers.cjs");
const base = process.env.RINGMASTER_URL || "http://127.0.0.1:3000/ui/";

function replaceExact(src, before, after) {
  assert.equal(src.split(before).length,2, "unique regression shader anchor: "+before);
  return src.replace(before,after);
}
async function installPipelineProbe(page, sampleControl) {
  await installFrameProbe(page);
  if(sampleControl==="legacy-mark"){
    // Test-only reconstruction of the exact prior undefined control flow,
    // to prove the production fix, not a cached or altered display.
    await page.route("**/js/ringside-model.mjs",async route=>{
      const response=await route.fetch();
      const source=replaceExact(await response.text(),"  clothBindDx=dFdx(bind); clothBindDy=dFdy(bind);\n","");
      await route.fulfill({response,body:source});
    });
    await page.route("**/js/ringside-marks.mjs",async route=>{
      const response=await route.fetch();let source=await response.text();
      source=replaceExact(source,"vec3 clothBindDx,clothBindDy;\n","");
      source=replaceExact(source,"vec2 at,runDx,runDy;","vec2 at,run;");
      source=replaceExact(source,"runDx=clothBindDx.zy;runDy=clothBindDy.zy;","run=vec2(p.z,p.y);");
      source=replaceExact(source,"runDx=clothBindDx.xy;runDy=clothBindDy.xy;","run=p.xy;");
      source=replaceExact(source,"return textureGrad(marks,at*size,runDx*size,runDy*size);","run*=size;\n  return textureGrad(marks,at*size,dFdx(run),dFdy(run));");
      await route.fulfill({response,body:source});
    });
  }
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
  await page.route("**/js/ringside-focus.mjs", async route => {
    const response = await route.fetch();
    let src = await response.text();
    const init = "  const plane = pass(fragmentShader),\n    contacts = pass(contactShader);";
    const after = "    renderer.render(plane, view);";
    assert.equal(src.split(init).length,2);
    assert.equal(src.split(after).length,2);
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
    if(control==="production")for(const key of ["keyDepth","colour","packedDepth","contact","final","copy"])assert.equal(r[key].pixels,0,"bit-exact production "+key+" "+r.label);
  }
  if(control==="legacy-mark")assert.ok(result.result.some(r=>r.colour.pixels>0),"legacy divergent gradient must reproduce scene colour instability");
  assert.equal(result.material.sceneExact,false,"actual different scene must differ");
  assert.ok(result.material.copy.pixels>1000,"different image must be materially different");
  const {appearance,...measurements}=result;
  if(process.env.PIPELINE_SCREENSHOTS){const fs=require('node:fs'), path=require('node:path');fs.mkdirSync(process.env.PIPELINE_SCREENSHOTS,{recursive:true});fs.writeFileSync(path.join(process.env.PIPELINE_SCREENSHOTS,control+'-'+(still?'reduce':'motion')+'.png'),Buffer.from(appearance.split(',')[1],'base64'));}
  return {control,still,...measurements};
}

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||"/usr/bin/chromium",args:["--no-sandbox","--enable-unsafe-swiftshader"]});
  try {
    for(const control of ["production","legacy-mark"]){
      const results=await Promise.all([walkout(browser,control,false),walkout(browser,control,true)]);
      for(const r of results)console.log("PIPELINE EVIDENCE",JSON.stringify(r));
    }
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
