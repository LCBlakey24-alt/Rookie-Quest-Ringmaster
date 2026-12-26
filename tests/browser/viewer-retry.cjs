// A transient WebGL2 allocation failure must not poison this show's 3D viewer.
// Serve this checkout, then run with CHROMIUM_PATH pointing at a Chromium binary.
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path");
const {chromium}=require("playwright");
const base=process.env.RINGMASTER_URL||"http://127.0.0.1:3000/ui/";
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||"/usr/bin/chromium",headless:true,args:["--no-sandbox","--enable-unsafe-swiftshader","--mute-audio"]});
  try {
    const page=await browser.newPage({reducedMotion:"reduce",viewport:{width:1280,height:720}});
    page.setDefaultTimeout(45000);
    await page.addInitScript(()=>{
      const native=HTMLCanvasElement.prototype.getContext;
      window.webglRequests=0;
      HTMLCanvasElement.prototype.getContext=function(type,...args){
        if(type==="webgl2"&&++window.webglRequests===1)return null;
        const context=native.call(this,type,...args);
        if(type==="webgl2"&&context)window.viewerGL=context;
        return context;
      };
    });
    const shot=async label=>{if(process.env.VIEWER_SCREENSHOTS){fs.mkdirSync(process.env.VIEWER_SCREENSHOTS,{recursive:true});await page.screenshot({path:path.join(process.env.VIEWER_SCREENSHOTS,label+".png")});}};
    await page.goto(base+"main_menu.html");
    await page.evaluate(()=>{
      RingmasterState.startCampaign({brand_name:"Retry Test Wrestling",mode:"gm",starting_cash:200000});
      localStorage.setItem("ringmaster_settings",JSON.stringify({reduceMotion:true,sound:false,voice:false}));
    });
    await page.goto(base+"booking_board_v2.html");
    await page.locator("#resetDefault").click();
    await page.goto(base+"post_show_report_v2.html");
    await page.locator("#playMatches").click();
    await page.waitForSelector('#ringside[open] canvas[data-scene="cards"]');
    const before=await page.evaluate(()=>RingmasterState.exportPrototypeSave().keys);
    const try3D=async()=>{
      await page.locator("#matchView").click();
      await page.locator("#risk3D").click();
    };
    await try3D();
    await page.waitForSelector("#viewStatus:not([hidden])");
    assert.equal(await page.locator("#ringside canvas").getAttribute("data-scene"),"cards");
    assert.equal(await page.evaluate(()=>webglRequests),1,"first transient failure occurred");await shot("first-fallback");
    await try3D();
    // Waiting on the allocation count distinguishes an actual retry from a
    // cached failure even if slow software WebGL takes time to render.
    try{await page.waitForFunction(()=>webglRequests>1,{},{timeout:14000});}
    catch{assert.fail("Second Try 3D reused the failed initialization; no new WebGL2 allocation");}
    await page.waitForSelector('#ringside[open] canvas[data-scene="3d"]');
    await page.selectOption("#length","full");
    const seek=async value=>page.locator("#timecode").evaluate((input,value)=>{input.value=value;input.dispatchEvent(new Event("input",{bubbles:true}));},value);
    await seek(15.8);
    await page.waitForSelector('#ringside canvas[data-camera="ring"]');
    await shot('second-real-3d');
    const allocated=await page.evaluate(()=>webglRequests);
    // Actively lose the loaded GPU context, as can happen when backgrounded
    // or when the device is under graphics-memory pressure.
    const lost=await page.evaluate(()=>{
      const ext=window.viewerGL?.getExtension("WEBGL_lose_context");
      if(!ext)return false;
      ext.loseContext();return true;
    });
    assert.ok(lost,"software WebGL exposes the context-loss extension");
    await page.waitForFunction(()=>window.viewerGL.isContextLost());
    await seek(16.1);
    await page.waitForSelector("#viewStatus:not([hidden])");
    assert.equal(await page.locator("#ringside canvas").getAttribute("data-scene"),"cards");
    await try3D();
    await page.waitForFunction(previous=>webglRequests>previous,allocated);
    await page.waitForSelector('#ringside[open] canvas[data-scene="3d"]');
    await shot("third-real-3d");
    await page.locator("#returnReport").click();
    assert.deepEqual(await page.evaluate(()=>RingmasterState.exportPrototypeSave().keys),before,"viewer retry does not mutate the career");
    console.log("PASS: allocation failure and active context loss each fall back to cards; explicit retry renders 3D again; no save mutation");
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
