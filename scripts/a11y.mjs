// Automated accessibility check (axe) on the main screens. Usage: node scripts/a11y.mjs [baseUrl]
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";
const base = process.argv[2] ?? "http://localhost:4173/";
const b = await chromium.launch();
const p = await (await b.newContext(process.argv.includes("--dark") ? { colorScheme: "dark" } : {})).newPage();
const report = async (name) => {
  const r = await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa"]).exclude(".leaflet-container").analyze();
  console.log(`\n## ${name}: ${r.violations.length} issue types`);
  for (const v of r.violations) console.log(`- [${v.impact}] ${v.id}: ${v.help} (${v.nodes.length}) e.g. ${v.nodes[0].target.join(" ")}`);
};
await p.goto(base);
await report("Landing");
await p.click("text=Load sample file");
await p.waitForTimeout(4500);
await report("Workspace (map)");
await p.click('role=tab[name="Territories"]');
await p.waitForTimeout(500); // let the tab's fade-in finish before measuring contrast
await report("Territories");
await p.fill("#command-input", "Compare APP-024 and APP-025");
await p.keyboard.press("Enter");
await p.waitForTimeout(800);
await report("Answer card");
await p.click('button[aria-label="Minimise answer"]');
await p.click('button[aria-label^="Settings"]');
await p.waitForTimeout(300);
await report("Settings");
await p.keyboard.press("Escape");
await p.click('[data-id="APP-002"]');
await p.click('role=button[name="Confirm partner"]');
await p.click('role=tab[name=/Onboarding/]');
await p.click("text=Priya Sharma >> nth=1").catch(() => {});
await p.waitForTimeout(500);
await report("Onboarding tracker");
await b.close();
