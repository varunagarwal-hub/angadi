// Issues per application before allocation (SPEC §5.1–5.4).
import { CITIES, CITY_ALIASES, type EngineConfig, cityForPin } from "./config";
import { claimsSpace, locationConflictCity, mergeAiSignals, textSaysOwned, textSignals } from "./signals";
import type { AiSignal, Application, BusinessCategory, Issue, Tier } from "./types";

export interface Checked {
  app: Application;
  issues: Issue[];
  category: BusinessCategory;
  absentee: boolean;
  tier: Tier | null;
  /** % below the tier minimum (positive = short), null if unknown. */
  fundingGapPct: number | null;
  fundingGapLakh: number | null;
  verdict: "block" | "decline" | "ok";
}

const lakh = (n: number) => `₹${Math.round(n * 10) / 10} lakh`;

function normName(n: string | null): string {
  return (n ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function hasCode(c: Checked, code: string): boolean {
  return c.issues.some((i) => i.code === code);
}

export function validateAll(
  apps: Application[],
  config: EngineConfig,
  today: string,
  ai: Record<string, AiSignal> = {},
): Checked[] {
  const seen = new Map<string, string>(); // name+pin → first app id
  return apps.map((app) => {
    const issues: Issue[] = [...app.parseIssues];
    const push = (i: Omit<Issue, "source"> & { source?: Issue["source"] }) => issues.push({ source: "rules", ...i });

    // --- required fields ---
    if (/^ROW-\d+$/.test(app.id)) {
      push({ code: "REQUIRED_MISSING", severity: "block", message: "Application ID is blank.", fix: "Give this application an ID.", field: undefined });
    }
    if (!app.name) {
      push({ code: "REQUIRED_MISSING", severity: "block", field: "name", message: "Applicant name is blank.", fix: "Add the applicant's name." });
    }
    if (!app.city) {
      if (app.cityRaw) {
        push({
          code: "CITY_NOT_ALLOWED",
          severity: "block",
          field: "city",
          message: `"${app.cityRaw}" isn't one of the 7 cities we're expanding in.`,
          fix: "Confirm the city: Bengaluru, Mysuru, Mangaluru, Hubballi-Dharwad, Belagavi, Tumakuru or Davanagere.",
        });
      } else {
        push({ code: "REQUIRED_MISSING", severity: "block", field: "city", message: "City is blank.", fix: "Ask which city the applicant wants to open in." });
      }
    }
    if (!app.space) {
      push({
        code: "REQUIRED_MISSING",
        severity: "block",
        field: "space",
        message: app.raw.space ? `We couldn't read the space status ("${app.raw.space}").` : "Space status is blank.",
        fix: "Ask the applicant whether they own, rent, or are still looking for a space.",
      });
    }

    // --- pin ---
    if (!app.pin) {
      const raw = app.raw.pin ?? "";
      if (raw && !app.parseIssues.some((i) => i.field === "pin")) {
        push({
          code: "PIN_INVALID",
          severity: "block",
          field: "pin",
          message: `Pin code "${raw}" isn't a 6-digit pin, so we can't place the store.`,
          fix: "Confirm the 6-digit pin code.",
        });
      } else if (!raw) {
        push({ code: "PIN_MISSING", severity: "block", field: "pin", message: "Pin code is blank, so we can't place the store.", fix: "Ask for the 6-digit pin code of the area they want." });
      }
    } else if (app.city) {
      const pinCity = cityForPin(app.pin);
      if (pinCity !== app.city) {
        push({
          code: "PIN_CITY_MISMATCH",
          severity: "block",
          field: "pin",
          message: pinCity
            ? `Pin ${app.pin} belongs to ${pinCity}, but the city given is ${app.city}.`
            : `Pin ${app.pin} isn't in any of our 7 cities, but the city given is ${app.city} (pins there start with ${CITIES[app.city].prefix}).`,
          fix: "Confirm the correct city and pin.",
        });
      }
    }

    // --- investment ---
    const tier: Tier | null = app.city ? CITIES[app.city].tier : app.pin && cityForPin(app.pin) ? CITIES[cityForPin(app.pin)!].tier : null;
    let fundingGapPct: number | null = null;
    let fundingGapLakh: number | null = null;
    if (app.investmentLakh === null || !(app.investmentLakh > 0)) {
      push({
        code: "INVESTMENT_INVALID",
        severity: "block",
        field: "investmentLakh",
        message:
          app.investmentLakh === null
            ? app.raw.investmentLakh
              ? `We couldn't read the investment amount ("${app.raw.investmentLakh}").`
              : "Investment capacity is blank."
            : `Investment capacity is ${app.raw.investmentLakh || app.investmentLakh}, which can't be right.`,
        fix: "Confirm how much the applicant can invest, in ₹ lakh.",
      });
    } else if (tier) {
      const min = config.tierMinimum[tier];
      if (app.investmentLakh < min) {
        fundingGapLakh = Math.round((min - app.investmentLakh) * 10) / 10;
        fundingGapPct = Math.round(((min - app.investmentLakh) / min) * 1000) / 10;
        if (fundingGapPct > config.fundingDeclinePct) {
          const fits = ([3, 2, 1] as Tier[]).filter((t) => app.investmentLakh! >= config.tierMinimum[t]);
          const fitTier = fits.length ? fits[fits.length - 1] : null;
          const fitCities = fitTier ? Object.entries(CITIES).filter(([, v]) => v.tier === fitTier).map(([c]) => c) : [];
          push({
            code: "FUNDING_FAR_BELOW",
            severity: "decline",
            field: "investmentLakh",
            message: `Investment of ${lakh(app.investmentLakh)} is ${Math.round(fundingGapPct)}% below the Tier ${tier} minimum of ${lakh(min)} (short by ${lakh(fundingGapLakh)}).`,
            fix: fitTier
              ? `${lakh(app.investmentLakh)} fits Tier ${fitTier} cities like ${fitCities.slice(0, 2).join(" or ")} (minimum ${lakh(config.tierMinimum[fitTier])}). They're welcome to re-apply there, or here with ${lakh(min)}.`
              : `Re-apply when ${lakh(config.tierMinimum[3])} or more is available (our lowest minimum, for Tier 3 cities).`,
          });
        } else if (fundingGapPct > config.fundingSmallGapPct) {
          push({
            code: "FUNDING_GAP_MEDIUM",
            severity: "block",
            field: "investmentLakh",
            message: `Investment of ${lakh(app.investmentLakh)} is ${Math.round(fundingGapPct)}% below the Tier ${tier} minimum of ${lakh(min)}.`,
            fix: `Share a loan sanction letter or co-investor details for ${lakh(fundingGapLakh)}.`,
          });
        } else {
          push({
            code: "FUNDING_GAP_SMALL",
            severity: "condition",
            field: "investmentLakh",
            message: `Investment of ${lakh(app.investmentLakh)} is ${Math.round(fundingGapPct)}% below the Tier ${tier} minimum of ${lakh(min)}.`,
            fix: `Arrange ${lakh(fundingGapLakh)} more within ${config.conditionDays.funding} days.`,
            deadlineDays: config.conditionDays.funding,
          });
        }
      }
    }

    // --- duplicates ---
    const nn = normName(app.name);
    if (nn && app.pin) {
      const key = `${nn}|${app.pin}`;
      const first = seen.get(key);
      if (first) {
        push({
          code: "DUPLICATE_APPLICATION",
          severity: "block",
          message: `Looks like a repeat of ${first}: same name and pin ${app.pin}.`,
          fix: `Check with the applicant and keep only one application (${first} is being processed).`,
        });
      } else seen.set(key, app.id);
    }

    // --- contradictions ---
    const text = [app.business, app.notes].filter(Boolean).join(". ");
    const hasSpaceDetails = app.sizeSqft !== null || app.floor === "Ground" || app.floor === "Upper" || app.floor === "Mall unit";
    if (app.space === "Not yet identified" && hasSpaceDetails) {
      const details = [app.sizeSqft !== null ? `${app.sizeSqft} sq ft` : null, app.floor && app.floor !== "Not known" ? `${app.floor === "Mall unit" ? "mall-unit" : app.floor.toLowerCase() + "-floor"}` : null]
        .filter(Boolean)
        .join(" ");
      const claim = claimsSpace(text) ? ` and the notes say "${(app.notes ?? app.business ?? "").slice(0, 70)}"` : "";
      push({
        code: "SPACE_CONTRADICTION",
        severity: "block",
        field: "space",
        message: `Says no space yet, but also gives a ${details} space${claim}.`,
        fix: "Confirm whether the space exists, and whether it's owned or rented.",
      });
    }
    const otherCity = locationConflictCity(text, app.city);
    if (otherCity) {
      push({
        code: "LOCATION_CONTRADICTION",
        severity: "block",
        field: "city",
        message: `The form says ${app.city ?? "no city"}${app.pin ? ` (pin ${app.pin})` : ""}, but the notes say they want ${otherCity}: "${(app.notes ?? app.business ?? "").slice(0, 70)}".`,
        fix: `Confirm which city they want. If it's ${otherCity}, we need a pin code there.`,
      });
    }

    // --- conditions (only matter if placed) ---
    const hasSpace = app.space === "Owned" || app.space === "Rented";
    if (app.space === "Not yet identified" && !hasCode({ issues } as Checked, "SPACE_CONTRADICTION")) {
      push({
        code: "SPACE_NEEDED",
        severity: "condition",
        field: "space",
        message: "No space found yet.",
        fix: `Secure a ground-floor or mall space of at least ${config.minSizeSqft} sq ft within ${config.conditionDays.space} days.`,
        deadlineDays: config.conditionDays.space,
      });
    }
    if (hasSpace && app.floor === "Upper") {
      push({
        code: "FLOOR_UPPER",
        severity: "condition",
        field: "floor",
        message: "The space is on an upper floor.",
        fix: `Move to a ground-floor or mall unit within ${config.conditionDays.floor} days; upper floors get far less walk-in traffic.`,
        deadlineDays: config.conditionDays.floor,
      });
    }
    if (hasSpace && (app.floor === null || app.floor === "Not known")) {
      push({ code: "FLOOR_UNKNOWN", severity: "condition", field: "floor", message: "The floor of the space isn't known.", fix: "Confirm which floor the space is on.", deadlineDays: config.conditionDays.info });
    }
    if (hasSpace && app.sizeSqft === null) {
      push({ code: "SIZE_UNKNOWN", severity: "condition", field: "sizeSqft", message: "The size of the space isn't given.", fix: "Share the carpet area in sq ft.", deadlineDays: config.conditionDays.info });
    }
    if (hasSpace && app.sizeSqft !== null && app.sizeSqft < config.minSizeSqft) {
      push({
        code: "SIZE_SMALL",
        severity: "condition",
        field: "sizeSqft",
        message: `The space is ${app.sizeSqft} sq ft, below our ${config.minSizeSqft} sq ft minimum.`,
        fix: `Find a space of at least ${config.minSizeSqft} sq ft within ${config.conditionDays.space} days.`,
        deadlineDays: config.conditionDays.space,
      });
    }

    const sig = textSignals(app, today);
    issues.push(...sig.issues);
    const ruleCodes = new Set(issues.map((i) => i.code));
    const merged = mergeAiSignals(app, ai[app.id], ruleCodes, sig.category, sig.absentee);
    issues.push(...merged.issues);
    const category = merged.category;

    if ((app.experienceYears ?? 0) === 0 && category !== "retail" && category !== "eyewear") {
      push({
        code: "NO_RETAIL_EXPERIENCE",
        severity: "condition",
        field: "experienceYears",
        message: "No retail experience.",
        fix: "Complete the extended 3-week training and hire an experienced store manager.",
        deadlineDays: config.conditionDays.training,
      });
    }
    if (sig.absentee) {
      push({
        code: "ABSENTEE_OWNER",
        severity: "condition",
        field: "notes",
        message: "Someone other than the applicant will run the store day to day.",
        fix: "Name a full-time operator; they must attend training.",
        deadlineDays: config.conditionDays.operator,
      });
    }
    if (app.floor === "Mall unit") {
      push({
        code: "MALL_COSTS",
        severity: "info",
        field: "floor",
        message: "Mall units carry higher rent and maintenance charges, so we plan on a lower margin.",
        source: "rules",
      });
    }

    let verdict: Checked["verdict"] = "ok";
    const blocks = issues.filter((i) => i.severity === "block");
    const declines = issues.filter((i) => i.severity === "decline");
    if (declines.length) {
      // If the city itself is uncertain, the tier (and so the minimum) may change: hold instead of declining.
      const locationUnsure = blocks.some((b) => ["PIN_CITY_MISMATCH", "CITY_NOT_ALLOWED", "LOCATION_CONTRADICTION"].includes(b.code));
      verdict = locationUnsure ? "block" : "decline";
    } else if (blocks.length) verdict = "block";

    return { app, issues, category, absentee: sig.absentee, tier, fundingGapPct, fundingGapLakh, verdict };
  });
}

/** Best guess for fixing a held application, used for the "if fixed" shadow rank. Null when no sensible guess exists. */
export function shadowFix(c: Checked, config: EngineConfig): { changes: Partial<Application>; ignore: string[]; assumption: string } | null {
  const blocks = c.issues.filter((i) => i.severity === "block");
  if (!blocks.length) return null;
  const changes: Partial<Application> = {};
  const ignore: string[] = [];
  const assumptions: string[] = [];
  for (const b of blocks) {
    switch (b.code) {
      case "SPACE_CONTRADICTION": {
        const text = [c.app.business, c.app.notes].filter(Boolean).join(". ");
        const owned = textSaysOwned(text);
        changes.space = owned ? "Owned" : "Rented";
        assumptions.push(
          `${owned ? "they own" : "they have"} that ${c.app.sizeSqft ? `${c.app.sizeSqft} sq ft ` : ""}${c.app.floor && c.app.floor !== "Not known" ? (c.app.floor === "Mall unit" ? "mall " : c.app.floor.toLowerCase() + "-floor ") : ""}space${c.app.pin ? ` in ${c.app.pin}` : ""}`,
        );
        break;
      }
      case "PIN_CITY_MISMATCH": {
        const pc = cityForPin(c.app.pin);
        if (!pc) return null;
        changes.city = pc;
        assumptions.push(`pin ${c.app.pin} is right and the city is ${pc}`);
        break;
      }
      case "LOCATION_CONTRADICTION":
        ignore.push("LOCATION_CONTRADICTION");
        assumptions.push(`they stay with ${c.app.city}`);
        break;
      case "FUNDING_GAP_MEDIUM":
        if (c.tier) {
          changes.investmentLakh = config.tierMinimum[c.tier];
          assumptions.push(`they show funding up to ₹${config.tierMinimum[c.tier]} lakh`);
        }
        break;
      default:
        return null; // missing pin, invalid investment, duplicates: no honest guess
    }
  }
  return { changes, ignore, assumption: assumptions.join(" and ") };
}

export { CITY_ALIASES };
