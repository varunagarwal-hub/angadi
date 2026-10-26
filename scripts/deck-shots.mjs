// Captures product screenshots for the deck from the live app into deck-shots/ (not committed).
import { chromium, devices } from "playwright";
import { mkdirSync } from "node:fs";
const base = process.argv[2] ?? "https://namma-angadi-desk.vercel.app/";
const out = "deck-shots";
mkdirSync(out, { recursive: true });
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1600, height: 960 }, deviceScaleFactor: 2 });
const p = await ctx.newPage();
const shot = async (name, loc) => {
  await p.waitForTimeout(700);
  await (loc ? p.locator(loc).first().screenshot({ path: `${out}/${name}.png` }) : p.screenshot({ path: `${out}/${name}.png` }));
  console.log(name);
};

// Landing
await p.goto(base);
await p.waitForTimeout(2500);
await shot("landing");

// Workspace with APP-007
await p.click("text=Load sample file");
await p.waitForSelector('ul[aria-label^="Decisions by status"]', { timeout: 20000 });
await p.keyboard.press("Escape");
await p.waitForTimeout(800);
await p.click('[data-id="APP-007"]');
await p.waitForTimeout(1800);
await shot("workspace");
await shot("dossier", "#dossier");

// Data tab: you wrote, we read
await p.click('role=tab[name="Data"]');
await shot("data-tab", "#dossier");
await p.click('role=tab[name="Why"]');

// Command bar update with cascade
await p.fill("#command-input", "APP-012 has now found a ground-floor space");
await p.keyboard.press("Enter");
await p.waitForSelector('[aria-label="Answer"]', { timeout: 20000 });
await p.waitForTimeout(1200);
await shot("command-answer");
await shot("answer-bubble", '[aria-label="Answer"]');
await p.keyboard.press("Escape");

// Territories capacity
await p.click('role=tab[name="Territories"]');
await shot("capacity", 'section[aria-labelledby="cap-h"]');

// Settings
await p.click('button[aria-label^="Settings"]');
await p.waitForTimeout(600);
await shot("settings", '[role=dialog]');
await p.keyboard.press("Escape");

// Pipeline + pilot metrics
await p.click('role=tab[name="Pipeline"]');
await p.waitForTimeout(800);
await shot("pipeline", 'section[aria-label="Map and territories"]');

// Confirm two partners, partner link, tracker
for (const id of ["APP-002", "APP-005"]) {
  await p.click(`[data-id="${id}"]`);
  await p.click('role=button[name="Confirm partner"]');
}
await p.click('[data-id="APP-002"]');
await p.click('role=tab[name="Message"]');
await p.click("text=Create partner link");
const link = await p.locator('a[href*="/p/"]').first().getAttribute("href", { timeout: 15000 });
await shot("message-tab", "#dossier");
await p.click('role=tab[name=/Onboarding/]');
await p.click("text=Set your name");
await p.fill("#my-name", "Asha");
await p.keyboard.press("Enter");
await p.locator('[aria-expanded]:has-text("CP-01")').first().click();
await p.locator('button[aria-label^="Mark"]').first().click();
await p.locator('select[id^="doc-"]').nth(0).selectOption("Verified");
await p.locator('select[id^="doc-"]').nth(1).selectOption("Received");
await p.locator('select[id^="doc-"]').nth(2).selectOption("Requested");
await p.locator('input[id^="who-"]').first().fill("Asha");
await p.locator('input[id^="who-"]').first().press("Enter");
await p.locator('input[id^="log-"]').first().fill("Called Priya: KYC documents arriving on Friday");
await p.keyboard.press("Enter");
await p.waitForTimeout(800);
await p.evaluate(() => document.querySelectorAll('section[aria-label="Map and territories"] .overflow-y-auto').forEach((e) => (e.scrollTop = 0)));
await p.waitForTimeout(400);
await shot("onboarding", 'section[aria-label="Map and territories"]');
await p.evaluate(() => document.querySelector('[aria-labelledby^="docs-"]')?.scrollIntoView({ block: "start" }));
await p.waitForTimeout(400);
await shot("docs-health", 'section[aria-label="Map and territories"]');

// Partner page on a phone, Kannada, with a tick
const ph = await (await b.newContext({ ...devices["Pixel 7"], deviceScaleFactor: 2 })).newPage();
await ph.goto(link);
await ph.waitForTimeout(2500);
await ph.locator('input[id$="-agreement_signed"]').check();
await ph.waitForTimeout(800);
await ph.screenshot({ path: `${out}/partner-phone.png` });
await ph.evaluate(() => document.querySelector('input[id$="-agreement_signed"]')?.scrollIntoView({ block: "center" }));
await ph.waitForTimeout(500);
await ph.screenshot({ path: `${out}/partner-checklist.png` });
console.log("partner");
await b.close();
