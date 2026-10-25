import { describe, expect, it } from "vitest";
import { runEngine, toEngineInput } from "../run";
import { DEFAULT_CONFIG } from "../config";
import { computeStability, stabilityLine } from "../sensitivity";
import { stress } from "./helpers";

describe("close calls and stability (SPEC §16.2)", () => {
  const input = toEngineInput(stress());
  const opts = { today: "2026-10-25", config: DEFAULT_CONFIG };
  const base = runEngine(input, opts);
  const st = computeStability(input, opts, base);

  it("reports APP-024 vs APP-025 (same pin) with its score margin", () => {
    expect(st["APP-024"].margin).toBe(base.decisions["APP-024"].score - base.decisions["APP-025"].score);
    expect(st["APP-024"].against).toBe("APP-025");
    expect(st["APP-025"].margin).toBe(-st["APP-024"].margin!);
    expect(stabilityLine(st["APP-024"], "Shreya")).toMatch(/Won by \d+ points over APP-025/);
  });

  it("marks any decision that flips under the ±10% runs as Sensitive, naming the assumption", () => {
    for (const [id, s] of Object.entries(st)) {
      if (!s.stable) {
        expect(s.flips.length).toBeGreaterThan(0);
        expect(stabilityLine(s, id)).toMatch(/Sensitive: .* would be (Approved|Conditional|On hold|Waitlisted|Declined) if /);
      }
    }
    // Venkatesh (APP-016, ₹22 lakh vs ₹25 lakh Tier 2 minimum) sits close to the funding thresholds.
    const sensitive = Object.entries(st).filter(([, s]) => !s.stable).map(([id]) => id);
    expect(sensitive.length).toBeGreaterThan(0);
  });

  it("flags close calls under the configured margin", () => {
    for (const s of Object.values(st)) if (s.closeCall) expect(Math.abs(s.margin!)).toBeLessThan(DEFAULT_CONFIG.closeCallMargin);
  });
});

import { fileHealth } from "../health";
describe("file health report (SPEC §16.6)", () => {
  const r = runEngine(toEngineInput(stress()), { today: "2026-10-25" });
  const h = fileHealth(r, []);
  it("counts blocking issues and structure problems from the stress file", () => {
    expect(h.rowsRead).toBe(35);
    expect(h.appsWithProblems).toBe(8); // 7 on hold + 1 declined
    expect(h.issues.find((i) => i.label === "Pin code missing")?.ids).toEqual(["APP-030"]);
    expect(h.structure.find((s) => s.label === "Pins in more than one territory")?.detail).toMatch(/560037 \(TER-01, TER-03\)/);
    expect(h.structure.find((s) => s.label === "Territories with no open slots")?.detail).toBe("TER-09");
    expect(h.structure.find((s) => s.label === "Pins not in any territory")?.ids).toEqual(expect.arrayContaining(["APP-023", "APP-027"]));
  });
});

import { recruitmentGaps } from "../gaps";
import { todaysActions } from "../actions";
import { applyUpdates } from "../updates";
import { EMPTY_OVERRIDES } from "../types";
import { recruitmentPost } from "../../i18n/templates";
describe("recruitment gaps and today's actions (SPEC §16.3–16.4)", () => {
  const input = toEngineInput(stress());
  it("never lists TER-09 (0 slots); lists a territory with an unfilled slot, with ranked free pins", () => {
    const base = runEngine(input, { today: "2026-10-25" });
    expect(recruitmentGaps(base, DEFAULT_CONFIG).map((g) => g.territoryId)).not.toContain("TER-09");
    // APP-022 is TER-07's only applicant: if she withdraws, TER-07 has a gap.
    const r = runEngine(input, { today: "2026-10-25", overrides: applyUpdates(EMPTY_OVERRIDES, [{ kind: "withdraw", appId: "APP-022" }]) });
    const gaps = recruitmentGaps(r, DEFAULT_CONFIG);
    const g7 = gaps.find((g) => g.territoryId === "TER-07")!;
    expect(g7.unfilled).toBe(1);
    expect(g7.freePins.length).toBeGreaterThan(0);
    expect(g7.freePins.map((p) => p.pin)).not.toContain("590001"); // ST-10's pin is never offered
    expect(gaps.map((g) => g.territoryId)).not.toContain("TER-09");
    expect(recruitmentPost(g7, "en")).toMatch(/Belagavi \(TER-07\)/);
    expect(recruitmentPost(g7, "kn")).toMatch(/ಬೆಳಗಾವಿ/);
  });
  it("turns holds into calls today and gaps into recruitment", () => {
    const base = runEngine(input, { today: "2026-10-25" });
    const acts = todaysActions(base, DEFAULT_CONFIG);
    expect(acts.find((a) => a.appId === "APP-007")?.text).toMatch(/Call Suresh Gowda \(APP-007\) to confirm whether they already have a space/);
    expect(acts.filter((a) => a.when === "Today")[0].kind).toBe("hold");
  });
});

import { pipeline } from "../pipeline";
describe("pipeline view (SPEC §16.10)", () => {
  it("adds up placed partners, capital and openings by month", () => {
    const r = runEngine(toEngineInput(stress()), { today: "2026-10-25" });
    const p = pipeline(r, DEFAULT_CONFIG);
    const placed = Object.values(r.decisions).filter((d) => d.status === "Approved" || d.status === "Conditional");
    expect(p.placed).toBe(placed.length);
    expect(p.months.reduce((n, m) => n + m.count, 0)).toBe(placed.length);
    expect(p.capitalLakh).toBe(placed.reduce((n, d) => n + (r.applications[d.appId].investmentLakh ?? 0), 0));
    expect(p.territories.find((t) => t.id === "TER-09")).toMatchObject({ filled: 0, open: 0 });
  });
});
