// Browser acceptance gate for converted routes, not a blanket assertion about all pages.
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path");
const {chromium}=require("playwright");
const base=process.env.RINGMASTER_URL||"http://127.0.0.1:3000/ui/";
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||"/usr/bin/chromium",headless:true,args:["--no-sandbox","--disable-webgl"]});
  try{
    for(const [width,height,tv] of [[1280,720,false],[1920,1080,true]]){
      const page=await browser.newPage({viewport:{width,height},reducedMotion:"reduce"});
      page.on("dialog",d=>d.dismiss());
      const errors=[];page.on("pageerror",e=>errors.push(e.message));
      const go=f=>page.goto(base+f);
      const fit=async label=>{
        const sizes=await page.evaluate(()=>({w:document.documentElement.scrollWidth,h:document.documentElement.scrollHeight,vw:innerWidth,vh:innerHeight}));
        assert.ok(sizes.w<=sizes.vw+1&&sizes.h<=sizes.vh+1,`${label} ${width}x${height}: ${JSON.stringify(sizes)}`);
      };
      const shot=async label=>{if(process.env.SINGLE_SCREENSHOTS){fs.mkdirSync(process.env.SINGLE_SCREENSHOTS,{recursive:true});await page.screenshot({path:path.join(process.env.SINGLE_SCREENSHOTS,width+"x"+height+"-"+label+".png")});}};
      await go("main_menu.html");
      await page.evaluate(tv=>{RingmasterState.startCampaign({brand_name:"Single Screen Wrestling",mode:"gm",starting_cash:200000});localStorage.setItem("ringmaster_settings",JSON.stringify({tvMode:tv}));},tv);
      await page.reload();
      await fit("main menu");await shot("menu");
      for(const id of ["#newCareer","#continueCareer","#options","#loadCareer","#exportSave"])
        assert.ok(await page.locator(id).isVisible(),id);
      await go("campaign_dashboard.html");
      await page.waitForSelector("#hqTabs");
      await fit("HQ overview");await shot("hq");
      for(const tab of await page.locator("#hqTabs button:visible").all()){
        const name=await tab.getAttribute("data-screen-tab");
        await tab.click();await fit("HQ "+name);await shot("hq-"+name);
        assert.equal(await tab.getAttribute("aria-pressed"),"true");
        const panes=page.locator("[data-screen-pane]:visible");
        assert.ok((await panes.count())>0,name);
        for(const pane of await panes.all())assert.equal(await pane.getAttribute("data-screen-pane"),name);
      }
      await page.locator('[data-screen-tab="calendar"]').click();
      assert.equal(await page.locator("#calendarRows .cal-week:visible").count(),4);
      await go("select_brand.html");
      const total=Number((await page.locator("#count").textContent()).match(/\d+/)[0]);
      const seen=new Set();
      for(let pages=0;pages<30;pages++){
        await fit("brand list");if(pages===0)await shot("brands");
        for(const item of await page.locator("#grid [data-id]").all()){
          const id=await item.getAttribute("data-id");assert.ok(!seen.has(id),"duplicate "+id);seen.add(id);
        }
        if(await page.locator("#brandNext").isDisabled())break;
        await page.locator("#brandNext").click();
      }
      assert.equal(seen.size,total,"every brand reachable");
      await page.fill("#search","Royal British");
      assert.equal(await page.locator("#grid [data-id]").count(),1);
      assert.ok(await page.locator("#brandNext").isDisabled());
      await page.fill("#search","");
      await page.setViewportSize({width:390,height:844});
      // Resize/media-query events are dispatched on a rendering frame. Require the full portrait list within 1s; keep all original assertions.
      await page.waitForFunction(expected=>document.querySelectorAll("#grid [data-id]").length===expected,total,{timeout:1000});
      assert.equal(await page.locator("#grid [data-id]").count(),total,"portrait keeps the complete scrollable list");
      assert.equal(await page.locator("#brandPages").isVisible(),false);
      await page.setViewportSize({width,height});
      await go("booking_board_v2.html");
      await page.locator("#resetDefault").click();
      await go("post_show_report_v2.html");
      await page.locator("#playMatches").click();
      await page.waitForSelector("#ringside[open] canvas");
      for(const viewport of [{width,height},{width:844,height:390}]){
        await page.setViewportSize(viewport);
        const panel=await page.locator("#ringside[open]").evaluate(el=>({height:el.clientHeight,scroll:el.scrollHeight,width:el.clientWidth,scrollW:el.scrollWidth,canvasH:el.querySelector("canvas").getBoundingClientRect().height}));
        assert.ok(panel.scroll<=panel.height+1&&panel.scrollW<=panel.width+1&&panel.canvasH>80,JSON.stringify(panel));
        assert.ok(await page.locator("#returnReport").isVisible());await shot("viewer-"+viewport.width+"x"+viewport.height);
      }
      await page.locator("#returnReport").click();
      assert.deepEqual(errors,[]);
      await page.close();
    }
    console.log("One-screen menu, HQ, brand pagination, and landscape spectator viewport passed");
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1});
