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
    const watchModules=async(expected,label,sponsor="")=>{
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
      const bell=await canvas.evaluate(c=>{
        const d=c.getContext("2d").getImageData(560,430,330,60).data,sum=[0,0,0];
        for(let i=0;i<d.length;i+=4)for(let k=0;k<3;k++)sum[k]+=d[i+k];
        let bright=0;
        for(let i=0;i<d.length;i+=4)if(Math.max(d[i],d[i+1],d[i+2])>150)bright++;
        return {cloth:sum.map(v=>v/(d.length/4)),bright:bright/(d.length/4),showing:c.dataset.showing,written:window.__written};
      });
      const credits=bell.written.filter(text=>text.startsWith("RING SPONSOR"));
      assert.equal(credits.length,sponsor?1:0,label+" credit");
      if(sponsor)assert.ok(credits[0].endsWith(sponsor.name.toUpperCase()),credits[0]);
      const [red,,blue]=bell.cloth;
      assert.equal(bell.showing,"versus",label+" screens have the match on them at the bell");
      // An electronic apron is a lit picture where the cloth would be.
      if(expected.includes("led-apron"))assert.ok(bell.bright>.12,label+" electronic apron is lit: "+bell.bright);
      else assert.ok(sponsor?red>blue*1.25:blue>red*1.1,label+" apron cloth "+bell.cloth.map(Math.round));
      if(process.env.PRODUCTION_SCREENSHOTS)await page.screenshot({path:process.env.PRODUCTION_SCREENSHOTS+"/"+label+"-bell.png"});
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
    assert.equal(await page.locator("#ringPreview").count(),0);
    await page.selectOption("#ringSponsor","copperline");
    const copperline=await page.evaluate(()=>RingmasterSponsors.byId("copperline"));
    assert.equal(await page.getAttribute("#ringPreview","data-sponsor"),"copperline");
    await page.waitForFunction(()=>{const c=document.getElementById("ringPreview");const [r,,b,a]=c.getContext("2d").getImageData(c.width/2,40,1,1).data;return a===255&&r>b});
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
    // The electronic ring. Its barricade needs the special event's arena.
    await action("led-apron","hire").click();
    await action("led-posts","hire").click();
    assert.ok(await action("led-barricade","hire").isDisabled());
    assert.match(await page.locator('[data-module="led-barricade"]').textContent(),/special event arena/i);
    assert.equal((await current()).hireCost,5000);
    await go(board);assert.ok(await page.isEnabled("#runShow"));
    await go(report);
    await watchModules("led-apron,led-posts","week-three-electronic");
    await page.click("#advanceWeek");await page.waitForURL("**/campaign_dashboard.html");
    assert.equal(second.sponsors.lines.filter(l=>l.placement==="ring").length,1,"the ring is paid for once");
    // A later deal must not repaint an old show's ring.
    await go(board);await page.selectOption("#ringSponsor","brightwell");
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
