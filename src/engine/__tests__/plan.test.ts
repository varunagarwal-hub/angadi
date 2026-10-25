import { describe, expect, it } from "vitest";
import { runEngine, toEngineInput } from "../run";
import { DEFAULT_CONFIG } from "../config";
import { MODULES, WHO, messageIsValid, partnerMessage, type Lang } from "../../i18n/templates";
import { stress } from "./helpers";

const r = runEngine(toEngineInput(stress()), { today: "2026-10-25" });
const ctx = { result: r, config: DEFAULT_CONFIG };

describe("onboarding plans and training (SPEC §9)", () => {
  it("every placed partner has a plan, next steps and training (invariant 6)", () => {
    const placed = Object.values(r.decisions).filter((d) => d.status === "Approved" || d.status === "Conditional");
    expect(placed.length).toBeGreaterThan(5);
    for (const d of placed) {
      expect(d.plan!.openingDate > r.today).toBe(true);
      expect(d.nextSteps.length).toBeGreaterThanOrEqual(4);
      expect(d.nextSteps.length).toBeLessThanOrEqual(7);
      expect(d.training?.modules.length).toBeGreaterThanOrEqual(8);
    }
    expect(r.invariants.find((i) => i.key === "plans")?.ok).toBe(true);
  });

  it("puts conditions first in next steps", () => {
    const d = r.decisions["APP-012"];
    expect(d.status).toBe("Conditional");
    expect(d.nextSteps[0].fromCondition).toBe(true);
  });

  it("trains Kannada-speaking partners in Kannada", () => {
    const d = r.decisions["APP-005"];
    expect(d.training?.language).toBe("Kannada");
    expect(partnerMessage(d, ctx, "kn")).toMatch(/ನಮಸ್ಕಾರ/);
  });

  it("delays kickoff in a low-priority territory", () => {
    const d = r.decisions["APP-022"];
    expect(d.plan?.lowPriorityDelay).toBe(true);
    expect(d.plan?.kickoff).toBe("2026-11-22");
  });

  it("adds shadowing at a named store for partners without retail experience", () => {
    const withNoRetail = Object.values(r.decisions).filter((d) => d.training && d.conditions.some((c) => c.code === "NO_RETAIL_EXPERIENCE"));
    for (const d of withNoRetail) {
      expect(d.training!.shadowing?.storeId).toMatch(/^ST-/);
      expect(d.training!.modules.map((m) => m.key)).toContain("retail_fundamentals");
    }
  });

  it("gives a payback range around the estimate", () => {
    const p = r.decisions["APP-005"].payback!;
    expect(p.low).toBeLessThan(p.months);
    expect(p.high).toBeGreaterThan(p.months);
  });
});

describe("partner messages in three languages (SPEC §9.5)", () => {
  const langs: Lang[] = ["en", "kn", "hi"];
  it("name the application and its decision word for every applicant and language", () => {
    for (const d of Object.values(r.decisions)) {
      for (const l of langs) {
        const text = partnerMessage(d, ctx, l);
        expect(messageIsValid(text, d), `${d.appId} ${l}`).toBe(true);
        expect(text).not.toMatch(/\{\w+\}|undefined|NaN/);
      }
    }
  });

  it("use respectful greetings", () => {
    const d = r.decisions["APP-007"];
    expect(partnerMessage(d, ctx, "hi")).toMatch(/^नमस्ते Suresh Gowda जी,/);
    expect(partnerMessage(d, ctx, "kn")).toMatch(/^ನಮಸ್ಕಾರ Suresh Gowda ಅವರೇ,/);
  });

  it("every training module and role has text in all three languages", () => {
    for (const m of Object.values(MODULES)) for (const l of langs) expect(m.title[l].length && m.desc[l].length).toBeTruthy();
    for (const w of Object.values(WHO)) for (const l of langs) expect(w[l]).toBeTruthy();
  });
});
