// runEngine(input, options) → EngineResult. Pure: same input, same output.
import { allocate, type Candidate } from "./allocate";
import { DEFAULT_CONFIG, type EngineConfig } from "./config";
import { buildDecision, type DecideContext, type Shadow } from "./decide";
import { checkInvariants } from "./invariants";
import { scoreApplication, type ScoreResult } from "./score";
import type {
  AiSignal,
  AppFields,
  Application,
  Decision,
  EngineInput,
  EngineResult,
  ManagerOverride,
  Overrides,
  Priority,
  Status,
  Store,
  Territory,
} from "./types";
import { EMPTY_OVERRIDES, STATUSES } from "./types";
import { shadowFix, validateAll, type Checked } from "./validate";

export interface Hypothetical {
  appId: string;
  changes: Partial<AppFields>;
  ignore?: string[];
}

export interface RunOptions {
  today: string;
  config?: EngineConfig;
  overrides?: Overrides;
  ai?: Record<string, AiSignal>;
  /** Compute "if fixed" shadow ranks for held applications. Default: on when there are ≤ 60 held. */
  shadows?: boolean;
  hypothetical?: Hypothetical[];
}

const PRIORITY_RANK: Record<Priority, number> = { High: 0, Medium: 1, Low: 2 };

export function applyFieldChanges(app: Application, changes: Partial<AppFields>): Application {
  const keys = Object.keys(changes) as (keyof AppFields)[];
  if (!keys.length) return app;
  const next: Application = { ...app, ...changes, parseIssues: app.parseIssues.filter((i) => !i.field || !keys.includes(i.field)) };
  if (keys.includes("city") && changes.city) next.cityRaw = changes.city;
  if (keys.includes("targetMonths")) next.parseIssues = next.parseIssues.filter((i) => i.code !== "TARGET_MISSING" && i.code !== "TARGET_ASAP");
  if (keys.includes("language")) next.parseIssues = next.parseIssues.filter((i) => i.code !== "LANGUAGE_DEFAULTED");
  if (keys.includes("pin") && changes.pin) next.raw = { ...next.raw, pin: changes.pin };
  return next;
}

/** Effective applications, territories and stores after overrides. */
export function effectiveInput(input: EngineInput, ov: Overrides, hypo: Hypothetical[] = []) {
  let apps: Application[] = [];
  if (ov.includeExample && input.exampleApplication) apps.push(input.exampleApplication);
  apps.push(...input.applications, ...ov.addedApps);
  const withdrawn = new Set(ov.withdrawn);
  const gone = apps.filter((a) => withdrawn.has(a.id));
  apps = apps.filter((a) => !withdrawn.has(a.id));
  apps = apps.map((a) => {
    let x = ov.apps[a.id] ? applyFieldChanges(a, ov.apps[a.id]) : a;
    const h = hypo.find((hh) => hh.appId === a.id);
    if (h) x = applyFieldChanges(x, h.changes);
    return x;
  });

  let territories: Territory[] = [];
  if (ov.includeExample && input.exampleTerritory) {
    const ex = input.exampleTerritory;
    const clash = input.territories.some((t) => t.id === ex.id);
    territories.push({ ...ex, id: clash ? `${ex.id}-example` : ex.id });
  }
  territories.push(...input.territories);
  territories = territories.map((t) => {
    const ch = ov.territories[t.id];
    if (!ch) return t;
    let pins = [...t.pins];
    if (ch.pinsRemove?.length) pins = pins.filter((p) => !ch.pinsRemove!.includes(p));
    if (ch.pinsAdd?.length) for (const p of ch.pinsAdd) if (!pins.includes(p)) pins.push(p);
    return { ...t, pins, openSlots: ch.openSlots ?? t.openSlots, priority: ch.priority ?? t.priority };
  });

  const stores: Store[] = [...input.stores];
  for (const s of ov.addedStores) if (!stores.some((x) => x.pin === s.pin)) stores.push(s);
  return { apps, territories, stores, withdrawn: gone };
}

export function runEngine(input: EngineInput, opts: RunOptions): EngineResult {
  const config = opts.config ?? DEFAULT_CONFIG;
  const ov = opts.overrides ?? EMPTY_OVERRIDES;
  const today = opts.today;
  const { apps, territories, stores, withdrawn } = effectiveInput(input, ov, opts.hypothetical);
  const appById: Record<string, Application> = Object.fromEntries(apps.map((a) => [a.id, a]));
  const terById: Record<string, Territory> = Object.fromEntries(territories.map((t) => [t.id, t]));

  // 1. Validate.
  let checkedList = validateAll(apps, config, today, opts.ai ?? {});
  checkedList = checkedList.map((c) => {
    const ignore = [...(ov.resolved?.[c.app.id] ?? []), ...(opts.hypothetical?.find((x) => x.appId === c.app.id)?.ignore ?? [])];
    if (!ignore.length) return c;
    const issues = c.issues.filter((i) => !ignore.includes(i.code));
    return { ...c, issues, verdict: recomputeVerdict(issues) };
  });
  const checked: Record<string, Checked> = Object.fromEntries(checkedList.map((c) => [c.app.id, c]));

  // 2. Territory membership and manager decisions.
  const memberOf: Record<string, string[]> = {};
  for (const a of apps) {
    const ids = a.pin ? territories.filter((t) => t.pins.includes(a.pin!)).map((t) => t.id) : [];
    memberOf[a.id] = ids.sort((x, y) => PRIORITY_RANK[terById[x].priority] - PRIORITY_RANK[terById[y].priority] || (x < y ? -1 : 1));
  }
  const forced: Record<string, ManagerOverride> = {};
  for (const [id, o] of Object.entries(ov.decisions)) if (appById[id]) forced[id] = o;

  // 3. Pre-pass: who needs a new site, then score (so the ranking is honest).
  const storeByPin = new Map<string, Store>();
  for (const s of stores) if (!storeByPin.has(s.pin)) storeByPin.set(s.pin, s);
  const scores: Record<string, ScoreResult> = {};
  const relocating = new Set<string>();
  const siteBlocked = new Set<string>();
  for (const a of apps) {
    const c = checked[a.id];
    const hasSpace = a.space === "Owned" || a.space === "Rented";
    const onStorePin = !!a.pin && storeByPin.has(a.pin);
    const priorities = memberOf[a.id].map((t) => terById[t].priority);
    const priority = priorities.length ? priorities.sort((x, y) => PRIORITY_RANK[x] - PRIORITY_RANK[y])[0] : null;
    const base = { config, tier: c.tier, priority, stores, territories };
    if (hasSpace && onStorePin) {
      const s = scoreApplication(c, { ...base, needsSite: true, relocating: true });
      scores[a.id] = s;
      if (s.score >= config.relocateMinScore || forced[a.id]) relocating.add(a.id);
      else siteBlocked.add(a.id);
    } else {
      scores[a.id] = scoreApplication(c, { ...base, needsSite: !hasSpace, relocating: false });
    }
  }

  // 4. Allocate.
  const positive = (o?: ManagerOverride) => !!o && (o.status === "Approved" || o.status === "Conditional");
  const negative = (o?: ManagerOverride) => !!o && !positive(o);
  const candidates: Candidate[] = apps
    .filter((a) => (checked[a.id].verdict === "ok" || positive(forced[a.id])) && !negative(forced[a.id]) && a.pin)
    .map((a) => ({
      id: a.id,
      pin: a.pin!,
      hasSpace: a.space === "Owned" || a.space === "Rented",
      score: scores[a.id].score,
      investment: a.investmentLakh ?? 0,
      experience: a.experienceYears ?? 0,
      territories: memberOf[a.id],
      relocate: relocating.has(a.id),
      siteBlocked: siteBlocked.has(a.id) && !positive(forced[a.id]),
      lock: positive(forced[a.id]) ? forced[a.id] : undefined,
      eligibleByRules: checked[a.id].verdict === "ok",
    }));
  // Pins other applicants asked for (including held ones, who may come back): avoided when choosing a pin for someone who must move.
  const requested = new Set(apps.filter((a) => a.pin && checked[a.id].verdict !== "decline").map((a) => a.pin!));
  const alloc = allocate(candidates, territories, stores, requested);
  // A refused manager decision is dropped; the rules decide instead.
  for (const r of alloc.refused) delete forced[r.appId];

  const eligibleByTer: Record<string, string[]> = Object.fromEntries(territories.map((t) => [t.id, [] as string[]]));
  for (const id of alloc.order) {
    if (!candidates.find((c) => c.id === id)) continue;
    // Someone counted against another territory doesn't compete here.
    const placedIn = alloc.placements[id]?.territoryId;
    for (const tid of memberOf[id]) if (!placedIn || placedIn === tid) eligibleByTer[tid].push(id);
  }
  const waitlistByTer: Record<string, string[]> = Object.fromEntries(
    territories.map((t) => [t.id, eligibleByTer[t.id].filter((id) => !alloc.placements[id] && !(alloc.waiting[id]?.reason === "SITE_BLOCKED"))]),
  );

  // 5. Shadow ranks for held applications.
  const held = apps.filter((a) => checked[a.id].verdict === "block" && !alloc.placements[a.id] && !forced[a.id]);
  const shadows: Record<string, Shadow | null> = {};
  const doShadows = opts.shadows ?? held.length <= 60;
  if (doShadows) {
    for (const a of held) {
      const fix = shadowFix(checked[a.id], config);
      if (!fix) {
        shadows[a.id] = null;
        continue;
      }
      const sub = runEngine(input, {
        ...opts,
        shadows: false,
        hypothetical: [...(opts.hypothetical ?? []), { appId: a.id, changes: fix.changes as Partial<AppFields>, ignore: fix.ignore }],
      });
      const d = sub.decisions[a.id];
      if (!d) {
        shadows[a.id] = null;
        continue;
      }
      const displaces =
        d.territoryId && (d.status === "Approved" || d.status === "Conditional")
          ? (alloc.placedBy[d.territoryId] ?? []).filter((id) => !(sub.decisions[id]?.status === "Approved" || sub.decisions[id]?.status === "Conditional"))
          : [];
      shadows[a.id] = { assumption: fix.assumption, status: d.status, territoryId: d.territoryId, rank: d.rank, rankOf: d.rankOf, displaces };
    }
  }

  // 6. Decide.
  const ctx: DecideContext = {
    config,
    today,
    checked,
    scores,
    storeByPin,
    stores,
    territories,
    terById,
    memberOf,
    alloc,
    eligibleByTer,
    waitlistByTer,
    relocating,
    forced,
    shadows,
    apps: appById,
    order: alloc.order,
  };
  const decisions: Record<string, Decision> = {};
  for (const a of apps) decisions[a.id] = buildDecision(ctx, a.id);
  // Competitor rows: use the final statuses.
  for (const d of Object.values(decisions)) {
    for (const comp of d.competitors) comp.status = decisions[comp.appId]?.status ?? comp.status;
  }
  if (opts.ai) for (const d of Object.values(decisions)) d.aiSummary = opts.ai[d.appId]?.one_line_summary ?? null;

  // 7. Territory board.
  const territoryResults = territories.map((t) => {
    const placed = alloc.placedBy[t.id] ?? [];
    const pins = t.pins.map((pin) => {
      const store = storeByPin.get(pin);
      const holder = alloc.taken.get(pin);
      const contenders = apps.filter((a) => a.pin === pin && checked[a.id]).map((a) => a.id);
      const state = store ? "existing" : holder && placed.includes(holder) ? (contenders.length > 1 ? "contested" : "assigned") : holder ? "assigned" : contenders.length > 1 ? "contested" : "free";
      return { pin, state: state as "existing" | "assigned" | "contested" | "free", storeId: store?.id, appId: !store ? holder : undefined, contenders };
    });
    return {
      id: t.id,
      city: t.city,
      tier: t.tier,
      priority: t.priority,
      openSlots: t.openSlots,
      placed,
      waitlist: waitlistByTer[t.id],
      eligibleCount: eligibleByTer[t.id].length,
      pins,
    };
  });

  const appOrder = apps.map((a) => a.id);
  const invariants = checkInvariants(appOrder, decisions, territories, stores);
  const counts = Object.fromEntries(STATUSES.map((s) => [s, 0])) as Record<Status, number>;
  for (const d of Object.values(decisions)) counts[d.status] += 1;

  return {
    today,
    decisions,
    appOrder,
    ranking: alloc.order,
    territories: territoryResults,
    invariants,
    invariantsOk: invariants.every((i) => i.ok),
    counts,
    withdrawn: withdrawn.map((a) => ({ id: a.id, name: a.name ?? a.id })),
    stores,
    applications: appById,
    territoryById: terById,
    refusedOverrides: alloc.refused,
  };
}

function recomputeVerdict(issues: Checked["issues"]): Checked["verdict"] {
  const blocks = issues.filter((i) => i.severity === "block");
  const declines = issues.filter((i) => i.severity === "decline");
  if (declines.length) {
    const unsure = blocks.some((b) => ["PIN_CITY_MISMATCH", "CITY_NOT_ALLOWED", "LOCATION_CONTRADICTION"].includes(b.code));
    return unsure ? "block" : "decline";
  }
  return blocks.length ? "block" : "ok";
}

/** Convenience for tests and previews: parsed workbook → engine input. */
export function toEngineInput(wb: {
  applications: Application[];
  territories: Territory[];
  stores: Store[];
  exampleApplication: Application | null;
  exampleTerritory: Territory | null;
}): EngineInput {
  return {
    applications: wb.applications,
    territories: wb.territories,
    stores: wb.stores,
    exampleApplication: wb.exampleApplication,
    exampleTerritory: wb.exampleTerritory,
  };
}
