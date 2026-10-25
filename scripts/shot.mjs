// Usage: node scripts/shot.mjs <url> <name> [actions-json]
// Takes screenshots at 1440 and 390 px wide into screenshots/.
import { chromium } from "playwright";
const [url = "http://localhost:4173/", name = "page", actions = "[]"] = process.argv.slice(2);
const steps = JSON.parse(actions);
const browser = await chromium.launch();
for (const [w, h] of [[1440, 900], [390, 844]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  page.on("console", (m) => m.type() === "error" && console.log(`[${w}] console error:`, m.text()));
  page.on("pageerror", (e) => console.log(`[${w}] page error:`, e.message));
  await page.goto(url, { waitUntil: "networkidle" });
  for (const s of steps) {
    if (s.click) await page.click(s.click, { timeout: 10000 }).catch((e) => console.log("click failed", s.click, e.message));
    if (s.wait) await page.waitForTimeout(s.wait);
    if (s.upload) await page.setInputFiles(s.upload.selector, s.upload.file);
    if (s.press) await page.keyboard.press(s.press);
    if (s.type) await page.keyboard.type(s.type);
    if (s.minWidth && w < s.minWidth) continue;
  }
  await page.waitForTimeout(400);
  await page.screenshot({ path: `screenshots/${name}-${w}.png`, fullPage: name.startsWith("landing") });
  await page.close();
}
await browser.close();
console.log("ok");
