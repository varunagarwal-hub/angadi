// Dark-mode screenshots of every main feature for the deck, from the live app, into deck-shots/dark/.
import { chromium, devices } from "playwright";
import { mkdirSync } from "node:fs";
const base = process.argv[2] ?? "https://namma-angadi-desk.vercel.app/";
const out = "deck-shots/dark";
mkdirSync(out, { recursive: true });
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1600, height: 960 }, deviceScaleFactor: 2, colorScheme: "dark" });
const p = await ctx.newPage();
const shot = async (name, loc, opts = {}) => {
  await p.waitForTimeout(opts.wait ?? 700);
  if (opts.clip) await p.screenshot({ path: `${out}/${name}.png`, clip: opts.clip });
  else await (loc ? p.locator(loc).first().screenshot({ path: `${out}/${name}.png` }) : p.screenshot({ path: `${out}/${name}.png` }));
  console.log(name);
};
const center = 'section[aria-label="Map and territories"]';

await p.goto(base);
await p.waitForTimeout(2500);
await shot("landing");

await p.click("text=Load sample file");
await p.waitForSelector('ul[aria-label^="Decisions by status"]', { timeout: 20000 });
await p.keyboard.press("Escape");
await p.click('button[aria-label="Dismiss"], section[aria-label="File health"] button[aria-label="Dismiss"]').catch(() => {});
await p.click('[data-id="APP-007"]');
await p.waitForTimeout(2500);
await shot("workspace");
await shot("dossier", "#dossier");
await shot("queue", 'section[aria-label="Applications"]');
await shot("map", center, { wait: 1500 });

// Data tab
await p.click('role=tab[name="Data"]');
await shot("data", "#dossier");
await p.click('role=tab[name="Why"]');

// Command bar update
await p.fill("#command-input", "APP-012 has now found a ground-floor space");
await p.keyboard.press("Enter");
await p.waitForSelector('[aria-label="Answer"]', { timeout: 20000 });
await shot("bubble", '[aria-label="Answer"]', { wait: 1200 });
await p.keyboard.press("Escape");
await p.fill("#command-input", "Compare APP-004 and APP-005");
await p.keyboard.press("Enter");
await p.waitForSelector('[aria-label="Answer"]', { timeout: 20000 });
await shot("compare", '[aria-label="Answer"]', { wait: 1200 });
await p.keyboard.press("Escape");

// Territories capacity
await p.click('role=tab[name="Territories"]');
await shot("capacity", 'section[aria-labelledby="cap-h"]');
// Actions
await p.click('role=tab[name="Actions"]');
await shot("actions", center);
// Pipeline
await p.click('role=tab[name="Pipeline"]');
await shot("pipeline", center, { wait: 1000 });
await p.evaluate(() => [...document.querySelectorAll("h3, h2, p")].find((e) => /Pilot metrics/i.test(e.textContent ?? ""))?.scrollIntoView({ block: "start" }));
await shot("pilot", center);

// Settings
await p.click('button[aria-label^="Settings"]');
await shot("settings", "[role=dialog]", { wait: 900 });
await p.keyboard.press("Escape");

// Plan and training for an approved partner
await p.click('[data-id="APP-005"]');
await p.click('role=tab[name="Plan"]');
await shot("plan", "#dossier");
await p.click('role=tab[name="Training"]');
await shot("training", "#dossier");

// Manager override, then History
await p.click('[data-id="APP-009"]');
await p.click('role=tab[name="Why"]');
await p.click("text=Change decision");
await p.click('#dossier label:has-text("On hold")');
await p.fill('textarea[placeholder^="For example"]', "Area manager wants to see the site before we commit");
await shot("override", "#dossier");
await p.click('button:has-text("Confirm change")');
await p.click('button[title="History of changes, with undo"]');
await shot("history", "[role=dialog]", { wait: 900 });
await p.keyboard.press("Escape");

// Confirm partners, partner link, tracker
for (const id of ["APP-002", "APP-005"]) {
  await p.click(`[data-id="${id}"]`);
  await p.click('role=button[name="Confirm partner"]');
}
await p.click('[data-id="APP-002"]');
await p.click('role=tab[name="Message"]');
await shot("message", "#dossier");
await p.click("text=Create partner link");
const link = await p.locator('a[href*="/p/"]').first().getAttribute("href", { timeout: 15000 });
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
await p.evaluate(() => document.querySelectorAll('section[aria-label="Map and territories"] .overflow-y-auto').forEach((e) => (e.scrollTop = 0)));
await shot("tracker", center, { wait: 900 });
await p.evaluate(() => document.querySelector('[aria-labelledby^="docs-"]')?.scrollIntoView({ block: "start" }));
await shot("docs", center);

// Partner page on a phone (dark), Kannada top and the checklist
const ph = await (await b.newContext({ ...devices["Pixel 7"], deviceScaleFactor: 2, colorScheme: "dark" })).newPage();
await ph.goto(link);
await ph.waitForTimeout(2500);
await ph.click('role=radio[name="ಕನ್ನಡ"]').catch(() => {});
await ph.waitForTimeout(700);
await ph.screenshot({ path: `${out}/partner-top.png` });
await ph.click('role=radio[name="English"]').catch(() => {});
await ph.locator('input[id$="-agreement_signed"]').check();
await ph.evaluate(() => document.querySelector('input[id$="-agreement_signed"]')?.scrollIntoView({ block: "center" }));
await ph.waitForTimeout(800);
await ph.screenshot({ path: `${out}/partner-checklist.png` });
console.log("partner");

// Workspace on a phone
const mob = await (await b.newContext({ ...devices["Pixel 7"], deviceScaleFactor: 2, colorScheme: "dark" })).newPage();
await mob.goto(base);
await mob.click("text=Load sample file");
await mob.waitForSelector('ul[aria-label^="Decisions by status"]', { timeout: 20000 });
await mob.keyboard.press("Escape");
await mob.waitForTimeout(1200);
await mob.screenshot({ path: `${out}/phone-queue.png` });
console.log("phone");
await b.close();
