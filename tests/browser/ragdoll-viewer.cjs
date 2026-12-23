// Actual browser: paused-by-default in both motion settings, same
// skinned renders on seek, and explicit quarter/normal playback.
const assert=require("node:assert/strict");
const {chromium}=require("playwright");
const base=process.env.RINGMASTER_URL||"http://127.0.0.1:3000/ui/";
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||"/usr/bin/chromium",args:["--no-sandbox","--enable-unsafe-swiftshader"]});
  try{
    for(const reducedMotion of ["no-preference","reduce"]){
      const page=await browser.newPage({viewport:{width:1280,height:900},reducedMotion});
      const errors=[];page.on("pageerror",e=>errors.push(e.message));
      await page.goto(base+"ragdoll_viewer.html");
      await page.waitForFunction(()=>window.ragdollViewer,undefined,{timeout:60000});
      const snapshot=()=>page.evaluate(()=>JSON.stringify({...localStorage}));
      const before=await snapshot();
      const result=await page.evaluate(()=>{
        const v=window.ragdollViewer, view=document.getElementById("view"),gl=view.getContext("webgl2");
        function pixels(){
          const data=new Uint8Array(view.width*view.height*4);gl.readPixels(0,0,view.width,view.height,gl.RGBA,gl.UNSIGNED_BYTE,data);
          let diff=0,lit=0,hash=2166136261,half=view.width/2;
          for(let y=0;y<view.height;y+=2)for(let x=0;x<half;x+=2){
            const a=(y*view.width+x)*4,b=a+4*half;
            const d=Math.abs(data[a]-data[b])+Math.abs(data[a+1]-data[b+1])+Math.abs(data[a+2]-data[b+2]);
            if(d>24)diff++;
            if(data[a]+data[a+1]+data[a+2]>90)lit++;
            hash=Math.imul(hash^data[b],16777619)>>>0;hash=Math.imul(hash^data[b+2],16777619)>>>0;
          }
          return {diff,lit,hash};
        }
        const at=dt=>{v.render(v.span.cue+dt);return pixels()};
        const state=v.state(),hold=at(0),mid=at(.25),end=at(.74);
        at(.1);const repeated=at(.25);
        return {state,hold,mid,end,repeated,duration:v.span.to-v.span.from};
      });
      assert.equal(result.state.playing,false);
      assert.equal(result.state.speed,reducedMotion==="reduce"?.25:1);
      assert.ok(result.hold.lit>1000);
      assert.ok(result.hold.diff<10,result.hold.diff);
      assert.ok(result.mid.diff>150,result.mid.diff);
      assert.ok(result.end.diff<10,result.end.diff);
      assert.deepEqual(result.mid,result.repeated);
      await page.click("#contact");
      const contact=await page.evaluate(()=>ragdollViewer.state().now);
      await page.click("#nextFrame");
      assert.ok(Math.abs(await page.evaluate(()=>ragdollViewer.state().now)-contact-1/60)<1e-6);
      await page.click("#backFrame");
      assert.ok(Math.abs(await page.evaluate(()=>ragdollViewer.state().now)-contact)<1e-6);
      const playback=async id=>{
        await page.click("#contact");await page.click(id);
        const chosen=await page.evaluate(()=>ragdollViewer.state().speed);
        await page.click("#play");
        await page.waitForFunction(()=>ragdollViewer.state().now>ragdollViewer.span.cue+.08,undefined,{timeout:10000});
        const state=await page.evaluate(()=>{if(ragdollViewer.state().playing)document.getElementById("play").click();return ragdollViewer.state()});
        assert.ok(!state.playing);
        assert.ok(state.now>contact+.08);
        return {chosen,advance:state.now-contact};
      };
      const quarter=await playback("#quarter"),normal=await playback("#normal");
      assert.equal(quarter.chosen,.25);assert.equal(normal.chosen,1);
      assert.equal(await snapshot(),before);
      assert.deepEqual(errors,[]);
      console.log(reducedMotion,JSON.stringify({mid:result.mid.diff,contact:result.hold.diff,after:result.end.diff,quarter,normal}));
      if(process.env.RAGDOLL_SCREENSHOTS&&reducedMotion==="no-preference"){
        await page.evaluate(()=>ragdollViewer.render(ragdollViewer.span.cue+.25));
        await page.screenshot({path:process.env.RAGDOLL_SCREENSHOTS+"/ragdoll-comparison.png",fullPage:true});
      }
      await page.close();
    }
    const fallback=await browser.newPage();
    await fallback.addInitScript(()=>{const old=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...a){if(t.startsWith("webgl"))return null;return old.call(this,t,...a)}});
    await fallback.goto(base+"ragdoll_viewer.html");
    await fallback.getByText("3D preview is unavailable.",{exact:false}).waitFor();
    assert.equal(await fallback.locator("#play").isDisabled(),true);
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
