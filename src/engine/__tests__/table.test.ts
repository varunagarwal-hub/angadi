import { it } from "vitest";
import { runEngine, toEngineInput } from "../run";
import { stress } from "./helpers";

// Prints the decision table for the stress file. Run with: PRINT_TABLE=1 npx vitest run table
it.runIf(!!process.env.PRINT_TABLE)("prints the decision table", () => {
  const r = runEngine(toEngineInput(stress()), { today: "2026-10-25" });
  const rows = r.appOrder.map((id) => {
    const d = r.decisions[id];
    return [id, d.status, d.territoryId ?? "", d.assignedPin ?? "", d.score, d.rank ? `${d.rank}/${d.rankOf}` : "", d.reasons[0]?.text.slice(0, 110) ?? ""].join(" | ");
  });
  console.log(["ID | Status | Ter | Pin | Score | Rank | First reason", ...rows].join("\n"));
  console.log("Invariants:", r.invariants.map((i) => `${i.ok ? "ok" : "FAIL"} ${i.label} ${i.details.join("; ")}`).join("\n"));
  console.log(r.counts);
});

// Prints full decisions: DETAIL=APP-007,APP-003 npx vitest run table
it.runIf(!!process.env.DETAIL)("prints decision details", () => {
  const r = runEngine(toEngineInput(stress()), { today: "2026-10-25" });
  for (const id of process.env.DETAIL!.split(",")) {
    const d = r.decisions[id];
    console.log(`\n### ${d.headline}\n${d.summary}`);
    console.log("Reasons:\n" + d.reasons.map((x) => `  - [${x.code}] ${x.text}`).join("\n"));
    console.log("Conditions:\n" + d.conditions.map((x) => `  - ${x.text}`).join("\n"));
    console.log("What would change this:\n" + d.unblock.map((x) => `  - ${x}`).join("\n"));
    console.log("Competitors: " + d.competitors.map((c) => `${c.appId} ${c.score} ${c.status} (${c.outcome})`).join("; "));
    console.log("Flags: " + d.flags.map((f) => f.code).join(", "));
    console.log("Pillars: " + d.pillars.map((p) => `${p.label} ${p.points}/${p.max}`).join(", "));
    if (d.plan) console.log(`Plan: open ${d.plan.openingDate} (${d.plan.label}); deadline ${JSON.stringify(d.plan.deadline)}`);
    if (d.overlapNote) console.log("Overlap: " + d.overlapNote);
  }
});
