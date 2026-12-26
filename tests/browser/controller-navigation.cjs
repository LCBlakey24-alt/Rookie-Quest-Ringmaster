// Run against the real menu with a synthetic standard-mapped pad.
// python -m http.server 3000; CHROMIUM_PATH=/path/to/chromium node tests/browser/controller-navigation.cjs
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = process.env.RINGMASTER_URL || "http://127.0.0.1:3000/ui/";
(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || "/usr/bin/chromium",headless:true,args:["--no-sandbox"]});
  try {
    const page = await browser.newPage({viewport:{width:1920,height:1080},reducedMotion:"reduce"});
    const errors=[];
    page.on("pageerror",error=>errors.push(error.message));
    await page.addInitScript(() => {
      window.mockPad={id:"regression pad",index:0,connected:true,mapping:"standard",axes:[0,0,0,0],buttons:Array.from({length:16},()=>({pressed:false,value:0}))};
      Object.defineProperty(navigator,"getGamepads",{value:()=>mockPad.connected?[mockPad]:[]});
      localStorage.setItem("ringmaster_settings",JSON.stringify({tvMode:true}));
    });
    await page.goto(base+"main_menu.html");
    await page.waitForFunction(()=>!!window.RingmasterPad);
    const frame=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const set=async (button,pressed)=>{await page.evaluate(([button,pressed])=>{mockPad.buttons[button].pressed=pressed},[button,pressed]); await frame();};
    const press=async button=>{await set(button,true); await set(button,false);};
    await frame();
    await page.locator("#options").focus();
    await press(0);
    await page.waitForSelector("#settings[open]");
    assert.equal(await page.evaluate(()=>RingmasterPad.candidates().every(el=>el.closest("#settings"))),true);
    const menu=page.url();
    await press(5);
    assert.equal(page.url(),menu,"shoulder does not exit settings");
    await page.evaluate(()=>document.querySelector("#settings").addEventListener("cancel",ev=>ev.preventDefault(),{once:true}));
    await press(1);
    assert.equal(await page.locator("#settings[open]").count(),1);
    await press(1);
    await page.waitForSelector("#settings[open]",{state:"hidden"});
    await page.locator("#options").focus();
    await set(0,true);
    await page.waitForSelector("#settings[open]");
    await page.evaluate(()=>{document.querySelector("#settings").close(); document.querySelector("#options").focus(); mockPad.connected=false; dispatchEvent(new Event("gamepaddisconnected"));});
    await frame();
    await page.evaluate(()=>{mockPad.connected=true; dispatchEvent(new Event("gamepadconnected"));});
    await frame();
    assert.equal(await page.locator("#settings[open]").count(),0,"held A cannot reopen settings on reconnect");
    await set(0,false);
    await press(0);
    await page.waitForSelector("#settings[open]");
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
    assert.deepEqual(errors,[]);
    console.log("Controller menu, modal cancellation, and held-A reconnect passed at 1920×1080.");
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
