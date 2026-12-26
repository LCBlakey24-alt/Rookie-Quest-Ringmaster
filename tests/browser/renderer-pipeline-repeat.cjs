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
  // Test-only controls restore the former history-dependent board frame or
  // exercise the actual compatibility fallback. Capture dimensions/identity.
  await page.route("**/js/ringside-video.mjs",async route=>{
    const response=await route.fetch();let src=await response.text();
    src=replaceExact(src,"      const key = JSON.stringify(now);","      const key = JSON.stringify(now);\n      window.__boardProgrammeKey=key;");
    const anchor="function resetScreenFrame(c, canvas) {";
    src=replaceExact(src,anchor,anchor+"\n  const oldWidth=canvas.width,oldHeight=canvas.height;\n  window.__boardResetCount=(window.__boardResetCount||0)+1;");
    src=replaceExact(src,"  else canvas.width = canvas.width;","  else canvas.width = canvas.width;\n  if(canvas.width!==oldWidth||canvas.height!==oldHeight||canvas.getContext('2d')!==c)throw Error('board reset changed dimensions or context');");
    if(sampleControl==="legacy-board"){
      assert.equal(src.split("          resetScreenFrame(c, canvas);").length,4);
      src=src.replaceAll("          resetScreenFrame(c, canvas);","");
    }
    if(sampleControl==="fallback-board")src=replaceExact(src,'typeof c.reset === "function"',"false");
    await route.fulfill({response,body:src});
  });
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
      const background=window.__backgroundProbe ? (() => {
        // Actual state of visible scene draw objects. Hash real attribute
        // contents, not dirty/version counters, and read material uniforms
        // without mutating them. Raycast known changed background pixels.
        const hash = array=>{
          let h=2166136261;
          const bytes=new Uint8Array(array.buffer,array.byteOffset,array.byteLength);
          for(let i=0;i<bytes.length;i++)h=Math.imul(h^bytes[i],16777619);
          return [array.length,h>>>0];
        };
        const hashes=new Map(), textures=new Map();
        function plain(v){
          if(v==null||typeof v==="number"||typeof v==="string"||typeof v==="boolean")return v;
          if(ArrayBuffer.isView(v))return hash(v);
          if(Array.isArray(v))return v.map(plain);
          if(v.isTexture){
            if(textures.has(v.uuid))return textures.get(v.uuid);
            const img=v.image;
            let data=null;
            if(img?.data&&ArrayBuffer.isView(img.data))data=hash(img.data);
            if(img?.getContext){
              try{const d=img.getContext("2d").getImageData(0,0,img.width,img.height).data;data=hash(d)}catch{}
            }
            const value={texture:v.uuid,offset:v.offset?.toArray(),repeat:v.repeat?.toArray(),rotation:v.rotation,matrix:v.matrix?.elements?.slice(),size:[img?.width,img?.height],data};
            textures.set(v.uuid,value);return value;
          }
          if(v.toArray)return v.toArray();
          if(v.elements)return Array.from(v.elements);
          return v.x!==undefined?[v.x,v.y,v.z,v.w]:String(v);
        }
        function material(m){
          if(!m)return null;
          const props=["visible","opacity","transparent","blending","depthWrite","depthTest","side","color","emissive","emissiveIntensity","toneMapped","alphaTest","map","roughness","metalness"];
          return {uuid:m.uuid,type:m.type,props:Object.fromEntries(props.map(k=>[k,plain(m[k])])),uniforms:Object.fromEntries(Object.entries(m.uniforms??{}).map(([k,v])=>[k,plain(v.value)]))};
        }
        const objects={};
        scene.traverseVisible(o=>{
          if(!o.isMesh&&!o.isLine&&!o.isPoints&&!o.isSprite)return;
          const g=o.geometry;
          if(g&&!hashes.has(g.uuid)){
            const attrs={};
            // Contact shadows preallocate tail capacity. Compare only
            // vertices referenced by the actual render draw range.
            let maxIndex=Infinity;
            const range=g.drawRange;
            if(g.index?.array&&Number.isFinite(range.count)){
              const active=g.index.array.subarray(range.start,range.start+range.count);maxIndex=0;
              for(const ix of active)maxIndex=Math.max(maxIndex,ix);
              attrs.index=hash(active);
            }else if(g.index?.array)attrs.index=hash(g.index.array);
            for(const [k,a] of Object.entries(g.attributes))if(a.array)
              attrs[k]=hash(Number.isFinite(maxIndex)?a.array.subarray(0,(maxIndex+1)*a.itemSize):a.array);
            hashes.set(g.uuid,attrs);
          }
          objects[o.id]={name:o.name,parent:o.parent?.name,type:o.type,renderOrder:o.renderOrder,
            matrix:o.matrixWorld.elements.slice(),geom:g?{id:g.uuid,attrs:hashes.get(g.uuid)}:null,
            instance:o.instanceMatrix?.array?hash(o.instanceMatrix.array):null,
            color:o.instanceColor?.array?hash(o.instanceColor.array):null,
            material:Array.isArray(o.material)?o.material.map(material):material(o.material)};
        });
        const rays=[];
        for(const [x,y] of [[738,556],[741,562],[757,619],[761,632],[869,246],[1229,640],[1236,664],[1245,695]]){
          try{
            const ray=new T.Raycaster();
            ray.setFromCamera(new T.Vector2((x+.5)/1280*2-1,(y+.5)/720*2-1),camera);
            rays.push({x,y,hits:ray.intersectObjects(scene.children,true).slice(0,5).map(({object:o, distance,point})=>({id:o.id,name:o.name,parent:o.parent?.name,material:o.material?.name,type:o.material?.type,distance,point:point.toArray()}))});
          }catch(e){rays.push({x,y,error:String(e)})}
        }
        return {objects,rays};
      })():null;
      window.__pipelineCaptured={colour,contact,packedDepth,final,background,boardKey:window.__boardProgrammeKey,boardResetCount:window.__boardResetCount??0,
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

async function wideFight(browser,still,control='production') {
  const page=await browser.newPage({viewport:{width:1280,height:900},reducedMotion:still?"reduce":"no-preference"});
  page.setDefaultTimeout(120000);
  const faults=[];
  page.on("pageerror",e=>faults.push(e.message));
  page.on("console",e=>{if(/GL_INVALID|shader error/i.test(e.text()))faults.push(e.text())});
  await installPipelineProbe(page,control);
  await page.goto(base+"main_menu.html");
  await page.evaluate(()=>RingmasterState.startCampaign({brand_name:"Floor Test",mode:"booker"}));
  await page.goto(base+"booking_board_v2.html");
  await page.click("#clearCard");
  await page.fill("#participants","Brick Atlas vs. L. Cross");
  await page.selectOption("#matchType",still?"Hardcore Match":"Singles Match");
  await page.fill("#winner","Brick Atlas");
  await page.click("#addSegment");
  await page.click("#watchShow");
  await page.waitForSelector("#ringside[open] canvas");
  const pause=async()=>{if(await page.textContent("#togglePlay")==="Pause")await page.click("#togglePlay")};
  await pause();
  const save=()=>page.evaluate(()=>RingmasterState.exportPrototypeSave().keys);
  const before=await save();
  await page.selectOption("#bout","0");
  await page.selectOption("#length","full");
  await page.click("#matchView");
  const start=Number(await page.locator("#chapter optgroup option").filter({hasText:"Fight at ringside"}).first().getAttribute("value"));
  const seek=async(t,angle,key,compare=false)=>{
    if(angle)await page.selectOption("#angle",angle);
    return page.locator("#timecode").evaluate((el,{t,key,compare})=>{
      window.__pipelineCapture=!!key;
      window.__backgroundProbe=key==="arena"||key==="impact";
      window.__pipelineCaptured=null;window.__keyLightCaptured=null;
      el.value=t;el.dispatchEvent(new Event("input"));
      window.__pipelineCapture=false;
      window.__backgroundProbe=false;
      if(!key)return;
      const canvas=document.querySelector("#ringside canvas");
      if(!window.__pipelineCaptured||!window.__keyLightCaptured)throw Error("wide capture missing: "+JSON.stringify(canvas.dataset));
      const full=canvas.getContext("2d").getImageData(0,0,1280,720).data;
      const region=canvas.getContext("2d").getImageData(0,100,1280,440).data;
      const shot={...window.__pipelineCaptured,...window.__keyLightCaptured,copy:full,region,
        state:window.__frameSceneStates.get(canvas)};
      const frames=window.__wideFrames||(window.__wideFrames=new Map());
      if(!compare){if(key==="arena")shot.appearance=canvas.toDataURL("image/png");frames.set(key,shot);return;}
      const a=frames.get(key);
      function diff(a,b,w){
        let changed=0,max=0,sum=0,first=[];
        for(let i=0;i<a.length;i+=4){
          let d=0,m=0;
          for(let c=0;c<4;c++){const x=Math.abs(a[i+c]-b[i+c]);m=Math.max(m,x);d+=x}
          if(d){changed++;if(first.length<20)first.push([i/4%w,Math.floor(i/4/w),m]);}
          max=Math.max(max,m);sum+=d;
        }
        return {changed,max,sum,first};
      }
      const result={sceneExact:JSON.stringify(a.state)===JSON.stringify(shot.state),
        uniformsExact:JSON.stringify(a.uniforms)===JSON.stringify(shot.uniforms),
        keyMatrixExact:JSON.stringify(a.keyMatrix)===JSON.stringify(shot.keyMatrix),boardKeyExact:a.boardKey===shot.boardKey,boardKey:shot.boardKey,boardResetCountBefore:a.boardResetCount,boardResetCountAfter:shot.boardResetCount,
        glErrors:[a.glErrors,shot.glErrors,a.keyError,shot.keyError]};
      for(const name of ["keyDepth","colour","packedDepth","contact","final","copy","region"])
        result[name]=diff(a[name],shot[name],name==="keyDepth"?1024:name==="contact"?640:1280);
      let originalSampleDifferences=0;
      for(let i=0;i<a.region.length;i+=4*97)
        if(a.region[i]+a.region[i+1]+a.region[i+2]!==region[i]+region[i+1]+region[i+2])originalSampleDifferences++;
      result.originalSampleDifferences=originalSampleDifferences;
      if(a.background&&shot.background){
        const old=a.background.objects, now=shot.background.objects, changed=[];
        for(const id of new Set([...Object.keys(old),...Object.keys(now)])){
          const u=old[id],v=now[id];
          if(JSON.stringify(u)===JSON.stringify(v))continue;
          const fields=[];
          if(u&&v)for(const k of Object.keys(u))if(JSON.stringify(u[k])!==JSON.stringify(v[k])){
            if(k==="material"){
              const details={};
              for(const part of ["props","uniforms"]){
                const p=u.material?.[part]??{},q=v.material?.[part]??{};
                for(const name of new Set([...Object.keys(p),...Object.keys(q)]))if(JSON.stringify(p[name])!==JSON.stringify(q[name]))
                  details[part+"."+name]=[p[name],q[name]];
              }
              fields.push({k,details,oldId:u.material?.uuid,newId:v.material?.uuid});
            } else fields.push({k,before:u[k],after:v[k]});
          }
          changed.push({id,name:u?.name??v?.name,parent:u?.parent??v?.parent,fields});
        }
        result.backgroundState={total:changed.length,changed:changed.slice(0,30),rays:shot.background.rays};
      }
      if(key==="arena")result.appearance={before:a.appearance,after:canvas.toDataURL("image/png")};
      return result;
    },{t,key,compare});
  };
  await seek(start+9);
  await page.click("#risk3D");
  await page.waitForSelector('#ringside canvas[data-scene="3d"]');
  await pause();
  for(let s=.4;s<17;s+=1.1)await seek(start+s,"broadcast");
  await seek(start+9,"broadcast");
  const results=[];
  for(const angle of ["impact","hard","mat","arena","overhead","orbit"]){
    await seek(start+.2,angle);
    await seek(start+8.9,angle,angle);
    const paused=await seek(start+8.9,undefined,angle,true);
    assert.equal(paused.boardKeyExact,true,'unchanged programme key');
    assert.equal(paused.boardResetCountBefore,paused.boardResetCountAfter,'unchanged programme must not repaint');
    if(control!=='legacy-board')assert.ok(paused.boardResetCountAfter>0,'actual board reset called');
    await seek(start+3);
    const r=await seek(start+8.9,undefined,angle,true);
    assert.equal(r.sceneExact,true);
    assert.equal(r.uniformsExact,true);
    assert.equal(r.keyMatrixExact,true);
    assert.equal(r.boardKeyExact,true);
    assert.deepEqual(r.glErrors,[0,0,0,0]);
    if(r.appearance&&process.env.PIPELINE_SCREENSHOTS){const fs=require('node:fs'),path=require('node:path');for(const [phase,data] of Object.entries(r.appearance))fs.writeFileSync(path.join(process.env.PIPELINE_SCREENSHOTS,'wide-'+control+'-'+(still?'reduce':'motion')+'-'+phase+'.png'),Buffer.from(data.split(',')[1],'base64'));}
    delete r.appearance;
    results.push({angle,...r});
    if(angle==="arena"){
      for(let i=0;i<3;i++){await seek(start+3);const repeat=await seek(start+8.9,undefined,angle,true);assert.equal(repeat.sceneExact,true);delete repeat.appearance;results.push({angle:"arena-"+i,...repeat});}
      if(control!=="production")break;
    }
  }
  assert.deepEqual(await save(),before);
  assert.deepEqual(faults,[]);
  await page.close();
  console.log("WIDE FIGHT EVIDENCE",JSON.stringify({control,still,results}));
  for(const r of results){
    assert.equal(r.sceneExact,true);assert.equal(r.uniformsExact,true);assert.equal(r.keyMatrixExact,true);assert.equal(r.boardKeyExact,true);
    assert.deepEqual(r.glErrors,[0,0,0,0]);assert.equal(r.originalSampleDifferences,0);
    if(control!=="legacy-board")for(const k of ["keyDepth","colour","packedDepth","contact","final","copy","region"])assert.equal(r[k].changed,0,`bit-exact ${control} ${r.angle} ${k}`);
  }
  if(control==="legacy-board")assert.ok(results.some(r=>r.angle==="arena"&&r.region.changed>0&&r.colour.changed>0),"prior board repaint must reproduce instability");
}

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||"/usr/bin/chromium",args:["--no-sandbox","--enable-unsafe-swiftshader"]});
  try {
    for(const control of ["production","legacy-mark"]){
      const results=await Promise.all([walkout(browser,control,false),walkout(browser,control,true)]);
      for(const r of results)console.log("PIPELINE EVIDENCE",JSON.stringify(r));
    }
    await wideFight(browser,false,'production');
    await wideFight(browser,true,'production');
    await wideFight(browser,false,'legacy-board');
    await wideFight(browser,false,'fallback-board');
    await wideFight(browser,true,'fallback-board');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
