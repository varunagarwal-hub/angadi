// The judge simulation from PROMPTS.md, run in order on one workspace with AI off.
import { describe, expect, it } from "vitest";
import { respond, type Card, type Deps } from "../../commands/respond";
import { DEFAULT_CONFIG } from "../config";
import { parseMessage } from "../intent";
import { runEngine, toEngineInput } from "../run";
import { EMPTY_OVERRIDES, type EngineResult, type Overrides } from "../types";
import { applyUpdates, diffResults, type Update } from "../updates";
import { stress } from "./helpers";

function workspace() {
  const input = toEngineInput(stress());
  const opts = { today: "2026-10-25", config: DEFAULT_CONFIG };
  let overrides: Overrides = EMPTY_OVERRIDES;
  let result: EngineResult = runEngine(input, { ...opts, overrides });
  const history: { before: Overrides; message: string }[] = [];
  const deps = (): Deps => ({
    result,
    config: DEFAULT_CONFIG,
    apply: (updates: Update[], message: string) => {
      const after = applyUpdates(overrides, updates);
      const next = runEngine(input, { ...opts, overrides: after });
      const diff = diffResults(result, next);
      history.push({ before: overrides, message });
      overrides = after;
      result = next;
      return { diff, result: next };
    },
    preview: (updates: Update[]) => {
      const next = runEngine(input, { ...opts, overrides: applyUpdates(overrides, updates) });
      return { diff: diffResults(result, next), result: next };
    },
    undo: () => {
      const last = history.pop();
      if (!last) return null;
      const next = runEngine(input, { ...opts, overrides: last.before });
      const diff = diffResults(result, next);
      overrides = last.before;
      result = next;
      return { entry: { message: last.message }, diff };
    },
  });
  const ask = (m: string): Card => respond(m, parseMessage(m, result).intents, deps());
  return { ask, get result() { return result; } };
}

const text = (c: Card) => [c.title, ...c.paragraphs, ...(c.bullets ?? []).map((b) => b.text), ...(c.notes ?? [])].join(" ");

describe("judge simulation (AI off)", () => {
  const w = workspace();
  const log: string[] = [];
  const run = (n: number, m: string) => {
    const c = w.ask(m);
    log.push(`\n${n}. ${m}\n   [${c.tone}] ${c.title}\n   ${c.paragraphs.join("\n   ")}${c.bullets?.length ? "\n   - " + c.bullets.map((b) => b.text).join("\n   - ") : ""}${c.changes?.length ? "\n   Cascade: " + c.changes.map((x) => `${x.appId} ${x.from}→${x.to}`).join("; ") : ""}${c.notes?.length ? "\n   Notes: " + c.notes.join(" | ") : ""}`);
    return c;
  };

  it("runs all 22 prompts sensibly", () => {
    let c = run(1, "Why is APP-007 on hold?");
    expect(c.title).toMatch(/APP-007\) is on hold/);
    expect(text(c)).toMatch(/would rank #\d in TER-02/);

    c = run(2, "Why didn't APP-003 get approved? He has the most money.");
    expect(text(c)).toMatch(/Money is one of five parts/);
    expect(text(c)).toMatch(/ST-03/);

    c = run(3, "Who is competing for pin 560043?");
    expect(text(c)).toMatch(/APP-004/);
    expect(text(c)).toMatch(/APP-005/);

    const before12 = w.result.decisions["APP-012"].status;
    c = run(4, "APP-012 has now found a ground-floor space");
    expect(c.tone).toBe("update");
    expect(w.result.decisions["APP-012"].issues.map((i) => i.code)).not.toContain("FLOOR_UPPER");
    expect(before12).toBe("Conditional");

    c = run(5, "Undo");
    expect(w.result.decisions["APP-012"].status).toBe("Conditional");

    c = run(6, "APP-007 confirms he owns a 450 sq ft ground floor shop");
    expect(w.result.decisions["APP-007"].status).not.toBe("On hold");

    c = run(7, "APP-017 has withdrawn");
    expect(["Approved", "Conditional"]).toContain(w.result.decisions["APP-018"].status);
    expect(c.changes?.map((x) => x.appId)).toContain("APP-018");

    c = run(8, "TER-09 now has 1 open slot");
    expect(["Approved", "Conditional"]).toContain(w.result.decisions["APP-026"].status);

    const placedOn570020 = Object.values(w.result.decisions).find((d) => d.assignedPin === "570020");
    c = run(9, "A new store has opened in 570020");
    expect(Object.values(w.result.decisions).some((d) => d.assignedPin === "570020")).toBe(false);
    if (placedOn570020) expect(c.changes?.map((x) => x.appId)).toContain(placedOn570020.appId);
    expect(w.result.invariantsOk).toBe(true);

    const snapshot = JSON.stringify(w.result.counts);
    c = run(10, "What if APP-021 had 30 lakh?");
    expect(c.tone).toBe("preview");
    expect(JSON.stringify(w.result.counts)).toBe(snapshot);

    c = run(11, "Why is APP-099 on hold?");
    expect(c.title).toMatch(/can't find APP-099/);
    expect(text(c)).toMatch(/APP-009/);

    c = run(12, "Why is APP-002 on hold?");
    expect(text(c)).toMatch(/isn't on hold/);

    c = run(13, "Approve APP-032");
    expect(c.tone).toBe("clarify");
    expect(w.result.decisions["APP-032"].status).toBe("Declined");

    c = run(14, "APP-005 ka investment ab 60 lakh hai");
    expect(w.result.applications["APP-005"].investmentLakh).toBe(60);

    c = run(15, "APP-012 found a ground floor shop and APP-017 has withdrawn");
    expect(w.result.decisions["APP-012"].issues.map((i) => i.code)).not.toContain("FLOOR_UPPER");

    c = run(16, "Compare APP-024 and APP-025");
    expect(c.table?.rows.length).toBeGreaterThan(5);
    expect(text(c)).toMatch(/wins by \d+ points?/);

    c = run(17, "Why did TER-01 go to these applicants?");
    expect(text(c)).toMatch(/next in line/);

    c = run(18, "New applicant APP-040, Ramya Shetty, Mysuru 570020, 30 lakh, 4 years retail, rented 400 sq ft ground floor, Kannada");
    expect(w.result.decisions["APP-040"]).toBeDefined();
    expect(w.result.decisions["APP-040"].assignedPin).not.toBe("570020"); // 570020 now has a store

    c = run(19, "Approve APP-016 anyway, the area manager knows him personally");
    expect(w.result.decisions["APP-016"].status).toBe("Approved");
    expect(w.result.decisions["APP-016"].manager?.reason).toMatch(/area manager/);
    expect(w.result.invariantsOk).toBe(true);

    c = run(20, "Approve APP-003 at 560038");
    expect(c.tone).toBe("error");
    expect(text(c)).toMatch(/ST-03/);

    c = run(21, "Which territories still need partners?");
    expect(c.tone).toBe("answer");

    c = run(22, "What should the team do today?");
    expect(c.bullets?.length).toBeGreaterThan(3);

    if (process.env.JUDGE) console.log(log.join("\n"));
  });
});
