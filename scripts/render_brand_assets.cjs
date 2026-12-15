// Run against the local static server: node scripts/render_brand_assets.cjs
const { chromium } = require("playwright");
const path = require("node:path");
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
    headless: true,
    args: ["--no-sandbox"],
  });
  for (const [width, height, name] of [
    [1200, 630, "ringmaster-social-1200x630.png"],
    [1080, 1080, "ringmaster-square-1080.png"],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      deviceScaleFactor: 1,
    });
    await page.goto("http://127.0.0.1:3000/ui/main_menu.html");
    await page.setContent(
      `<!doctype html><style>*{box-sizing:border-box}body{margin:0;width:${width}px;height:${height}px;background:#080e19;color:#f4f0e6;font-family:Arial,sans-serif}.poster{position:relative;height:100%;padding:64px;background:linear-gradient(90deg,#080e19ee,#080e1920),linear-gradient(0deg,#080e19,transparent 65%),url('http://127.0.0.1:3000/assets/marketing/arena-background.webp') ${height > 700 ? "65%" : "center"}/cover}.logo{width:440px}h1{font-size:${height > 700 ? 100 : 80}px;line-height:.95;letter-spacing:-5px;margin:${height > 700 ? 150 : 55}px 0 25px;max-width:620px}h1 span{color:#e3bd4f;display:block}p{color:#c0c9d4;font-size:20px;max-width:450px;line-height:1.5}.footer{position:absolute;bottom:48px;left:64px;right:64px;display:flex;justify-content:space-between;border-top:1px solid #e3bd4f66;padding-top:24px;font-size:13px;letter-spacing:2px}.footer b{color:#e3bd4f}</style><div class="poster"><img class="logo" src="http://127.0.0.1:3000/assets/branding/ringmaster-lockup-gold.svg"><h1>YOUR SHOW.<span>YOUR LEGACY.</span></h1><p>Build the promotion.<br>Book the rivalries. Rule the ring.</p><div class="footer"><b>WRESTLING MANAGEMENT</b><span>IN DEVELOPMENT</span></div></div>`,
    );
    await page.evaluate(() =>
      Promise.all([...document.images].map((img) => img.decode())),
    );
    await page.screenshot({ path: path.resolve("assets/marketing", name) });
    await page.close();
  }
  await browser.close();
})();
