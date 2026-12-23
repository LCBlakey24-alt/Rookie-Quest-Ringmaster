// Exercise the actual booker/GM match viewer, animations and replay with safe
// stage lighting in both motion preferences. Disposable careers only.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = process.env.RINGMASTER_URL || "http://127.0.0.1:3000/ui/";
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
    args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
  });
  try {
    for (const [mode,reducedMotion] of [["booker","no-preference"],["gm","reduce"]]) {
      const page = await browser.newPage({ viewport:{width:1280,height:900}, reducedMotion });
      page.setDefaultTimeout(60000);
      const errors=[];
      page.on("pageerror",e=>errors.push(e.message));
      await page.goto(base+"main_menu.html");
      await page.evaluate(mode => RingmasterState.startCampaign({brand_name:"Stage Comfort Test",mode}),mode);
      await page.goto(base+"booking_board_v2.html");
      await page.click("#clearCard");
      await page.fill("#participants","Brick Atlas vs. J. Strike");
      assert.equal(await page.isVisible("#winner"),mode==="booker");
      if(mode==="booker") {
        await page.fill("#winner","Brick Atlas");
        await page.selectOption("#finish","Clean Pinfall");
      }
      await page.click("#addSegment");
      await page.click("#watchShow");
      await page.waitForSelector('#ringside[open] canvas[data-scene="cards"]');
      await page.selectOption("#bout","0"); // past the show opening
      if(await page.textContent("#togglePlay")==="Pause") await page.click("#togglePlay");
      const snapshot=()=>page.evaluate(()=>RingmasterState.exportPrototypeSave().keys);
      const before=await snapshot();
      await page.selectOption("#length","full");
      await page.click("#matchView");
      await page.click("#risk3D");
      await page.waitForSelector('#ringside canvas[data-scene="3d"]');
      if(await page.textContent("#togglePlay")==="Pause") await page.click("#togglePlay");
      assert.equal(await page.textContent("#togglePlay"),"Play");
      await page.selectOption("#angle","arena");
      // Fixed playback step, actual 1280x720 camera output, excluding captions.
      const range=page.locator("#timecode");
      const frame=async t=>range.evaluate((el,t)=>{
        el.value=t;el.dispatchEvent(new Event("input"));
        const canvas=document.querySelector("#ringside canvas");
        const {data}=canvas.getContext("2d").getImageData(0,0,1280,720);
        const sampled=[];
        for(let y=112;y<600;y+=16)for(let x=24;x<1260;x+=16) {
          const i=(y*1280+x)*4;
          sampled.push(Math.round(.2126*data[i]+.7152*data[i+1]+.0722*data[i+2]));
        }
        return {sampled,scene:canvas.dataset.scene,quality:canvas.dataset.quality,action:canvas.dataset.action};
      },t);
      const check=async (times,label)=>{
        let prev,maxMean=0,maxBroad=0;
        for(const t of times){
          const f=await frame(t);
          assert.equal(f.scene,"3d");
          assert.equal(f.quality,"full");
          if(label==="entrance") assert.equal(f.action,"entrance");
          const pixels=f.sampled;
          assert.ok(Math.max(...pixels)-Math.min(...pixels)>40,"nonblank frame");
          if(prev){
            const delta=pixels.map((v,i)=>v-prev[i]);
            const mean=Math.abs(delta.reduce((a,b)=>a+b,0)/delta.length);
            const rise=delta.filter(v=>v>25).length/delta.length;
            const fall=delta.filter(v=>v< -25).length/delta.length;
            maxMean=Math.max(maxMean,mean);
            maxBroad=Math.max(maxBroad,rise,fall);
          }
          prev=pixels;
        }
        console.log(mode,reducedMotion,label,"max mean luminance step",maxMean.toFixed(2),"max broad rise/fall",maxBroad.toFixed(3));
        // Guard broad flashes rather than local sparks, audience or athlete motion.
        assert.ok(maxMean<7.5,label+" frame-wide luminance jump");
        assert.ok(maxBroad<.3,label+" large part of picture flashed");
      };
      // The first entrance starts at 1.5 s. The branch previously fired a
      // 10 Hz strobe from 2.70..3.40. The visual pyro cue is still at 2.78.
      const entranceTimes=Array.from({length:25},(_,i)=>2.60+i/30);
      await check(entranceTimes,"entrance");
      const still=await frame(3.05);
      await frame(3.38);
      assert.deepEqual(await frame(3.05),still,"seeking re-creates entrance picture");

      await page.selectOption("#length","short");
      await check(Array.from({length:20},(_,i)=>20.05+i/30),"finish");
      await frame(22.04);
      const prior=await frame(22.04);
      // Start and return from half-speed impact replay in a single event task.
      const replay=await page.evaluate(()=>{
        const select=document.querySelector("#chapter");
        select.value="replay";select.dispatchEvent(new Event("change"));
        const state=[document.querySelector("#angle").value,document.querySelector("#speed").value,
          document.querySelector("#togglePlay").textContent,document.querySelector("#timecode").disabled];
        document.querySelector("#togglePlay").click();
        return state;
      });
      assert.deepEqual(replay,["impact",".5","Back",true]);
      assert.deepEqual(await frame(22.04),prior,"replay returns to the same frame");
      await page.click("#finish");
      const result=await page.textContent(".rm-announcement");
      if(mode==="booker") assert.match(result,/Brick Atlas wins/);
      assert.deepEqual(await snapshot(),before,"viewer did not alter booked outcome or save");
      assert.deepEqual(errors,[]);
      console.log("PASS",mode,reducedMotion,result);
      await page.close();
    }
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
