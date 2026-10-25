// Saving test: change things in browser A, reopen the /w/ link in a fresh browser B.
import { chromium } from "playwright";
const base = process.argv[2] ?? "https://namma-angadi-desk.vercel.app/";
const file = process.argv[3] ?? "data/Shaakhe_stress_test.xlsx";
const b = await chromium.launch();
const A = await (await b.newContext()).newPage();
A.on("pageerror", (e) => console.log("A error:", e.message));
await A.goto(base);
await A.setInputFiles("input[type=file]", file);
await A.waitForURL(/\/w\/[A-Za-z0-9_-]{21}$/, { timeout: 30000 });
const url = A.url();
console.log("A: workspace link", url);
for (const m of ["APP-017 has withdrawn", "APP-012 has now found a ground-floor space"]) {
  await A.fill("#command-input", m);
  await A.keyboard.press("Enter");
  await A.waitForTimeout(800);
}
for (let i = 0; i < 20 && !(await A.locator("text=Saved").count()); i++) await A.waitForTimeout(1000);
await A.waitForTimeout(4500); // let the 3 s snapshot finish
console.log("A: chip", (await A.locator("text=Saved").count()) ? "Saved" : (await A.locator("text=Saving paused").count()) ? "Saving paused" : "none");
const counts = async (p) => (await p.locator('ul[aria-label^="Decisions by status"]').innerText()).replace(/\n/g, " ");
console.log("A: counts", await counts(A));

const B = await (await b.newContext()).newPage();
B.on("pageerror", (e) => console.log("B error:", e.message));
await B.goto(url);
await B.waitForSelector('ul[aria-label^="Decisions by status"]', { timeout: 30000 });
console.log("B: counts", await counts(B));
const row = async (p, id) => (await p.locator(`[data-id="${id}"]`).count()) ? (await p.locator(`[data-id="${id}"]`).innerText()).split("\n")[0] : "(not in queue)";
console.log("B: APP-017", await row(B, "APP-017"), "| APP-018", await row(B, "APP-018"), "| APP-012", await row(B, "APP-012"));
console.log("B: history badge", await B.locator('button[aria-label^="History"]').getAttribute("aria-label"));
await B.click('button[aria-label^="History"]');
await B.waitForTimeout(400);
console.log("B: history messages", await B.locator('[role=dialog] li p.font-medium').allInnerTexts());
await B.click('[role=dialog] button:has-text("Undo")');
await B.waitForTimeout(500);
await B.keyboard.press("Escape");
console.log("B: after undo, APP-012", await row(B, "APP-012"), "| counts", await counts(B));
await b.close();
