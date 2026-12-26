const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const base = process.env.RINGMASTER_URL || "http://127.0.0.1:3000/ui/";
const artifacts = process.env.ROSTER_SCREENSHOTS;
(async()=>{
  const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:["--no-sandbox"]});
  try{
    for(const [width,height,tv] of [[1280,720,false],[1920,1080,true],[844,390,false],[915,412,false]]){
      const page=await browser.newPage({viewport:{width,height},reducedMotion:"reduce",hasTouch:width<1000});
      const errors=[];page.on("pageerror",e=>errors.push(e.message));
      await page.addInitScript(()=>{
        window.mockPad={id:"roster pad",index:0,connected:true,mapping:"standard",axes:[0,0,0,0],buttons:Array.from({length:16},()=>({pressed:false,value:0}))};
        Object.defineProperty(navigator,"getGamepads",{value:()=>mockPad.connected?[mockPad]:[]});
      });
      await page.goto(base+"main_menu.html");
      await page.evaluate(tv=>{
        RingmasterState.startCampaign({brand_name:"Roster screen test",mode:"gm",starting_cash:200000});
        localStorage.setItem("ringmaster_settings",JSON.stringify({tvMode:tv,reduceMotion:true}));
        const roster=RingmasterState.getRoster();
        roster[0]={...roster[0],notes:["First recorded note","A sufficiently long note ".repeat(25)]};
        RingmasterState.setRoster(roster);
      },tv);
      await page.goto(base+"roster_momentum.html");
      await page.waitForFunction(()=>!!window.RingmasterPad);
      const fit=async label=>{
        const sizes=await page.evaluate(()=>({
          w:document.documentElement.scrollWidth,h:document.documentElement.scrollHeight,vw:innerWidth,vh:innerHeight,
          inner:[...document.querySelectorAll(".rm-nav,.table-wrap,#contractTalks[open],#rosterNotes[open]")].filter(e=>e.getClientRects().length).map(e=>({name:e.id||e.className,w:e.clientWidth,sw:e.scrollWidth,h:e.clientHeight,sh:e.scrollHeight})),
          misplaced:[...document.querySelectorAll(".wrap button:not([disabled]),.wrap a,.toolbar input,.toolbar select")].filter(e=>e.getClientRects().length&&!e.closest("dialog:not([open])")).map(e=>({name:e.textContent.trim()||e.id,r:e.getBoundingClientRect()})).filter(({r})=>r.right>innerWidth+1||r.bottom>innerHeight+1||r.top<0||r.left<0).map(x=>x.name)
        }));
        assert.ok(sizes.w<=width+1&&sizes.h<=height+1, label+" root "+JSON.stringify(sizes));
        assert.ok(sizes.inner.every(e=>e.sw<=e.w+1&&e.sh<=e.h+1),label+" inner "+JSON.stringify(sizes.inner));
        assert.deepEqual(sizes.misplaced,[],label+" controls");
      };
      const shot=async label=>{if(artifacts){fs.mkdirSync(artifacts,{recursive:true});await page.screenshot({path:path.join(artifacts,width+"x"+height+"-"+label+".png")});}};
      const initial=await page.evaluate(()=>RingmasterState.getRoster().map(w=>w.id));
      assert.ok(initial.length>3);
      await fit("initial");await shot("roster");
      const seen=new Set();
      for(let i=0;i<initial.length+1;i++){
        for(const row of await page.locator("#grid tr").all()){
          const id=await row.getAttribute("data-talent");assert.ok(id);assert.ok(!seen.has(id),"duplicate page row");seen.add(id);
        }
        await fit("page "+i);
        if(await page.locator("#rosterNext").isDisabled())break;
        await page.locator("#rosterNext").click();
      }
      assert.equal(seen.size,initial.length,"whole roster reachable");
      const name=await page.evaluate(()=>RingmasterState.getRoster()[0].name);
      await page.fill("#search",name);
      assert.equal(await page.locator("#grid tr").count(),1);
      await fit("filtered");
      const notes=page.locator("[data-notes]").first();
      assert.ok(await notes.isVisible());
      await notes.click();await page.waitForSelector("#rosterNotes[open]");
      await fit("notes");await shot("notes");
      await page.locator("#notesNext").click();
      assert.ok((await page.locator("#notesText").textContent()).includes("sufficiently"));
      await page.locator("#rosterNotes form button").click();
      assert.ok(await notes.evaluate(e=>document.activeElement===e));
      await page.fill("#search","not-a-wrestler-xyz");assert.ok(await page.locator("#rosterEmpty").isVisible());await fit("empty");
      await page.fill("#search","");await page.selectOption("#sort","wage");await fit("sorted");
      if(width<1000){
        await page.locator("#summaryToggle").click();assert.ok(await page.locator("#summary").isVisible());await fit("summary");await shot("summary");
        await page.locator("#summaryToggle").click();
      }
      await page.fill("#search",name);
      const compare=page.locator("[data-compare]:enabled").first();
      if(await compare.count()){
        await compare.click();await page.waitForSelector("#contractTalks[open]");await fit("contract");await shot("contract");
        await page.locator("#contractTalks header form button").click();
      }
      await page.fill("#search","");
      // Synthetic pad activates a real page action; focus remains visibly inside the viewport.
      await page.locator("#rosterNext").focus();
      const frame=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      await page.evaluate(()=>{mockPad.buttons[0].pressed=true;});await frame();
      await page.evaluate(()=>{mockPad.buttons[0].pressed=false;});await frame();
      assert.match(await page.locator("#rosterPage").textContent(),/Page 2/);
      await fit("controller");await shot("controller");
      await page.keyboard.press("Tab");await fit("keyboard");
      assert.deepEqual(errors,[]);
      console.log(width+"x"+height+": "+seen.size+" roster records; filters, details, layout, focus passed");
      await page.close();
    }
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
