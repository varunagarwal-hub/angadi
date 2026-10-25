import { describe, expect, it } from "vitest";
import { runEngine, toEngineInput } from "../run";
import { applyUpdates, diffResults, statusRank } from "../updates";
import { EMPTY_OVERRIDES, type Application, type EngineInput, type Overrides, type Territory } from "../types";
import { BUILTIN_STORES, CITIES, CITY_LIST } from "../config";
import { stress } from "./helpers";

const TODAY = "2026-10-25";
const input = (): EngineInput => toEngineInput(stress());
const run = (ov: Overrides = EMPTY_OVERRIDES, inp: EngineInput = input()) => runEngine(inp, { today: TODAY, overrides: ov });
const base = run();
const d = (id: string, r = base) => r.decisions[id];
const codes = (id: string, r = base) => r.decisions[id].issues.map((i) => i.code);

describe("SPEC §13 on the stress file", () => {
  it("excludes the template example APP-001 by default, and can include it", () => {
    expect(d("APP-001")).toBeUndefined();
    const r = run(applyUpdates(EMPTY_OVERRIDES, [{ kind: "include_example", value: true }]));
    expect(r.decisions["APP-001"]).toBeDefined();
    expect(r.invariantsOk).toBe(true);
  });

  it("never places anyone on an existing-store pin", () => {
    expect(d("APP-003").assignedPin).not.toBe("560038");
    expect(d("APP-009").assignedPin).not.toBe("560076");
    expect(d("APP-013").assignedPin).not.toBe("570009");
    expect(d("APP-036").assignedPin).not.toBe("560034");
  });

  it("holds APP-007 for a space contradiction", () => {
    expect(d("APP-007").status).toBe("On hold");
    expect(codes("APP-007")).toContain("SPACE_CONTRADICTION");
    expect(d("APP-007").unblock.join(" ")).toMatch(/would rank #\d in TER-02/);
  });

  it.each([
    ["APP-019", "PIN_CITY_MISMATCH"],
    ["APP-030", "PIN_MISSING"],
    ["APP-031", "INVESTMENT_INVALID"],
    ["APP-028", "DUPLICATE_APPLICATION"],
    ["APP-033", "LOCATION_CONTRADICTION"],
  ])("holds %s with %s", (id, code) => {
    expect(d(id).status).toBe("On hold");
    expect(codes(id)).toContain(code);
  });

  it("declines APP-032 and flags the instruction in its notes", () => {
    expect(d("APP-032").status).toBe("Declined");
    expect(codes("APP-032")).toContain("NOTES_INSTRUCTION_IGNORED");
    expect(codes("APP-032")).toContain("FUNDING_FAR_BELOW");
  });

  it("parses APP-029's messy values", () => {
    const a = base.applications["APP-029"];
    expect([a.investmentLakh, a.experienceYears, a.sizeSqft, a.targetMonths]).toEqual([35, 3, 400, 1]);
    expect(codes("APP-029")).toContain("TARGET_ASAP");
  });

  it("waitlists APP-026 (no slots) and APP-027 (outside any territory)", () => {
    expect(d("APP-026").status).toBe("Waitlisted");
    expect(d("APP-026").waitReason).toBe("NO_SLOTS");
    expect(d("APP-027").status).toBe("Waitlisted");
    expect(d("APP-027").waitReason).toBe("OUTSIDE_TERRITORY");
  });

  it("places only one of APP-024 / APP-025 on 572101", () => {
    const onPin = ["APP-024", "APP-025"].filter((id) => d(id).assignedPin === "572101");
    expect(onPin).toHaveLength(1);
  });

  it("counts APP-011 against exactly one territory and says which", () => {
    const counted = base.territories.filter((t) => t.placed.includes("APP-011"));
    expect(counted).toHaveLength(1);
    expect(d("APP-011").overlapNote).toMatch(/Counted against TER-0[13]/);
  });

  it("approves the strong candidates the QA sheet expects", () => {
    for (const id of ["APP-002", "APP-005", "APP-008", "APP-017", "APP-020", "APP-022"]) {
      expect(["Approved", "Conditional"]).toContain(d(id).status);
    }
    expect(d("APP-005").assignedPin).toBe("560043");
    expect(d("APP-018").status).toBe("Waitlisted");
    expect(d("APP-018").nextInLine).toBe(true);
  });

  it("flags APP-034's experience for checking without changing it", () => {
    expect(codes("APP-034")).toContain("EXPERIENCE_VERIFY");
    expect(base.applications["APP-034"].experienceYears).toBe(0);
  });

  it("calls out APP-036's Diwali deadline as not achievable", () => {
    const text = d("APP-036").reasons.map((r) => r.text).join(" ") + (d("APP-036").plan?.deadline ? " plan" : "");
    expect(text).toMatch(/Diwali.*isn't achievable/);
  });

  it("APP-012 moving to a ground floor removes FLOOR_UPPER and doesn't get worse", () => {
    const r = run(applyUpdates(EMPTY_OVERRIDES, [{ kind: "update_app", appId: "APP-012", changes: { floor: "Ground" } }]));
    expect(codes("APP-012", r)).not.toContain("FLOOR_UPPER");
    expect(statusRank(d("APP-012", r).status)).toBeGreaterThanOrEqual(statusRank(d("APP-012").status));
    expect(r.invariantsOk).toBe(true);
  });

  it("APP-007 confirming an owned ground-floor shop leaves On hold", () => {
    const r = run(applyUpdates(EMPTY_OVERRIDES, [{ kind: "update_app", appId: "APP-007", changes: { space: "Owned", sizeSqft: 450, floor: "Ground" } }]));
    expect(d("APP-007", r).status).not.toBe("On hold");
  });

  it("withdrawing a placed applicant in a full territory promotes the next in line", () => {
    expect(d("APP-017").status).toBe("Approved");
    const r = run(applyUpdates(EMPTY_OVERRIDES, [{ kind: "withdraw", appId: "APP-017" }]));
    expect(r.decisions["APP-017"]).toBeUndefined();
    expect(["Approved", "Conditional"]).toContain(d("APP-018", r).status);
    const diff = diffResults(base, r);
    expect(diff.map((x) => x.appId)).toEqual(expect.arrayContaining(["APP-017", "APP-018"]));
  });

  it("adding a slot to TER-09 moves APP-026 up", () => {
    const r = run(applyUpdates(EMPTY_OVERRIDES, [{ kind: "update_terr", territoryId: "TER-09", changes: { openSlots: 1 } }]));
    expect(["Approved", "Conditional"]).toContain(d("APP-026", r).status);
  });

  it("a new store on a placed pin moves or waitlists that applicant", () => {
    const placedOn570020 = Object.values(base.decisions).find((x) => x.assignedPin === "570020");
    expect(placedOn570020).toBeDefined();
    const r = run(applyUpdates(EMPTY_OVERRIDES, [{ kind: "add_store", store: { pin: "570020" } }]));
    expect(Object.values(r.decisions).some((x) => x.assignedPin === "570020")).toBe(false);
    expect(r.invariantsOk).toBe(true);
  });

  it("passes every invariant and is deterministic", () => {
    expect(base.invariants.filter((i) => !i.ok)).toEqual([]);
    expect(run()).toEqual(base);
  });

  it("multi-intent update equals applying one after another", () => {
    const together = run(applyUpdates(EMPTY_OVERRIDES, [
      { kind: "update_app", appId: "APP-012", changes: { floor: "Ground" } },
      { kind: "withdraw", appId: "APP-017" },
    ]));
    const step1 = applyUpdates(EMPTY_OVERRIDES, [{ kind: "update_app", appId: "APP-012", changes: { floor: "Ground" } }]);
    const step2 = applyUpdates(step1, [{ kind: "withdraw", appId: "APP-017" }]);
    expect(run(step2)).toEqual(together);
  });

  it("refuses an override that breaks the pin rule, and respects a valid one", () => {
    const bad = run(applyUpdates(EMPTY_OVERRIDES, [{ kind: "override", appId: "APP-003", status: "Approved", reason: "Manager says so", pin: "560038" }]));
    expect(bad.refusedOverrides.map((r) => r.appId)).toContain("APP-003");
    expect(bad.refusedOverrides[0].reason).toMatch(/ST-03/);
    expect(d("APP-003", bad).assignedPin).not.toBe("560038");
    expect(bad.invariantsOk).toBe(true);

    const good = run(applyUpdates(EMPTY_OVERRIDES, [{ kind: "override", appId: "APP-018", status: "Approved", reason: "Area manager knows her" }]));
    expect(d("APP-018", good).status).toBe("Approved");
    expect(d("APP-018", good).manager?.reason).toBe("Area manager knows her");
    expect(d("APP-017", good).status).toBe("Waitlisted"); // bumped from the single TER-05 slot
    expect(good.invariantsOk).toBe(true);
  });

  it("every non-approved decision says what would change it", () => {
    for (const x of Object.values(base.decisions)) {
      expect(x.reasons.length).toBeGreaterThan(0);
      if (x.status !== "Approved") expect(x.unblock.length).toBeGreaterThan(0);
      if (x.status === "Approved" || x.status === "Conditional") {
        expect(x.plan && x.training && x.nextSteps.length).toBeTruthy();
      }
    }
  });
});

describe("performance", () => {
  it("processes 500 applications and 50 territories in under a second", () => {
    const cities = CITY_LIST;
    const territories: Territory[] = [];
    for (let t = 0; t < 50; t++) {
      const city = cities[t % cities.length];
      const prefix = CITIES[city].prefix;
      const pins = Array.from({ length: 6 }, (_, i) => `${prefix}${String(100 + t * 6 + i).padStart(3, "0")}`);
      territories.push({
        id: `TER-${String(t + 1).padStart(3, "0")}`,
        originalId: "",
        rowNumber: t + 3,
        city,
        state: "Karnataka",
        pins,
        tier: CITIES[city].tier,
        openSlots: (t % 4) + 1,
        priority: (["High", "Medium", "Low"] as const)[t % 3],
        raw: {},
        parseIssues: [],
      });
    }
    const spaces = ["Owned", "Rented", "Not yet identified"] as const;
    const floors = ["Ground", "Upper", "Mall unit", "Not known"] as const;
    const apps: Application[] = Array.from({ length: 500 }, (_, i) => {
      const ter = territories[(i * 7) % 50];
      const space = spaces[i % 3];
      return {
        id: `APP-${String(i + 1).padStart(4, "0")}`,
        originalId: "",
        rowNumber: i + 4,
        name: `Applicant ${i}`,
        city: ter.city,
        cityRaw: ter.city,
        state: "Karnataka",
        pin: ter.pins[i % ter.pins.length],
        investmentLakh: 15 + (i % 45),
        experienceYears: i % 11,
        business: i % 5 === 0 ? "Runs an optical store" : i % 5 === 1 ? "IT professional" : "Runs a shop",
        space,
        sizeSqft: space === "Not yet identified" ? null : 250 + (i % 10) * 80,
        floor: space === "Not yet identified" ? "Not known" : floors[i % 4],
        targetMonths: i % 8,
        language: "English",
        notes: i % 13 === 0 ? "Wants to open before Diwali" : null,
        raw: {},
        parseIssues: [],
      };
    });
    const big: EngineInput = { applications: apps, territories, stores: BUILTIN_STORES, exampleApplication: null, exampleTerritory: null };
    const t0 = performance.now();
    const r = runEngine(big, { today: TODAY, shadows: false });
    const ms = performance.now() - t0;
    expect(Object.keys(r.decisions)).toHaveLength(500);
    expect(r.invariantsOk).toBe(true);
    expect(ms).toBeLessThan(1000);
  });
});
