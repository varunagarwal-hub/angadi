// Onboarding timeline, next steps, training plan and payback (SPEC §9).
import type { EngineConfig } from "./config";
import { addDays, addMonthsISO, addWeeks, daysBetween, fmtDate } from "./dates";
import { detectDeadline } from "./signals";
import type { Application, BusinessCategory, Condition, Economics, OnboardingPlan, Payback, PlanStage, Step, Store, Territory, Tier, TrainingModule, TrainingPlan } from "./types";

export interface PlanInput {
  app: Application;
  territory: Territory;
  pin: string;
  conditions: Condition[];
  /** Needs to find a space (none yet, relocating, or moving off an upper floor). */
  siteSearch: boolean;
  mall: boolean;
  noRetail: boolean;
  today: string;
  config: EngineConfig;
}

export function buildPlan(p: PlanInput): OnboardingPlan {
  const lowPriority = p.territory.priority === "Low";
  const kickoff = lowPriority ? addWeeks(p.today, p.config.lowPriorityDelayWeeks) : p.today;
  const stages: PlanStage[] = [];
  let w = 0;
  stages.push({ key: "welcome", label: "Welcome call and documents", startWeek: w, weeks: 1, note: "KYC, PAN, GST and bank proof" });
  w += 1;
  if (p.siteSearch) {
    stages.push({ key: "site", label: "Site search with brand checklist", startWeek: w, weeks: 5, note: `Ground-floor or mall space in pin ${p.pin}` });
    w += 5;
  } else {
    stages.push({ key: "site", label: "Site audit visit", startWeek: w, weeks: 1, note: `Brand visits the space in ${p.pin}` });
    w += 1;
  }
  stages.push({ key: "agreement", label: "Franchise agreement and fee", startWeek: w, weeks: 1 });
  w += 1;
  const fitWeeks = p.mall ? 5 : 6;
  const fitStart = w;
  stages.push({ key: "fitout", label: "Store design and fit-out", startWeek: w, weeks: fitWeeks, note: p.mall ? "Mall shell is ready, so fit-out is shorter" : undefined });
  w += fitWeeks;
  stages.push({ key: "hiring", label: "Hiring 2–3 staff", startWeek: w - 3, weeks: 3, note: "Overlaps the last 3 weeks of fit-out" });
  const ownerWeeks = p.noRetail ? 3 : 2;
  const trainingWeeks = ownerWeeks + 1;
  stages.push({
    key: "training",
    label: "Training",
    startWeek: Math.max(fitStart, w - trainingWeeks),
    weeks: trainingWeeks,
    note: `Owner ${ownerWeeks} weeks, then staff 1 week`,
  });
  stages.push({ key: "launch", label: "Stock, POS setup and pre-launch marketing", startWeek: w, weeks: 1 });
  w += 1;
  const totalWeeks = w;
  const openingDate = addWeeks(kickoff, totalWeeks);
  const targetDate = p.app.targetMonths !== null ? addMonthsISO(p.today, p.app.targetMonths) : null;
  const weeksLate = targetDate ? Math.max(0, Math.ceil(daysBetween(targetDate, openingDate) / 7)) : 0;
  const label: OnboardingPlan["label"] = weeksLate <= 0 ? "On track" : weeksLate <= 3 ? "Tight" : "At risk";
  const dl = detectDeadline(p.app.notes ?? "", p.today);
  const deadline = dl ? { name: dl.name, date: dl.date, achievable: openingDate <= dl.date } : null;
  return {
    kickoff,
    stages,
    totalWeeks,
    openingDate,
    targetDate,
    label,
    weeksLate,
    deadline,
    lowPriorityDelay: lowPriority,
    reviews: [
      { label: "30-day review", date: addDays(openingDate, 30) },
      { label: "60-day review", date: addDays(openingDate, 60) },
      { label: "90-day review", date: addDays(openingDate, 90) },
    ],
  };
}

export function buildNextSteps(p: PlanInput, plan: OnboardingPlan): Step[] {
  const steps: Step[] = [];
  const conds = [...p.conditions].sort((a, b) => a.deadlineDays - b.deadlineDays);
  for (const c of conds.slice(0, 3)) {
    steps.push({ owner: "Partner", text: c.text.replace(/ within \d+ days\.?$/, ""), due: addDays(p.today, c.deadlineDays), fromCondition: true });
  }
  const stageEnd = (key: string) => {
    const s = plan.stages.find((x) => x.key === key)!;
    return addWeeks(plan.kickoff, s.startWeek + s.weeks);
  };
  const welcome = stageEnd("welcome");
  steps.push({ owner: "Partner", text: "Send KYC documents (PAN, GST, bank proof)", due: addDays(plan.kickoff, 5) });
  if (p.siteSearch) {
    steps.push({ owner: "Brand", text: `Share the site checklist and shortlist spaces in ${p.pin}`, due: welcome });
  } else {
    steps.push({ owner: "Brand", text: `Site audit visit to ${p.pin}`, due: stageEnd("site") });
  }
  steps.push({ owner: "Brand", text: "Send the franchise agreement", due: stageEnd("agreement") });
  steps.push({ owner: "Partner", text: "Sign the agreement and pay the franchise fee", due: stageEnd("agreement") });
  steps.push({ owner: "Brand", text: `Book the ${p.app.language} training batch`, due: addWeeks(plan.kickoff, plan.stages.find((s) => s.key === "training")!.startWeek) });
  return steps.slice(0, 7);
}

export const BASE_MODULES = ["brand", "operations", "billing", "customer", "marketing", "staff", "money", "drill"] as const;

export function buildTraining(
  app: Application,
  codes: Set<string>,
  category: BusinessCategory,
  shadow: { store: Store; km: number | null } | null,
): TrainingPlan {
  const noRetail = codes.has("NO_RETAIL_EXPERIENCE");
  const absentee = codes.has("ABSENTEE_OWNER");
  const mall = app.floor === "Mall unit";
  const modules: TrainingModule[] = [];
  const who = absentee ? "operator" : "owner";
  if (noRetail) modules.push({ key: "retail_fundamentals", who, note: "added" });
  for (const key of BASE_MODULES) {
    const m: TrainingModule = { key, who: key === "money" || key === "staff" ? (absentee ? "owner_operator" : "owner") : key === "drill" ? "all" : who };
    if (key === "brand" && category === "eyewear") m.note = "short";
    modules.push(m);
  }
  if (mall) modules.splice(modules.length - 1, 0, { key: "mall", who, note: "added" });
  if (noRetail && shadow) modules.splice(1, 0, { key: "shadowing", who, note: "added" });
  const notes: string[] = [];
  if (absentee) notes.push("operator");
  if (app.language !== "English") notes.push("language");
  return {
    language: app.language,
    modules,
    ownerWeeks: noRetail ? 3 : 2,
    staffWeeks: 1,
    shadowing: noRetail && shadow ? { storeId: shadow.store.id, city: shadow.store.city ?? "", pin: shadow.store.pin, km: shadow.km } : null,
    notes,
  };
}

export function buildPayback(app: Application, tier: Tier | null, mall: boolean, config: EngineConfig): Payback | null {
  if (!tier || !app.investmentLakh || app.investmentLakh <= 0) return null;
  const rev = config.monthlyRevenueLakh[tier];
  const margin = mall ? config.marginMallPct : config.marginStreetPct;
  const monthly = rev * (margin / 100);
  const months = app.investmentLakh / monthly;
  const band = config.paybackBandPct / 100;
  return {
    monthlyRevenueLakh: rev,
    marginPct: margin,
    months: Math.round(months),
    low: Math.round(months * (1 - band)),
    high: Math.round(months * (1 + band)),
  };
}

const SPLIT_LABEL = { franchiseFee: "Franchise fee", fitOut: "Fit-out and fixtures", firstStock: "First stock", deposit: "Rent deposit", workingCapital: "Working capital" } as const;

/** The money side of one application: project cost, what the partner earns, what the brand earns, payback. */
export function buildEconomics(app: Application, tier: Tier | null, mall: boolean, config: EngineConfig): Economics | null {
  if (!tier) return null;
  const r1 = (n: number) => Math.round(n * 10) / 10;
  const cost = config.tierRecommended[tier];
  const split = (Object.keys(SPLIT_LABEL) as (keyof typeof SPLIT_LABEL)[]).map((k) => ({ label: SPLIT_LABEL[k], lakh: r1((cost * config.setupSplitPct[k]) / 100) }));
  const sales = config.monthlyRevenueLakh[tier];
  const margin = mall ? config.marginMallPct : config.marginStreetPct;
  const monthly = (sales * margin) / 100;
  const inv = app.investmentLakh && app.investmentLakh > 0 ? app.investmentLakh : null;
  return {
    tier,
    projectCostLakh: cost,
    split,
    minimumLakh: config.tierMinimum[tier],
    investmentLakh: inv,
    gapToMinimumLakh: inv === null ? null : r1(inv - config.tierMinimum[tier]),
    monthlySalesLakh: sales,
    marginPct: margin,
    partnerMonthlyLakh: r1(monthly),
    partnerYearLakh: r1(monthly * 12),
    royaltyPct: config.royaltyPct,
    brandRoyaltyYearLakh: r1((sales * 12 * config.royaltyPct) / 100),
    brandSalesYearLakh: r1(sales * 12),
    paybackMonths: Math.round((inv ?? cost) / monthly),
  };
}

export function deadlineSentence(plan: OnboardingPlan): string | null {
  if (!plan.deadline) return null;
  return plan.deadline.achievable
    ? `${plan.deadline.name} (${fmtDate(plan.deadline.date)}) is achievable: we expect to open by ${fmtDate(plan.openingDate)}.`
    : `${plan.deadline.name} (${fmtDate(plan.deadline.date)}) isn't achievable: the earliest realistic opening is ${fmtDate(plan.openingDate)}.`;
}
