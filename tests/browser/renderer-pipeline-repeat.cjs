// Read-only pipeline diagnosis. Does not alter render output or release gates.
// The non-MSAA variant is an experimental control ONLY, not a proposed fix.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { installFrameProbe } = require("./frame-repeat-helpers.cjs");
const base = process.env.RINGMASTER_URL || "http://127.0.0.1:3000/ui/";

async function installPipelineProbe(page, sampleControl) {
  await installFrameProbe(page);
  await page.route("**/js/ringside-focus.mjs", async route => {
    const response = await route.fetch();
    let src = await response.text();
    const init = "  const plane = pass(fragmentShader),\n    contacts = pass(contactShader);";
    const after = "    renderer.render(plane, view);";
    assert.equal(src.split(init).length,2);
    assert.equal(src.split(after).length,2);
    if(sampleControl) {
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
      draw(match,sample.t,0,1,sample,true);
      window.__pipelineCapture=false;
      if(!capture)return;
      if(!window.__pipelineCaptured)throw Error("pipeline capture missing");
      return {...window.__pipelineCaptured, copy:canvas.getContext("2d").getImageData(0,0,1280,720).data,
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
        glErrors:[a.glErrors,b.glErrors],samples:b.samples};
      for(const p of ["colour","packedDepth","contact","final","copy"])out[p]=diff(a[p],b[p]);
      return out;
    }
    const original=shoot(3.4,"full",true), repeatImmediate=shoot(3.4,"full",true);
    const moved=shoot(5.6,"full",true), material=compare(original,moved,"material");
    const result=[compare(original,repeatImmediate,"immediate")];
    for(let i=0;i<3;i++){
      shoot(5.6,"half");shoot(12);shoot(17);
      const back=shoot(3.4,"full",true);
      result.push(compare(original,back,"seek-"+i));
    }
    return {result,material};
  });
  assert.deepEqual(faults,[]);
  await page.close();
  for(const r of result.result){
    assert.equal(r.sceneExact,true,"real pose/camera state must be identical");
    assert.equal(r.uniformsExact,true,"focus uniforms must be identical");
    assert.deepEqual(r.glErrors,[0,0]);
  }
  assert.equal(result.material.sceneExact,false,"actual different scene must differ");
  assert.ok(result.material.copy.pixels>1000,"different image must be materially different");
  return {control,still,...result};
}

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||"/usr/bin/chromium",args:["--no-sandbox","--enable-unsafe-swiftshader"]});
  try {
    for(const control of [false,true]){
      const results=await Promise.all([walkout(browser,control,false),walkout(browser,control,true)]);
      for(const r of results)console.log("PIPELINE EVIDENCE",JSON.stringify(r));
    }
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
