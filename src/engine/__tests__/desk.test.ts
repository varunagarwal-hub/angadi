import { describe, expect, it } from "vitest";
import { runEngine, toEngineInput } from "../run";
import { EMPTY_OVERRIDES, type EngineInput } from "../types";
import { alreadyConfirmed, buildTasks, digestText, docsOf, storeHealth, progress, reminders, withDesk, type ConfirmedPartner } from "../../desk/desk";
import { buildTrackerWorkbook } from "../../export/exportTracker";
import { nudgeText } from "../../i18n/email";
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

describe("reminders, assignment and the tracker export", () => {
  const p = partner();
  const first = p.tasks[0];

  it("sorts open tasks into overdue, due today and due this week", () => {
    const r = reminders([p], first.due);
    expect(r.today.map((x) => x.t.id)).toContain(first.id);
    const late = reminders([p], "2030-01-01");
    expect(late.overdue.length).toBe(p.tasks.length);
    expect(late.today.length + late.week.length).toBe(0);
  });

  it("filters to one person's partners", () => {
    const mine = { ...p, assignee: "Asha" };
    expect(reminders([mine], "2030-01-01", "asha").overdue.length).toBe(p.tasks.length);
    expect(reminders([mine], "2030-01-01", "Ravi").overdue.length).toBe(0);
  });

  it("writes an email digest with counts and partner codes", () => {
    const d = digestText(reminders([p], "2030-01-01"), "2030-01-01");
    expect(d.subject).toBe(`Onboarding reminders: ${p.tasks.length} overdue, 0 due today`);
    expect(d.body).toContain(p.code);
    expect(d.body).toContain("late");
  });

  it("drafts a partner reminder in their language", () => {
    expect(nudgeText("kn", "Ravi", "Send KYC", "30 Oct 2026", true)).toContain("ನಮಸ್ಕಾರ Ravi");
    expect(nudgeText("en", "Ravi", "Send KYC", "30 Oct 2026", false)).toContain('"Send KYC" is due on 30 Oct 2026');
  });

  it("exports partners, tasks and the action log", () => {
    const wb = buildTrackerWorkbook([{ ...p, log: [{ at: "2026-10-25T10:00:00.000Z", kind: "note", text: "Called" }] }], TODAY);
    expect(wb.SheetNames).toEqual(["Partners", "Documents", "Tasks", "Action log"]);
  });
});

describe("documents and store health", () => {
  const p = partner();
  it("starts with the standard document list, none requested", () => {
    expect(docsOf(p).length).toBe(8);
    expect(docsOf(p).every((d) => d.status === "Not requested")).toBe(true);
  });
  it("rates the store against plan only once it is open or has sales", () => {
    expect(storeHealth(p).state).toBe("Not open yet");
    const open = { ...p, tasks: p.tasks.map((t) => (t.id === "open" ? { ...t, status: "Done" as const } : t)), planMonthlyLakh: 10 };
    expect(storeHealth(open).state).toBe("Waiting for sales");
    expect(storeHealth({ ...open, sales: [9.5, null, null] }).state).toBe("Healthy");
    expect(storeHealth({ ...open, sales: [8, 7.5, null] }).state).toBe("Watch");
    expect(storeHealth({ ...open, sales: [5, 6, 6] }).state).toBe("Needs help");
    expect(storeHealth({ ...open, sales: [5, 6, 6] }).pct).toBe(57);
  });
});
