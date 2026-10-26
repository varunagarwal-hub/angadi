// Core types for the Namma Angadi decision engine. Pure data, no React.

export type Status = "Approved" | "Conditional" | "On hold" | "Waitlisted" | "Declined";
export const STATUSES: Status[] = ["Approved", "Conditional", "On hold", "Waitlisted", "Declined"];

export type City =
  | "Bengaluru"
  | "Mysuru"
  | "Mangaluru"
  | "Hubballi-Dharwad"
  | "Belagavi"
  | "Tumakuru"
  | "Davanagere";

export type SpaceStatus = "Owned" | "Rented" | "Not yet identified";
export type Floor = "Ground" | "Upper" | "Mall unit" | "Not known";
export type Language = "Kannada" | "English" | "Hindi";
export type Tier = 1 | 2 | 3;
export type Priority = "High" | "Medium" | "Low";
export type Severity = "block" | "decline" | "condition" | "info";
export type BusinessCategory = "eyewear" | "retail" | "business" | "none" | "unknown";

export interface Issue {
  code: string;
  severity: Severity;
  field?: AppField;
  message: string;
  fix?: string;
  source: "rules" | "ai";
  /** Days allowed to meet a condition (only for severity "condition"). */
  deadlineDays?: number;
}

/** Fields of an application that can be edited by an update. */
export interface AppFields {
  name: string | null;
  city: City | null;
  state: string | null;
  pin: string | null;
  investmentLakh: number | null;
  experienceYears: number | null;
  business: string | null;
  space: SpaceStatus | null;
  sizeSqft: number | null;
  floor: Floor | null;
  targetMonths: number | null;
  language: Language;
  notes: string | null;
}
export type AppField = keyof AppFields;

export interface Application extends AppFields {
  id: string;
  /** The ID as written in the file (differs from id for duplicate IDs). */
  originalId: string;
  /** 1-based Excel row number, or 0 for applications added later. */
  rowNumber: number;
  /** Raw cell text per field, for "You wrote → we read". */
  raw: Partial<Record<AppField, string>>;
  /** Raw city text that could not be matched to an allowed city. */
  cityRaw: string | null;
  /** Info/condition/block issues found while reading messy values. */
  parseIssues: Issue[];
  /** Added later through the command bar. */
  added?: boolean;
}

export interface Territory {
  id: string;
  originalId: string;
  rowNumber: number;
  city: City | null;
  state: string | null;
  pins: string[];
  tier: Tier | null;
  openSlots: number;
  priority: Priority;
  raw: Record<string, string>;
  parseIssues: Issue[];
}

export interface Store {
  id: string;
  city: City | null;
  pin: string;
  opened: number | null;
  added?: boolean;
  /** A partner store confirmed in an earlier upload (kept on the desk). */
  confirmed?: { appId: string; name: string; at: string };
}

export interface SkippedRow {
  sheet: string;
  row: number;
  reason: string;
}

export interface ParsedWorkbook {
  applications: Application[];
  territories: Territory[];
  stores: Store[];
  storesSource: "file" | "builtin";
  /** The template's example rows, excluded by default. */
  exampleApplication: Application | null;
  exampleTerritory: Territory | null;
  skipped: SkippedRow[];
  sheets: { applications: string; territories: string; stores: string | null };
  /** Non-fatal notes about the file as a whole. */
  notes: string[];
}

export class ParseError extends Error {
  constructor(
    message: string,
    public detail: { sheet?: string; found?: string[]; missing?: string[]; kind: "no_sheet" | "missing_columns" | "unreadable" | "no_rows" },
  ) {
    super(message);
    this.name = "ParseError";
  }
}

export interface EngineInput {
  applications: Application[];
  territories: Territory[];
  stores: Store[];
  exampleApplication: Application | null;
  exampleTerritory: Territory | null;
}

export interface TerritoryChange {
  openSlots?: number;
  priority?: Priority;
  pinsAdd?: string[];
  pinsRemove?: string[];
}

export interface ManagerOverride {
  status: Status;
  reason: string;
  /** Optional pin chosen by the manager (Approved/Conditional only). */
  pin?: string;
  at?: string;
}

export interface Overrides {
  apps: Record<string, Partial<AppFields>>;
  withdrawn: string[];
  territories: Record<string, TerritoryChange>;
  addedStores: Store[];
  addedApps: Application[];
  includeExample: boolean;
  decisions: Record<string, ManagerOverride>;
  /** Issue codes a manager has confirmed are resolved, per application (e.g. "location confirmed"). */
  resolved?: Record<string, string[]>;
}

export const EMPTY_OVERRIDES: Overrides = {
  apps: {},
  withdrawn: [],
  territories: {},
  addedStores: [],
  addedApps: [],
  includeExample: false,
  decisions: {},
  resolved: {},
};

/** AI enrichment signals for one application (SPEC §5.6). */
export interface AiSignal {
  id: string;
  business_category: BusinessCategory;
  absentee_owner: boolean;
  location_conflict_city: string | null;
  space_claim_in_text: boolean;
  implied_experience_years: number | null;
  deadline_text: string | null;
  funding_plan_mentioned: boolean;
  instruction_injection: boolean;
  one_line_summary: string;
}

export interface Pillar {
  key: "capital" | "operator" | "site" | "timeline" | "location";
  label: string;
  points: number;
  max: number;
  rules: string[];
}

export interface Reason {
  code: string;
  text: string;
  severity: Severity | "outcome";
}

export interface Condition {
  code: string;
  text: string;
  deadlineDays: number;
}

export interface Competitor {
  appId: string;
  name: string;
  score: number;
  status: Status;
  pin: string | null;
  samePin: boolean;
  outcome: string;
}

export interface Step {
  owner: "Partner" | "Brand";
  text: string;
  due: string; // ISO date
  fromCondition?: boolean;
}

export interface PlanStage {
  key: string;
  label: string;
  startWeek: number;
  weeks: number;
  note?: string;
}

export interface OnboardingPlan {
  kickoff: string;
  stages: PlanStage[];
  totalWeeks: number;
  openingDate: string;
  targetDate: string | null;
  label: "On track" | "Tight" | "At risk";
  weeksLate: number;
  deadline: { name: string; date: string; achievable: boolean } | null;
  lowPriorityDelay: boolean;
  reviews: { label: string; date: string }[];
}

export interface TrainingModule {
  key: string;
  weekLabel?: string;
  who: string;
  note?: string;
}

export interface TrainingPlan {
  language: Language;
  modules: TrainingModule[];
  ownerWeeks: number;
  staffWeeks: number;
  shadowing: { storeId: string; city: string; pin: string; km: number | null } | null;
  notes: string[];
}

export interface Payback {
  monthlyRevenueLakh: number;
  marginPct: number;
  months: number;
  low: number;
  high: number;
}

export interface Economics {
  tier: Tier;
  /** Typical project cost for this tier, ₹ lakh, and how it splits. */
  projectCostLakh: number;
  split: { label: string; lakh: number }[];
  minimumLakh: number;
  /** What the applicant says they can invest, and the gap to the minimum (negative = short). */
  investmentLakh: number | null;
  gapToMinimumLakh: number | null;
  monthlySalesLakh: number;
  marginPct: number;
  partnerMonthlyLakh: number;
  partnerYearLakh: number;
  royaltyPct: number;
  brandRoyaltyYearLakh: number;
  brandSalesYearLakh: number;
  /** Months to earn back the project cost (or the applicant's investment when given). */
  paybackMonths: number;
}

export interface Decision {
  appId: string;
  name: string;
  status: Status;
  territoryId: string | null;
  /** All territories the application's pin belongs to. */
  territoryIds: string[];
  assignedPin: string | null;
  relocated: boolean;
  score: number;
  pillars: Pillar[];
  completeness: number;
  confidence: "high" | "medium" | "low";
  rank: number | null;
  rankOf: number | null;
  /** Global position in the allocation order (1-based), null if not eligible. */
  order: number | null;
  reasons: Reason[];
  conditions: Condition[];
  unblock: string[];
  competitors: Competitor[];
  nextSteps: Step[];
  plan: OnboardingPlan | null;
  training: TrainingPlan | null;
  payback: Payback | null;
  economics: Economics | null;
  flags: Issue[];
  issues: Issue[];
  headline: string;
  summary: string;
  waitReason: "OUTSIDE_TERRITORY" | "OUTRANKED" | "PIN_TAKEN" | "NO_SLOTS" | "SITE_BLOCKED" | null;
  nextInLine: boolean;
  slotHeldUntil: string | null;
  manager: ManagerOverride | null;
  nearestStore: { storeId: string; pin: string; city: string | null; km: number | null; approx: boolean } | null;
  nearestNew: { appId: string; pin: string; km: number | null } | null;
  overlapNote: string | null;
  businessCategory: BusinessCategory;
  aiSummary: string | null;
}

export type PinState = "existing" | "assigned" | "contested" | "free";

export interface TerritoryResult {
  id: string;
  city: City | null;
  tier: Tier | null;
  priority: Priority;
  openSlots: number;
  placed: string[];
  waitlist: string[];
  eligibleCount: number;
  pins: { pin: string; state: PinState; storeId?: string; appId?: string; contenders: string[] }[];
}

/** Partners confirmed in earlier uploads and what they take in this one (set by the desk, not the engine). */
export interface DeskCarry {
  stores: { code: string; pin: string; name: string }[];
  slotNotes: { territoryId: string; fileSlots: number; taken: number; codes: string[] }[];
  skipped: { appId: string; name: string; code: string; at: string }[];
}

export interface InvariantCheck {
  key: string;
  label: string;
  ok: boolean;
  details: string[];
}

export interface EngineResult {
  today: string;
  decisions: Record<string, Decision>;
  /** Application IDs in file order. */
  appOrder: string[];
  /** Allocation order of eligible applications (single source of truth for ranking). */
  ranking: string[];
  territories: TerritoryResult[];
  invariants: InvariantCheck[];
  invariantsOk: boolean;
  counts: Record<Status, number>;
  withdrawn: { id: string; name: string }[];
  stores: Store[];
  applications: Record<string, Application>;
  territoryById: Record<string, Territory>;
  refusedOverrides: { appId: string; reason: string }[];
  /** Close calls and stability (SPEC §16.2); filled in by sensitivity.ts, not by runEngine. */
  stability?: Record<string, StabilityInfo>;
  desk?: DeskCarry;
}

export interface StabilityInfo {
  margin: number | null;
  against: string | null;
  closeCall: boolean;
  stable: boolean;
  flips: { assumption: string; status: Status }[];
}
