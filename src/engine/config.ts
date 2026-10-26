// Every assumption the engine uses lives here. Settings can edit EngineConfig values;
// constants outside EngineConfig are facts (allowed cities, built-in stores), not assumptions.
import type { City, Store, Tier } from "./types";

export const APP_VERSION = "1.0.0";

export const CITIES: Record<City, { prefix: string; tier: Tier }> = {
  Bengaluru: { prefix: "560", tier: 1 },
  Mysuru: { prefix: "570", tier: 2 },
  Mangaluru: { prefix: "575", tier: 2 },
  "Hubballi-Dharwad": { prefix: "580", tier: 2 },
  Belagavi: { prefix: "590", tier: 2 },
  Tumakuru: { prefix: "572", tier: 3 },
  Davanagere: { prefix: "577", tier: 3 },
};
export const CITY_LIST = Object.keys(CITIES) as City[];

/** Data sanity checks used while reading the sheet (not decision rules). */
export const SANITY = {
  /** An investment above this many lakh (₹5 crore) is almost certainly a typing slip; it is flagged for a check. */
  investmentMaxLakh: 500,
  /** Experience written as a year ("since 2012") is counted up to this year. */
  experienceYearFrom: 1950,
};

export const CITY_ALIASES: Record<string, City> = {
  bengaluru: "Bengaluru",
  bangalore: "Bengaluru",
  blr: "Bengaluru",
  bengaluruurban: "Bengaluru",
  mysuru: "Mysuru",
  mysore: "Mysuru",
  mangaluru: "Mangaluru",
  mangalore: "Mangaluru",
  hubballidharwad: "Hubballi-Dharwad",
  hublidharwad: "Hubballi-Dharwad",
  hubballi: "Hubballi-Dharwad",
  hubli: "Hubballi-Dharwad",
  dharwad: "Hubballi-Dharwad",
  belagavi: "Belagavi",
  belgaum: "Belagavi",
  tumakuru: "Tumakuru",
  tumkur: "Tumakuru",
  davanagere: "Davanagere",
  davangere: "Davanagere",
};

/** Built-in existing stores (the fixed sheet from the brief). Used if the file's sheet is missing or empty. */
export const BUILTIN_STORES: Store[] = [
  { id: "ST-01", city: "Bengaluru", pin: "560001", opened: 2019 },
  { id: "ST-02", city: "Bengaluru", pin: "560034", opened: 2020 },
  { id: "ST-03", city: "Bengaluru", pin: "560038", opened: 2021 },
  { id: "ST-04", city: "Bengaluru", pin: "560066", opened: 2022 },
  { id: "ST-05", city: "Bengaluru", pin: "560076", opened: 2023 },
  { id: "ST-06", city: "Mysuru", pin: "570009", opened: 2021 },
  { id: "ST-07", city: "Mysuru", pin: "570017", opened: 2024 },
  { id: "ST-08", city: "Mangaluru", pin: "575001", opened: 2022 },
  { id: "ST-09", city: "Hubballi-Dharwad", pin: "580020", opened: 2023 },
  { id: "ST-10", city: "Belagavi", pin: "590001", opened: 2024 },
];

/** The template's grey example rows (SPEC §4.3). */
export const TEMPLATE_EXAMPLE_APP = [
  "APP-001", "Ravi Kumar", "Mysuru", "Karnataka", "570001", "25", "4", "Runs a footwear store",
  "Rented", "450", "Ground", "3", "Kannada", "Wants to open before Diwali",
];
export const TEMPLATE_EXAMPLE_TERRITORY = ["TER-01", "Mysuru", "Karnataka", "570001,570002,570008", "2", "3", "High"];

/** Festival dates checked against published 2026–27 calendars (see docs/DECISIONS_LOG.md). */
export const FESTIVALS: { name: string; match: RegExp; dates: string[] }[] = [
  { name: "Diwali", match: /\b(diwali|deepavali|deepawali)\b/i, dates: ["2026-11-08", "2027-10-28"] },
  { name: "Dasara", match: /\b(dasara|dussehra|dasera|vijayadashami|navratri)\b/i, dates: ["2026-10-20", "2027-10-09"] },
  { name: "Ugadi", match: /\bugadi\b/i, dates: ["2027-04-07"] },
  { name: "Sankranti", match: /\b(sankranti|sankranthi|pongal)\b/i, dates: ["2027-01-14"] },
  { name: "Christmas", match: /\bchristmas\b/i, dates: ["2026-12-25", "2027-12-25"] },
  { name: "the new year", match: /\bnew year\b/i, dates: ["2027-01-01"] },
];

export interface EngineConfig {
  /** Minimum investment per tier (₹ lakh). */
  tierMinimum: Record<Tier, number>;
  /** Recommended investment per tier (₹ lakh). */
  tierRecommended: Record<Tier, number>;
  /** Up to this % below the minimum → Conditional (top-up). */
  fundingSmallGapPct: number;
  /** More than this % below the minimum → Declined. Between the two → On hold. */
  fundingDeclinePct: number;
  /** Minimum store size (sq ft). */
  minSizeSqft: number;
  /** Above this size the site score drops a point (too big to run well). */
  maxIdealSizeSqft: number;
  /** Cannibalisation radii (km) by tier group, and penalties. */
  cannibalTier1Km: [number, number];
  cannibalTier23Km: [number, number];
  cannibalPenalty: [number, number];
  cannibalApproxPenalty: number;
  /** Minimum score for an applicant whose pin has an existing store to be offered a free pin instead. */
  relocateMinScore: number;
  /** Score margin under which a decision is a "close call". */
  closeCallMargin: number;
  /** Payback assumptions. */
  monthlyRevenueLakh: Record<Tier, number>;
  marginStreetPct: number;
  marginMallPct: number;
  paybackBandPct: number;
  /** Economics tab: how a typical store's project cost splits (% of the tier's recommended capital) and the brand's royalty on sales. */
  setupSplitPct: { franchiseFee: number; fitOut: number; firstStock: number; deposit: number; workingCapital: number };
  royaltyPct: number;
  /** Days given to meet each kind of condition. */
  conditionDays: { funding: number; space: number; floor: number; info: number; training: number; operator: number; timeline: number };
  /** Kickoff delay for Low-priority territories (weeks). */
  lowPriorityDelayWeeks: number;
}

export const DEFAULT_CONFIG: EngineConfig = {
  tierMinimum: { 1: 35, 2: 25, 3: 18 },
  tierRecommended: { 1: 45, 2: 35, 3: 25 },
  fundingSmallGapPct: 20,
  fundingDeclinePct: 40,
  minSizeSqft: 300,
  maxIdealSizeSqft: 1500,
  cannibalTier1Km: [1.5, 3],
  cannibalTier23Km: [2.5, 5],
  cannibalPenalty: [8, 4],
  cannibalApproxPenalty: 2,
  relocateMinScore: 60,
  closeCallMargin: 3,
  monthlyRevenueLakh: { 1: 9, 2: 6.5, 3: 4.5 },
  marginStreetPct: 14,
  marginMallPct: 12,
  paybackBandPct: 20,
  setupSplitPct: { franchiseFee: 15, fitOut: 35, firstStock: 25, deposit: 10, workingCapital: 15 },
  royaltyPct: 4,
  conditionDays: { funding: 30, space: 45, floor: 45, info: 14, training: 60, operator: 21, timeline: 14 },
  lowPriorityDelayWeeks: 4,
};

/** Fixed (non-editable) scoring tables, kept here so every number has one home. */
export const SCORING = {
  capital: { max: 25, atRecommended: 25, atMinimumBase: 15, atMinimumSpan: 10, smallGap: 8 },
  operator: {
    max: 25,
    experience: [
      { min: 8, pts: 20 },
      { min: 5, pts: 17 },
      { min: 3, pts: 13 },
      { min: 2, pts: 9 },
      { min: 1, pts: 6 },
      { min: 0, pts: 2 },
    ],
    business: { eyewear: 5, retail: 4, business: 3, none: 0, unknown: 0 },
    absenteePenalty: 5,
  },
  site: {
    max: 25,
    space: { Owned: 12, Rented: 11, "Not yet identified": 3 },
    floor: { Ground: 8, "Mall unit": 7, "Not known": 3, Upper: 2 },
    size: { ideal: 5, large: 4, small: 1, blank: 2 },
  },
  timeline: { max: 10, blank: 6, onTime: 10, oneShort: 6, moreShort: 2, readyMonths: 3, searchMonths: 5, upperExtra: 1 },
  location: { max: 15, priority: { High: 15, Medium: 10, Low: 6 } },
};

export function cityTier(city: City | null): Tier | null {
  return city ? CITIES[city].tier : null;
}

export function cityForPin(pin: string | null): City | null {
  if (!pin) return null;
  const p = pin.slice(0, 3);
  return CITY_LIST.find((c) => CITIES[c].prefix === p) ?? null;
}
