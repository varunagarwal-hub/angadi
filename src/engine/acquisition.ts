// Partner acquisition view: where every applicant is on the way from application to an open store,
// where people drop out and why, and who needs a push today. Pure and deterministic, like the rest of the engine;
// the team's own clicks (contacts, confirmations, onboarding tasks) come in as plain data.
import { ISSUE_LABEL } from "./health";
import { addDays, daysBetween } from "./dates";
import type { EngineResult, Status } from "./types";

export type StageKey = "applied" | "complete" | "offered" | "contacted" | "confirmed" | "onboarding" | "opened";

export const STAGES: { key: StageKey; label: string; hint: string }[] = [
  { key: "applied", label: "Applied", hint: "Every row in the sheet" },
  { key: "complete", label: "Ready to decide", hint: "No missing detail or big funding gap blocking a decision" },
  { key: "offered", label: "Offered a slot", hint: "Approved or Conditional" },
  { key: "contacted", label: "Contacted", hint: "Message, email or partner link sent from the app" },
  { key: "confirmed", label: "Confirmed", hint: "Locked by a manager, onboarding tracked" },
  { key: "onboarding", label: "Onboarding", hint: "At least one onboarding task started" },
  { key: "opened", label: "Opened", hint: "Store opened" },
];

/** A partner the desk has confirmed (this upload, or an earlier one carried into it). */
export interface AcqPartner {
  appId: string;
  name: string;
  code: string;
  territoryId: string | null;
  assignee?: string;
  tasks: { id: string; status: string; due: string }[];
}

export interface AcqInput {
  result: EngineResult;
  /** First contact per application (ISO timestamp). */
  contacts: Record<string, { at: string }>;
  /** Applications with a partner link. */
  links: Record<string, string>;
  /** Confirmed partners relevant to this upload, including carried ones. */
  partners: AcqPartner[];
  /** Rows of this file that were confirmed in an earlier upload (not decided again). */
  carried: { appId: string; name: string; code: string }[];
  /** The date this upload was decided (ISO date). */
  decidedOn: string;
  today: string;
}

export interface Stage {
  key: StageKey;
  label: string;
  hint: string;
  ids: string[];
  /** Share of the previous stage that reached this one (null for the first). */
  pct: number | null;
  /** Why the rest of the previous stage did not get here. */
  lost: { label: string; ids: string[] }[];
}

export interface Nudge {
  appId: string;
  name: string;
  kind: "overdue" | "deadline" | "contact" | "confirm" | "warm";
  text: string;
  days: number;
  owner: string;
}

export interface TerritoryProgress {
  id: string;
  city: string | null;
  slots: number;
  offered: number;
  confirmed: number;
  opened: number;
  empty: number;
}

export interface Acquisition {
  stages: Stage[];
  nudges: Nudge[];
  territories: TerritoryProgress[];
  kpis: { conversionPct: number; slotsFilledPct: number; slotsTotal: number; slotsFilled: number; partnersNeeded: number; decided: number };
}

const OFFERED: Status[] = ["Approved", "Conditional"];
const WAIT_LABEL: Record<string, string> = {
  OUTRANKED: "outranked for the territory's slots",
  NO_SLOTS: "no slots left in the territory",
  OUTSIDE_TERRITORY: "pin outside every territory",
  PIN_TAKEN: "their pin went to a higher-ranked applicant",
  SITE_BLOCKED: "space is on one of our stores' pins",
};
const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

function group(ids: string[], key: (id: string) => string): { label: string; ids: string[] }[] {
  const m = new Map<string, string[]>();
  for (const id of ids) {
    const k = key(id);
    m.set(k, [...(m.get(k) ?? []), id]);
  }
  return [...m.entries()].map(([label, ids]) => ({ label, ids })).sort((a, b) => b.ids.length - a.ids.length || a.label.localeCompare(b.label));
}

const pct = (n: number, of: number) => (of ? Math.round((n / of) * 100) : 0);

export function buildAcquisition(x: AcqInput): Acquisition {
  const r = x.result;
  const decided = r.appOrder;
  const carriedIds = x.carried.map((c) => c.appId);
  const withdrawn = r.withdrawn.map((w) => w.id);
  const partnerOf = new Map(x.partners.map((p) => [p.appId, p]));
  const blocked = (id: string) => r.decisions[id].issues.find((i) => i.severity === "block" && i.source !== "ai");
  const started = (p: AcqPartner) => p.tasks.some((t) => t.status === "In progress" || t.status === "Done");
  const opened = (p: AcqPartner) => p.tasks.some((t) => t.id === "open" && t.status === "Done");

  const applied = [...decided, ...carriedIds, ...withdrawn];
  const complete = [...decided.filter((id) => !blocked(id)), ...carriedIds];
  const offered = [...complete.filter((id) => !carriedIds.includes(id) && OFFERED.includes(r.decisions[id].status)), ...carriedIds];
  const contacted = offered.filter((id) => x.contacts[id] || x.links[id] || partnerOf.has(id));
  const confirmed = contacted.filter((id) => partnerOf.has(id));
  const onboarding = confirmed.filter((id) => started(partnerOf.get(id)!));
  const done = onboarding.filter((id) => opened(partnerOf.get(id)!));

  const lostComplete = [
    ...group(decided.filter((id) => blocked(id)), (id) => ISSUE_LABEL[blocked(id)!.code] ?? "Information missing"),
    ...(withdrawn.length ? [{ label: "Withdrew", ids: withdrawn }] : []),
  ];
  const lostOffered = group(
    complete.filter((id) => !offered.includes(id)),
    (id) => {
      const d = r.decisions[id];
      if (d.status === "Waitlisted") return `Waitlisted: ${WAIT_LABEL[d.waitReason ?? ""] ?? "waiting for a slot"}`;
      if (d.status === "Declined") return `Declined: ${lower(ISSUE_LABEL[d.reasons.find((q) => q.severity === "decline")?.code ?? ""] ?? "does not meet our rules")}`;
      const why = d.issues.find((i) => i.severity !== "info" && i.source !== "ai");
      return `On hold: ${lower(ISSUE_LABEL[why?.code ?? ""] ?? "waiting on the applicant")}`;
    },
  );
  const left = (from: string[], to: string[], label: string) => {
    const ids = from.filter((id) => !to.includes(id));
    return ids.length ? [{ label, ids }] : [];
  };
  const lists: [StageKey, string[], { label: string; ids: string[] }[]][] = [
    ["applied", applied, []],
    ["complete", complete, lostComplete],
    ["offered", offered, lostOffered],
    ["contacted", contacted, left(offered, contacted, "Not contacted yet")],
    ["confirmed", confirmed, left(contacted, confirmed, "Contacted, not confirmed yet")],
    ["onboarding", onboarding, left(confirmed, onboarding, "Confirmed, no task started")],
    ["opened", done, left(onboarding, done, "Onboarding under way")],
  ];
  const stages: Stage[] = lists.map(([key, ids, lost], i) => ({ ...STAGES.find((s) => s.key === key)!, ids, pct: i ? pct(ids.length, lists[i - 1][1].length) : null, lost }));

  // Who needs a push today, most urgent first.
  const nudges: Nudge[] = [];
  const owner = (id: string) => partnerOf.get(id)?.assignee || "Unassigned";
  const since = (iso: string) => Math.max(0, daysBetween(iso.slice(0, 10), x.today));
  for (const id of offered) {
    const p = partnerOf.get(id);
    if (p) {
      const late = p.tasks.filter((t) => t.status !== "Done" && t.due < x.today);
      if (late.length) {
        const oldest = late.reduce((a, b) => (a.due < b.due ? a : b));
        nudges.push({ appId: id, name: p.name, kind: "overdue", text: `${late.length} onboarding task${late.length === 1 ? "" : "s"} overdue (${p.code})`, days: since(oldest.due), owner: owner(id) });
      }
      continue;
    }
    const d = r.decisions[id];
    if (d.status === "Conditional" && d.slotHeldUntil && d.slotHeldUntil <= addDays(x.today, 7)) {
      const daysLeft = daysBetween(x.today, d.slotHeldUntil);
      nudges.push({
        appId: id,
        name: d.name,
        kind: "deadline",
        text: daysLeft < 0 ? `Slot hold ended ${-daysLeft} days ago, conditions still open` : `Slot held until ${d.slotHeldUntil}, conditions still open`,
        days: Math.max(0, 7 - daysLeft),
        owner: owner(id),
      });
    }
    if (!contacted.includes(id)) nudges.push({ appId: id, name: d.name, kind: "contact", text: `${d.status}, not contacted yet`, days: since(x.decidedOn), owner: owner(id) });
    else nudges.push({ appId: id, name: d.name, kind: "confirm", text: "Contacted, waiting to be confirmed", days: since(x.contacts[id]?.at ?? x.decidedOn), owner: owner(id) });
  }
  for (const id of decided) {
    const d = r.decisions[id];
    if (d.status === "Waitlisted" && d.nextInLine && d.territoryIds.length)
      nudges.push({ appId: id, name: d.name, kind: "warm", text: `Next in line for ${d.territoryIds.join(", ")}, keep them warm`, days: since(x.decidedOn), owner: "Unassigned" });
  }
  const URGENCY = { overdue: 0, deadline: 1, contact: 2, confirm: 3, warm: 4 } as const;
  nudges.sort((a, b) => URGENCY[a.kind] - URGENCY[b.kind] || b.days - a.days || a.appId.localeCompare(b.appId));

  // Progress by territory: slots offered, confirmed and opened, and what is still empty.
  const territories: TerritoryProgress[] = r.territories.map((t) => {
    const carriedHere = x.partners.filter((p) => carriedIds.includes(p.appId) && p.territoryId === t.id);
    const conf = [...t.placed.filter((id) => partnerOf.has(id)), ...carriedHere.map((p) => p.appId)];
    const slots = t.openSlots + carriedHere.length;
    const offeredN = t.placed.length + carriedHere.length;
    return {
      id: t.id,
      city: t.city,
      slots,
      offered: offeredN,
      confirmed: conf.length,
      opened: conf.filter((id) => opened(partnerOf.get(id)!)).length,
      empty: Math.max(0, slots - offeredN),
    };
  });
  const slotsTotal = territories.reduce((n, t) => n + t.slots, 0);
  const slotsFilled = territories.reduce((n, t) => n + Math.min(t.offered, t.slots), 0);

  return {
    stages,
    nudges,
    territories,
    kpis: {
      conversionPct: pct(confirmed.length, applied.length),
      slotsFilledPct: pct(slotsFilled, slotsTotal),
      slotsTotal,
      slotsFilled,
      partnersNeeded: slotsTotal - slotsFilled,
      decided: decided.length,
    },
  };
}
