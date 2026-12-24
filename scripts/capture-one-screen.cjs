// Capture only a synthetic career, using actual app routes. No user records.
const {chromium}=require("playwright");
const fs=require("node:fs");
const path=require("node:path");
const base=process.env.RINGMASTER_URL||"http://127.0.0.1:3000/ui/";
const out="screenshots-proof";
fs.mkdirSync(out,{recursive:true});
const evidence={source:"a58d72b4159bb09bd9f2d030688098b7c8b009c9",captureCommit:process.env.GITHUB_SHA,images:[],errors:[]};
function persist(){fs.writeFileSync(path.join(out,"geometry.json"),JSON.stringify(evidence,null,2));}
(async()=>{
 const browser=await chromium.launch({headless:true,args:["--no-sandbox","--enable-unsafe-swiftshader","--mute-audio"]});
 try{
  for(const [width,height,tv] of [[1920,1080,true],[1280,720,false]]){
   const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,reducedMotion:"reduce"});
   page.setDefaultTimeout(15000);
   page.on("dialog",d=>d.dismiss());
   page.on("pageerror",e=>evidence.errors.push({viewport:[width,height],error:e.message}));
   const go=async f=>{await page.goto(base+f);await page.evaluate(()=>document.fonts.ready);};
   const shot=async(name,modal=false)=>{
      await page.waitForTimeout(400);
      const geometry=await page.evaluate(modal=>{
        const el=modal?document.querySelector("#ringside[open]"):document.documentElement;
        const bounds=el.getBoundingClientRect();
        return {width:innerWidth,height:innerHeight,scrollWidth:el.scrollWidth,scrollHeight:el.scrollHeight,clientWidth:el.clientWidth,clientHeight:el.clientHeight,rect:{x:bounds.x,y:bounds.y,width:bounds.width,height:bounds.height},tv:document.body.classList.contains("tv-mode"),canvas:el.querySelector("canvas")?.dataset?.scene||null,visibleControls:[...el.querySelectorAll("button,a[href],select,input:not([type=hidden])")].filter(x=>x.getBoundingClientRect().width&&x.getBoundingClientRect().height).length};
      },modal);
      const file=width+"x"+height+"-"+name+".png";
      await page.screenshot({path:path.join(out,file),fullPage:false,animations:"disabled"});
      const fits=geometry.scrollHeight<=geometry.clientHeight+1&&geometry.scrollWidth<=geometry.clientWidth+1;
      evidence.images.push({file,fits,geometry});
      if(!fits&&!modal){await page.screenshot({path:path.join(out,"overflow-"+file),fullPage:true,animations:"disabled"});}
      persist();
      console.log(file,JSON.stringify({fits,geometry}));
   };
   const attempt=async(label,fn)=>{try{await fn()}catch(e){evidence.errors.push({viewport:[width,height],step:label,error:e.message});persist();console.error(label,e.message);}};
   await attempt("menu",async()=>{
      await go("main_menu.html");
      await page.evaluate(tv=>{RingmasterState.startCampaign({brand_name:"Northstar Wrestling",mode:"gm",starting_cash:200000});localStorage.setItem("ringmaster_settings",JSON.stringify({tvMode:tv,reduceMotion:true,sound:false,voice:false}));},tv);
      await page.reload();
      await page.waitForSelector("#continueCareer");
      await shot("main-menu");
   });
   await attempt("HQ",async()=>{
     await go("campaign_dashboard.html");
     await page.waitForSelector("#hqTabs");
     await shot("hq-overview");
     for(const tab of ["checklist","calendar","results","owner","inbox","territory","office"]){
        const button=page.locator('[data-screen-tab="'+tab+'"]');
        if(await button.isVisible()){await button.click();await shot("hq-"+tab);}
     }
   });
   await attempt("brand selection",async()=>{
     await go("select_brand.html");
     await page.waitForSelector("#grid .card");
     await shot("brands");
     if(await page.locator("#brandNext").isEnabled()){await page.locator("#brandNext").click();await shot("brands-page-2");}
   });
   await attempt("spectator",async()=>{
     await go("booking_board_v2.html");
     await page.locator("#resetDefault").click();
     await go("post_show_report_v2.html");
     await page.locator("#playMatches").click();
     await page.waitForSelector("#ringside[open] canvas[data-scene=cards]");
     if(await page.locator("#togglePlay").textContent()==="Pause")await page.locator("#togglePlay").click();
     await shot("spectator-cards",true);
     await page.locator("#matchView").click();
     await page.locator("#risk3D").click();
     await page.waitForSelector("#ringside[open] canvas[data-scene='3d']",{timeout:30000});
     if(await page.locator("#togglePlay").textContent()==="Pause")await page.locator("#togglePlay").click();
     await page.selectOption("#length","full");
     if(await page.locator("#angle").isVisible())await page.selectOption("#angle","broadcast");
     await page.locator("#timecode").evaluate(el=>{el.value="15.8";el.dispatchEvent(new Event("input",{bubbles:true}));});
     await shot("spectator-3d",true);
     await page.setViewportSize({width:844,height:390});await shot("spectator-mobile-landscape",true);
   });
   await page.close();
  }
 }finally{persist();await browser.close();}
 if(!evidence.images.length)process.exitCode=1;
})().catch(e=>{evidence.errors.push({error:String(e)});persist();console.error(e);process.exitCode=1});
