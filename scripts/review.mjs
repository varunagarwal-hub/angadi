// Captures every screen at 1440 and 390 px for the design review.
import { chromium } from "playwright";
const base = process.argv[2] ?? "http://localhost:4173/";
const b = await chromium.launch();
for (const [w, h] of [[1440, 900], [390, 844]]) {
  const mobile = w < 768;
  const p = await (await b.newContext({ viewport: { width: w, height: h } })).newPage();
  const shot = (n) => p.screenshot({ path: `screenshots/review/${n}-${w}.png` });
  await p.goto(base); await shot("01-landing");
  await p.click("text=Load sample file"); await p.waitForTimeout(900); await shot("02-processing");
  await p.waitForTimeout(3500); await shot("03-workspace");
  const open = async (id, tab) => {
    if (mobile) { await p.click('nav >> text=Queue'); }
    await p.click(`[data-id="${id}"]`); await p.waitForTimeout(300);
    if (tab) { await p.click(`role=tab[name="${tab}"]`); await p.waitForTimeout(300); }
  };
  const closeSheet = async () => { if (mobile) { await p.keyboard.press("Escape"); await p.waitForTimeout(200); } };
  await open("APP-007"); await shot("04-why-hold"); await closeSheet();
  await open("APP-012", "What next"); await shot("05-next"); await closeSheet();
  await open("APP-012", "Plan"); await shot("06-plan"); await closeSheet();
  await open("APP-005", "Training"); await shot("07-training"); await closeSheet();
  await open("APP-012", "Message"); await shot("08-message"); await closeSheet();
  await open("APP-029", "Data"); await shot("09-data"); await closeSheet();
  if (mobile) await p.click('nav >> text=Territories'); else await p.click('role=tab[name="Territories"]');
  await p.waitForTimeout(300); await shot("10-territories");
  await p.fill("#command-input", "APP-017 has withdrawn"); await p.keyboard.press("Enter"); await p.waitForTimeout(800); await shot("11-answer-update");
  await p.fill("#command-input", "Why did TER-01 go to these applicants?"); await p.keyboard.press("Enter"); await p.waitForTimeout(800); await shot("12-answer-territory");
  await p.click('button[aria-label="Close answer"]');
  await p.click('button[aria-label^="History"]'); await p.waitForTimeout(300); await shot("13-history"); await p.keyboard.press("Escape");
  await p.click('button[aria-label^="Settings"]'); await p.waitForTimeout(300); await shot("14-settings"); await p.keyboard.press("Escape");
  await p.click('button[aria-label="What the decisions mean"]'); await p.waitForTimeout(300); await shot("15-legend"); await p.keyboard.press("Escape");
  await p.goto(base + "w/AAAAAAAAAAAAAAAAAAAAA"); await p.waitForTimeout(2500); await shot("16-bad-link");
}
await b.close();
console.log("done");
