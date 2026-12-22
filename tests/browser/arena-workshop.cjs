const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const path = require("node:path");
const shot = async (page, name) => { if(process.env.ARENA_SCREENSHOTS) await page.screenshot({path:path.join(process.env.ARENA_SCREENSHOTS,name+".png"),fullPage:true}) };
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:["--no-sandbox","--disable-dev-shm-usage","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
try{
const page=await browser.newPage({viewport:{width:1300,height:900},acceptDownloads:true});
const errors=[];page.on("pageerror",e=>errors.push(e.message));
await page.goto(""+(process.env.RINGMASTER_URL||"http://127.0.0.1:3000")+"/ui/arena_workshop.html");await page.locator("#venue").selectOption("stadium");await page.locator("#preset").selectOption("broadcast");
await page.locator("#cost").waitFor();assert.equal(await page.locator("#cost").innerText(),"$15,000");assert.equal(await page.locator("#fallback").isVisible(),false);
await page.waitForTimeout(350);await shot(page,"ringmaster-arena-stadium");
await page.locator('[data-angle="stage"]').click();await page.waitForTimeout(200);await shot(page,"ringmaster-arena-stage");
const [download]=await Promise.all([page.waitForEvent("download"),page.locator("#export").click()]);assert.equal(download.suggestedFilename(),"ringmaster-stadium-arena-draft.json");const data=JSON.parse(require("fs").readFileSync(await download.path(),"utf8"));assert.equal(data.tier,"stadium");assert.equal(data.cost,15000);
await page.locator("#venue").selectOption("school");assert.equal(await page.locator("#cost").innerText(),"$600");assert.equal(await page.locator('input[value="over-ring"]').isDisabled(),true);assert.equal(await page.locator('input[value="main-screen"]').isDisabled(),true);
await page.locator("#preset").selectOption("underground");assert.equal(await page.locator("#cost").innerText(),"$1,300");
await page.locator('[data-angle="arena"]').click();await page.waitForTimeout(250);await shot(page,"ringmaster-arena-underground");
await page.setViewportSize({width:360,height:800});await page.waitForTimeout(350);await shot(page,"ringmaster-arena-phone");
assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>localStorage.length===0));
const fallback=await browser.newPage({viewport:{width:360,height:800}});
await fallback.addInitScript(()=>{const old=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){if(type.startsWith("webgl"))return null;return old.call(this,type,...args)}});
await fallback.goto(""+(process.env.RINGMASTER_URL||"http://127.0.0.1:3000")+"/ui/arena_workshop.html");await fallback.locator("#fallback").waitFor();await fallback.locator("#preset").selectOption("broadcast");assert.equal(await fallback.locator("#cost").innerText(),"$1,500");
console.log("desktop/stage view, budget, JSON export, tier locks, underground, 360px no horizontal scroll, no save writes, WebGL fallback passed");
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
