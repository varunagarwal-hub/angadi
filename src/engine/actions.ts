// "Today's actions" (SPEC §16.3): decisions turned into the expansion team's work list.
import type { EngineConfig } from "./config";
import { addDays, daysBetween, fmtDate } from "./dates";
import { recruitmentGaps } from "./gaps";
import type { EngineResult } from "./types";

export interface Action {
  id: string;
  when: "Today" | "This week";
  kind: "hold" | "condition" | "onboard" | "review" | "recruit";
  text: string;
  detail?: string;
  appId?: string;
  territoryId?: string;
  due?: string;
}

const HOLD_ASK: Record<string, string> = {
  SPACE_CONTRADICTION: "confirm whether they already have a space",
  PIN_MISSING: "get the pin code",
  PIN_INVALID: "get a valid 6-digit pin code",
  PIN_CITY_MISMATCH: "confirm the city and pin",
  LOCATION_CONTRADICTION: "confirm which city they want",
  INVESTMENT_INVALID: "confirm how much they can invest",
  FUNDING_GAP_MEDIUM: "ask for a loan letter or co-investor details",
  DUPLICATE_APPLICATION: "check whether this is a repeat application",
  DUPLICATE_ID: "check the duplicate application ID",
  REQUIRED_MISSING: "fill in the missing details",
  CITY_NOT_ALLOWED: "confirm the city",
};

export function todaysActions(result: EngineResult, config: EngineConfig): Action[] {
  const out: Action[] = [];
  const today = result.today;
  for (const id of result.appOrder) {
    const d = result.decisions[id];
    const a = result.applications[id];
    if (d.status === "On hold") {
      const asks = [...new Set(d.issues.filter((i) => i.severity === "block").map((i) => HOLD_ASK[i.code] ?? "check the application"))];
      out.push({ id: `hold-${id}`, when: "Today", kind: "hold", appId: id, text: `Call ${d.name} (${id}) to ${asks.join(" and ")}`, detail: d.reasons[0]?.text });
    } else if (d.status === "Conditional") {
      const first = [...d.conditions].sort((x, y) => x.deadlineDays - y.deadlineDays)[0];
      const due = addDays(today, first.deadlineDays);
      out.push({
        id: `cond-${id}`,
        when: daysBetween(today, due) <= 14 ? "Today" : "This week",
        kind: "condition",
        appId: id,
        due,
        text: `Send ${d.name} (${id}) the approval with conditions; first deadline ${fmtDate(due, true)}`,
        detail: first.text,
      });
    } else if (d.status === "Approved") {
      out.push({ id: `kyc-${id}`, when: "Today", kind: "onboard", appId: id, text: `Send ${d.name} (${id}) the welcome message and KYC checklist`, detail: `Pin ${d.assignedPin} in ${d.territoryId}` });
      const site = d.plan?.stages.find((s) => s.key === "site");
      if (site && d.plan)
        out.push({
          id: `site-${id}`,
          when: "This week",
          kind: "onboard",
          appId: id,
          text: site.label.startsWith("Site audit") ? `Book the site audit at ${a.pin} for ${d.name} (${id})` : `Share the site checklist with ${d.name} (${id}) for pin ${d.assignedPin}`,
        });
    }
    if (d.flags.some((f) => f.source === "ai" || f.code === "EXPERIENCE_VERIFY" || f.code === "NOTES_INSTRUCTION_IGNORED") && d.status !== "On hold") {
      out.push({ id: `review-${id}`, when: "This week", kind: "review", appId: id, text: `Review ${d.name} (${id}) before sending: ${d.flags.find((f) => f.source === "ai" || f.code === "EXPERIENCE_VERIFY" || f.code === "NOTES_INSTRUCTION_IGNORED")!.message.replace(/^AI noticed — needs a human look: /, "")}` });
    }
  }
  for (const g of recruitmentGaps(result, config)) {
    out.push({
      id: `recruit-${g.territoryId}`,
      when: "This week",
      kind: "recruit",
      territoryId: g.territoryId,
      text: `Find ${g.unfilled} more partner${g.unfilled === 1 ? "" : "s"} for ${g.territoryId} (${g.city ?? ""})`,
      detail: g.freePins.length ? `Free pins: ${g.freePins.slice(0, 4).map((p) => p.pin).join(", ")}` : undefined,
    });
  }
  const order = { Today: 0, "This week": 1 };
  const kindOrder = { hold: 0, condition: 1, onboard: 2, review: 3, recruit: 4 };
  return out.sort((x, y) => order[x.when] - order[y.when] || kindOrder[x.kind] - kindOrder[y.kind]);
}
