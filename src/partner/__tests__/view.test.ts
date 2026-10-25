import { describe, expect, it } from "vitest";
import { buildPartnerView } from "../view";
import { runEngine, toEngineInput } from "../../engine/run";
import { DEFAULT_CONFIG } from "../../engine/config";
import { stress } from "../../engine/__tests__/helpers";

describe("partner view (SPEC §16.9)", () => {
  const r = runEngine(toEngineInput(stress()), { today: "2026-10-25" });
  it("contains only the partner's own information: no scores, ranks or other applicants", () => {
    const v = buildPartnerView(r.decisions["APP-005"], r, DEFAULT_CONFIG);
    const json = JSON.stringify(v);
    expect(json).not.toMatch(/score|rank|APP-004|Lakshmi|APP-002/i);
    expect(v.messages.kn).toMatch(/APP-005/);
    expect(v.plan?.stages.map((s) => s.key)).toContain("site_audit");
    expect(v.training?.modules.length).toBeGreaterThan(7);
  });
  it("gives held applicants their message but no plan", () => {
    const v = buildPartnerView(r.decisions["APP-007"], r, DEFAULT_CONFIG);
    expect(v.plan).toBeNull();
    expect(v.messages.en).toMatch(/On hold/);
  });
});
