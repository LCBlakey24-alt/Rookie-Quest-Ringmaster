// Actual fictional booking and renderer entry point. Tests locomotion and
// recorded results, while reduced motion avoids unrelated stage effects.
const assert=require("node:assert/strict");
const {chromium}=require("playwright");
const base=process.env.RINGMASTER_URL||"http://127.0.0.1:3000/ui/";
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||"/usr/bin/chromium",args:["--no-sandbox","--enable-unsafe-swiftshader"]});
  try{
    const page=await browser.newPage({viewport:{width:1280,height:900},reducedMotion:"reduce"});
    const errors=[];page.on("pageerror",e=>errors.push(e.message));
    await page.goto(base+"main_menu.html");
    await page.evaluate(()=>RingmasterState.startCampaign({brand_name:"Footwork Test",mode:"gm"}));
    await page.goto(base+"booking_board_v2.html");
    await page.click("#clearCard");
    await page.fill("#participants","Brick Atlas vs. J. Strike");
    assert.equal(await page.isVisible("#winner"),false);
    await page.click("#addSegment");
    await page.click("#watchShow");
    await page.waitForSelector('#ringside[open] canvas[data-scene="cards"]');
    const snapshot=()=>page.evaluate(()=>RingmasterState.exportPrototypeSave().keys);
    const before=await snapshot();
    await page.selectOption("#length","full");
    await page.click("#matchView");
    await page.click("#risk3D");
    await page.waitForSelector('#ringside canvas[data-scene="3d"]',{timeout:60000});
    await page.selectOption("#angle","arena");
    const options=await page.locator("#chapter option").evaluateAll(a=>a.map(el=>({value:el.value,label:el.textContent})));
    // Consecutive key moments normally contain many real handovers.
    const moments=options.filter(o=>Number(o.value)>30 && Number(o.value)<80 && !/bell|pin|finish|victory/i.test(o.label));
    assert.ok(moments.length>=3,JSON.stringify(moments));
    const time=Number(moments[1].value);
    async function frame(t){
      return page.locator("#timecode").evaluate((el,t)=>{
        el.value=t;el.dispatchEvent(new Event("input"));
        const c=document.querySelector("#ringside canvas"),data=c.getContext("2d").getImageData(80,110,1120,510).data;
        let hash=2166136261,light=0,dark=0;
        for(let j=0;j<data.length;j+=64){hash=Math.imul(hash^data[j],16777619)>>>0;light+=data[j]>80;dark+=data[j]<35}
        return {hash,light,dark,scene:c.dataset.scene,action:c.dataset.action,caption:c.getAttribute("aria-label")};
      },t);
    }
    const prior=await frame(time-.18),entry=await frame(time+.03),next=await frame(time+.22);
    assert.equal(next.scene,"3d");
    assert.ok(prior.light>200&&prior.dark>200,"not blank");
    assert.notEqual(prior.hash,next.hash,"the actors move");
    assert.deepEqual(await frame(time+.03),entry,"seek reinstates the picture at exactly the same frame");
    // Play through the selected handover at both speeds. Return to the same
    // paused seek and the same view. No career mutations should occur.
    for(const speed of [".25","1"]){
      await page.selectOption("#speed",speed);
      await frame(time-.18);
      await page.click("#togglePlay");
      await page.waitForFunction(t=>Number(document.querySelector("#timecode").value)>=t,time-.14,{timeout:60000});
      await page.evaluate(()=>{const b=document.querySelector("#togglePlay");if(b.textContent==="Pause")b.click()});
      assert.equal(await page.textContent("#togglePlay"),"Play");
      assert.deepEqual(await frame(time+.03),entry);
    }
    if(process.env.RINGMASTER_FOOT_SCREENSHOT)await page.screenshot({path:process.env.RINGMASTER_FOOT_SCREENSHOT,fullPage:true});
    await page.click("#finish");
    const result=await page.textContent(".rm-announcement");
    assert.match(result,/win|Draw|No contest/);
    assert.deepEqual(await snapshot(),before,"locked GM career unchanged");
    assert.deepEqual(errors,[]);
    console.log("Actual 3D GM handover",moments[1],"from",prior.action,"to",next.action,"result",result);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
