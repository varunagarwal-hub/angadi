// Onboarding tracker export: partners, every task and the full action log, as one .xlsx file.
import * as XLSX from "xlsx";
import { fmtDate } from "../engine/dates";
import { docsOf, progress, storeHealth, type ConfirmedPartner } from "../desk/desk";

export function buildTrackerWorkbook(partners: ConfirmedPartner[], today: string): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();
  const rows = partners.map((p) => {
    const g = progress(p, today);
    return {
      Code: p.code,
      "Application ID": p.appId,
      Partner: p.name,
      City: p.city ?? "",
      Territory: p.territoryId ?? "",
      Pin: p.pin,
      Decision: p.status,
      "Looked after by": p.assignee ?? "",
      "Confirmed on": fmtDate(p.confirmedAt.slice(0, 10)),
      "Expected opening": p.openingDate ? fmtDate(p.openingDate) : "",
      State: g.state,
      "Tasks done": `${g.done} of ${g.total}`,
      "Overdue tasks": g.overdue.length,
      "Next task": g.next?.label ?? "",
      "Next due": g.next ? fmtDate(g.next.due) : "",
      "Documents verified": `${docsOf(p).filter((d) => d.status === "Verified").length} of ${docsOf(p).length}`,
      "Store health": storeHealth(p).state,
      "% of plan": storeHealth(p).pct ?? "",
      "Plan sales (₹ lakh/month)": p.planMonthlyLakh ?? "",
      "Month 1 sales": p.sales?.[0] ?? "",
      "Month 2 sales": p.sales?.[1] ?? "",
      "Month 3 sales": p.sales?.[2] ?? "",
      "From file": p.sourceFile ?? "",
    };
  });
  const tasks = partners.flatMap((p) =>
    p.tasks.map((t) => ({
      Code: p.code,
      Partner: p.name,
      Task: t.label,
      Owner: t.owner,
      "Looked after by": p.assignee ?? "",
      Due: fmtDate(t.due),
      Status: t.status,
      Late: t.status !== "Done" && t.due < today ? "Yes" : "",
      "Done on": t.doneAt ? fmtDate(t.doneAt) : "",
      Note: t.note ?? "",
    })),
  );
  const docs = partners.flatMap((p) => docsOf(p).map((d) => ({ Code: p.code, Partner: p.name, Document: d.label, Status: d.status, Updated: d.at ? fmtDate(d.at) : "" })));
  const log = partners.flatMap((p) => p.log.map((l) => ({ Code: p.code, Partner: p.name, When: new Date(l.at).toLocaleString("en-IN"), Entry: l.text })));
  const add = (name: string, data: Record<string, unknown>[], widths: number[]) => {
    const ws = data.length ? XLSX.utils.json_to_sheet(data) : XLSX.utils.aoa_to_sheet([["Nothing yet"]]);
    ws["!cols"] = widths.map((w) => ({ wch: w }));
    XLSX.utils.book_append_sheet(wb, ws, name);
  };
  add("Partners", rows, [7, 12, 22, 12, 10, 9, 12, 18, 14, 16, 11, 11, 9, 40, 14, 12, 14, 9, 12, 10, 10, 10, 26]);
  add("Documents", docs, [7, 22, 36, 14, 14]);
  add("Tasks", tasks, [7, 22, 46, 9, 18, 14, 12, 6, 14, 30]);
  add("Action log", log, [7, 22, 22, 70]);
  return wb;
}

export function downloadTracker(partners: ConfirmedPartner[], today: string) {
  XLSX.writeFile(buildTrackerWorkbook(partners, today), `onboarding_tracker_${today}.xlsx`);
}
