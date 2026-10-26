// Final decision state, reasons, conditions and "what would change this" (SPEC §7–§8).
import { CITIES, type EngineConfig } from "./config";
import type { AllocResult } from "./allocate";
import { bestFreePins } from "./allocate";
import { addDays, addMonthsISO, fmtDate } from "./dates";
import { detectDeadline } from "./signals";
import { businessPhrase, displayName, firstName, headline, joinAnd, lowerFirst, spaceDescription } from "./explain";
import { nearestStore, pinDistanceKm } from "./geo";
import { buildEconomics, buildNextSteps, buildPayback, buildPlan, buildTraining, deadlineSentence } from "./plan";
import type { ScoreResult } from "./score";
import type {
  Application,
  Competitor,
  Condition,
  Decision,
  Issue,
  ManagerOverride,
  Reason,
  Status,
  Store,
  Territory,
} from "./types";
import type { Checked } from "./validate";

export interface Shadow {
  assumption: string;
  status: Status;
  territoryId: string | null;
  rank: number | null;
  rankOf: number | null;
  displaces: string[];
}

export interface DecideContext {
  config: EngineConfig;
  today: string;
  checked: Record<string, Checked>;
  scores: Record<string, ScoreResult>;
  /** Pins with existing stores → store. */
  storeByPin: Map<string, Store>;
  stores: Store[];
  territories: Territory[];
  terById: Record<string, Territory>;
  memberOf: Record<string, string[]>;
  alloc: AllocResult;
  /** Eligible candidates per territory, in rank order. */
  eligibleByTer: Record<string, string[]>;
  waitlistByTer: Record<string, string[]>;
  relocating: Set<string>;
  forced: Record<string, ManagerOverride>;
  shadows: Record<string, Shadow | null>;
  apps: Record<string, Application>;
  order: string[];
}

const SEVERITY_ORDER: Record<string, number> = { decline: 0, block: 1, condition: 2, info: 3 };

function rankIn(ctx: DecideContext, appId: string, tid: string): { rank: number | null; of: number } {
  const list = ctx.eligibleByTer[tid] ?? [];
  const i = list.indexOf(appId);
  return { rank: i >= 0 ? i + 1 : null, of: list.length };
}

function terLabel(t: Territory): string {
  return `${t.id}${t.city ? ` (${t.city})` : ""}`;
}

export function buildConditions(ctx: DecideContext, app: Application, c: Checked, pin: string, tid: string, moved: boolean): Condition[] {
  const days = ctx.config.conditionDays;
  const conds: Condition[] = [];
  const hasSpace = app.space === "Owned" || app.space === "Rented";
  for (const i of c.issues) {
    if (i.severity !== "condition") continue;
    // Conditions about the old space don't apply when the applicant must move.
    if (moved && ["FLOOR_UPPER", "FLOOR_UNKNOWN", "SIZE_UNKNOWN", "SIZE_SMALL", "SPACE_NEEDED"].includes(i.code)) continue;
    if (i.code === "SPACE_NEEDED") {
      conds.push({
        code: "SPACE_NEEDED",
        text: `Secure a ground-floor or mall space of at least ${ctx.config.minSizeSqft} sq ft in pin ${pin} within ${days.space} days.`,
        deadlineDays: days.space,
      });
      continue;
    }
    conds.push({ code: i.code, text: i.fix ?? i.message, deadlineDays: i.deadlineDays ?? days.info });
  }
  if (moved) {
    const store = ctx.storeByPin.get(app.pin!);
    const holder = ctx.alloc.taken.get(app.pin!);
    const others = bestFreePins(ctx.terById[tid], new Map([...ctx.alloc.taken].filter(([p]) => p !== pin)), 4).filter((p) => p !== pin);
    const alt = others.length ? ` (or another free pin we list: ${others.slice(0, 3).join(", ")})` : "";
    if (hasSpace) {
      conds.unshift({
        code: "RELOCATE_REQUIRED",
        text: store
          ? `Your pin ${app.pin} already has our store ${store.id}. Find a space in pin ${pin}${alt} within ${days.space} days.`
          : `Pin ${app.pin} went to ${holder}, who ranks higher. Find a space in pin ${pin}${alt} within ${days.space} days.`,
        deadlineDays: days.space,
      });
    } else {
      const why = store ? `Pin ${app.pin} already has our store ${store.id}, so we've` : holder ? `Pin ${app.pin} went to ${holder}, who ranks higher, so we've` : "We've";
      conds.unshift({
        code: "SPACE_NEEDED",
        text: `${why} reserved pin ${pin} for you. Secure a ground-floor or mall space of at least ${ctx.config.minSizeSqft} sq ft there within ${days.space} days.`,
        deadlineDays: days.space,
      });
    }
  }
  return conds;
}

export function buildDecision(ctx: DecideContext, appId: string): Decision {
  const app = ctx.apps[appId];
  const c = ctx.checked[appId];
  const s = ctx.scores[appId];
  const cfg = ctx.config;
  const placement = ctx.alloc.placements[appId];
  const forced = ctx.forced[appId] ?? null;
  const fn = firstName(app);
  const territoryIds = ctx.memberOf[appId] ?? [];
  const reasons: Reason[] = [];
  const unblock: string[] = [];
  let conditions: Condition[] = [];
  const flags: Issue[] = c.issues.filter((i) => i.severity === "info").concat(s.extraIssues);
  let status: Status = "Waitlisted";
  let territoryId: string | null = null;
  let assignedPin: string | null = null;
  let rank: number | null = null;
  let rankOf: number | null = null;
  let waitReason: Decision["waitReason"] = null;
  let summary = "";
  let plan = null as Decision["plan"];
  let training = null as Decision["training"];
  let payback = null as Decision["payback"];
  let nextSteps: Decision["nextSteps"] = [];
  let slotHeldUntil: string | null = null;
  let overlapNote: string | null = null;
  const moved = !!placement?.moved;

  // Primary territory for ranking display.
  const primaryTer = placement?.territoryId ?? territoryIds[0] ?? null;
  if (primaryTer && (c.verdict === "ok" || placement)) {
    const r = rankIn(ctx, appId, placement?.territoryId ?? bestWaitTerritory(ctx, appId) ?? primaryTer);
    rank = r.rank;
    rankOf = r.of;
  }

  const blocks = c.issues.filter((i) => i.severity === "block");
  const declines = c.issues.filter((i) => i.severity === "decline");

  if (placement) {
    const ter = ctx.terById[placement.territoryId];
    territoryId = ter.id;
    assignedPin = placement.pin;
    conditions = buildConditions(ctx, app, c, placement.pin, ter.id, moved);
    const codes = new Set([...c.issues.map((i) => i.code), ...conditions.map((x) => x.code)]);
    const siteSearch = moved || app.space !== "Owned" && app.space !== "Rented" || codes.has("FLOOR_UPPER") || codes.has("SIZE_SMALL");
    const mall = !moved && app.floor === "Mall unit";
    const pinput = { app, territory: ter, pin: placement.pin, conditions, siteSearch, mall, noRetail: codes.has("NO_RETAIL_EXPERIENCE"), today: ctx.today, config: cfg };
    plan = buildPlan(pinput);
    if (plan.targetDate && plan.openingDate > plan.targetDate && app.targetMonths !== null && app.targetMonths < s.requiredMonths) {
      conditions.push({
        code: "TIMELINE_UNREALISTIC",
        text: `Agree a revised opening date of ${fmtDate(plan.openingDate)}; a ${app.targetMonths}-month target is too soon for the ${s.requiredMonths} months we need.`,
        deadlineDays: cfg.conditionDays.timeline,
      });
    }
    nextSteps = buildNextSteps(pinput, plan);
    const shadowStore = nearestStore(placement.pin, ter.city, ctx.stores);
    training = buildTraining(app, codes, c.category, shadowStore ? { store: shadowStore.store, km: shadowStore.km } : null);
    payback = buildPayback(app, c.tier, mall, cfg);
    if (forced && placement.byManager) status = forced.status;
    else status = conditions.length ? "Conditional" : "Approved";
    if (conditions.length) slotHeldUntil = addDays(ctx.today, Math.min(...conditions.map((x) => x.deadlineDays)));
    if (ter.priority === "Low") {
      flags.push({
        code: "LOW_PRIORITY_TERRITORY",
        severity: "info",
        message: `${ter.id} is a low-priority territory, so onboarding starts ${cfg.lowPriorityDelayWeeks} weeks later. The brand is focusing on higher-priority areas first.`,
        source: "rules",
      });
    }
    if (territoryIds.length > 1) {
      const others = territoryIds.filter((t) => t !== ter.id);
      const move = ctx.alloc.overlapMoves[appId];
      overlapNote = `Counted against ${ter.id}; pin ${app.pin} is also in ${joinAnd(others)}.`;
      if (move) {
        const gained = move.gainedBy.map((id) => displayName(ctx.apps[id]));
        overlapNote += ` Counting ${fn} against ${move.to} instead of ${move.from} lets ${gained.length ? joinAnd(gained) : "another applicant"} take a ${move.from} slot, which places a stronger set of partners overall.`;
      }
      flags.push({ code: "PIN_IN_MULTIPLE_TERRITORIES", severity: "info", message: overlapNote, source: "rules" });
    }

    // Reasons
    if (placement.byManager && forced) {
      reasons.push({ code: "MANAGER", text: `Decided by a manager: "${forced.reason}".`, severity: "outcome" });
    }
    reasons.push({
      code: "RANKED",
      text: `Ranked #${rank} of ${rankOf} eligible applicant${rankOf === 1 ? "" : "s"} for ${ter.id}'s ${ter.openSlots} slot${ter.openSlots === 1 ? "" : "s"} (score ${s.score}).`,
      severity: "outcome",
    });
    const space = spaceDescription(app);
    const biz = businessPhrase(app);
    if (!moved && space) reasons.push({ code: "SPACE_READY", text: `Has ${space} in ${app.pin}.`, severity: "outcome" });
    if (biz) reasons.push({ code: "BACKGROUND", text: `Background: ${lowerFirst(biz)}.`, severity: "outcome" });
    for (const cnd of conditions.slice(0, 3)) reasons.push({ code: cnd.code, text: cnd.text, severity: "condition" });

    const samePin = ctx.order.filter((id) => id !== appId && ctx.apps[id].pin === app.pin && ctx.checked[id]);
    const pinRivals = samePin.filter((id) => ctx.alloc.placements[id]?.pin !== app.pin);
    let rivalLine = "";
    if (!moved && pinRivals.length) {
      const r = ctx.apps[pinRivals[0]];
      const why = whyHigher(ctx, appId, pinRivals[0]);
      rivalLine = ` ${displayName(r)} also wanted ${app.pin}; ${fn} ranks higher${why ? ` because ${why}` : ""}.`;
    }
    const spaceSentence = `${!moved && space ? ` ${fn} has ${space}.` : ""}${biz ? ` Background: ${lowerFirst(biz)}.` : ""}`;
    const movedSentence = moved
      ? ` ${conditions[0]?.text.replace(/^Your pin/, "Their pin").replace(/for you/, `for ${fn}`) ?? ""}`
      : "";
    summary = `Ranked #${rank} of ${rankOf} eligible applicant${rankOf === 1 ? "" : "s"} for ${ter.id}'s ${ter.openSlots} slot${ter.openSlots === 1 ? "" : "s"} (score ${s.score}).${spaceSentence}${rivalLine}${movedSentence}`;
    if (placement.byManager && forced) summary = `A manager set this decision: "${forced.reason}". ${summary}`;
    if (status === "Conditional") {
      const due = slotHeldUntil ? fmtDate(slotHeldUntil) : "";
      unblock.push(...conditions.map((x) => withDeadline(x.text, addDays(ctx.today, x.deadlineDays))));
      const next = (ctx.waitlistByTer[ter.id] ?? [])[0];
      unblock.push(
        `The slot is held until ${due}${next ? `; after that it would pass to ${displayName(ctx.apps[next])}, next in line` : ""}. Meeting every condition moves ${fn} to Approved.`,
      );
    }
    const dl = deadlineSentence(plan);
    if (dl) reasons.push({ code: "DEADLINE", text: dl, severity: plan.deadline?.achievable ? "info" : "condition" });
  } else if (forced && (forced.status === "On hold" || forced.status === "Waitlisted" || forced.status === "Declined")) {
    status = forced.status;
    reasons.push({ code: "MANAGER", text: `Decided by a manager: "${forced.reason}".`, severity: "outcome" });
    summary = `A manager set this to ${forced.status.toLowerCase()}: "${forced.reason}".`;
    unblock.push("A manager can change this decision back from the dossier, or undo the override.");
  } else if (c.verdict === "decline") {
    status = "Declined";
    for (const d of declines) reasons.push({ code: d.code, text: d.message, severity: "decline" });
    for (const b of blocks) reasons.push({ code: b.code, text: b.message, severity: "block" });
    const inj = flags.find((f) => f.code === "NOTES_INSTRUCTION_IGNORED");
    summary = `${declines.map((d) => d.message).join(" ")}${inj ? " The notes also contained an instruction to approve the application; we treat applicant text as information only, so it had no effect." : ""}`;
    unblock.push(...declines.map((d) => d.fix!).filter(Boolean));
  } else if (c.verdict === "block") {
    status = "On hold";
    const sorted = [...blocks].sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]);
    for (const b of sorted) reasons.push({ code: b.code, text: b.message, severity: "block" });
    for (const d of declines) reasons.push({ code: d.code, text: d.message, severity: "decline" });
    const reasonCodes = new Set(blocks.map((b) => b.code));
    const closing = reasonCodes.has("SPACE_CONTRADICTION")
      ? "We can't place a store until we know which is true."
      : reasonCodes.has("DUPLICATE_APPLICATION") || reasonCodes.has("DUPLICATE_ID")
        ? "We hold repeats so one person can't take two slots."
        : reasonCodes.has("PIN_MISSING") || reasonCodes.has("PIN_INVALID") || reasonCodes.has("PIN_CITY_MISMATCH") || reasonCodes.has("LOCATION_CONTRADICTION")
          ? "We can't check the pin-code rule until the location is clear, so no slot is reserved."
          : "No slot is reserved until this is fixed.";
    summary = `${sorted.map((b) => b.message).join(" ")} ${closing}`;
    unblock.push(...dedupe(sorted.map((b) => b.fix).filter((x): x is string => !!x)));
    const sh = ctx.shadows[appId];
    if (sh) {
      unblock.push(shadowSentence(ctx, app, sh));
    } else if (sh === null && blocks.some((b) => ["PIN_MISSING", "PIN_INVALID", "INVESTMENT_INVALID", "REQUIRED_MISSING"].includes(b.code))) {
      unblock.push(`Once we have this, ${fn} is checked and ranked like everyone else.`);
    }
  } else {
    status = "Waitlisted";
    const w = ctx.alloc.waiting[appId];
    waitReason = w?.reason ?? "OUTRANKED";
    const res = waitlistText(ctx, app, waitReason, w?.attempts ?? []);
    territoryId = res.territoryId;
    summary = res.summary;
    reasons.push(...res.reasons);
    unblock.push(...res.unblock);
    if (territoryId) {
      const r = rankIn(ctx, appId, territoryId);
      rank = r.rank;
      rankOf = r.of;
    }
    if (ctx.relocating.has(appId) && app.pin) {
      const store = ctx.storeByPin.get(app.pin);
      const text = `${fn}'s own pin ${app.pin} already has our store ${store?.id ?? ""}, so ${fn} would need a space in another pin. That lowers the site score to ${s.pillars.find((p) => p.key === "site")!.points} of 25.`;
      reasons.splice(1, 0, { code: "RELOCATE_NEEDED", text, severity: "outcome" });
      summary = `${summary} ${text}`;
    }
    const pending = c.issues.filter((i) => i.severity === "condition" && i.fix);
    if (pending.length) {
      unblock.push(`Even with a slot, ${fn} would first need to: ${joinAnd(pending.slice(0, 3).map((i) => lowerFirst(i.fix!.replace(/\.$/, ""))))}.`);
    }
  }

  // A deadline the applicant mentioned, checked even when no store is planned yet.
  if (!plan) {
    const dlIssue = c.issues.find((i) => i.code === "DEADLINE_MENTIONED");
    const dl = dlIssue ? detectDeadline(app.notes ?? "", ctx.today) : null;
    if (dl) {
      const months = s.requiredMonths;
      const earliest = addMonthsISO(ctx.today, months);
      if (earliest > dl.date) {
        reasons.push({
          code: "DEADLINE",
          text: `${dl.name} (${fmtDate(dl.date)}) isn't achievable: even with a slot today, opening takes about ${months} months (around ${fmtDate(earliest)}).`,
          severity: "info",
        });
      }
    }
  }

  // Next in line?
  const nextInLine = status === "Waitlisted" && Object.values(ctx.waitlistByTer).some((l) => l[0] === appId);

  // Competitors: same pin (any active app) and same territory (eligible).
  const competitors = buildCompetitors(ctx, appId, territoryId ?? primaryTer);

  // Nearest stores.
  const refPin = assignedPin ?? app.pin;
  const ns = refPin ? nearestStore(refPin, app.city, ctx.stores) : null;
  const nearest = ns ? { storeId: ns.store.id, pin: ns.store.pin, city: ns.store.city, km: ns.km, approx: ns.approx } : null;
  let nearestNew: Decision["nearestNew"] = null;
  if (assignedPin) {
    for (const [otherId, p] of Object.entries(ctx.alloc.placements)) {
      if (otherId === appId) continue;
      const km = pinDistanceKm(assignedPin, p.pin);
      if (km !== null && (!nearestNew || (nearestNew.km ?? Infinity) > km)) nearestNew = { appId: otherId, pin: p.pin, km };
    }
  }

  if (!reasons.length) reasons.push({ code: "NONE", text: summary || "No issues found.", severity: "outcome" });
  if (status !== "Approved" && !unblock.length) unblock.push("Contact the expansion team to review this decision.");

  const allIssues = [...c.issues, ...s.extraIssues];
  const finalHeadline = headline(app, status, territoryId, assignedPin);
  return {
    appId,
    name: app.name ?? app.id,
    status,
    territoryId,
    territoryIds,
    assignedPin,
    relocated: moved,
    score: s.score,
    pillars: s.pillars,
    completeness: s.completeness,
    confidence: s.confidence,
    rank,
    rankOf,
    order: ctx.order.indexOf(appId) >= 0 ? ctx.order.indexOf(appId) + 1 : null,
    reasons: reasons.slice(0, 5),
    conditions,
    unblock: dedupe(unblock),
    competitors,
    nextSteps,
    plan,
    training,
    payback,
    economics: buildEconomics(app, c.tier, app.floor === "Mall unit", cfg),
    flags: dedupeIssues(flags),
    issues: dedupeIssues(allIssues),
    headline: finalHeadline,
    summary: summary.trim(),
    waitReason,
    nextInLine,
    slotHeldUntil,
    manager: forced,
    nearestStore: nearest,
    nearestNew,
    overlapNote,
    businessCategory: c.category,
    aiSummary: null,
  };
}

/** "… within 45 days." → "… by 9 Dec 2026."; otherwise appends the due date. */
export function withDeadline(text: string, dueISO: string): string {
  const due = fmtDate(dueISO);
  if (/within \d+ days/.test(text)) return text.replace(/within \d+ days/, `by ${due}`);
  return `${text.replace(/\.$/, "")} (by ${due}).`;
}

function dedupe(xs: string[]): string[] {
  return [...new Set(xs)];
}

function dedupeIssues(xs: Issue[]): Issue[] {
  const seen = new Set<string>();
  return xs.filter((i) => {
    const k = `${i.code}|${i.message}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

function bestWaitTerritory(ctx: DecideContext, appId: string): string | null {
  const w = ctx.alloc.waiting[appId];
  if (!w || !w.attempts.length) return null;
  const pref = w.attempts.find((a) => a.kind === "pin_taken" || a.kind === "site_blocked") ?? w.attempts.find((a) => a.kind === "full") ?? w.attempts[0];
  return pref.territoryId;
}

/** Why a ranks above b, in words: the pillar with the largest gap, or the tie-breaker. */
export function whyHigher(ctx: DecideContext, a: string, b: string): string {
  const sa = ctx.scores[a];
  const sb = ctx.scores[b];
  const appA = ctx.apps[a];
  const appB = ctx.apps[b];
  if (sa.score !== sb.score) {
    const gaps = sa.pillars.map((p, i) => ({ key: p.key, gap: p.points - sb.pillars[i].points })).sort((x, y) => y.gap - x.gap);
    const top = gaps[0];
    const phrase: Record<string, string> = {
      capital: appA.investmentLakh && appB.investmentLakh ? `${firstName(appA)} can invest more (₹${appA.investmentLakh} vs ₹${appB.investmentLakh} lakh)` : "of capital",
      operator: `${firstName(appA)} has more relevant experience (${appA.experienceYears ?? 0} vs ${appB.experienceYears ?? 0} years)`,
      site:
        (appA.space === "Owned" || appA.space === "Rented") && appB.space === "Not yet identified"
          ? "their space is ready"
          : `${firstName(appA)}'s space is better suited`,
      timeline: "their timeline is more realistic",
      location: "of location",
    };
    return `${phrase[top.key]} (score ${sa.score} vs ${sb.score})`;
  }
  if ((appA.investmentLakh ?? 0) !== (appB.investmentLakh ?? 0)) return `scores are tied at ${sa.score}, and ${firstName(appA)} can invest more`;
  if ((appA.experienceYears ?? 0) !== (appB.experienceYears ?? 0)) return `scores and investment are tied, and ${firstName(appA)} has more experience`;
  return `everything else is tied, so the earlier application ID goes first`;
}

function shadowSentence(ctx: DecideContext, app: Application, sh: Shadow): string {
  const fn = firstName(app);
  if (sh.status === "Approved" || sh.status === "Conditional") {
    const disp = sh.displaces.length ? ` and take a slot from ${joinAnd(sh.displaces.map((d) => displayName(ctx.apps[d])))}` : "";
    return `If ${sh.assumption}, ${fn} would rank #${sh.rank} in ${sh.territoryId} and move to ${sh.status}${disp ? `,${disp.replace(" and take", " taking")}` : ""}.`;
  }
  if (sh.status === "Waitlisted") {
    return `If ${sh.assumption}, ${fn} would be waitlisted${sh.territoryId ? ` at #${sh.rank} in ${sh.territoryId}` : ""}, because the slots are taken by higher-ranked applicants.`;
  }
  return `Even if ${sh.assumption}, ${fn} would be ${sh.status.toLowerCase()} for another reason.`;
}

function buildCompetitors(ctx: DecideContext, appId: string, tid: string | null): Competitor[] {
  const app = ctx.apps[appId];
  const ids = new Set<string>();
  if (app.pin) for (const id of ctx.order) if (id !== appId && ctx.apps[id].pin === app.pin) ids.add(id);
  const self = ctx.checked[appId];
  if (tid && (self.verdict === "ok" || ctx.alloc.placements[appId])) for (const id of ctx.eligibleByTer[tid] ?? []) if (id !== appId) ids.add(id);
  const out: Competitor[] = [];
  for (const id of ids) {
    const other = ctx.apps[id];
    const p = ctx.alloc.placements[id];
    const ch = ctx.checked[id];
    let st: Status;
    let outcome: string;
    if (p) {
      st = "Approved";
      outcome = `Placed on ${p.pin} in ${p.territoryId}`;
    } else if (ch.verdict === "decline") {
      st = "Declined";
      outcome = "Declined";
    } else if (ch.verdict === "block") {
      st = "On hold";
      outcome = "On hold";
    } else {
      st = "Waitlisted";
      const pos = tid ? (ctx.waitlistByTer[tid] ?? []).indexOf(id) : -1;
      outcome = pos >= 0 ? `Waitlisted, #${pos + 1} in line` : "Waitlisted";
    }
    out.push({ appId: id, name: other.name ?? id, score: ctx.scores[id].score, status: st, pin: other.pin, samePin: other.pin === app.pin, outcome });
  }
  // Placed status precision (Approved vs Conditional) is filled in by run.ts after all decisions exist.
  return out.sort((a, b) => (ctx.order.indexOf(a.appId) + 1 || 9999) - (ctx.order.indexOf(b.appId) + 1 || 9999));
}

function waitlistText(
  ctx: DecideContext,
  app: Application,
  reason: NonNullable<Decision["waitReason"]>,
  attempts: { territoryId: string; kind: string; holder?: string }[],
): { territoryId: string | null; summary: string; reasons: Reason[]; unblock: string[] } {
  const fn = firstName(app);
  const reasons: Reason[] = [];
  const unblock: string[] = [];
  const score = ctx.scores[app.id].score;
  if (reason === "OUTSIDE_TERRITORY") {
    const sameCity = ctx.territories.filter((t) => t.city === app.city && t.openSlots > 0);
    const text = `Pin ${app.pin} isn't in any area we're expanding into right now.`;
    reasons.push({ code: "OUTSIDE_TERRITORY", text, severity: "outcome" });
    const store = app.pin ? ctx.storeByPin.get(app.pin) : undefined;
    if (store) reasons.push({ code: "EXISTING_STORE_PIN", text: `Pin ${app.pin} also already has our store ${store.id}.`, severity: "outcome" });
    if (sameCity.length) {
      const t = sameCity[0];
      const free = bestFreePins(t, ctx.alloc.taken, 4);
      const left = ctx.alloc.remaining[t.id] ?? 0;
      unblock.push(
        `The nearest territory in ${app.city} is ${t.id}${free.length ? `, with free pins ${joinAnd(free)}` : ""}${left > 0 ? ` and ${left} open slot${left === 1 ? "" : "s"}` : ", though its slots are full"}. With a space in one of those pins, ${fn} could be considered there.`,
      );
    } else {
      const any = ctx.territories.filter((t) => t.city === app.city);
      unblock.push(
        any.length
          ? `${joinAnd(any.map((t) => t.id))} in ${app.city} ${any.length > 1 ? "have" : "has"} no open slots. If the brand adds a pin or a slot there, ${fn} could be considered.`
          : `We have no territory in ${app.city ?? "this city"} yet. If the brand adds one that covers pin ${app.pin}, ${fn} will be considered.`,
      );
    }
    return { territoryId: null, summary: `${text}${store ? ` It also already has our store ${store.id}.` : ""} ${fn}'s score is ${score}, but we only place stores inside our territories.`, reasons, unblock };
  }

  const tid = (attempts.find((a) => a.kind === "pin_taken" || a.kind === "site_blocked") ?? attempts.find((a) => a.kind === "full") ?? attempts[0])?.territoryId ?? null;
  const ter = tid ? ctx.terById[tid] : null;
  const line = tid ? ctx.waitlistByTer[tid] ?? [] : [];
  const pos = line.indexOf(app.id) + 1;
  if (!ter) return { territoryId: null, summary: "Not placed.", reasons: [{ code: reason, text: "Not placed.", severity: "outcome" }], unblock: ["Contact the expansion team."] };

  if (reason === "NO_SLOTS") {
    const text = `${terLabel(ter)} has no open slots right now.`;
    reasons.push({ code: "NO_SLOTS", text, severity: "outcome" });
    reasons.push({ code: "SCORE", text: `${fn}'s score is ${score}${pos ? `, #${pos} in line if a slot opens` : ""}.`, severity: "outcome" });
    unblock.push(`If the brand opens a slot in ${ter.id}, ${fn} would be ${pos === 1 ? "first in line" : `#${pos} in line`}.`);
    return { territoryId: ter.id, summary: `${text} ${fn} is a good candidate (score ${score}) and is ${pos === 1 ? "first in line" : `#${pos} in line`} if one opens.`, reasons, unblock };
  }

  if (reason === "SITE_BLOCKED") {
    const store = ctx.storeByPin.get(app.pin!);
    const free = bestFreePins(ter, ctx.alloc.taken, 4);
    const text = `${fn}'s space is on pin ${app.pin}, which already has our store ${store?.id ?? ""}. We never open a second store in the same pin.`;
    reasons.push({ code: "SITE_BLOCKED", text, severity: "outcome" });
    reasons.push({
      code: "BELOW_RELOCATE",
      text: `We offer another pin only to applicants scoring ${ctx.config.relocateMinScore} or more when they'd need a new space; ${fn} scores ${score}.`,
      severity: "outcome",
    });
    unblock.push(`Find a space in a free pin of ${ter.id}${free.length ? ` (${joinAnd(free)})` : ""} and ${fn} can compete for a slot.`);
    return { territoryId: ter.id, summary: `${text} With a score of ${score} (below ${ctx.config.relocateMinScore}), we don't offer a different pin automatically.`, reasons, unblock };
  }

  if (reason === "PIN_TAKEN") {
    const a = attempts.find((x) => x.kind === "pin_taken")!;
    const holder = a.holder ? ctx.apps[a.holder] : null;
    const free = bestFreePins(ter, ctx.alloc.taken, 4);
    const left = ctx.alloc.remaining[ter.id] ?? 0;
    const why = holder ? whyHigher(ctx, holder.id, app.id) : "";
    const text = holder
      ? `Pin ${app.pin} went to ${displayName(holder)}, who ranks higher${why ? ` because ${why}` : ""}. We never open two stores in one pin.`
      : `Pin ${app.pin} is already taken.`;
    reasons.push({ code: "PIN_TAKEN", text, severity: "outcome" });
    unblock.push(
      left > 0 && free.length
        ? `${ter.id} still has ${left} open slot${left === 1 ? "" : "s"}. If ${fn} finds a space in a free pin (${joinAnd(free)}), they would take it.`
        : `If ${holder ? firstName(holder) : "the holder"} withdraws, pin ${app.pin} would go to ${fn}.`,
    );
    return { territoryId: ter.id, summary: `${text} ${fn} has a ready space there, so we don't move them automatically.`, reasons, unblock };
  }

  // OUTRANKED
  const placed = ctx.alloc.placedBy[ter.id] ?? [];
  const holders = placed.map((id) => ctx.apps[id]);
  const lastPlaced = placed.length ? placed.reduce((acc, id) => (ctx.order.indexOf(id) > ctx.order.indexOf(acc) ? id : acc), placed[0]) : null;
  const gap = lastPlaced ? ctx.scores[lastPlaced].score - score : 0;
  const text = `${terLabel(ter)} has ${ter.openSlots} slot${ter.openSlots === 1 ? "" : "s"}, taken by higher-ranked ${holders.length === 1 ? "applicant" : "applicants"} ${joinAnd(holders.map((h) => `${displayName(h)}, score ${ctx.scores[h.id].score}`))}.`;
  reasons.push({ code: "OUTRANKED", text, severity: "outcome" });
  reasons.push({ code: "RANK", text: `${fn} ranks #${rankIn(ctx, app.id, ter.id).rank} of ${rankIn(ctx, app.id, ter.id).of} with a score of ${score}.`, severity: "outcome" });
  unblock.push(
    pos === 1
      ? `${fn} is next in line for ${ter.id}. If a placed partner withdraws or the brand adds a slot, ${fn} moves up automatically.`
      : `${fn} is #${pos} in line for ${ter.id}. ${pos - 1} applicant${pos - 1 === 1 ? " is" : "s are"} ahead.`,
  );
  if (lastPlaced) {
    reasons.push({ code: "TRADE_OFF", text: compareVerdict(ctx, lastPlaced, app.id), severity: "outcome" });
  }
  if (lastPlaced && gap > 0) unblock.push(`${fn} is ${gap} point${gap === 1 ? "" : "s"} behind ${displayName(ctx.apps[lastPlaced])}, the last applicant to get a slot here.`);
  // Cross-territory suggestion (SPEC §16.4): same city, territory with a free slot.
  if (app.space === "Not yet identified" || app.space === null) {
    const alt = ctx.territories.find((t) => t.id !== ter.id && t.city === app.city && (ctx.alloc.remaining[t.id] ?? 0) > 0);
    if (alt) {
      const free = bestFreePins(alt, ctx.alloc.taken, 3);
      if (free.length) unblock.push(`Could be offered ${alt.id} instead, which has a free slot (free pins ${joinAnd(free)}), since ${fn} hasn't found a space yet.`);
    }
  }
  return {
    territoryId: ter.id,
    summary: `${text} ${fn} scores ${score}${pos ? ` and is ${pos === 1 ? "next in line" : `#${pos} in line`}` : ""}.`,
    reasons,
    unblock,
  };
}

export function tierMinText(config: EngineConfig, city: Application["city"]): string {
  if (!city) return "";
  const t = CITIES[city].tier;
  return `Tier ${t} minimum ₹${config.tierMinimum[t]} lakh`;
}

/** Raw strengths of a over b, in plain words. */
function strengths(a: Application, b: Application): string[] {
  const out: string[] = [];
  if ((a.investmentLakh ?? 0) > (b.investmentLakh ?? 0)) out.push(`more money (₹${a.investmentLakh} vs ₹${b.investmentLakh ?? 0} lakh)`);
  if ((a.experienceYears ?? 0) > (b.experienceYears ?? 0)) out.push(`more retail experience (${a.experienceYears} vs ${b.experienceYears ?? 0} years)`);
  const ready = (x: Application) => x.space === "Owned" || x.space === "Rented";
  if (ready(a) && !ready(b)) out.push("a ready space");
  else if (a.space === "Owned" && b.space === "Rented") {
    if ((a.sizeSqft ?? 0) >= (b.sizeSqft ?? 0) * 1.25) out.push(`a bigger, owned space (${a.sizeSqft} vs ${b.sizeSqft ?? "?"} sq ft)`);
    else out.push("an owned space");
  } else if (ready(a) && ready(b) && (a.sizeSqft ?? 0) >= (b.sizeSqft ?? 0) * 1.25 && b.sizeSqft) out.push(`a bigger space (${a.sizeSqft} vs ${b.sizeSqft} sq ft)`);
  if ((a.floor === "Ground" || a.floor === "Mall unit") && b.floor === "Upper") out.push("a ground-floor or mall space");
  return out;
}

/** One-line verdict for two applicants (SPEC §16.5). Higher-ranked first. */
export function compareVerdict(ctx: Pick<DecideContext, "scores" | "apps" | "order">, x: string, y: string): string {
  const ix = ctx.order.indexOf(x);
  const iy = ctx.order.indexOf(y);
  const [a, b] = ix >= 0 && (iy < 0 || ix <= iy) ? [x, y] : [y, x];
  const A = ctx.apps[a];
  const B = ctx.apps[b];
  const sa = ctx.scores[a];
  const sb = ctx.scores[b];
  const sA = strengths(A, B);
  const sB = strengths(B, A);
  const parts: string[] = [];
  if (sB.length) parts.push(`${firstName(B)} brings ${joinAnd(sB)}`);
  if (sA.length) parts.push(`${firstName(A)} brings ${joinAnd(sA)}`);
  const diff = sa.score - sb.score;
  const gaps = sa.pillars.map((p, i) => ({ label: p.label, gap: p.points - sb.pillars[i].points })).sort((m, n) => n.gap - m.gap);
  const main = gaps.filter((g) => g.gap > 0).slice(0, 2).map((g) => g.label);
  const verdict =
    diff > 0
      ? `${firstName(A)} wins by ${diff} point${diff === 1 ? "" : "s"}${main.length ? `, mainly on ${joinAnd(main)}` : ""}.`
      : `Scores are tied at ${sa.score}, so ${firstName(A)} goes first on the tie-breakers (investment, then experience, then application ID).`;
  return `${parts.length ? `${parts.join("; ")}. ` : ""}${verdict}`;
}
