// node live.mjs <url> <outprefix> <width> <height> <delays-ms comma> [actions-json]
import { chromium } from "playwright";
const [url, out, w = "1440", h = "900", delays = "2500", actions = "[]"] = process.argv.slice(2);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: +w, height: +h } });
page.on("pageerror", (e) => console.log("page error:", e.message));
page.on("console", (m) => m.type() === "error" && console.log("console error:", m.text()));
await page.goto(url, { waitUntil: "networkidle" });
for (const s of JSON.parse(actions)) {
  if (s.click) await page.click(s.click, { timeout: 10000 }).catch((e) => console.log("click failed", s.click, e.message));
  if (s.wait) await page.waitForTimeout(s.wait);
  if (s.press) await page.keyboard.press(s.press);
  if (s.type) await page.keyboard.type(s.type);
  if (s.eval) console.log(await page.evaluate(s.eval));
  if (s.evalFile) console.log(await page.evaluate((await import("node:fs")).readFileSync(s.evalFile, "utf8")));
}
let t = 0;
for (const d of delays.split(",").map(Number)) {
  await page.waitForTimeout(d - t);
  t = d;
  await page.screenshot({ path: `${out}-${d}.png` });
}
await browser.close();
console.log("ok");
