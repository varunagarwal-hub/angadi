// Export (SPEC §10.5 item 9): Decisions, Onboarding plans and Change log as one .xlsx file.
import * as XLSX from "xlsx";
import { addDays, fmtDate } from "../engine/dates";
import { moduleTitle, LANG_OF } from "../i18n/templates";
import type { EngineResult } from "../engine/types";
import type { HistoryEntry } from "../state/store";
import type { Acquisition } from "../engine/acquisition";

const join = (xs: string[]) => xs.filter(Boolean).join("\n");

export function buildWorkbook(result: EngineResult, history: HistoryEntry[], fileName: string | null, acq?: Acquisition): XLSX.WorkBook {
  const decisions: Record<string, string | number>[] = result.appOrder.map((id) => {
    const d = result.decisions[id];
    const a = result.applications[id];
    return {
      "Application ID": id,
      "Applicant name": a.name ?? "",
      City: a.city ?? a.cityRaw ?? "",
      "Requested pin": a.pin ?? "",
      Decision: d.status,
      "Decided by": d.manager ? `Manager: ${d.manager.reason}` : "Rules",
      Territory: d.territoryId ?? "",
      "Assigned pin": d.assignedPin ?? "",
      "Readiness score": d.score,
      Rank: d.rank && d.rankOf ? `${d.rank} of ${d.rankOf}` : "",
      "Why (summary)": d.summary,
      Reasons: join(d.reasons.map((r, i) => `${i + 1}. ${r.text}`)),
      Conditions: join(d.conditions.map((c) => `${c.text} (by ${fmtDate(addDays(result.today, c.deadlineDays))})`)),
      "Slot held until": d.slotHeldUntil ? fmtDate(d.slotHeldUntil) : "",
      "What would change this": join(d.unblock),
      "Expected opening": d.plan ? fmtDate(d.plan.openingDate) : "",
      "Timeline status": d.plan?.label ?? "",
      "Payback (months)": d.payback ? `${d.payback.low}–${d.payback.high}` : "",
      "Data confidence": d.confidence,
      "Needs a human look": join(d.flags.filter((f) => f.source === "ai" || ["EXPERIENCE_VERIFY", "NOTES_INSTRUCTION_IGNORED"].includes(f.code)).map((f) => f.message)),
      "Preferred language": a.language,
    };
  });
  for (const w of result.withdrawn) {
    decisions.push({ "Application ID": w.id, "Applicant name": w.name, Decision: "Withdrawn", "Why (summary)": "The applicant withdrew." });
  }

  const plans: Record<string, string | number>[] = [];
  for (const id of result.appOrder) {
    const d = result.decisions[id];
    if (!d.plan) continue;
    const lang = LANG_OF[result.applications[id].language];
    for (const s of d.plan.stages) {
      plans.push({
        "Application ID": id,
        "Applicant name": d.name,
        Section: "Timeline",
        Item: s.label,
        Owner: "",
        Start: fmtDate(addDays(d.plan.kickoff, s.startWeek * 7)),
        End: fmtDate(addDays(d.plan.kickoff, (s.startWeek + s.weeks) * 7)),
        Notes: s.note ?? "",
      });
    }
    plans.push({ "Application ID": id, "Applicant name": d.name, Section: "Timeline", Item: "Opening day", Owner: "", Start: fmtDate(d.plan.openingDate), End: "", Notes: d.plan.label });
    for (const st of d.nextSteps) {
      plans.push({ "Application ID": id, "Applicant name": d.name, Section: "Next steps", Item: st.text, Owner: st.owner, Start: "", End: fmtDate(st.due), Notes: st.fromCondition ? "Condition" : "" });
    }
    for (const m of d.training?.modules ?? []) {
      const store = d.training?.shadowing ? `${d.training.shadowing.storeId}, ${d.training.shadowing.city}` : undefined;
      plans.push({
        "Application ID": id,
        "Applicant name": d.name,
        Section: "Training",
        Item: moduleTitle(m.key, "en", store),
        Owner: m.who,
        Start: "",
        End: "",
        Notes: lang !== "en" ? `${moduleTitle(m.key, lang, store)} (in ${result.applications[id].language})` : "",
      });
    }
  }

  const log = history.map((h) => ({
    Time: new Date(h.at).toLocaleString("en-IN"),
    "What was said": h.message,
    Kind: h.kind,
    "Decisions that changed": join(h.diff.map((c) => `${c.appId} ${c.name}: ${c.from} → ${c.to}${c.toPin ? ` (${c.toPin})` : ""}`)) || "None",
  }));

  const wb = XLSX.utils.book_new();
  const add = (name: string, rows: Record<string, unknown>[], widths: number[], empty: string) => {
    const ws = rows.length ? XLSX.utils.json_to_sheet(rows) : XLSX.utils.aoa_to_sheet([[empty]]);
    ws["!cols"] = widths.map((w) => ({ wch: w }));
    XLSX.utils.book_append_sheet(wb, ws, name);
  };
  add("Decisions", decisions, [12, 22, 16, 10, 12, 20, 10, 10, 9, 8, 60, 60, 50, 14, 60, 14, 10, 10, 10, 40, 10], "No applications.");
  add("Onboarding plans", plans, [12, 22, 12, 50, 10, 14, 14, 40], "Nobody has been placed yet, so there are no onboarding plans.");
  if (acq) {
    const stageRows = acq.stages.flatMap((st, i) => [
      { Stage: `${i + 1}. ${st.label}`, Applicants: st.ids.length, "% of previous stage": st.pct === null ? "" : `${st.pct}%`, "Stopped here because": "", IDs: st.ids.join(", ") },
      ...st.lost.map((l) => ({ Stage: "", Applicants: l.ids.length, "% of previous stage": "", "Stopped here because": l.label, IDs: l.ids.join(", ") })),
    ]);
    add("Acquisition", stageRows, [28, 11, 18, 48, 60], "No applications.");
    add(
      "Acquisition follow-ups",
      acq.nudges.map((n) => ({ ID: n.appId, Name: n.name, "What is needed": n.text, "Days waiting": n.days, Owner: n.owner })),
      [12, 22, 50, 13, 16],
      "Nobody is waiting on the team.",
    );
  }
  add("Change log", log, [20, 50, 12, 70], "No changes yet.");
  wb.Props = { Title: `Namma Angadi decisions${fileName ? ` for ${fileName}` : ""}`, Author: "Namma Angadi" };
  return wb;
}

export function downloadWorkbook(result: EngineResult, history: HistoryEntry[], fileName: string | null, acq?: Acquisition) {
  const wb = buildWorkbook(result, history, fileName, acq);
  const base = (fileName ?? "decisions").replace(/\.xlsx?$/i, "").replace(/[^\w-]+/g, "_");
  XLSX.writeFile(wb, `${base}_decisions_${result.today}.xlsx`);
}
