import { describe, expect, it } from "vitest";
import { runEngine, toEngineInput } from "../run";
import { EMPTY_OVERRIDES, type EngineInput } from "../types";
import { alreadyConfirmed, buildTasks, progress, withDesk, type ConfirmedPartner } from "../../desk/desk";
import { stress } from "./helpers";

const TODAY = "2026-10-25";
const input = (): EngineInput => toEngineInput(stress());
const first = runEngine(input(), { today: TODAY, overrides: EMPTY_OVERRIDES });
const approved = first.appOrder.map((id) => first.decisions[id]).find((d) => d.status === "Approved" && d.assignedPin)!;

function partner(over: Partial<ConfirmedPartner> = {}): ConfirmedPartner {
  return {
    key: "k1",
    code: "CP-01",
    appId: approved.appId,
    name: approved.name,
    city: first.applications[approved.appId].city ?? null,
    pin: approved.assignedPin!,
    territoryId: approved.territoryId,
    status: "Approved",
    language: null,
    confirmedAt: "2026-10-25T10:00:00.000Z",
    openingDate: approved.plan?.openingDate ?? null,
    sourceFile: "first.xlsx",
    uploadId: "upload-1",
    workspaceId: null,
    tasks: buildTasks(approved),
    log: [],
    ...over,
  };
}

describe("confirmed partners carry over to the next upload", () => {
  it("does not treat the partner as a store in the upload it was confirmed in", () => {
    const adj = withDesk(input(), [partner()], { uploadId: "upload-1", workspaceId: null }, false);
    expect(adj.stores).toEqual([]);
  });

  it("takes the pin and one slot in a later upload, and nobody else is placed there", () => {
    const inp = input();
    const p = partner();
    const again = alreadyConfirmed(inp.applications, [p], { uploadId: "upload-2", workspaceId: null });
    expect(again.has(approved.appId)).toBe(true);
    const fresh = { ...inp, applications: inp.applications.filter((a) => !again.has(a.id)) };
    const adj = withDesk(fresh, [p], { uploadId: "upload-2", workspaceId: null }, false);
    expect(adj.stores.map((s) => s.pin)).toEqual([p.pin]);
    const ter = adj.input.territories.find((t) => t.id === p.territoryId)!;
    const before = inp.territories.find((t) => t.id === p.territoryId)!;
    expect(ter.openSlots).toBe(Math.max(0, before.openSlots - 1));

    const r = runEngine(adj.input, { today: TODAY, overrides: EMPTY_OVERRIDES });
    expect(r.invariantsOk).toBe(true);
    expect(Object.values(r.decisions).some((d) => d.assignedPin === p.pin)).toBe(false);
    expect(r.decisions[approved.appId]).toBeUndefined();
  });

  it("keeps the file's slots when the team says the file already counts confirmed stores", () => {
    const inp = input();
    const adj = withDesk(inp, [partner()], { uploadId: "upload-2", workspaceId: null }, true);
    const ter = adj.input.territories.find((t) => t.id === approved.territoryId)!;
    expect(ter.openSlots).toBe(inp.territories.find((t) => t.id === approved.territoryId)!.openSlots);
    expect(adj.stores.length).toBe(1);
  });

  it("a different person with the same application ID in a new file is still decided", () => {
    const inp = input();
    const other = partner({ name: "Somebody Else" });
    expect(alreadyConfirmed(inp.applications, [other], { uploadId: "upload-2", workspaceId: null }).size).toBe(0);
  });

  it("tracks progress, the next task and overdue tasks", () => {
    const p = partner();
    expect(p.tasks.length).toBeGreaterThan(3);
    const g = progress(p, TODAY);
    expect(g.done).toBe(0);
    expect(g.next?.id).toBe(p.tasks[0].id);
    const late = progress(p, "2030-01-01");
    expect(late.state).toBe("Overdue");
    const opened = progress({ ...p, tasks: p.tasks.map((t) => (t.id === "open" ? { ...t, status: "Done" as const } : t)) }, TODAY);
    expect(opened.state).toBe("Open");
  });
});
