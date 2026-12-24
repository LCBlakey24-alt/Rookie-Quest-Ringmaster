// Disposable in-browser careers; serve this checkout before running.
// RINGMASTER_URL=http://127.0.0.1:3000/ui/ CHROMIUM_PATH=/path/to/chromium node tests/browser/production-inventory.cjs
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = process.env.RINGMASTER_URL || "http://127.0.0.1:3000/ui/";
(async () => {
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||"/usr/bin/chromium",args:["--no-sandbox","--enable-unsafe-swiftshader"]});
  try {
    const page=await browser.newPage({reducedMotion:"reduce"});
    const errors=[], dialogs=[];
    page.setDefaultTimeout(60000);
    let accept=false;
    page.on("pageerror", error=>errors.push(error.message));
    page.on("dialog",dialog=>{
      dialogs.push(dialog.message());
      return accept ? dialog.accept() : dialog.dismiss();
    });
    // Observe the real player installation boundary while leaving playback
    // itself unchanged. Also verify real visual fixtures after opting into 3D.
    await page.route("**/js/ringside-player.js", async route=>{
      const response=await route.fetch();
      await route.fulfill({response,body:(await response.text())+
        "\n;(()=>{const install=window.RingsidePlayer.install;window.RingsidePlayer.install=(args)=>{window.__moduleManifest=args.show.productionModules;return install(args)}})();"});
    });
    const go=path=>page.goto(base+path), board="booking_board_v2.html", production="production_team.html", report="post_show_report_v2.html";
    const cash=()=>page.evaluate(()=>RingmasterState.getCampaignState().cash);
    const current=()=>page.evaluate(()=>RingmasterProductionInventory.preview());
    const action=(id,name)=>page.locator(`[data-module="${id}"] [data-module-action="${name}"]`);
    const snapshot=()=>page.evaluate(()=>RingmasterState.exportPrototypeSave().keys);
    // Record what the broadcast strip writes, without changing the picture.
    await page.addInitScript(()=>{
      const write=CanvasRenderingContext2D.prototype.fillText;window.__written=[];
      CanvasRenderingContext2D.prototype.fillText=function(text,...rest){if(this.canvas.closest?.("#ringside"))window.__written.push(String(text));return write.call(this,text,...rest)};
    });
    const watchModules=async(expected,label,sponsor="",more=async()=>{})=>{
      const before=await snapshot();
      await page.click("#playMatches");
      await page.waitForSelector('#ringside[open] canvas[data-scene="cards"]');
      if(await page.textContent("#togglePlay")==="Pause")await page.click("#togglePlay");
      await page.selectOption("#length","full");
      await page.click("#matchView");await page.click("#risk3D");
      await page.waitForSelector('#ringside canvas[data-scene="3d"]');
      if(await page.textContent("#togglePlay")==="Pause")await page.click("#togglePlay");
      await page.selectOption("#angle","arena");
      const canvas=page.locator("#ringside canvas");
      await page.locator("#timecode").evaluate(el=>{el.value=2.7;el.dispatchEvent(new Event("input"))});
      assert.equal(await canvas.getAttribute("data-action"),"entrance");
      assert.equal(await canvas.getAttribute("data-production-modules"),expected,label+" visible module IDs");
      const varied=await canvas.evaluate(c=>{
        const d=c.getContext("2d").getImageData(0,0,c.width,c.height).data;
        let lo=255,hi=0;for(let i=0;i<d.length;i+=5412){lo=Math.min(lo,d[i]);hi=Math.max(hi,d[i])}
        return hi-lo;
      });
      assert.ok(varied>40,"3D canvas isn't blank");
      if(process.env.PRODUCTION_SCREENSHOTS)await page.screenshot({path:process.env.PRODUCTION_SCREENSHOTS+"/"+label+".png",fullPage:true});
      // The opening bell shows the whole ring. The side facing the camera
      // carries the ring sponsor's cloth, or the promotion's navy.
      assert.equal(await canvas.getAttribute("data-ring-sponsor"),sponsor?.id||"",label+" ring sponsor");
      await page.selectOption("#angle","broadcast");
      await page.evaluate(()=>{window.__written.length=0});
      await page.locator("#timecode").evaluate(el=>{el.value=15.8;el.dispatchEvent(new Event("input"))});
      assert.equal(await canvas.getAttribute("data-shot"),"broadcast");
      // Read the middle of that side, clear of the mat above it and the posts.
      const bell=await canvas.evaluate(c=>{
        const d=c.getContext("2d").getImageData(600,470,240,60).data,sum=[0,0,0];
        for(let i=0;i<d.length;i+=4)for(let k=0;k<3;k++)sum[k]+=d[i+k];
        let bright=0;
        for(let i=0;i<d.length;i+=4)if(Math.max(d[i],d[i+1],d[i+2])>150)bright++;
        return {cloth:sum.map(v=>v/(d.length/4)),bright:bright/(d.length/4),showing:c.dataset.showing,written:window.__written};
      });
      const credits=bell.written.filter(text=>text.startsWith("RING SPONSOR"));
      assert.equal(credits.length,sponsor?1:0,label+" credit");
      if(sponsor)assert.ok(credits[0].includes(sponsor.name.toUpperCase()),credits[0]);
      const [red,,blue]=bell.cloth;
      assert.equal(bell.showing,"versus",label+" screens have the match on them at the bell");
      // An electronic apron is a lit picture where the cloth would be.
      if(expected.includes("led-apron"))assert.ok(bell.bright>.12,label+" electronic apron is lit: "+bell.bright);
      else assert.ok(sponsor?red>blue*1.25:blue>red*1.1,label+" apron cloth "+bell.cloth.map(Math.round));
      if(process.env.PRODUCTION_SCREENSHOTS)await page.screenshot({path:process.env.PRODUCTION_SCREENSHOTS+"/"+label+"-bell.png"});
      await more();
      await page.click("#returnReport");
      assert.deepEqual(await snapshot(),before,"viewing did not alter save");
      console.log("Actual 3D",label,expected);
    };

    await go("main_menu.html");
    await page.evaluate(()=>RingmasterState.startCampaign({brand_name:"Fictional Foundry",mode:"gm",starting_cash:150000}));
    await go(board);await page.selectOption("#venueChoice","hall");
    await go(production);
    const bank=await cash();
    assert.ok(await action("side-banners","buy").isDisabled());
    assert.ok(await action("side-banners","hire").isDisabled());
    const noChange=await snapshot();
    const blocked=await page.evaluate(()=>{try{RingmasterProductionInventory.buy("side-banners");return ""}catch(e){return e.message}});
    assert.match(blocked,/home arena/i);
    assert.deepEqual(await snapshot(),noChange);
    await action("ramp-lights","buy").click(); // dismiss first confirmation
    assert.match(dialogs.pop(),/\$7,200 of fictional campaign funds/);
    assert.equal(await cash(),bank);
    await action("ramp-lights","hire").click();
    assert.equal((await current()).hireCost,900);
    assert.equal(await cash(),bank);
    accept=true;
    await action("ramp-lights","buy").click();
    assert.match(dialogs.pop(),/\$7,200/);
    accept=false;
    assert.equal(await cash(),bank-7200);
    assert.equal((await current()).hireCost,0,"buy replaces a reserved hire");
    assert.equal((await current()).items[0].mode,"owned");
    assert.equal(await action("ramp-lights","buy").count(),0);
    await page.reload();
    assert.equal(await cash(),bank-7200);
    assert.match(await page.locator('[data-module="ramp-lights"]').textContent(),/Owned permanently/);
    await go(board);
    assert.ok(await page.isEnabled("#runShow"));
    assert.equal(await page.locator("[data-module-hire]").count(),0);
    await go(report);
    const live=await page.evaluate(()=>window.__moduleManifest);
    assert.equal(live.venueTier,"hall");
    assert.deepEqual(live.items.map(i=>i.id),["ramp-lights"]);
    assert.equal(live.hireCost,0);
    await watchModules("ramp-lights","week-one-live");
    await page.reload();
    assert.deepEqual(await page.evaluate(()=>window.__moduleManifest),live);
    const before=await cash();
    await page.click("#advanceWeek");await page.waitForURL("**/campaign_dashboard.html");
    let settled=await snapshot();
    let first=settled.ringmaster_show_history[0];
    assert.deepEqual(first.productionModules,live);
    assert.equal(first.ledger.filter(r=>r.id==="module-hire").length,0);
    assert.equal(await cash(),before+first.fallout.cash);
    await go(production);
    assert.equal((await current()).items.length,0,"reservation expires, ownership persists");
    const weekTwoCash=await cash();
    await action("ramp-lights","owned").click();
    await action("side-banners","hire").click();
    assert.equal((await current()).hireCost,1800);
    await action("stage-lamps","hire").click();
    assert.equal((await current()).hireCost,2400);
    await action("main-screen","hire").click();
    await action("fence","hire").click();
    assert.equal((await current()).hireCost,7300);
    // The over-ring frame needs the special event's arena.
    assert.ok(await action("over-ring","hire").isDisabled());
    assert.match(await page.locator('[data-module="over-ring"]').textContent(),/special event arena/i);
    assert.match(await page.locator('[data-module="main-screen"]').textContent(),/each wrestler's own video/);
    assert.equal(await cash(),weekTwoCash);
    await go(board);
    assert.match(await page.locator("[data-module-hire]").textContent(),/7,300/);
    await page.selectOption("#venueChoice","hall");
    assert.ok(await page.isDisabled("#runShow"));
    assert.match(await page.textContent("#warnings"),/portrait banner screens requires.*video wall.*requires/i);
    const invalid=await snapshot();
    await go(report);
    assert.ok(await page.isDisabled("#advanceWeek"));
    assert.deepEqual(await snapshot(),invalid);
    await go(board);await page.selectOption("#venueChoice","home");
    // Sell the ring too. The board previews the artwork, and only while it is sold.
    const part=(root,n,set)=>`#${root}Setup [data-part="${n}"] [data-set="${set}"]`;
    // Every choice draws the four cards again.
    const owners=async(root)=>{await page.waitForFunction(id=>document.querySelectorAll(`#${id}Setup .ring-part[data-face]`).length===4,root);return page.$$eval(`#${root}Setup .ring-part`,all=>all.map(card=>card.dataset.part+":"+card.dataset.sponsor+"/"+card.dataset.face).sort().join(" "))};
    await page.waitForSelector("#apronSetup [data-face]");
    assert.equal(await owners("apron"),"1:/cloth 2:/cloth 3:/cloth 4:/cloth");
    await page.selectOption(part("apron",3,"sponsor"),"copperline");
    await page.selectOption(part("apron",1,"sponsor"),"copperline");
    const copperline=await page.evaluate(()=>RingmasterSponsors.byId("copperline"));
    await page.waitForSelector('#apronSetup [data-part="1"][data-sponsor="copperline"]');
    assert.equal(await owners("apron"),"1:copperline/cloth 2:/cloth 3:copperline/cloth 4:/cloth");
    assert.equal(await page.locator(part("apron",3,"made")+" [value=screen]").evaluate(o=>o.disabled),true,"a screen needs the equipment");
    await page.waitForFunction(()=>{const c=document.querySelector('#apronSetup [data-part="3"] canvas');const [r,,b,a]=c.getContext("2d").getImageData(c.width/2,40,1,1).data;return a===255&&r>b});
    assert.ok(await page.isEnabled("#runShow"));
    await go(report);
    const secondLive=await page.evaluate(()=>window.__moduleManifest);
    assert.equal(secondLive.venueTier,"fieldhouse");
    assert.equal(secondLive.hireCost,7300);
    await watchModules("stage-lamps,ramp-lights,main-screen,side-banners,fence","week-two-live",copperline);
    assert.equal(await page.locator('[data-ledger="module-hire"]').getAttribute("data-amount"),"-7300");
    const secondBefore=await cash();
    await page.click("#advanceWeek");await page.waitForURL("**/campaign_dashboard.html");
    settled=await snapshot();
    const second=settled.ringmaster_show_history[0];
    assert.deepEqual(second.productionModules,secondLive);
    assert.equal(second.ledger.filter(r=>r.id==="module-hire").length,1);
    assert.equal(await cash(),secondBefore+second.fallout.cash);
    await go(production);assert.equal((await current()).items.length,0);
    // The electronic ring.
    await action("led-apron","hire").click();
    await action("led-posts","hire").click();
    await action("led-barricade","hire").click();
    assert.equal((await current()).hireCost,11000);
    await go(board);assert.ok(await page.isEnabled("#runShow"));
    // A sponsor for each side and each post, scrolling, still or in print.
    await page.waitForSelector("#postSetup [data-face]");
    assert.equal(await owners("apron"),"1:/programme 2:/programme 3:/programme 4:/programme");
    for(const [root,n,set,value] of [
      ["apron",3,"sponsor","copperline"],["apron",2,"sponsor","brightwell"],["apron",4,"sponsor","brightwell"],
      ["apron",2,"motion","still"],["apron",4,"made","cloth"],
      ["post",3,"sponsor","copperline"],["post",2,"sponsor","big-ottos"],["post",1,"made","cloth"],["post",2,"motion","still"],
    ])await page.selectOption(part(root,n,set),value);
    const sides="1:show/programme 2:brightwell/still 3:copperline/scroll 4:brightwell/cloth";
    const posts="1:show/cloth 2:big-ottos/still 3:copperline/scroll 4:show/programme";
    assert.equal((await owners("apron")).replace("1:/","1:show/"),sides);
    assert.equal((await owners("post")).replace("1:/","1:show/").replace("4:/","4:show/"),posts);
    if(process.env.PRODUCTION_SCREENSHOTS)for(const id of ["apron","post"])await page.locator(`#${id}Setup`).screenshot({path:process.env.PRODUCTION_SCREENSHOTS+`/ring-${id}.png`});
    // The other way round and back: one press gives every side the same.
    await page.click('#apronSetup [data-part="2"] [data-all]');
    assert.equal(await owners("apron"),"1:brightwell/still 2:brightwell/still 3:brightwell/still 4:brightwell/still");
    assert.match(await page.textContent("[data-ring-sold]"),/costs 1 fan trust/);
    for(const [n,set,value] of [[1,"sponsor",""],[3,"sponsor","copperline"],[1,"motion","scroll"],[3,"motion","scroll"],[4,"made","cloth"]])
      await page.selectOption(part("apron",n,set),value);
    assert.equal((await owners("apron")).replace("1:/","1:show/"),sides);
    assert.equal(await page.locator("[data-ring-sold]").count(),0);
    await go(report);
    const ringOf=()=>page.locator("#ringside canvas").evaluate(({dataset:{apron,posts}})=>[apron,posts]);
    await watchModules("led-apron,led-posts,led-barricade","week-three-electronic",copperline,async()=>assert.deepEqual(await ringOf(),[sides,posts]));
    await page.click("#advanceWeek");await page.waitForURL("**/campaign_dashboard.html");
    assert.equal(second.sponsors.lines.filter(l=>l.placement==="ring").length,1,"the ring is paid for once");
    // A later deal must not repaint an old show's ring.
    await go(board);await page.selectOption(part("apron",3,"sponsor"),"brightwell");
    const archiveBefore=await snapshot();
    await go(report+"?view=last&week=1");
    assert.deepEqual(await page.evaluate(()=>window.__moduleManifest),live);
    await watchModules("ramp-lights","week-one-archive");
    await go(report+"?view=last&week=2");
    assert.deepEqual(await page.evaluate(()=>window.__moduleManifest),secondLive);
    await watchModules("stage-lamps,ramp-lights,main-screen,side-banners,fence","week-two-archive",copperline);
    assert.equal(await page.locator('[data-ledger="module-hire"]').getAttribute("data-amount"),"-7300");
    await page.reload();
    assert.deepEqual(await snapshot(),archiveBefore);
    assert.deepEqual(errors,[]);
    console.log("PASS: hall eligibility, cancel and buy, superseded hire, owned reuse, GM reload, exact ledger settlement, invalid venue rejection, frozen archived playback manifests, the electronic ring, and the ring sponsor on the apron live and archived");
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
