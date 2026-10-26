// Turns parsed intents into answers and changes. Statuses only ever come from runEngine.
import type { EngineConfig } from "../engine/config";
import { CITIES } from "../engine/config";
import { compareVerdict } from "../engine/decide";
import { fmtDate } from "../engine/dates";
import { displayName, firstName, joinAnd } from "../engine/explain";
import { recruitmentGaps } from "../engine/gaps";
import { todaysActions } from "../engine/actions";
import type { Intent } from "../engine/intent";
import type { Application, EngineResult, Status } from "../engine/types";
import type { StatusChange, Update } from "../engine/updates";

export interface Card {
  id: number;
  message: string;
  tone: "answer" | "update" | "preview" | "error" | "clarify";
  title: string;
  paragraphs: string[];
  bullets?: { text: string; appId?: string }[];
  bulletsTitle?: string;
  changes?: StatusChange[];
  notes?: string[];
  table?: { headers: string[]; rows: string[][] };
  openIds?: string[];
  undo?: boolean;
  applyUpdates?: Update[];
  suggestions?: string[];
  source: "rules" | "ai";
  /** Optional AI-written two-sentence summary, added after the card is shown. */
  prose?: string;
}

export interface Deps {
  result: EngineResult;
  config: EngineConfig;
  apply: (updates: Update[], message: string, kind?: string) => { diff: StatusChange[]; result: EngineResult } | null;
  preview: (updates: Update[]) => { diff: StatusChange[]; result: EngineResult } | null;
  undo: () => { entry: { message: string }; diff: StatusChange[] } | null;
}

let seq = 1;
const card = (message: string, c: Omit<Card, "id" | "message" | "source"> & { source?: Card["source"] }): Card => ({ id: seq++, message, source: "rules", ...c });

const STATUS_PHRASE: Record<Status, string> = {
  Approved: "approved",
  Conditional: "approved with conditions",
  "On hold": "on hold",
  Waitlisted: "waitlisted",
  Declined: "declined",
};

function explainCard(message: string, i: Extract<Intent, { kind: "explain" }>, r: EngineResult): Card {
  const d = r.decisions[i.appId];
  if (!d) {
    const w = r.withdrawn.find((x) => x.id === i.appId);
    return card(message, { tone: "answer", title: `${i.appId} has withdrawn`, paragraphs: [`${w?.name ?? i.appId} withdrew. Say “Undo” to bring the application back.`] });
  }
  const paragraphs: string[] = [];
  if (i.askedStatus && i.askedStatus !== d.status) {
    paragraphs.push(`${displayName({ id: d.appId, name: d.name })} isn't ${STATUS_PHRASE[i.askedStatus]}; the decision is ${d.status}.`);
  }
  paragraphs.push(d.summary);
  if (i.mentionsMoney) {
    const cap = d.pillars.find((p) => p.key === "capital")!;
    const weakest = [...d.pillars].filter((p) => p.key !== "capital").sort((a, b) => a.points / a.max - b.points / b.max)[0];
    const inv = r.applications[d.appId].investmentLakh;
    paragraphs.push(
      `Money is one of five parts of the readiness score (25 of 100 points). ${firstName({ id: d.appId, name: d.name })}'s ₹${inv ?? "?"} lakh scores ${cap.points} of ${cap.max}, but ${weakest.label.toLowerCase()} scores only ${weakest.points} of ${weakest.max}: ${weakest.rules[0]?.replace(/: [−+]?\d+(\.\d+)?$/, "")}.`,
    );
  }
  const placed = d.status === "Approved" || d.status === "Conditional";
  let bullets: Card["bullets"];
  let bulletsTitle: string | undefined;
  if (i.focus === "next" && placed) {
    bulletsTitle = "What happens next";
    bullets = [...d.conditions.map((c) => ({ text: c.text })), ...d.nextSteps.filter((s) => !s.fromCondition).map((s) => ({ text: `${s.owner}: ${s.text} by ${fmtDate(s.due, true)}` }))];
  } else if (d.status !== "Approved") {
    bulletsTitle = "What would change this";
    bullets = d.unblock.slice(0, 4).map((u) => ({ text: u }));
  } else if (d.nextSteps.length) {
    bulletsTitle = "What happens next";
    bullets = d.nextSteps.slice(0, 4).map((s) => ({ text: `${s.owner}: ${s.text} by ${fmtDate(s.due, true)}` }));
  }
  return card(message, { tone: "answer", title: d.headline, paragraphs, bullets, bulletsTitle, openIds: [d.appId] });
}

function terCard(message: string, tid: string, r: EngineResult): Card {
  const t = r.territories.find((x) => x.id === tid)!;
  const ter = r.territoryById[tid];
  const paragraphs: string[] = [];
  paragraphs.push(
    `${tid} (${ter.city ?? "unknown city"}, Tier ${ter.tier ?? "?"}, ${ter.priority} priority) has ${ter.openSlots} open slot${ter.openSlots === 1 ? "" : "s"} and ${t.eligibleCount} eligible applicant${t.eligibleCount === 1 ? "" : "s"}. Slots go in rank order: score first, then investment, then experience.`,
  );
  const bullets: Card["bullets"] = t.placed.map((id) => {
    const d = r.decisions[id];
    return { appId: id, text: `#${d.rank} ${displayName({ id, name: d.name })}, score ${d.score}: ${d.status} on ${d.assignedPin}${d.relocated ? " (a new pin, because their own was unavailable)" : ""}` };
  });
  if (t.placed.length && t.waitlist.length) {
    const last = t.placed.reduce((acc, id) => ((r.decisions[id].order ?? 0) > (r.decisions[acc].order ?? 0) ? id : acc), t.placed[0]);
    const next = t.waitlist[0];
    const margin = r.decisions[last].score - r.decisions[next].score;
    paragraphs.push(
      `The last slot went to ${displayName({ id: last, name: r.decisions[last].name })} by ${margin} point${margin === 1 ? "" : "s"} over ${displayName({ id: next, name: r.decisions[next].name })}, who is next in line.${margin < 3 ? " That's a close call worth a human look." : ""}`,
    );
  }
  if (t.waitlist.length) paragraphs.push(`Waitlist in order: ${t.waitlist.map((id, n) => `${n + 1}. ${id} (score ${r.decisions[id].score})`).join(", ")}.`);
  const blocked = t.pins.filter((p) => p.state === "existing");
  if (blocked.length) paragraphs.push(`Blocked pins (our stores already there): ${blocked.map((p) => `${p.pin} (${p.storeId})`).join(", ")}.`);
  const notes = t.placed.map((id) => r.decisions[id].overlapNote).filter((x): x is string => !!x);
  if (ter.openSlots === 0) paragraphs.push(`${tid} has no open slots, so nobody can be placed until the brand adds one.`);
  return card(message, { tone: "answer", title: `How ${tid} was decided`, paragraphs, bullets, bulletsTitle: "Placed", notes, openIds: t.placed });
}

function pinCard(message: string, pin: string, r: EngineResult): Card {
  const store = r.stores.find((s) => s.pin === pin);
  const askers = r.appOrder.filter((id) => r.applications[id].pin === pin);
  const holder = Object.values(r.decisions).find((d) => d.assignedPin === pin);
  const ters = Object.values(r.territoryById).filter((t) => t.pins.includes(pin)).map((t) => t.id);
  const paragraphs: string[] = [];
  paragraphs.push(
    `Pin ${pin} is ${ters.length ? `in ${joinAnd(ters)}` : "not in any territory"}${store ? ` and already has our store ${store.id}, so no new store can open there` : ""}.`,
  );
  if (!askers.length) paragraphs.push("No applicant asked for this pin.");
  else if (askers.length === 1) paragraphs.push(`Only ${displayName({ id: askers[0], name: r.decisions[askers[0]]?.name ?? null })} asked for it.`);
  else paragraphs.push(`${askers.length} applicants want it. We never open two stores in one pin, so only one can have it.`);
  if (holder) paragraphs.push(`It is assigned to ${displayName({ id: holder.appId, name: holder.name })} (${holder.status}).`);
  const bullets = askers.map((id) => {
    const d = r.decisions[id];
    return { appId: id, text: d ? `${displayName({ id, name: d.name })}, score ${d.score}: ${d.status}${d.assignedPin ? ` on ${d.assignedPin}` : ""}. ${d.reasons[0]?.text ?? ""}` : `${id}: withdrawn` };
  });
  if (askers.length >= 2) {
    const [a, b] = askers.filter((id) => r.decisions[id]).sort((x, y) => r.decisions[y].score - r.decisions[x].score);
    if (a && b) paragraphs.push(compareVerdict(compareCtx(r), a, b));
  }
  return card(message, { tone: "answer", title: `Who wants pin ${pin}`, paragraphs, bullets, bulletsTitle: "Applicants for this pin", openIds: askers.filter((id) => r.decisions[id]) });
}

function compareCtx(r: EngineResult) {
  const scores = Object.fromEntries(Object.values(r.decisions).map((d) => [d.appId, { score: d.score, pillars: d.pillars }]));
  const order = [...r.ranking, ...r.appOrder.filter((id) => !r.ranking.includes(id)).sort((a, b) => r.decisions[b].score - r.decisions[a].score)];
  return { scores, apps: r.applications, order } as unknown as Parameters<typeof compareVerdict>[0];
}

function compareCard(message: string, a: string, b: string, r: EngineResult): Card {
  const da = r.decisions[a];
  const db = r.decisions[b];
  const A = r.applications[a];
  const B = r.applications[b];
  const space = (x: Application) => (x.space === "Owned" || x.space === "Rented" ? `${x.space}${x.sizeSqft ? `, ${x.sizeSqft} sq ft` : ""}${x.floor ? `, ${x.floor.toLowerCase()}` : ""}` : "No space yet");
  const rows: string[][] = [
    ["Decision", da.status, db.status],
    ["Score", String(da.score), String(db.score)],
    ...da.pillars.map((p, n) => [p.label, `${p.points}/${p.max}`, `${db.pillars[n].points}/${db.pillars[n].max}`]),
    ["Investment", `₹${A.investmentLakh ?? "?"} lakh`, `₹${B.investmentLakh ?? "?"} lakh`],
    ["Experience", `${A.experienceYears ?? 0} years`, `${B.experienceYears ?? 0} years`],
    ["Space", space(A), space(B)],
    ["Pin", A.pin ?? "none", B.pin ?? "none"],
    ["Issues", String(da.issues.filter((i) => i.severity !== "info").length), String(db.issues.filter((i) => i.severity !== "info").length)],
  ];
  return card(message, {
    tone: "answer",
    title: `${displayName({ id: a, name: da.name })} and ${displayName({ id: b, name: db.name })}`,
    paragraphs: [compareVerdict(compareCtx(r), a, b)],
    table: { headers: ["", a, b], rows },
    openIds: [a, b],
  });
}

function intentToUpdates(i: Intent, r: EngineResult): { updates: Update[]; notes: string[]; error?: string } {
  switch (i.kind) {
    case "update_app": {
      const updates: Update[] = [];
      if (Object.keys(i.changes).length) updates.push({ kind: "update_app", appId: i.appId, changes: i.changes });
      if (i.resolve?.length) updates.push({ kind: "resolve", appId: i.appId, codes: i.resolve });
      return { updates, notes: i.notes };
    }
    case "withdraw":
      if (!r.decisions[i.appId]) return { updates: [], notes: [`${i.appId} had already withdrawn, so nothing changed for them.`] };
      return { updates: [{ kind: "withdraw", appId: i.appId }], notes: [] };
    case "reinstate":
      return { updates: [{ kind: "reinstate", appId: i.appId }], notes: [] };
    case "update_terr": {
      if (i.changes.openSlots !== undefined && (i.changes.openSlots < 0 || i.changes.openSlots > 50)) return { updates: [], notes: [], error: "Open slots must be between 0 and 50." };
      return { updates: [{ kind: "update_terr", territoryId: i.territoryId, changes: i.changes }], notes: [] };
    }
    case "add_store": {
      if (r.stores.some((s) => s.pin === i.pin)) return { updates: [], notes: [], error: `Pin ${i.pin} already has our store ${r.stores.find((s) => s.pin === i.pin)!.id}.` };
      const prefix = i.pin.slice(0, 3);
      if (!Object.values(CITIES).some((c) => c.prefix === prefix)) return { updates: [], notes: [], error: `Pin ${i.pin} isn't in any of our 7 cities.` };
      return { updates: [{ kind: "add_store", store: { pin: i.pin, id: i.storeId } }], notes: [] };
    }
    default:
      return { updates: [], notes: [] };
  }
}

function describe(u: Update, r: EngineResult): string {
  switch (u.kind) {
    case "update_app":
      return `${u.appId}: ${Object.entries(u.changes)
        .map(([k, v]) => `${LABEL[k] ?? k} ${String((r.applications[u.appId] as unknown as Record<string, unknown>)?.[k] ?? "blank")} → ${v}`)
        .join(", ")}`;
    case "resolve":
      return `${u.appId}: marked ${u.codes.map((c) => c.toLowerCase().replace(/_/g, " ")).join(", ")} as confirmed`;
    case "withdraw":
      return `${u.appId} withdrawn`;
    case "reinstate":
      return `${u.appId} reinstated`;
    case "update_terr":
      return `${u.territoryId}: ${[
        u.changes.openSlots !== undefined ? `open slots ${r.territoryById[u.territoryId]?.openSlots} → ${u.changes.openSlots}` : "",
        u.changes.priority ? `priority → ${u.changes.priority}` : "",
        u.changes.pinsAdd?.length ? `added pins ${u.changes.pinsAdd.join(", ")}` : "",
        u.changes.pinsRemove?.length ? `removed pins ${u.changes.pinsRemove.join(", ")}` : "",
      ]
        .filter(Boolean)
        .join(", ")}`;
    case "add_store":
      return `New existing store on pin ${u.store.pin}; that pin is now blocked`;
    case "add_app":
      return `New application ${u.application.id} added`;
    case "override":
      return `${u.appId} set to ${u.status} by a manager`;
    default:
      return "";
  }
}

const LABEL: Record<string, string> = {
  investmentLakh: "investment (₹ lakh)",
  experienceYears: "experience (years)",
  sizeSqft: "size (sq ft)",
  targetMonths: "target (months)",
  space: "space",
  floor: "floor",
  pin: "pin",
  city: "city",
  language: "language",
  name: "name",
};

function updateCard(message: string, updates: Update[], notes: string[], diff: StatusChange[], after: EngineResult, before: EngineResult, tone: "update" | "preview"): Card {
  const mainIds = [...new Set(updates.map((u) => ("appId" in u ? u.appId : u.kind === "add_app" ? u.application.id : null)).filter((x): x is string => !!x))];
  const paragraphs: string[] = [];
  for (const id of mainIds) {
    const d = after.decisions[id];
    const b = before.decisions[id];
    if (!d) continue;
    if (!b) paragraphs.push(`${d.headline} ${d.summary}`);
    else if (b.status !== d.status || b.assignedPin !== d.assignedPin) paragraphs.push(`${displayName({ id, name: d.name })}: ${b.status} → ${d.status}. ${d.summary}`);
    else paragraphs.push(`${displayName({ id, name: d.name })} stays ${d.status}. ${d.summary}`);
  }
  const cascade = diff.filter((c) => !mainIds.includes(c.appId) || c.to === "Withdrawn");
  if (!paragraphs.length && !cascade.length) paragraphs.push("No decision changed.");
  else if (!cascade.length && mainIds.length) paragraphs.push("No other decision changed.");
  const title = tone === "preview" ? "Preview only, nothing saved" : diff.length ? `Updated: ${diff.length} decision${diff.length === 1 ? "" : "s"} changed` : "Updated: no decision changed";
  return card(message, {
    tone,
    title,
    paragraphs,
    notes: [...updates.map((u) => describe(u, before)).filter(Boolean), ...notes],
    changes: cascade,
    openIds: mainIds.filter((id) => after.decisions[id]),
    undo: tone === "update",
    applyUpdates: tone === "preview" ? updates : undefined,
  });
}

function buildApplication(i: Extract<Intent, { kind: "add_app" }>): Application {
  const f = i.fields;
  const issues = [];
  if (f.targetMonths == null) issues.push({ code: "TARGET_MISSING", severity: "info" as const, field: "targetMonths" as const, message: "No target launch date was given, so we planned on our standard timeline.", source: "rules" as const });
  if (!f.language) issues.push({ code: "LANGUAGE_DEFAULTED", severity: "info" as const, field: "language" as const, message: "No preferred language was given, so we chose English.", source: "rules" as const });
  const raw: Application["raw"] = {};
  for (const [k, v] of Object.entries(f)) if (v !== null && v !== undefined) (raw as Record<string, string>)[k] = String(v);
  return {
    id: i.id,
    originalId: i.id,
    rowNumber: 0,
    name: f.name ?? null,
    city: f.city ?? null,
    cityRaw: f.city ?? null,
    state: f.state ?? "Karnataka",
    pin: f.pin ?? null,
    investmentLakh: f.investmentLakh ?? null,
    experienceYears: f.experienceYears ?? null,
    business: f.business ?? null,
    space: f.space ?? null,
    sizeSqft: f.sizeSqft ?? null,
    floor: f.floor ?? null,
    targetMonths: f.targetMonths ?? null,
    language: f.language ?? "English",
    notes: null,
    raw,
    parseIssues: issues,
    added: true,
  };
}

/** Respond to one message's intents. Updates in one message are applied together, with one engine run. */
export function respond(message: string, allIntents: Intent[], deps: Deps): Card {
  const r = deps.result;
  // Withdrawing someone who has already withdrawn changes nothing, so it's dropped (the rest of the message still applies).
  const repeatWithdraw = allIntents.filter((i) => i.kind === "withdraw" && !r.decisions[i.appId] && r.withdrawn.some((w) => w.id === i.appId));
  const intents = allIntents.filter((i) => !repeatWithdraw.includes(i));
  if (!intents.length) {
    const id = (repeatWithdraw[0] as { appId: string }).appId;
    return card(message, { tone: "clarify", title: `${id} has already withdrawn`, paragraphs: ["Nothing changed. Undo it from History if they're back."] });
  }
  const first = intents[0];

  // An applicant can be named in a message after they've withdrawn (or vanished after an update): answer that
  // plainly instead of looking up a decision that no longer exists.
  const named = intents.flatMap((i) => (i.kind === "compare" ? i.appIds : "appId" in i && i.kind !== "reinstate" ? [i.appId] : []));
  const gone = named.find((id) => !r.decisions[id]);
  if (gone) {
    const w = r.withdrawn.find((x) => x.id === gone);
    return card(message, {
      tone: "clarify",
      title: w ? `${gone} has withdrawn` : `I can't find ${gone}`,
      paragraphs: [w ? `${w.name} (${gone}) withdrew earlier in this workspace, so there's no decision to show. Say “${gone} is back” or undo it from History to bring them back.` : `There's no application ${gone} in this file.`],
      suggestions: w ? [`${gone} is back`] : suggestions(r),
    });
  }
  if (first.kind === "compare" && first.appIds[0] === first.appIds[1])
    return card(message, { tone: "clarify", title: "Pick two different applicants", paragraphs: [`Both names point to ${first.appIds[0]}. Try “Compare ${first.appIds[0]} and APP-…”.`] });

  switch (first.kind) {
    case "undo": {
      const u = deps.undo();
      if (!u) return card(message, { tone: "clarify", title: "Nothing to undo", paragraphs: ["There are no changes yet in this workspace."] });
      return card(message, { tone: "update", title: "Undone", paragraphs: [`Reversed “${u.entry.message}”.`], changes: u.diff, openIds: u.diff.map((c) => c.appId).filter((id) => deps.result.decisions[id]) });
    }
    case "not_found": {
      const isTer = first.id.startsWith("TER");
      const sugName = first.suggestion && !isTer ? r.decisions[first.suggestion]?.name : null;
      return card(message, {
        tone: "clarify",
        title: `I can't find ${first.id}`,
        paragraphs: [
          `There's no ${isTer ? "territory" : "application"} ${first.id} in this file.${first.suggestion ? ` Did you mean ${first.suggestion}${sugName ? ` (${sugName})` : ""}?` : ""}`,
        ],
        suggestions: first.suggestion ? [message.replace(new RegExp(first.id.replace(/[-]/g, "[-\\s]?"), "i"), first.suggestion)] : [],
      });
    }
    case "lookup": {
      const ids = first.appIds.filter((id) => r.decisions[id]);
      if (!ids.length) return card(message, { tone: "clarify", title: "No match", paragraphs: [`I couldn't find an applicant called ${first.asked}.`], suggestions: suggestions(r) });
      const line = (id: string) => {
        const a = r.applications[id];
        const d = r.decisions[id];
        const where = [a.city, d.assignedPin ? `pin ${d.assignedPin}` : a.pin ? `pin ${a.pin}` : null].filter(Boolean).join(", ");
        return `${id}: ${a.name ?? "Unnamed applicant"}${where ? `, ${where}` : ""}. ${d.status}${d.territoryId ? ` in ${d.territoryId}` : ""}, score ${d.score}.`;
      };
      const one = ids.length === 1;
      const d0 = r.decisions[ids[0]];
      return card(message, {
        tone: "answer",
        title: one ? `${r.applications[ids[0]].name ?? ids[0]} is ${ids[0]}` : `${ids.length} applicants match “${first.asked}”`,
        paragraphs: one ? [line(ids[0]), d0.headline] : ids.map(line),
        openIds: ids,
        suggestions: ids.slice(0, 2).flatMap((id) => [`Why is ${id} ${r.decisions[id].status.toLowerCase()}?`, `What does ${id} need to do?`]).slice(0, 3),
      });
    }
    case "unknown":
      return card(message, {
        tone: "clarify",
        title: "Could you say that another way?",
        paragraphs: [first.clarification],
        suggestions: suggestions(r),
      });
    case "compare":
      return compareCard(message, first.appIds[0], first.appIds[1], r);
    case "explain_terr":
      return terCard(message, first.territoryId, r);
    case "query":
      return queryCard(message, first, deps);
    case "override":
      return overrideCard(message, first, deps);
    case "clear_override": {
      if (!r.decisions[first.appId]?.manager) return card(message, { tone: "clarify", title: "No manager decision to remove", paragraphs: [`${first.appId} is decided by the rules already.`] });
      const res = deps.apply([{ kind: "clear_override", appId: first.appId }], message, "override");
      if (!res) return errorCard(message);
      return updateCard(message, [{ kind: "clear_override", appId: first.appId }], [], res.diff, res.result, r, "update");
    }
    case "add_app": {
      if (r.decisions[first.id] || r.withdrawn.some((w) => w.id === first.id)) {
        return card(message, { tone: "error", title: `${first.id} already exists`, paragraphs: [`Use a new ID, or describe the change to ${first.id} instead.`] });
      }
      if (!first.fields.name) {
        return card(message, { tone: "clarify", title: "What's the applicant's name?", paragraphs: ["Add it after the ID, for example: “New applicant APP-040, Ramya Shetty, Mysuru 570020, 30 lakh, rented 400 sq ft ground floor, Kannada”."] });
      }
      const app = buildApplication(first);
      const updates: Update[] = [{ kind: "add_app", application: app }];
      const res = deps.apply(updates, message, "add_app");
      if (!res) return errorCard(message);
      const missing = [!app.pin && "pin", !app.investmentLakh && "investment", !app.space && "space status"].filter(Boolean) as string[];
      return updateCard(message, updates, missing.length ? [`Missing: ${missing.join(", ")}. The application is held until these are given.`] : [], res.diff, res.result, r, "update");
    }
    case "what_if": {
      const all = first.inner.map((x) => intentToUpdates(x, r));
      const err = all.find((x) => x.error);
      if (err) return card(message, { tone: "error", title: "That change isn't possible", paragraphs: [err.error!] });
      const updates = all.flatMap((x) => x.updates);
      if (!updates.length) return card(message, { tone: "clarify", title: "What should change?", paragraphs: ["For example: “What if APP-021 had 30 lakh?”"] });
      const res = deps.preview(updates);
      if (!res) return errorCard(message);
      return updateCard(message, updates, all.flatMap((x) => x.notes), res.diff, res.result, r, "preview");
    }
    default:
      break;
  }

  // Updates (one or several), then any explanations.
  const updateIntents = intents.filter((i) => ["update_app", "withdraw", "reinstate", "update_terr", "add_store"].includes(i.kind));
  const explains = intents.filter((i): i is Extract<Intent, { kind: "explain" }> => i.kind === "explain");
  if (updateIntents.length) {
    const all = updateIntents.map((x) => intentToUpdates(x, r));
    const err = all.find((x) => x.error);
    if (err) return card(message, { tone: "error", title: "That change isn't possible", paragraphs: [err.error!] });
    const updates = all.flatMap((x) => x.updates);
    if (!updates.length) {
      return card(message, {
        tone: "clarify",
        title: "Nothing new to record",
        paragraphs: ["That matches what's already on file, so no decision changes. If something else changed, say what, for example “APP-012 has found a ground-floor space”."],
        openIds: updateIntents.map((i) => ("appId" in i ? i.appId : "")).filter(Boolean),
      });
    }
    const res = deps.apply(updates, message);
    if (!res) return errorCard(message);
    const c = updateCard(message, updates, all.flatMap((x) => x.notes), res.diff, res.result, r, "update");
    if (explains.length) c.paragraphs.push(...explains.map((e) => res.result.decisions[e.appId]?.summary ?? "").filter(Boolean));
    return c;
  }
  if (explains.length === 1) return explainCard(message, explains[0], r);
  if (explains.length > 1) {
    return card(message, {
      tone: "answer",
      title: `${explains.length} applications`,
      paragraphs: explains.map((e) => `${r.decisions[e.appId]?.headline ?? e.appId} ${r.decisions[e.appId]?.reasons[0]?.text ?? ""}`),
      openIds: explains.map((e) => e.appId),
    });
  }
  return card(message, { tone: "clarify", title: "Could you say that another way?", paragraphs: ["I couldn't tell what to do."], suggestions: suggestions(r) });
}

function errorCard(message: string): Card {
  return card(message, { tone: "error", title: "Something went wrong", paragraphs: ["The change couldn't be applied. Nothing was saved. Try rephrasing it."] });
}

function overrideCard(message: string, i: Extract<Intent, { kind: "override" }>, deps: Deps): Card {
  const r = deps.result;
  const d = r.decisions[i.appId];
  if (!d) return card(message, { tone: "error", title: `${i.appId} has withdrawn`, paragraphs: ["Bring it back with “Undo” first."] });
  const positive = i.status === "Approved" || i.status === "Conditional";
  // Check the pin rule before anything else, with or without a reason.
  if (positive) {
    const trial = deps.preview([{ kind: "override", appId: i.appId, status: i.status, reason: i.reason ?? "check", pin: i.pin }]);
    const refused = trial?.result.refusedOverrides.find((x) => x.appId === i.appId);
    if (refused) {
      return card(message, {
        tone: "error",
        title: `I can't ${i.status === "Approved" ? "approve" : "place"} ${i.appId}${i.pin ? ` at ${i.pin}` : ""}`,
        paragraphs: [refused.reason, `${d.headline} ${d.unblock[0] ?? ""}`.trim()],
        openIds: [i.appId],
      });
    }
  }
  if (d.status === i.status && !d.manager) {
    return card(message, { tone: "answer", title: `${i.appId} is already ${d.status}`, paragraphs: [d.summary], openIds: [i.appId] });
  }
  if (!i.reason) {
    return card(message, {
      tone: "clarify",
      title: `Decisions come from the rules, so I won't change ${i.appId} on my own`,
      paragraphs: [
        `${d.headline} ${d.summary}`,
        `A manager can still override it, but a reason is required and is logged. For example: “${i.status === "Approved" ? "Approve" : i.status === "Declined" ? "Decline" : "Waitlist"} ${i.appId} anyway, because …”.`,
      ],
      bullets: d.unblock.slice(0, 3).map((u) => ({ text: u })),
      bulletsTitle: "What would change it under the rules",
      openIds: [i.appId],
    });
  }
  const updates: Update[] = [{ kind: "override", appId: i.appId, status: i.status, reason: i.reason, pin: i.pin }];
  const res = deps.apply(updates, message, "override");
  if (!res) return errorCard(message);
  const c = updateCard(message, updates, [`Reason logged: “${i.reason}”. This counts toward the override rate.`], res.diff, res.result, r, "update");
  c.title = `Manager decision recorded for ${i.appId}`;
  return c;
}

function queryCard(message: string, q: Extract<Intent, { kind: "query" }>, deps: Deps): Card {
  const r = deps.result;
  switch (q.query) {
    case "pin":
      return pinCard(message, q.pin!, r);
    case "territory":
      return terCard(message, q.territoryId!, r);
    case "next_in_line": {
      const t = r.territories.find((x) => x.id === q.territoryId)!;
      if (!t.waitlist.length) return card(message, { tone: "answer", title: `Nobody is waiting for ${t.id}`, paragraphs: [`${t.id} has ${t.placed.length} of ${t.openSlots} slots filled and no eligible applicants waiting.`] });
      const next = r.decisions[t.waitlist[0]];
      return card(message, {
        tone: "answer",
        title: `${displayName({ id: next.appId, name: next.name })} is next in line for ${t.id}`,
        paragraphs: [next.summary, `If a placed partner withdraws or the brand adds a slot, ${firstName({ id: next.appId, name: next.name })} moves up automatically.`],
        bullets: t.waitlist.map((id, n) => ({ appId: id, text: `${n + 1}. ${displayName({ id, name: r.decisions[id].name })}, score ${r.decisions[id].score}` })),
        bulletsTitle: "Waitlist in order",
        openIds: [next.appId],
      });
    }
    case "list_status": {
      const ids = r.appOrder.filter((id) => r.decisions[id].status === q.status);
      return card(message, {
        tone: "answer",
        title: `${ids.length} ${q.status!.toLowerCase()}`,
        paragraphs: ids.length ? [] : [`No applications are ${STATUS_PHRASE[q.status!]}.`],
        bullets: ids.map((id) => ({ appId: id, text: `${displayName({ id, name: r.decisions[id].name })}: ${r.decisions[id].reasons[0]?.text ?? ""}` })),
        openIds: ids.slice(0, 6),
      });
    }
    case "summary": {
      const c = r.counts;
      return card(message, {
        tone: "answer",
        title: `${r.appOrder.length} applications decided`,
        paragraphs: [
          `${c.Approved} approved, ${c.Conditional} approved with conditions, ${c["On hold"]} on hold, ${c.Waitlisted} waitlisted and ${c.Declined} declined.`,
          `${r.territories.reduce((n, t) => n + t.placed.length, 0)} of ${r.territories.reduce((n, t) => n + t.openSlots, 0)} open slots are filled. ${r.invariantsOk ? "Every rules check passed: no pin has two stores, no store sits on an existing store's pin, and no territory is over its slots." : "Some rules checks failed; see the badge at the top."}`,
        ],
      });
    }
    case "gaps": {
      const gaps = recruitmentGaps(r, deps.config);
      if (!gaps.length) return card(message, { tone: "answer", title: "Every open slot is filled", paragraphs: ["All territories with open slots have a partner placed."] });
      return card(message, {
        tone: "answer",
        title: `${gaps.reduce((n, g) => n + g.unfilled, 0)} slots still need partners`,
        paragraphs: ["Territories with unfilled slots, highest priority first. Free pins are ranked by distance from our existing and newly placed stores."],
        bullets: gaps.map((g) => ({
          text: `${g.territoryId} (${g.city}, ${g.priority} priority): ${g.unfilled} slot${g.unfilled === 1 ? "" : "s"} open. Free pins: ${g.freePins.map((p) => p.pin).slice(0, 4).join(", ") || "none"}. Ideal partner: ₹${g.profile.minLakh}–${g.profile.recLakh} lakh, a ground-floor or mall space of ${g.profile.minSqft}+ sq ft, ${g.profile.experience}.${g.suggestions.length ? ` Could offer it to ${g.suggestions.map((s) => s.appId).join(", ")}.` : ""}`,
        })),
      });
    }
    case "actions": {
      const acts = todaysActions(r, deps.config);
      const today = acts.filter((a) => a.when === "Today");
      return card(message, {
        tone: "answer",
        title: `${today.length} things to do today, ${acts.length - today.length} this week`,
        paragraphs: ["Holds first (they need a call), then approvals to send, then reviews and recruitment. The full list is in the Today's actions tab."],
        bullets: acts.slice(0, 10).map((a) => ({ appId: a.appId, text: `${a.when}: ${a.text}` })),
      });
    }
  }
}

/** Suggestion chips built from the real data (SPEC §11.2 step 7). */
export function suggestions(r: EngineResult): string[] {
  const out: string[] = [];
  const held = r.appOrder.find((id) => r.decisions[id].status === "On hold" && r.decisions[id].issues.some((i) => i.code === "SPACE_CONTRADICTION")) ?? r.appOrder.find((id) => r.decisions[id].status === "On hold");
  if (held) out.push(`Why is ${held} on hold?`);
  const cond = r.appOrder.find((id) => r.decisions[id].conditions.some((c) => c.code === "FLOOR_UPPER")) ?? r.appOrder.find((id) => r.decisions[id].status === "Conditional");
  if (cond) {
    out.push(`What does ${cond} need to do?`);
    if (r.decisions[cond].conditions.some((c) => c.code === "FLOOR_UPPER")) out.push(`${cond} has now found a ground-floor space`);
  }
  const ter = r.territories.find((t) => t.waitlist.length && t.openSlots === 1) ?? r.territories.find((t) => t.waitlist.length);
  if (ter) out.push(`Who is next in line for ${ter.id}?`);
  return out.slice(0, 4);
}
