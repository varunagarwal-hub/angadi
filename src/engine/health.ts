// File health report (SPEC §16.6): what we read, what we skipped, and what needs attention.
import type { EngineResult, SkippedRow } from "./types";

export const ISSUE_LABEL: Record<string, string> = {
  REQUIRED_MISSING: "Required detail missing",
  PIN_MISSING: "Pin code missing",
  PIN_INVALID: "Pin code not 6 digits",
  PIN_CITY_MISMATCH: "Pin and city don't match",
  CITY_NOT_ALLOWED: "City outside our 7 cities",
  INVESTMENT_INVALID: "Investment unreadable or invalid",
  DUPLICATE_APPLICATION: "Looks like a repeat application",
  DUPLICATE_ID: "Application ID used twice",
  SPACE_CONTRADICTION: "Space details contradict each other",
  LOCATION_CONTRADICTION: "Notes name a different city",
  FUNDING_GAP_MEDIUM: "Funding 20–40% short",
  FUNDING_FAR_BELOW: "Funding far below minimum",
  FUNDING_GAP_SMALL: "Funding slightly short",
  SPACE_NEEDED: "No space yet",
  FLOOR_UPPER: "Upper-floor space",
  FLOOR_UNKNOWN: "Floor not known",
  SIZE_UNKNOWN: "Space size missing",
  SIZE_SMALL: "Space under minimum size",
  NO_RETAIL_EXPERIENCE: "No retail experience",
  ABSENTEE_OWNER: "Someone else will run the store",
  EXPERIENCE_VERIFY: "Experience to verify",
  NOTES_INSTRUCTION_IGNORED: "Instruction in notes ignored",
  FUNDING_PLAN_MENTIONED: "Mentions a loan or co-investor",
  DEADLINE_MENTIONED: "Mentions a deadline",
  TARGET_ASAP: "Target read from text (ASAP)",
  TARGET_MISSING: "No target launch date",
  LANGUAGE_DEFAULTED: "Language defaulted to English",
  RANGE_TAKEN_LOW: "Range given; lower number used",
  INVESTMENT_IN_RUPEES: "Investment given in rupees",
  CITY_ALIAS: "City name normalised",
  EXPERIENCE_UNREADABLE: "Experience unreadable",
  SIZE_UNREADABLE: "Size unreadable",
  FLOOR_UNREADABLE: "Floor unreadable",
  MALL_COSTS: "Mall unit (higher costs)",
  COORDS_APPROX: "Location approximate",
};

export interface HealthItem {
  label: string;
  ids: string[];
  severity: "block" | "attention" | "info";
}

export interface HealthReport {
  rowsRead: number;
  skipped: SkippedRow[];
  appsWithProblems: number;
  issues: HealthItem[];
  structure: { label: string; detail: string; ids: string[] }[];
}

const SEV: Record<string, HealthItem["severity"]> = { block: "block", decline: "block", condition: "attention", info: "info" };

export function fileHealth(result: EngineResult, skipped: SkippedRow[]): HealthReport {
  const byCode = new Map<string, { ids: Set<string>; severity: HealthItem["severity"] }>();
  let appsWithProblems = 0;
  for (const id of result.appOrder) {
    const d = result.decisions[id];
    if (d.issues.some((i) => i.severity === "block" || i.severity === "decline")) appsWithProblems++;
    for (const i of d.issues) {
      if (i.source === "ai") continue;
      const e = byCode.get(i.code) ?? { ids: new Set<string>(), severity: SEV[i.severity] };
      e.ids.add(id);
      byCode.set(i.code, e);
    }
  }
  const order = { block: 0, attention: 1, info: 2 };
  const issues = [...byCode.entries()]
    .map(([code, e]) => ({ label: ISSUE_LABEL[code] ?? code.toLowerCase().replace(/_/g, " "), ids: [...e.ids], severity: e.severity }))
    .sort((a, b) => order[a.severity] - order[b.severity] || b.ids.length - a.ids.length);

  const structure: HealthReport["structure"] = [];
  const terPins = new Map<string, string[]>();
  for (const t of Object.values(result.territoryById)) for (const p of t.pins) terPins.set(p, [...(terPins.get(p) ?? []), t.id]);
  const outside = result.appOrder.filter((id) => {
    const p = result.applications[id].pin;
    return p && !terPins.has(p);
  });
  if (outside.length) structure.push({ label: "Pins not in any territory", detail: [...new Set(outside.map((id) => result.applications[id].pin))].join(", "), ids: outside });
  const storePins = new Map(result.stores.map((s) => [s.pin, s.id]));
  const tersWithStores = Object.values(result.territoryById).filter((t) => t.pins.some((p) => storePins.has(p)));
  if (tersWithStores.length)
    structure.push({
      label: "Territories that include an existing store's pin",
      detail: tersWithStores.map((t) => `${t.id} (${t.pins.filter((p) => storePins.has(p)).map((p) => `${p} ${storePins.get(p)}`).join(", ")})`).join("; "),
      ids: result.appOrder.filter((id) => storePins.has(result.applications[id].pin ?? "")),
    });
  const overlap = [...terPins.entries()].filter(([, ts]) => ts.length > 1);
  if (overlap.length)
    structure.push({
      label: "Pins in more than one territory",
      detail: overlap.map(([p, ts]) => `${p} (${ts.join(", ")})`).join("; "),
      ids: result.appOrder.filter((id) => overlap.some(([p]) => p === result.applications[id].pin)),
    });
  const zero = Object.values(result.territoryById).filter((t) => t.openSlots === 0);
  if (zero.length) structure.push({ label: "Territories with no open slots", detail: zero.map((t) => t.id).join(", "), ids: result.appOrder.filter((id) => result.decisions[id].waitReason === "NO_SLOTS") });
  const dupIds = result.appOrder.filter((id) => id.includes("#row"));
  if (dupIds.length) structure.push({ label: "Duplicate application IDs", detail: dupIds.join(", "), ids: dupIds });

  return { rowsRead: result.appOrder.filter((id) => !result.applications[id].added).length, skipped, appsWithProblems, issues, structure };
}
