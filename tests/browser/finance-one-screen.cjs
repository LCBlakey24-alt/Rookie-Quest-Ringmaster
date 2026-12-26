const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path");
const {chromium}=require("playwright");
const base=process.env.RINGMASTER_URL||"http://127.0.0.1:3000/ui/";
(async()=>{
 const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:["--no-sandbox"]});
 try{
  // One genuine settled Booker show produces the actual income/expense ledger.
  const seed=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:"reduce"});
  seed.on("dialog",d=>d.accept());
  await seed.goto(base+"main_menu.html");
  await seed.evaluate(()=>{RingmasterState.startCampaign({brand_name:"Finance ledger test",mode:"booker",starting_cash:200000});RingmasterState.setWeek(5);});
  await seed.goto(base+"booking_board_v2.html");
  await seed.locator("#resetDefault").click();
  await seed.locator("#runShow").click();
  await seed.waitForURL("**/post_show_report_v2.html");
  await seed.locator("#advanceWeek").click();
  await seed.waitForURL("**/campaign_dashboard.html");
  const settled=await seed.evaluate(()=>RingmasterState.getShowHistory().find(s=>s.week===5));
  assert.ok(settled.ledger.length>5,"real ledger");
  assert.equal(settled.ledger.reduce((sum,r)=>sum+r.amount,0),settled.fallout.cash);
  await seed.goto(base+"finances.html");
  // Supplemental fictional historical sponsorship records exercise list
  // pagination through the real relationship calculation, not invented UI data.
  await seed.evaluate(()=>RingmasterState.addShowHistoryEntry({id:"test-sponsor-history",week:1,overall:70,card:[],fallout:{cash:0},sponsors:{lines:RingmasterSponsors.SPONSORS.slice(0,7).map(s=>({sponsorId:s.id,outcome:"honoured",amount:s.fee}))}}));
  const saved=await seed.context().storageState();
  await seed.close();
  for(const [width,height] of [[1280,720],[1920,1080],[844,390],[915,412]]){
   const page=await browser.newPage({viewport:{width,height},storageState:saved,reducedMotion:"reduce",hasTouch:width<1000});
   const errors=[];page.on("pageerror",e=>errors.push(e.message));page.on("dialog",d=>d.accept());
   await page.addInitScript(tv=>{
     window.mockPad={id:"finance pad",index:0,connected:true,mapping:"standard",axes:[0,0,0,0],buttons:Array.from({length:16},()=>({pressed:false,value:0}))};
     Object.defineProperty(navigator,"getGamepads",{value:()=>mockPad.connected?[mockPad]:[]});
     localStorage.setItem("ringmaster_settings",JSON.stringify({tvMode:tv,reduceMotion:true}));
   },width===1920);
   await page.goto(base+"finances.html");
   await page.waitForFunction(()=>!!window.RingmasterPad);
   const fit=async label=>{
    const sizes=await page.evaluate(()=>({w:document.documentElement.scrollWidth,h:document.documentElement.scrollHeight,vw:innerWidth,vh:innerHeight,
      inner:[...document.querySelectorAll(".rm-nav,.office,[data-finance-pane]")].filter(e=>e.getClientRects().length).map(e=>({el:e.id||e.className,w:e.clientWidth,sw:e.scrollWidth,h:e.clientHeight,sh:e.scrollHeight})),
      controls:[...document.querySelectorAll(".office button:not(:disabled),.office a")].filter(e=>e.getClientRects().length).map(e=>({name:e.textContent.trim()||e.id,r:e.getBoundingClientRect()})).filter(({r})=>r.left<0||r.top<0||r.right>innerWidth+1||r.bottom>innerHeight+1).map(x=>x.name)}));
    assert.ok(sizes.w<=width+1&&sizes.h<=height+1,label+" root "+JSON.stringify(sizes));
    assert.ok(sizes.inner.every(x=>x.sw<=x.w+1&&x.sh<=x.h+1),label+" inner "+JSON.stringify(sizes.inner));
    assert.deepEqual(sizes.controls,[],label+" controls");
   };
   const shot=async label=>{if(process.env.FINANCE_SCREENSHOTS){fs.mkdirSync(process.env.FINANCE_SCREENSHOTS,{recursive:true});await page.screenshot({path:path.join(process.env.FINANCE_SCREENSHOTS,width+"x"+height+"-"+label+".png")});}};
   const tab=async name=>{await page.locator("[data-finance-tab="+name+"]").click();assert.equal(await page.locator("[data-finance-tab="+name+"]").getAttribute("aria-pressed"),"true");await fit(name);};
   await fit("overview");await shot("overview");
   assert.equal(Number(await page.locator("[data-finance-net]").getAttribute("data-finance-net")),settled.fallout.cash);
   assert.equal(Number(await page.locator("[data-finance-inflows]").getAttribute("data-finance-inflows")),settled.ledger.reduce((n,r)=>n+Math.max(0,r.amount),0));
   assert.equal(Number(await page.locator("[data-finance-outflows]").getAttribute("data-finance-outflows")),settled.ledger.reduce((n,r)=>n+Math.max(0,-r.amount),0));
   async function allPages(selector,attribute,label){
    const expected=await page.locator(selector).count(),seen=new Set();
    for(let i=0;i<expected+1;i++){
      for(const row of await page.locator(selector+":visible").all()){
        const id=await row.getAttribute(attribute);assert.ok(!seen.has(id),label+" duplicate");seen.add(id);
      }
      await fit(label+" page "+i);
      if(!await page.locator("#financePages").isVisible()||await page.locator("#financeNext").isDisabled())break;
      await page.locator("#financeNext").click();
    }
    assert.equal(seen.size,expected,label+" all records reachable");
    return expected;
   }
   await tab("ledger");await shot("ledger");
   assert.deepEqual(await page.locator("[data-finance-record]").evaluateAll(rows=>rows.map(r=>({id:r.dataset.ledgerId,amount:Number(r.dataset.ledgerAmount)}))),settled.ledger.map(r=>({id:r.id,amount:r.amount})));
   assert.equal(await allPages("[data-finance-record]","data-finance-record","ledger"),settled.ledger.length);
   await tab("sponsors");await shot("sponsors");assert.ok(await allPages("[data-sponsor-id]","data-sponsor-id","sponsors")>=7);
   await tab("tv");await shot("tv");
   await tab("owner");assert.match(await page.locator("#financeOwner").textContent(),/promoter/);
   await tab("loan");assert.ok(await page.locator("#takeLoan").isVisible());
   await tab("wages");assert.ok(await page.locator("#cutWages").isVisible());
   await tab("release");assert.equal(await allPages("[data-release-row]","data-release-row","release"),8);
   // Controller moves the actual tab focus and activates it, keeping layout bounded.
   await page.locator("[data-finance-tab=ledger]").focus();
   const frame=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   await page.evaluate(()=>mockPad.buttons[0].pressed=true);await frame();
   await page.evaluate(()=>mockPad.buttons[0].pressed=false);await frame();
   assert.equal(await page.locator("[data-finance-tab=ledger]").getAttribute("aria-pressed"),"true");
   await fit("controller ledger");
   if(width<1000){const focus=await page.locator("[data-finance-tab=ledger]").evaluate(el=>({current:document.activeElement===el,halo:parseFloat(getComputedStyle(el).outlineOffset),outline:parseFloat(getComputedStyle(el).outlineWidth)}));assert.ok(focus.current&&focus.halo<0&&focus.outline>=4,"visible focus stays inside compact tabs");}
   await shot("controller");
   await page.keyboard.press("Tab");await fit("keyboard");
   // Owner objectives come through the existing GM policy, not a second model.
   await page.evaluate(()=>{RingmasterState.startCampaign({brand_name:"GM finance test",mode:"gm",starting_cash:100000});RingmasterState.setCampaignState({...RingmasterState.getCampaignState(),cash:-20000});RingmasterState.setBookingCard([]);});
   await page.reload();await tab("owner");await shot("owner");
   const confidence=await page.evaluate(()=>RingmasterOwner.progress().confidence);
   assert.equal(Number(await page.locator("[data-owner-confidence]").getAttribute("data-owner-confidence")),confidence);
   const moneyObjective=await page.evaluate(()=>RingmasterOwner.progress().objectives.find(o=>o.id==="money"));
   assert.equal(await page.locator("[data-owner-objective=money] b").textContent(),await page.evaluate(actual=>actual===null?"Awaiting results":RingmasterFinance.money(actual),moneyObjective.actual));
   assert.equal(await allPages("[data-owner-objective]","data-owner-objective","owner"),3);
   if(width===1280){
     await tab("wages");const payBefore=await page.evaluate(()=>RingmasterRoster.payroll().total);await page.locator("#cutWages").click();
     await page.waitForFunction(()=>document.getElementById("financeMessage").textContent.includes("Wages cut"));
     assert.ok(await page.evaluate(()=>RingmasterRoster.payroll().total)<payBefore);await fit("wages result");
     await tab("loan");const cashBefore=await page.evaluate(()=>RingmasterState.getCampaignState().cash);
     await page.locator("#takeLoan").click();await page.waitForFunction(()=>document.getElementById("financeMessage").textContent.includes("bank lent"));
     assert.equal(await page.evaluate(()=>RingmasterState.getCampaignState().cash),cashBefore+50000);
     assert.ok(await page.locator("#takeLoan").isDisabled());await fit("loan result");
     await tab("release");
     let release=page.locator("[data-release]:enabled:visible").first();
     for(let i=0;i<8&&!await release.count();i++){if(await page.locator("#financeNext").isDisabled())break;await page.locator("#financeNext").click();}
     assert.ok(await release.count(),"eligible wrestler");
     const who=await release.getAttribute("data-release"),offer=await page.evaluate(name=>RingmasterFinance.releaseOffer(name),who),rosterBefore=await page.evaluate(()=>RingmasterState.getRoster().length),moneyBefore=await page.evaluate(()=>RingmasterState.getCampaignState().cash);
     await release.click();await page.waitForFunction(()=>document.getElementById("financeMessage").textContent.includes("has been released"));
     assert.equal(await page.evaluate(()=>RingmasterState.getRoster().length),rosterBefore-1);assert.equal(await page.evaluate(()=>RingmasterState.getCampaignState().cash),moneyBefore-offer.severance);await fit("release result");
     // Existing TV eligibility policy and real signature flow.
     await page.evaluate(()=>{RingmasterState.startCampaign({brand_name:"TV finance test",mode:"booker",starting_cash:300000});RingmasterState.setCampaignState({...RingmasterState.getCampaignState(),popularity:78});for(let w=1;w<=4;w++)RingmasterState.addShowHistoryEntry({id:"tv-"+w,week:w,overall:70,card:[],fallout:{cash:0}});RingmasterState.setWeek(5);});
     await page.reload();await tab("tv");await page.locator("#acceptTv").click();await page.waitForFunction(()=>!!document.querySelector("[data-tv-deal]"));assert.equal(await page.evaluate(()=>RingmasterTv.read().deal.fee),5000);await fit("TV result");
   }
   assert.deepEqual(errors,[]);
   console.log(width+"x"+height+": "+settled.ledger.length+" genuine ledger entries, sponsors, owner, rescue and controller passed");
   await page.close();
  }
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
