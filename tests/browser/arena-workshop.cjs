const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const base=process.env.RINGMASTER_URL||"http://127.0.0.1:3000/ui/";
const path = require("node:path");
const shot = async (page, name) => { if(process.env.ARENA_SCREENSHOTS) await page.screenshot({path:path.join(process.env.ARENA_SCREENSHOTS,name+".png"),fullPage:true}) };
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:["--no-sandbox","--disable-dev-shm-usage","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
try{
const page=await browser.newPage({viewport:{width:1300,height:900},acceptDownloads:true});
const errors=[];page.on("pageerror",e=>errors.push(e.message));
await page.goto(base+"arena_workshop.html");await page.locator("#venue").selectOption("stadium");await page.locator("#preset").selectOption("broadcast");
await page.locator("#cost").waitFor();assert.equal(await page.locator("#cost").innerText(),"$15,000");assert.equal(await page.locator("#fallback").isVisible(),false);
await page.waitForTimeout(350);await shot(page,"ringmaster-arena-stadium");
await page.locator('[data-angle="ring"]').click();
for(const sides of [4,5,8,6]){
  await page.locator("#ring-shape").selectOption(String(sides));
  await page.waitForTimeout(160);
  assert.ok((await page.locator("#preview-summary").innerText()).includes(sides+"-sided ring"));
  assert.equal(await page.locator("#cost").innerText(),"$15,000");
  await shot(page,"ringmaster-ring-"+sides);
}
// A sponsor takes every other apron panel; the choice is free and is exported.
const picture=()=>page.locator("#arena-canvas").screenshot();
const plain=await picture();
assert.equal(await page.locator("#apron-art option").count(),101);
await page.locator("#apron-art").selectOption("redline");await page.waitForTimeout(160);
assert.ok((await page.locator("#preview-summary").innerText()).includes("Redline Auto Parts on 3 apron panels"));
assert.equal(await page.locator("#cost").innerText(),"$15,000");
assert.notDeepEqual(await picture(),plain,"the panels change");await shot(page,"ringmaster-ring-sponsor");
// Any brand goes anywhere on a ring of any shape, by pointing at the place, and the picture of the ring follows.
const told=()=>page.locator("#preview-summary").innerText();
const put=(brand)=>page.locator("[data-spot-brand]").selectOption(brand), press=(spot)=>page.locator(`.spot-map [data-spot="${spot}"]`).click();
await page.locator('[data-angle="mat"]').click();await page.waitForTimeout(160);
for(const sides of [4,5,8,6]){
  await page.locator("#ring-shape").selectOption(String(sides));
  const bare=await picture();
  assert.equal(await page.locator(".spot-map button").count(),1+5*sides);
  await put("halcyon");await press("middle");await put("ironjaw");await page.locator("[data-set=corner]").click();
  await put("copperline");await press("side-2");await press("pad-"+sides);await press("corner-1");await press("post-"+sides);await press("post-1");
  assert.match(await told(),/Halcyon Mutual on the middle/);assert.ok((await told()).includes(`Ironjaw Energy on ${sides-1} corners`));
  assert.match(await told(),/Copperline Tools on 1 corner, 1 side of the mat, 1 corner's pads, 2 ring posts/);
  await page.waitForTimeout(160);assert.notDeepEqual(await picture(),bare,sides+" sides: the names are on the ring");
  await shot(page,"ringmaster-ring-sponsors-"+sides);
  await page.locator("#clear-spots").click();assert.doesNotMatch(await told(),/Copperline|Halcyon|Ironjaw/);
}
await put("halcyon");await press("middle");await put("copperline");await press("side-2");await page.locator("#apron-art").selectOption("redline");
await page.locator('[data-angle="ring"]').click();
// Electronic parts add their hire cost, and the ring lights up.
const cloth=await picture();
for(const id of ["led-apron","led-posts","led-barricade"])await page.locator(`input[value="${id}"]`).check();
await page.waitForTimeout(200);assert.equal(await page.locator("#cost").innerText(),"$26,000");
assert.notDeepEqual(await picture(),cloth,"the electronic parts show");await shot(page,"ringmaster-ring-electronic");
// Every side and post has a screen of its own, which can run, stand still or give way to print.
assert.equal(await page.locator("[data-screen]").count(),12);
await put("ironjaw");await press("post-1");
const running=await picture();
await page.locator('[data-screen="apron-2"]').selectOption("still");await page.waitForTimeout(160);
const standing=await picture();assert.notDeepEqual(standing,running,"a still name isn't a running one");
await page.locator('[data-screen="apron-2"]').selectOption("cloth");await page.locator('[data-screen="post-1"]').selectOption("still");await page.waitForTimeout(160);
assert.notDeepEqual(await picture(),standing,"cloth hangs beside the screens");await shot(page,"ringmaster-ring-mixed");
for(const id of ["led-apron","led-posts","led-barricade"])await page.locator(`input[value="${id}"]`).uncheck();
assert.equal(await page.locator("#ring-screens").isVisible(),false);
assert.equal(await page.locator("#cost").innerText(),"$15,000");
// One ring at a time: the bigger one takes the place of the other.
const small=await picture();
await page.locator('input[value="ring-18"]').check();
await page.locator('input[value="ring-20"]').check();
assert.equal(await page.locator('input[value="ring-18"]').isChecked(),false);
await page.waitForTimeout(200);assert.equal(await page.locator("#cost").innerText(),"$17,400");
assert.match(await page.locator("#preview-summary").innerText(),/20-foot, 6-sided ring/);
assert.notDeepEqual(await picture(),small,"the ring grows");await shot(page,"ringmaster-ring-20-foot");
await page.locator('input[value="ring-20"]').uncheck();
assert.match(await page.locator("#preview-summary").innerText(),/16-foot, 6-sided ring/);
await page.locator('[data-angle="stage"]').click();await page.waitForTimeout(200);await shot(page,"ringmaster-arena-stage");
const [download]=await Promise.all([page.waitForEvent("download"),page.locator("#export").click()]);assert.equal(download.suggestedFilename(),"ringmaster-stadium-arena-draft.json");const data=JSON.parse(require("fs").readFileSync(await download.path(),"utf8"));assert.equal(data.tier,"stadium");assert.equal(data.cost,15000);assert.equal(data.version,2);assert.equal(data.ringSides,6);assert.equal(data.apronSponsor,"redline");assert.deepEqual(data.sponsors,{middle:"halcyon","side-2":"copperline","apron-2":"redline","apron-4":"redline","apron-6":"redline","post-1":"ironjaw"});assert.deepEqual([data.ringFaces["apron-2"],data.ringFaces["post-1"]],["cloth","cloth"],"no screens on this one");assert.equal(data.pieces.filter(p=>p.asset==="ring-apron-panel").length,6);assert.equal(data.pieces.filter(p=>p.asset==="ring-turnbuckle-pad").length,18);
await page.locator("#venue").selectOption("school");assert.equal(await page.locator("#cost").innerText(),"$600");assert.equal(await page.locator('input[value="over-ring"]').isDisabled(),true);assert.equal(await page.locator('input[value="main-screen"]').isDisabled(),true);assert.equal(await page.locator("#ring-shape").inputValue(),"6");
await page.locator("#preset").selectOption("underground");assert.equal(await page.locator("#cost").innerText(),"$1,300");
await page.locator('[data-angle="arena"]').click();await page.waitForTimeout(250);await shot(page,"ringmaster-arena-underground");
await page.setViewportSize({width:360,height:800});await page.waitForTimeout(350);await shot(page,"ringmaster-arena-phone");
assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>localStorage.length===0));
const fallback=await browser.newPage({viewport:{width:360,height:800}});
await fallback.addInitScript(()=>{const old=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){if(type.startsWith("webgl"))return null;return old.call(this,type,...args)}});
await fallback.goto(base+"arena_workshop.html");await fallback.locator("#fallback").waitFor();await fallback.locator("#preset").selectOption("broadcast");assert.equal(await fallback.locator("#cost").innerText(),"$1,500");await fallback.locator("#ring-shape").selectOption("5");assert.ok((await fallback.locator("#preview-summary").innerText()).includes("5-sided ring"));
console.log("desktop/stage view, all four ring shapes, sponsors in any place on each, apron artwork, electronic ring and barricade, budget, JSON export, tier locks, underground, 360px no horizontal scroll, no save writes, WebGL fallback passed");
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
