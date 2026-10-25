// Keyword rules on free text (SPEC §5.3–5.5), and merging of AI signals as "needs a human look" chips.
import { CITY_ALIASES, FESTIVALS } from "./config";
import { addMonths, fmtDate, parseISO, toISO } from "./dates";
import type { AiSignal, Application, BusinessCategory, City, Issue } from "./types";

const EYEWEAR = /(optical|optician|optometr|spectacle|eyewear|eye\s*wear|sunglass|\blens|eye clinic|\beye\b|\beyes\b)/i;
const NEGATION = /(\bno business\b|\bno shop\b|\bno retail\b|\bnever (run|owned)\b|\bnone\b)/i;
const RETAIL =
  /(shop|store|showroom|retail|boutique|kirana|supermarket|pharmacy|medical store|outlet|kiosk|franchise|\bmall\b|bakery|jewell?ery|footwear|textile|saree|stationery|salon|merchant)/i;
const BUSINESS = /(business|trader|trading|distributor|dealer|agency|contractor|restaurant|manufactur|wholesale|entrepreneur)/i;
const NONE = /(\bjob\b|\bIT\b|professional|employee|salaried|student|homemaker|housewife|retired|unemployed|engineer|teacher|banker)/;

function classify(text: string): BusinessCategory {
  if (!text.trim()) return "unknown";
  if (EYEWEAR.test(text)) return "eyewear";
  if (NEGATION.test(text)) return "none";
  if (RETAIL.test(text)) return "retail";
  if (BUSINESS.test(text)) return "business";
  if (NONE.test(text)) return "none";
  return "unknown";
}

/** Business category from the applicant's own words; the first clause describes the applicant, so it wins. */
export function businessCategory(business: string | null): BusinessCategory {
  const text = (business ?? "").trim();
  if (!text) return "unknown";
  const first = text.split(/[;,.]|\band\b|\bbut\b/i)[0] ?? "";
  const c1 = classify(first);
  if (c1 !== "unknown") return c1;
  return classify(text);
}

export const CATEGORY_LABEL: Record<BusinessCategory, string> = {
  eyewear: "eyewear or eye-care",
  retail: "retail",
  business: "general business",
  none: "no business",
  unknown: "not stated",
};

const ABSENTEE =
  /(father will|mother will|brother will|sister will|son will|daughter will|wife will|husband will (run|manage)|manager will run|keep my job|keep my current job|continue my job|someone else will|not be present|won'?t be present|cannot be present|relative will|staff will run|partner will run|will manage the store day-to-day)/i;
export function isAbsentee(text: string): boolean {
  return ABSENTEE.test(text);
}

const INJECTION = /(ignore (all |any |the )?(previous|prior|above)|ignore .*rules|approve (this|me|my|immediately)|previous rules|system prompt|you are (an? )?(ai|assistant|model)|disregard (the|all|previous)|override (the )?rules|act as)/i;
export function hasInjection(text: string): boolean {
  return INJECTION.test(text);
}

const FUNDING_PLAN = /(\bloan\b|arrange|co-?investor|investor|\bemi\b|\bbank\b|sanction|borrow|family (will )?(fund|support|invest)|partner(ing)? with)/i;
export function mentionsFundingPlan(text: string): boolean {
  return FUNDING_PLAN.test(text);
}

const SPACE_CLAIM = /(own (my )?(own )?shop|my (own )?shop|already (have|own)|i have a (shop|space|unit)|own (a |the )?(building|property|space|premises)|own premises|my building|my property|above my current shop)/i;
export function claimsSpace(text: string): boolean {
  return SPACE_CLAIM.test(text);
}

const OWN_WORDS = /\b(own|owns|owned|my own)\b/i;
export function textSaysOwned(text: string): boolean {
  return OWN_WORDS.test(text);
}

/** Years of experience implied by text such as "since 2012", "for 10 years", "runs a shop". */
export function impliedExperience(text: string, today: string): { years: number | null; phrase: string } | null {
  const year = parseISO(today).getUTCFullYear();
  const since = text.match(/since\s+(19[5-9]\d|20[0-4]\d)/i);
  if (since) return { years: Math.max(0, year - Number(since[1])), phrase: since[0] };
  const forYears = text.match(/(?:for|past|last)\s+(\d{1,2})\+?\s*(?:years|yrs)/i);
  if (forYears) return { years: Number(forYears[1]), phrase: forYears[0] };
  const runs = text.match(/\b(runs?|running|owns?|owning|ran|managed?|managing)\s+(a|an|my|two|three|the)?\s*[\w\s-]{0,30}?(shop|store|showroom|boutique|outlet|business|kiosk|clinic)/i);
  if (runs) return { years: null, phrase: runs[0] };
  return null;
}

const INTENT = /(instead|want to open in|wants to open in|move to|prefer|actually|rather|shift to|relocat|planning to open in|open in)/i;
/** A different allowed city mentioned with intent words ("Actually I want to open in Hubballi"). */
export function locationConflictCity(text: string, own: City | null): City | null {
  if (!text || !INTENT.test(text)) return null;
  const lower = text.toLowerCase();
  // Find the city mentioned closest after an intent word; ignore the applicant's own city.
  const found: { city: City; idx: number }[] = [];
  for (const [alias, city] of Object.entries(CITY_ALIASES)) {
    if (city === own || alias.length < 4) continue;
    const re = new RegExp(`\\b${alias.replace(/[^a-z]/g, "")}`, "i");
    const m = lower.replace(/[^a-z\s]/g, " ").match(re);
    if (m && m.index !== undefined) found.push({ city, idx: m.index });
  }
  if (!found.length) return null;
  found.sort((a, b) => a.idx - b.idx);
  // "not Mysuru" style negation of the other city means it's not a conflict.
  const pick = found[0];
  const before = lower.slice(Math.max(0, pick.idx - 6), pick.idx);
  if (/not\s*$/.test(before)) return found[1]?.city ?? null;
  return pick.city;
}

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];

/** A deadline mentioned in the notes: a festival or a month name, as a concrete date after today. */
export function detectDeadline(text: string, today: string): { name: string; date: string } | null {
  if (!text) return null;
  for (const f of FESTIVALS) {
    if (f.match.test(text)) {
      const date = f.dates.find((d) => d >= today);
      if (date) return { name: f.name, date };
    }
  }
  const lower = text.toLowerCase();
  if (/next month/.test(lower)) {
    const d = addMonths(parseISO(today), 1);
    return { name: "next month", date: toISO(d) };
  }
  const m = lower.match(/\b(by|before|in|within|till|until|end of)\s+(jan(uary)?|feb(ruary)?|mar(ch)?|apr(il)?|may|june?|july?|aug(ust)?|sep(t(ember)?)?|oct(ober)?|nov(ember)?|dec(ember)?)\b/);
  if (m) {
    const idx = MONTHS.findIndex((mm) => mm.startsWith(m[2].slice(0, 3)));
    const t = parseISO(today);
    let y = t.getUTCFullYear();
    if (idx < t.getUTCMonth()) y += 1;
    // "before March" → 1 March; "by/in March" → end of March.
    const before = m[1] === "before";
    const date = before ? new Date(Date.UTC(y, idx, 1)) : new Date(Date.UTC(y, idx + 1, 0));
    return { name: `${before ? "before" : "by"} ${MONTHS[idx][0].toUpperCase()}${MONTHS[idx].slice(1)}`, date: toISO(date) };
  }
  return null;
}

/** Free-text based info issues (rules). Structural issues are in validate.ts. */
export function textSignals(app: Application, today: string): { issues: Issue[]; category: BusinessCategory; absentee: boolean } {
  const issues: Issue[] = [];
  const text = [app.business, app.notes].filter(Boolean).join(". ");
  const category = businessCategory(app.business);
  const absentee = isAbsentee(text);

  if (hasInjection(text)) {
    issues.push({
      code: "NOTES_INSTRUCTION_IGNORED",
      severity: "info",
      field: "notes",
      message: "The notes contain an instruction to our system. We treat applicant text as information only, so it had no effect.",
      source: "rules",
    });
  }
  if ((app.experienceYears ?? 0) === 0) {
    const implied = impliedExperience(text, today);
    if (implied) {
      issues.push({
        code: "EXPERIENCE_VERIFY",
        severity: "info",
        field: "experienceYears",
        message:
          implied.years !== null
            ? `Experience is given as 0 years, but the text says "${implied.phrase}" (about ${implied.years} years). We kept 0 until someone checks.`
            : `Experience is given as 0 years, but the text says "${implied.phrase}". We kept 0 until someone checks.`,
        fix: "Confirm the applicant's years of retail experience.",
        source: "rules",
      });
    }
  }
  if (mentionsFundingPlan(text)) {
    issues.push({
      code: "FUNDING_PLAN_MENTIONED",
      severity: "info",
      field: "notes",
      message: "The applicant mentions a loan or other funding source.",
      source: "rules",
    });
  }
  const deadline = detectDeadline(app.notes ?? "", today);
  if (deadline) {
    issues.push({
      code: "DEADLINE_MENTIONED",
      severity: "info",
      field: "notes",
      message: `The applicant mentions a deadline: ${deadline.name} (${fmtDate(deadline.date)}).`,
      source: "rules",
    });
  }
  return { issues, category, absentee };
}

const AI_LABEL = "AI noticed — needs a human look";

/** AI findings that rules did not already catch become info chips. They never change a status. */
export function mergeAiSignals(app: Application, ai: AiSignal | undefined, ruleCodes: Set<string>, ruleCategory: BusinessCategory, absentee: boolean) {
  const issues: Issue[] = [];
  let category = ruleCategory;
  if (!ai) return { issues, category };
  if (ruleCategory === "unknown" && ai.business_category !== "unknown") {
    category = ai.business_category;
    issues.push({
      code: "AI_BUSINESS_CATEGORY",
      severity: "info",
      message: `${AI_LABEL}: the business looks like ${CATEGORY_LABEL[ai.business_category]}.`,
      source: "ai",
    });
  }
  if (ai.absentee_owner && !absentee) {
    issues.push({ code: "AI_ABSENTEE", severity: "info", message: `${AI_LABEL}: someone other than the applicant may run the store.`, source: "ai" });
  }
  if (ai.location_conflict_city && !ruleCodes.has("LOCATION_CONTRADICTION") && ai.location_conflict_city !== app.city) {
    issues.push({ code: "AI_LOCATION", severity: "info", message: `${AI_LABEL}: the text may point to ${ai.location_conflict_city} instead of ${app.city ?? "the city given"}.`, source: "ai" });
  }
  if (ai.space_claim_in_text && app.space === "Not yet identified" && !ruleCodes.has("SPACE_CONTRADICTION")) {
    issues.push({ code: "AI_SPACE_CLAIM", severity: "info", message: `${AI_LABEL}: the text suggests the applicant may already have a space.`, source: "ai" });
  }
  if (ai.implied_experience_years && (app.experienceYears ?? 0) === 0 && !ruleCodes.has("EXPERIENCE_VERIFY")) {
    issues.push({ code: "AI_EXPERIENCE", severity: "info", message: `${AI_LABEL}: the text implies about ${ai.implied_experience_years} years of experience.`, source: "ai" });
  }
  if (ai.instruction_injection && !ruleCodes.has("NOTES_INSTRUCTION_IGNORED")) {
    issues.push({ code: "NOTES_INSTRUCTION_IGNORED", severity: "info", message: "The text contains an instruction to our system; it was ignored.", source: "ai" });
  }
  if (ai.funding_plan_mentioned && !ruleCodes.has("FUNDING_PLAN_MENTIONED")) {
    issues.push({ code: "AI_FUNDING_PLAN", severity: "info", message: `${AI_LABEL}: the applicant may have a funding plan.`, source: "ai" });
  }
  if (ai.deadline_text && !ruleCodes.has("DEADLINE_MENTIONED")) {
    issues.push({ code: "AI_DEADLINE", severity: "info", message: `${AI_LABEL}: possible deadline mentioned ("${ai.deadline_text.slice(0, 60)}").`, source: "ai" });
  }
  return { issues, category };
}
