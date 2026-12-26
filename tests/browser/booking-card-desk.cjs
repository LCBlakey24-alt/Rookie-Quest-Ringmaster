const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path");
const {chromium}=require("playwright");
const base=process.env.RINGMASTER_URL||"http://127.0.0.1:3000/ui/";
(async()=>{
 const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:["--no-sandbox"]});
 try{
  for(const [width,height] of [[1280,720],[1920,1080],[844,390],[915,412]]){
   const page=await browser.newPage({viewport:{width,height},hasTouch:width<1000,reducedMotion:"reduce"});
   page.on("dialog",d=>d.dismiss());
   const errors=[];page.on("pageerror",e=>errors.push(e.message));
   await page.addInitScript(()=>{
    window.mockPad={id:"booking pad",index:0,connected:true,mapping:"standard",axes:[0,0,0,0],buttons:Array.from({length:16},()=>({pressed:false,value:0}))};
    Object.defineProperty(navigator,"getGamepads",{value:()=>mockPad.connected?[mockPad]:[]});
   });
   await page.goto(base+"main_menu.html");
   await page.evaluate(tv=>{RingmasterState.startCampaign({brand_name:"Booking desk test",mode:"gm",starting_cash:200000});localStorage.setItem("ringmaster_settings",JSON.stringify({tvMode:tv,reduceMotion:true}));},width>=1900);
   await page.goto(base+"booking_board_v2.html");
   await page.locator("#resetDefault").click();
   await page.waitForFunction(()=>!!window.RingmasterPad);
   const card=()=>page.evaluate(()=>RingmasterState.getBookingCard());
   const before=await card();assert.ok(before.length>1);
   await page.locator("#focusOrder").click();
   const fit=async label=>{
    const sizes=await page.evaluate(()=>({w:document.documentElement.scrollWidth,h:document.documentElement.scrollHeight,vw:innerWidth,vh:innerHeight,
      inner:[...document.querySelectorAll(".rm-nav,.layout main,#segments")].filter(e=>e.getClientRects().length).map(e=>({el:e.id||e.className,w:e.clientWidth,sw:e.scrollWidth,h:e.clientHeight,sh:e.scrollHeight})),
      controls:[...document.querySelectorAll(".wrap button:not(:disabled),.wrap a")].filter(e=>e.getClientRects().length).map(e=>({label:e.textContent.trim()||e.id,r:e.getBoundingClientRect()})).filter(({r})=>r.left<0||r.top<0||r.right>innerWidth+1||r.bottom>innerHeight+1).map(x=>x.label)}));
    assert.ok(sizes.w<=width+1&&sizes.h<=height+1,label+" root "+JSON.stringify(sizes));
    assert.ok(sizes.inner.every(x=>x.sw<=x.w+1&&x.sh<=x.h+1),label+" inner "+JSON.stringify(sizes.inner));
    assert.deepEqual(sizes.controls,[],label+" controls");
   };
   const shot=async label=>{if(process.env.BOOKING_SCREENSHOTS){fs.mkdirSync(process.env.BOOKING_SCREENSHOTS,{recursive:true});await page.screenshot({path:path.join(process.env.BOOKING_SCREENSHOTS,width+"x"+height+"-"+label+".png")});}};
   await fit("first card");await shot("order");
   assert.ok(await page.locator("#runShow").isVisible());assert.ok(await page.locator("#watchShow").isVisible());assert.ok(await page.locator("#saveCard").isVisible());
   for(let i=0;i<before.length;i++){
    const visible=page.locator("#segments article.card:visible");
    assert.equal(await visible.count(),1);
    assert.equal(await visible.locator("[data-edit]").getAttribute("data-edit"),String(i));
    assert.match(await page.locator("#deskPage").textContent(),new RegExp("Segment "+(i+1)+" of "+before.length));
    await fit("record "+i);
    if(width<1000){
      await page.locator("#deskDetails").click();
      assert.ok(await visible.locator(".seg-head").isHidden());
      assert.ok(await visible.locator(".meter").isVisible());
      await fit("analysis "+i);
      if(i===before.length-1)await shot("analysis");
      await page.locator("#deskDetails").click();
      assert.ok(await visible.locator(".seg-head").isVisible());
    }
    if(i<before.length-1)await page.locator("#deskNext").click();
   }
   assert.deepEqual(await card(),before,"paging must not modify the running order");
   await page.locator("#deskOverview").click();assert.equal(await page.locator("#segments article.card:visible").count(),0);await fit("overview");await shot("overview");
   if(width<1000){await page.locator("#deskDetails").click();assert.ok(await page.locator("#workload").isVisible());assert.ok(await page.locator(".kpis").isHidden());await fit("show context");await shot("context");await page.locator("#deskDetails").click();}
   await page.locator("#deskOverview").click();
   // Reorder using the established controls, then undo via the inverse move.
   await page.locator("#segments article.card:visible [data-up]").click();
   const moved=await card();assert.equal(moved[moved.length-2].name,before[before.length-1].name);
   await page.locator("#segments article.card:visible [data-down]").click();assert.deepEqual(await card(),before);
   // A controller activation uses the genuine Previous button, not a simulated page setter.
   await page.locator("#deskPrev").focus();
   const frame=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   await page.evaluate(()=>mockPad.buttons[0].pressed=true);await frame();
   await page.evaluate(()=>mockPad.buttons[0].pressed=false);await frame();
   assert.match(await page.locator("#deskPage").textContent(),new RegExp("Segment "+(before.length-1)+" of"));
   await fit("controller");
   if(width<1000){const focus=await page.locator("#deskPrev").evaluate(el=>({current:document.activeElement===el,halo:parseFloat(getComputedStyle(el).outlineOffset),outline:parseFloat(getComputedStyle(el).outlineWidth)}));assert.ok(focus.current&&focus.halo<0&&focus.outline>=4,"visible focus stays within compact action and away from the hint");}
   await shot("controller");
   await page.keyboard.press("Tab");await fit("keyboard");
   await page.locator("#deskEdit").click();
   assert.equal(await page.locator("body").evaluate(e=>e.classList.contains("booking-card-desk")),false);
   assert.ok(await page.locator("#name").isVisible());assert.ok(await page.locator("#venueChoice").isVisible());
   assert.deepEqual(await card(),before);
   assert.deepEqual(errors,[]);
   console.log(width+"x"+height+": "+before.length+" genuine order records, reorder/undo and controller passed");
   await page.close();
  }
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
