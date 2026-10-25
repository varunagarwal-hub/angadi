// Live smoke test: what a judge does, in fresh browsers. Usage: node scripts/smoke.mjs [baseUrl] [messy.xlsx]
import { chromium, devices } from "playwright";
const base = process.argv[2] ?? "https://namma-angadi-desk.vercel.app/";
const messy = process.argv[3];
const b = await chromium.launch();
const fresh = async (opts = {}) => {
  const p = await (await b.newContext(opts)).newPage();
  p.on("pageerror", (e) => console.log("  PAGE ERROR:", e.message));
  return p;
};
const counts = async (p) => (await p.locator('ul[aria-label^="Decisions by status"]').innerText()).replace(/\n/g, " ");
const rules = async (p) => (await p.locator("text=Rules check passed").count()) ? "rules ok" : "RULES FAILED";

// 1. Files of every kind
for (const [label, path] of [["stress file", "data/Shaakhe_stress_test.xlsx"], ["blank template", "data/Case1_Franchise_Test_Data_Format.xlsx"], ...(messy ? [["hand-edited messy file", messy]] : [])]) {
  const p = await fresh();
  await p.goto(base);
  await p.setInputFiles("input[type=file]", path);
  await p.waitForTimeout(5000);
  const err = await p.locator("h1").first().innerText().catch(() => "");
  if (await p.locator('ul[aria-label^="Decisions by status"]').count()) console.log(`${label}: ${await counts(p)} | ${await rules(p)} | url ${new URL(p.url()).pathname.slice(0, 8)}…`);
  else console.log(`${label}: friendly screen → "${err}"`);
  await p.close();
}

// 2. Sample on a phone, AI off
{
  const p = await fresh({ ...devices["Pixel 7"] });
  await p.goto(base + "?ai=off");
  await p.click("text=Load sample file");
  await p.waitForTimeout(5000);
  const w = await p.evaluate(() => document.documentElement.scrollWidth);
  console.log(`phone + ai=off: ${await counts(p)} | ${await rules(p)} | page width ${w}px | offline chip ${await p.locator("text=Rules only").count()}`);
  await p.fill("#command-input", "Why is APP-007 on hold?");
  await p.keyboard.press("Enter");
  await p.waitForTimeout(1500);
  console.log(`  phone answer: ${await p.locator('[aria-label=Answer] h3').first().innerText()}`);
  await p.close();
}

// 3. The 22 judge prompts, in order, with AI on
const prompts = [
  "Why is APP-007 on hold?", "Why didn't APP-003 get approved? He has the most money.", "Who is competing for pin 560043?",
  "APP-012 has now found a ground-floor space", "Undo", "APP-007 confirms he owns a 450 sq ft ground floor shop", "APP-017 has withdrawn",
  "TER-09 now has 1 open slot", "A new store has opened in 570020", "What if APP-021 had 30 lakh?", "Why is APP-099 on hold?", "Why is APP-002 on hold?",
  "Approve APP-032", "APP-005 ka investment ab 60 lakh hai", "APP-012 found a ground floor shop and APP-017 has withdrawn", "Compare APP-024 and APP-025",
  "Why did TER-01 go to these applicants?", "New applicant APP-040, Ramya Shetty, Mysuru 570020, 30 lakh, 4 years retail, rented 400 sq ft ground floor, Kannada",
  "Approve APP-018 anyway, the area manager knows her personally", "Approve APP-003 at 560038", "Which territories still need partners?", "What should the team do today?",
];
const p = await fresh();
await p.goto(base);
await p.setInputFiles("input[type=file]", "data/Shaakhe_stress_test.xlsx");
await p.waitForURL(/\/w\//, { timeout: 30000 });
await p.waitForTimeout(1500);
for (let i = 0; i < prompts.length; i++) {
  const t0 = Date.now();
  await p.fill("#command-input", prompts[i]);
  await p.keyboard.press("Enter");
  await p.waitForFunction((q) => document.querySelector('[aria-label="Answer"]')?.textContent?.includes(q), prompts[i], { timeout: 20000 }).catch(() => {});
  const title = await p.locator('[aria-label=Answer] h3').first().innerText().catch(() => "(no answer)");
  console.log(`judge ${String(i + 1).padStart(2)}: ${title}  [${Date.now() - t0} ms]`);
}
console.log(`after judge run: ${await counts(p)} | ${await rules(p)}`);

// 4. Refresh the /w/ link and open it elsewhere
const url = p.url();
await p.waitForTimeout(5000);
await p.reload();
await p.waitForTimeout(3000);
console.log(`refresh: ${await counts(p)} | history ${await p.locator('button[aria-label^="History"]').getAttribute("aria-label")}`);
const q = await fresh();
await q.goto(url);
await q.waitForSelector('ul[aria-label^="Decisions by status"]', { timeout: 30000 });
console.log(`other browser: ${await counts(q)} | history ${await q.locator('button[aria-label^="History"]').getAttribute("aria-label")}`);
await b.close();
