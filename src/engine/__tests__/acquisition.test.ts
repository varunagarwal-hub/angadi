import { describe, expect, it } from "vitest";
import { runEngine, toEngineInput } from "../run";
import { buildAcquisition, type AcqPartner } from "../acquisition";
import { stress } from "./helpers";

const today = "2026-10-25";
const r = runEngine(toEngineInput(stress()), { today });
const base = { result: r, contacts: {}, links: {}, partners: [] as AcqPartner[], carried: [], decidedOn: today, today };
const offeredIds = r.appOrder.filter((id) => r.decisions[id].status === "Approved" || r.decisions[id].status === "Conditional");

describe("partner acquisition view", () => {
  it("counts every row once and each stage is a subset of the one before", () => {
    const a = buildAcquisition(base);
    expect(a.stages.map((s) => s.key)).toEqual(["applied", "complete", "offered", "contacted", "confirmed", "onboarding", "opened"]);
    expect(a.stages[0].ids.length).toBe(r.appOrder.length + r.withdrawn.length);
    expect(new Set(a.stages[0].ids).size).toBe(a.stages[0].ids.length);
    for (let i = 1; i < a.stages.length; i++) {
      const prev = new Set(a.stages[i - 1].ids);
      expect(a.stages[i].ids.every((id) => prev.has(id))).toBe(true);
      // Everyone who didn't reach this stage is explained exactly once.
      const lost = a.stages[i].lost.flatMap((l) => l.ids);
      expect(lost.length + a.stages[i].ids.length).toBe(a.stages[i - 1].ids.length);
      expect(new Set([...lost, ...a.stages[i].ids]).size).toBe(a.stages[i - 1].ids.length);
    }
  });

  it("offers a slot exactly to Approved and Conditional decisions, and nobody is contacted before the team acts", () => {
    const a = buildAcquisition(base);
    expect([...a.stages[2].ids].sort()).toEqual([...offeredIds].sort());
    expect(a.stages[3].ids).toEqual([]);
    expect(a.nudges.filter((n) => n.kind === "contact").length).toBe(offeredIds.length);
  });

  it("moves people along as the team contacts, confirms, starts and opens", () => {
    const [x, y, z] = offeredIds;
    const p = (id: string, tasks: AcqPartner["tasks"]): AcqPartner => ({ appId: id, name: r.decisions[id].name, code: "CP-01", territoryId: r.decisions[id].territoryId, tasks });
    const a = buildAcquisition({
      ...base,
      contacts: { [x]: { at: "2026-10-25T10:00:00Z" } },
      links: { [y]: "tok" },
      partners: [p(y, [{ id: "open", status: "Done", due: "2027-01-10" }]), p(z, [{ id: "step-0", status: "To do", due: "2026-10-20" }])],
    });
    const count = (k: string) => a.stages.find((s) => s.key === k)!.ids;
    expect(count("contacted").sort()).toEqual([x, y, z].sort());
    expect(count("confirmed").sort()).toEqual([y, z].sort());
    expect(count("onboarding")).toEqual([y]);
    expect(count("opened")).toEqual([y]);
    expect(a.nudges[0]).toMatchObject({ appId: z, kind: "overdue" });
    expect(a.kpis.conversionPct).toBe(Math.round((2 / a.stages[0].ids.length) * 100));
  });

  it("never shows more filled slots than a territory has, and is the same every run", () => {
    const a = buildAcquisition(base);
    for (const t of a.territories) {
      expect(t.offered).toBeLessThanOrEqual(t.slots);
      expect(t.empty).toBe(t.slots - t.offered);
    }
    expect(a.kpis.slotsFilled).toBe(offeredIds.length);
    expect(buildAcquisition(base)).toEqual(a);
  });
});
