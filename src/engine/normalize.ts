// Raw rows → typed records, reading messy values without ever throwing (SPEC §4.3–4.5).
import { BUILTIN_STORES, CITIES, CITY_ALIASES, CITY_LIST, SANITY, TEMPLATE_EXAMPLE_APP, TEMPLATE_EXAMPLE_TERRITORY, cityTier } from "./config";
import type { AppColumn, ColumnMap, RawSheet, StoreColumn, TerritoryColumn } from "./parse";

// Kept here (not in parse.ts) so code that only needs value parsing doesn't pull in the Excel reader.
export type Cell = string | number | boolean | null;

export function cellText(c: Cell | undefined): string {
  if (c === null || c === undefined) return "";
  return String(c).trim();
}
import type { AppField, Application, City, Floor, Issue, Language, Priority, SkippedRow, SpaceStatus, Store, Territory, Tier } from "./types";

// ---------- value parsers ----------

export interface NumResult {
  value: number | null;
  issues: Issue[];
  /** True when the cell had text we could not read as a number. */
  unreadable: boolean;
}

const NUMBER_NOISE =
  /(₹|rs\.?|inr|rupees?|approx(imately)?\.?|about|around|nearly|roughly|lakhs?|lacs?|sq\.?\s*ft\.?|sqft|square\s*feet|sft|years?|yrs?|months?|mos?|~|\+)/gi;

const UNITS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
};
const TENS: Record<string, number> = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };

/** "twenty five lakh" → "25 lakh", "twelve" → "12" (English number words up to 999). */
export function numberWordsToDigits(s: string): string {
  return s.replace(/\b((?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|and)(?:[\s-]+|\b))+/g, (m) => {
    let total = 0;
    let cur = 0;
    let any = false;
    for (const w of m.trim().split(/[\s-]+/)) {
      if (w in UNITS) (cur += UNITS[w]), (any = true);
      else if (w in TENS) (cur += TENS[w]), (any = true);
      else if (w === "hundred") (cur = (cur || 1) * 100), (any = true);
    }
    total += cur;
    return any ? `${total} ` : m;
  });
}

/** Reads numbers written as text: "₹35 lakh", "approx 400 sqft", "~3", "6-8", "3.5 crore", "twenty lakh". */
export function parseNumber(raw: Cell | undefined, field: AppField, label: string): NumResult {
  if (raw === null || raw === undefined || (typeof raw === "string" && raw.trim() === "")) {
    return { value: null, issues: [], unreadable: false };
  }
  if (typeof raw === "number") return { value: Number.isFinite(raw) ? raw : null, issues: [], unreadable: !Number.isFinite(raw) };
  if (typeof raw === "boolean") return { value: null, issues: [], unreadable: true };
  const issues: Issue[] = [];
  let s = numberWordsToDigits(String(raw).trim().toLowerCase());
  let multiplier = 1;
  if (/\bcr(ore)?s?\b/.test(s)) {
    multiplier = 100; // crore → lakh
    s = s.replace(/\bcr(ore)?s?\b/g, "");
  }
  s = s.replace(NUMBER_NOISE, " ").replace(/,/g, "").replace(/\s+/g, " ").trim();
  // Lone "L" suffix: "35L" / "35 l"
  s = s.replace(/(\d)\s*l\b/g, "$1");
  const range = s.match(/^(\d+(?:\.\d+)?)\s*(?:-|–|—|to)\s*(\d+(?:\.\d+)?)/);
  if (range) {
    issues.push({
      code: "RANGE_TAKEN_LOW",
      severity: "info",
      field,
      message: `${label} was given as a range (${String(raw).trim()}); we used the lower number, ${range[1]}.`,
      fix: "Confirm the exact figure with the applicant.",
      source: "rules",
    });
    return { value: Number(range[1]) * multiplier, issues, unreadable: false };
  }
  const m = s.match(/-?\d+(?:\.\d+)?/);
  if (!m) return { value: null, issues, unreadable: true };
  return { value: Number(m[0]) * multiplier, issues, unreadable: false };
}

export function parsePin(raw: Cell | undefined): string | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "number") {
    if (!Number.isFinite(raw) || !Number.isInteger(Math.round(raw))) return null;
    const s = String(Math.round(raw));
    return /^\d{6}$/.test(s) ? s : null;
  }
  let s = String(raw).trim();
  s = s.replace(/\.0+$/, "");
  const digits = s.replace(/[\s-]/g, "");
  return /^\d{6}$/.test(digits) ? digits : null;
}

export function parseCity(raw: string): City | null {
  const key = raw.toLowerCase().replace(/[^a-z]/g, "");
  if (!key) return null;
  if (CITY_ALIASES[key]) return CITY_ALIASES[key];
  // Loose match: "Mysuru city", "Bangalore Urban", "Hubli-Dharwad"
  for (const [alias, city] of Object.entries(CITY_ALIASES)) {
    if (alias.length >= 5 && key.includes(alias)) return city;
  }
  return null;
}

export function parseSpace(raw: string): SpaceStatus | null {
  const s = raw.toLowerCase().trim();
  if (!s) return null;
  if (/not\s*yet|none|^no\b|not\s*identified|looking|searching|^nil|^na$|^n\/a$|don'?t have|not available/.test(s)) return "Not yet identified";
  if (/own/.test(s)) return "Owned";
  if (/rent|lease/.test(s)) return "Rented";
  return null;
}

export function parseFloor(raw: string): Floor | null {
  const s = raw.toLowerCase().trim();
  if (!s) return null;
  if (/mall/.test(s)) return "Mall unit";
  if (/ground|^gf$|^g$|street|road level/.test(s)) return "Ground";
  if (/upper|first|1st|second|2nd|third|3rd|top|above|^ff$/.test(s)) return "Upper";
  if (/not\s*known|unknown|^na$|^n\/a$|not sure|tbd|^-$/.test(s)) return "Not known";
  return null;
}

export function parseLanguage(raw: string): Language | null {
  const s = raw.toLowerCase().trim();
  if (!s) return null;
  if (/kannada|ಕನ್ನಡ|^kn$|^kan$/.test(s)) return "Kannada";
  if (/hindi|हिंदी|हिन्दी|^hi$|^hin$/.test(s)) return "Hindi";
  if (/english|^en$|^eng$/.test(s)) return "English";
  return null;
}

export function parseTier(raw: string): Tier | null {
  const s = raw.toLowerCase().replace(/\s+/g, "");
  const m = s.match(/([123])/);
  if (m) return Number(m[1]) as Tier;
  if (/iii/.test(s)) return 3;
  if (/ii/.test(s)) return 2;
  if (/i/.test(s) && /tier/.test(s)) return 1;
  return null;
}

export function parsePriority(raw: string): Priority | null {
  const s = raw.toLowerCase().trim();
  if (/^h|high/.test(s)) return "High";
  if (/^m|med/.test(s)) return "Medium";
  if (/^l|low/.test(s)) return "Low";
  return null;
}

/** Split a pin list cell: numbers become strings, text is split on any non-digit run. */
export function parsePinList(raw: Cell | undefined): { pins: string[]; dropped: string[] } {
  if (raw === null || raw === undefined) return { pins: [], dropped: [] };
  if (typeof raw === "number") {
    const p = parsePin(raw);
    return p ? { pins: [p], dropped: [] } : { pins: [], dropped: [String(raw)] };
  }
  const tokens = String(raw)
    .split(/\D+/)
    .filter(Boolean);
  const pins: string[] = [];
  const dropped: string[] = [];
  for (const t of tokens) {
    if (/^\d{6}$/.test(t)) {
      if (!pins.includes(t)) pins.push(t);
    } else dropped.push(t);
  }
  return { pins, dropped };
}

const TARGET_ASAP = /^(asap|immediately|immediate|now|right away|at the earliest|soon as possible|as soon as possible|urgent)/i;

// ---------- applications ----------

function get(cells: Cell[], idx: number | undefined): Cell {
  return idx === undefined ? null : (cells[idx] ?? null);
}

function splitCombined(raw: Cell): { city: string; state: string; pin: Cell } {
  const parts = cellText(raw)
    .split(/[·|,/•]+/)
    .map((p) => p.trim())
    .filter(Boolean);
  let city = "";
  let state = "";
  let pin: Cell = null;
  for (const p of parts) {
    if (/^\d{6}(\.0+)?$/.test(p.replace(/\s/g, ""))) pin = p.replace(/\s/g, "");
    else if (/karnataka/i.test(p)) state = p;
    else if (parseCity(p)) city = p;
    else if (!city) city = p;
  }
  if (pin === null) {
    const m = cellText(raw).match(/\b\d{6}\b/);
    if (m) pin = m[0];
  }
  return { city, state, pin };
}

function textOrNull(c: Cell): string | null {
  const t = cellText(c);
  return t ? t : null;
}

export function normalizeApplicationRow(
  cells: Cell[],
  map: ColumnMap<AppColumn>,
  rowNumber: number,
): Application {
  const f = map.fields;
  const issues: Issue[] = [];
  const raw: Partial<Record<AppField, string>> = {};

  let cityCell: Cell = get(cells, f.city);
  let stateCell: Cell = get(cells, f.state);
  let pinCell: Cell = get(cells, f.pin);
  if (map.combined !== null) {
    const comb = splitCombined(get(cells, map.combined));
    if (f.city === undefined) cityCell = comb.city || null;
    if (f.state === undefined) stateCell = comb.state || null;
    if (f.pin === undefined) pinCell = comb.pin;
  }

  const id = cellText(get(cells, f.id)) || `ROW-${rowNumber}`;
  const name = textOrNull(get(cells, f.name));
  raw.name = cellText(get(cells, f.name));

  const cityText = cellText(cityCell);
  raw.city = cityText;
  const city = parseCity(cityText);
  if (city && cityText && city !== cityText) {
    issues.push({
      code: "CITY_ALIAS",
      severity: "info",
      field: "city",
      message: `City "${cityText}" read as ${city}.`,
      source: "rules",
    });
  }

  raw.state = cellText(stateCell);
  raw.pin = cellText(pinCell);
  const pin = parsePin(pinCell);

  const inv = parseNumber(get(cells, f.investmentLakh), "investmentLakh", "Investment");
  raw.investmentLakh = cellText(get(cells, f.investmentLakh));
  let investmentLakh = inv.value;
  issues.push(...inv.issues);
  if (investmentLakh !== null && investmentLakh > 1000) {
    const lakh = Math.round((investmentLakh / 100000) * 100) / 100;
    issues.push({
      code: "INVESTMENT_IN_RUPEES",
      severity: "info",
      field: "investmentLakh",
      message: `Investment ${raw.investmentLakh} looks like rupees, so we read it as ₹${lakh} lakh.`,
      fix: "Confirm the amount with the applicant.",
      source: "rules",
    });
    investmentLakh = lakh;
  }
  if (investmentLakh !== null && investmentLakh > SANITY.investmentMaxLakh) {
    issues.push({
      code: "INVESTMENT_VERY_HIGH",
      severity: "block",
      field: "investmentLakh",
      message: `An investment of ₹${investmentLakh} lakh is far more than a store needs, so it may be a typing slip.`,
      fix: "Confirm the amount with the applicant before going ahead.",
      source: "rules",
    });
  }

  raw.experienceYears = cellText(get(cells, f.experienceYears));
  const expText = raw.experienceYears.trim().toLowerCase();
  const thisYear = new Date().getUTCFullYear();
  const yearMatch = expText.match(/\b(19[5-9]\d|20\d\d)\b/);
  const exp = /^(fresher|none|nil|no experience|new|no)$/.test(expText)
    ? { value: 0, issues: [] as Issue[], unreadable: false }
    : parseNumber(get(cells, f.experienceYears), "experienceYears", "Retail experience");
  issues.push(...exp.issues);
  let experienceYears = exp.value;
  // "since 2012", "from 2015" or a bare year: count the years from then.
  if (yearMatch && Number(yearMatch[1]) >= SANITY.experienceYearFrom && Number(yearMatch[1]) <= thisYear && (experienceYears === null || experienceYears >= SANITY.experienceYearFrom)) {
    experienceYears = thisYear - Number(yearMatch[1]);
    issues.push({
      code: "EXPERIENCE_FROM_YEAR",
      severity: "info",
      field: "experienceYears",
      message: `Retail experience "${raw.experienceYears}" read as about ${experienceYears} years.`,
      fix: "Confirm the number of years with the applicant.",
      source: "rules",
    });
  }
  if (experienceYears !== null && experienceYears < 0) experienceYears = null;
  if (exp.unreadable || (exp.value !== null && exp.value < 0)) {
    issues.push({
      code: "EXPERIENCE_UNREADABLE",
      severity: "info",
      field: "experienceYears",
      message: `We couldn't read retail experience ("${raw.experienceYears}"), so we counted it as 0 years.`,
      fix: "Ask how many years they have run or managed a shop.",
      source: "rules",
    });
  }

  raw.business = cellText(get(cells, f.business));
  const business = textOrNull(get(cells, f.business));

  raw.space = cellText(get(cells, f.space));
  const space = parseSpace(raw.space);

  const size = parseNumber(get(cells, f.sizeSqft), "sizeSqft", "Space size");
  raw.sizeSqft = cellText(get(cells, f.sizeSqft));
  issues.push(...size.issues);
  let sizeSqft = size.value;
  if (sizeSqft !== null && sizeSqft <= 0) sizeSqft = null;
  if (size.unreadable) {
    issues.push({
      code: "SIZE_UNREADABLE",
      severity: "info",
      field: "sizeSqft",
      message: `We couldn't read the space size ("${raw.sizeSqft}").`,
      fix: "Share the carpet area in sq ft.",
      source: "rules",
    });
  }

  raw.floor = cellText(get(cells, f.floor));
  const floor = parseFloor(raw.floor);
  if (raw.floor && !floor) {
    issues.push({
      code: "FLOOR_UNREADABLE",
      severity: "info",
      field: "floor",
      message: `We couldn't read the floor ("${raw.floor}"), so we treated it as not known.`,
      source: "rules",
    });
  }

  raw.targetMonths = cellText(get(cells, f.targetMonths));
  let targetMonths: number | null = null;
  if (!raw.targetMonths) {
    issues.push({
      code: "TARGET_MISSING",
      severity: "info",
      field: "targetMonths",
      message: "No target launch date was given, so we planned on our standard timeline.",
      source: "rules",
    });
  } else if (TARGET_ASAP.test(raw.targetMonths)) {
    targetMonths = 1;
    issues.push({
      code: "TARGET_ASAP",
      severity: "info",
      field: "targetMonths",
      message: `Target launch "${raw.targetMonths}" read as 1 month.`,
      source: "rules",
    });
  } else {
    const t = parseNumber(get(cells, f.targetMonths), "targetMonths", "Target launch");
    issues.push(...t.issues);
    targetMonths = t.value !== null && t.value >= 0 ? t.value : null;
    if (targetMonths === null) {
      issues.push({
        code: "TARGET_MISSING",
        severity: "info",
        field: "targetMonths",
        message: `We couldn't read the target launch ("${raw.targetMonths}"), so we planned on our standard timeline.`,
        source: "rules",
      });
    }
  }

  raw.language = cellText(get(cells, f.language));
  let language = parseLanguage(raw.language);
  if (!language) {
    issues.push({
      code: "LANGUAGE_DEFAULTED",
      severity: "info",
      field: "language",
      message: raw.language
        ? `We don't offer training in "${raw.language}" yet, so we chose English.`
        : "No preferred language was given, so we chose English.",
      source: "rules",
    });
    language = "English";
  }

  raw.notes = cellText(get(cells, f.notes));
  const notes = textOrNull(get(cells, f.notes));

  return {
    id,
    originalId: id,
    rowNumber,
    name,
    city,
    cityRaw: cityText || null,
    state: textOrNull(stateCell),
    pin,
    investmentLakh,
    experienceYears,
    business,
    space,
    sizeSqft,
    floor,
    targetMonths,
    language,
    notes,
    raw,
    parseIssues: issues,
  };
}

function normCompare(v: unknown): string {
  return String(v ?? "")
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/\.0+$/, "");
}

function isExampleApp(cells: Cell[], map: ColumnMap<AppColumn>): boolean {
  const f = map.fields;
  let city: Cell = get(cells, f.city);
  let state: Cell = get(cells, f.state);
  let pin: Cell = get(cells, f.pin);
  if (map.combined !== null) {
    const c = splitCombined(get(cells, map.combined));
    if (f.city === undefined) city = c.city;
    if (f.state === undefined) state = c.state;
    if (f.pin === undefined) pin = c.pin;
  }
  const values = [
    get(cells, f.id), get(cells, f.name), city, state, pin, get(cells, f.investmentLakh), get(cells, f.experienceYears),
    get(cells, f.business), get(cells, f.space), get(cells, f.sizeSqft), get(cells, f.floor), get(cells, f.targetMonths),
    get(cells, f.language), get(cells, f.notes),
  ];
  return values.every((v, i) => normCompare(v) === normCompare(TEMPLATE_EXAMPLE_APP[i]));
}

export function normalizeApplications(sheet: RawSheet, map: ColumnMap<AppColumn>) {
  const applications: Application[] = [];
  const skipped: SkippedRow[] = [];
  const notes: string[] = [];
  let example: Application | null = null;
  const seenIds = new Map<string, number>();

  for (const row of sheet.rows) {
    if (!example && applications.length === 0 && isExampleApp(row.cells, map)) {
      example = normalizeApplicationRow(row.cells, map, row.rowNumber);
      continue;
    }
    // A row with only an ID and nothing else is noise from a pre-filled template.
    const meaningful = row.cells.filter((c, i) => i !== map.fields.id && c !== null && String(c).trim() !== "");
    if (meaningful.length === 0) {
      skipped.push({ sheet: sheet.name, row: row.rowNumber, reason: "Only an ID, no other details" });
      continue;
    }
    const app = normalizeApplicationRow(row.cells, map, row.rowNumber);
    const key = app.id.toUpperCase();
    if (seenIds.has(key)) {
      const firstRow = seenIds.get(key)!;
      app.id = `${app.originalId}#row${row.rowNumber}`;
      app.parseIssues.unshift({
        code: "DUPLICATE_ID",
        severity: "block",
        field: undefined,
        message: `Application ID ${app.originalId} is used twice (rows ${firstRow} and ${row.rowNumber}). We kept row ${firstRow} as ${app.originalId} and named this one ${app.id}.`,
        fix: "Give this application its own ID, or remove it if it's a repeat.",
        source: "rules",
      });
    } else seenIds.set(key, row.rowNumber);
    applications.push(app);
  }
  if (example) notes.push(`Skipped the template's example row (${example.originalId} ${example.name ?? ""}).`.trim());
  return { applications, example, skipped, notes };
}

// ---------- territories ----------

function isExampleTerritory(t: Territory): boolean {
  const [id, city, state, pins, tier, slots, priority] = TEMPLATE_EXAMPLE_TERRITORY;
  return (
    normCompare(t.originalId) === normCompare(id) &&
    normCompare(t.raw.city) === normCompare(city) &&
    normCompare(t.raw.state) === normCompare(state) &&
    t.pins.join(",") === pins &&
    String(t.tier) === tier &&
    normCompare(t.raw.slots) === normCompare(slots) &&
    t.priority === priority
  );
}

export function normalizeTerritories(sheet: RawSheet, map: ColumnMap<TerritoryColumn>) {
  const f = map.fields;
  const territories: Territory[] = [];
  const skipped: SkippedRow[] = [];
  const notes: string[] = [];
  let example: Territory | null = null;
  const seen = new Map<string, number>();

  for (const row of sheet.rows) {
    const cells = row.cells;
    const issues: Issue[] = [];
    let cityText = cellText(get(cells, f.city));
    let stateText = cellText(get(cells, f.state));
    if (map.combined !== null) {
      const parts = cellText(get(cells, map.combined)).split(/[·|,/•]+/).map((s) => s.trim());
      if (!cityText) cityText = parts.find((p) => parseCity(p)) ?? parts[0] ?? "";
      if (!stateText) stateText = parts.find((p) => /karnataka/i.test(p)) ?? "";
    }
    const id = cellText(get(cells, f.id)) || `TER-ROW${row.rowNumber}`;
    const city = parseCity(cityText);
    const pinsCell = get(cells, f.pins);
    const { pins, dropped } = parsePinList(pinsCell);
    if (dropped.length) {
      issues.push({
        code: "TERRITORY_PIN_UNREADABLE",
        severity: "info",
        message: `Ignored ${dropped.length === 1 ? "a value" : "values"} that isn't a 6-digit pin: ${dropped.join(", ")}.`,
        source: "rules",
      });
    }
    const tierText = cellText(get(cells, f.tier));
    let tier = parseTier(tierText);
    if (!tier) {
      tier = cityTier(city);
      if (tier)
        issues.push({ code: "TIER_FROM_CITY", severity: "info", message: `Tier not given; used Tier ${tier} for ${city}.`, source: "rules" });
    } else if (city && cityTier(city) !== tier) {
      issues.push({
        code: "TIER_MISMATCH",
        severity: "info",
        message: `Tier ${tier} given, but ${city} is Tier ${cityTier(city)} in our list. We used Tier ${tier} as written.`,
        source: "rules",
      });
    }
    const slotsRaw = get(cells, f.slots);
    const slotsN = parseNumber(slotsRaw, "targetMonths", "Open slots");
    let openSlots = slotsN.value !== null ? Math.max(0, Math.floor(slotsN.value)) : 0;
    if (slotsN.value === null) {
      issues.push({ code: "SLOTS_UNREADABLE", severity: "info", message: `Open slots "${cellText(slotsRaw)}" couldn't be read; counted as 0.`, source: "rules" });
      openSlots = 0;
    }
    const prioText = cellText(get(cells, f.priority));
    let priority = parsePriority(prioText);
    if (!priority) {
      priority = "Medium";
      issues.push({ code: "PRIORITY_DEFAULTED", severity: "info", message: "Priority not given; treated as Medium.", source: "rules" });
    }
    const pinsOutsideCity = city ? pins.filter((p) => !p.startsWith(CITIES[city].prefix)) : [];
    if (pinsOutsideCity.length) {
      issues.push({
        code: "TERRITORY_PIN_OTHER_CITY",
        severity: "info",
        message: `Pin${pinsOutsideCity.length > 1 ? "s" : ""} ${pinsOutsideCity.join(", ")} ${pinsOutsideCity.length > 1 ? "don't" : "doesn't"} start with ${city}'s ${CITIES[city!].prefix}.`,
        source: "rules",
      });
    }
    if (!pins.length) {
      skipped.push({ sheet: sheet.name, row: row.rowNumber, reason: `Territory ${id} has no readable pin codes` });
    }
    const t: Territory = {
      id,
      originalId: id,
      rowNumber: row.rowNumber,
      city,
      state: stateText || null,
      pins,
      tier,
      openSlots,
      priority,
      raw: { city: cityText, state: stateText, pins: cellText(pinsCell), tier: tierText, slots: cellText(slotsRaw), priority: prioText },
      parseIssues: issues,
    };
    if (!example && territories.length === 0 && isExampleTerritory(t)) {
      example = t;
      continue;
    }
    if (!pins.length) continue;
    const key = id.toUpperCase();
    if (seen.has(key)) {
      t.id = `${id}#row${row.rowNumber}`;
      notes.push(`Territory ID ${id} appears twice (rows ${seen.get(key)} and ${row.rowNumber}); the second is called ${t.id}.`);
    } else seen.set(key, row.rowNumber);
    territories.push(t);
  }
  if (example) notes.push(`Skipped the template's example territory (${example.originalId} ${example.city ?? ""}).`);
  return { territories, example, skipped, notes };
}

// ---------- existing stores ----------

export function normalizeStores(sheet: RawSheet | null, map: ColumnMap<StoreColumn> | null) {
  const skipped: SkippedRow[] = [];
  const notes: string[] = [];
  const stores: Store[] = [];
  if (sheet && map) {
    const f = map.fields;
    for (const row of sheet.rows) {
      let pinCell = get(row.cells, f.pin);
      let cityText = cellText(get(row.cells, f.city));
      if (map.combined !== null) {
        const c = splitCombined(get(row.cells, map.combined));
        if (f.pin === undefined) pinCell = c.pin;
        if (!cityText) cityText = c.city;
      }
      const pin = parsePin(pinCell);
      if (!pin) {
        skipped.push({ sheet: sheet.name, row: row.rowNumber, reason: "Existing store without a valid pin" });
        continue;
      }
      const opened = parseNumber(get(row.cells, f.opened), "targetMonths", "Opened").value;
      stores.push({
        id: cellText(get(row.cells, f.id)) || `ST-ROW${row.rowNumber}`,
        city: parseCity(cityText) ?? null,
        pin,
        opened: opened !== null ? Math.round(opened) : null,
      });
    }
  }
  if (stores.length) return { stores, source: "file" as const, skipped, notes };
  notes.push("The Existing stores sheet was missing or empty, so we used the brand's 10 known stores.");
  return { stores: BUILTIN_STORES.map((s) => ({ ...s })), source: "builtin" as const, skipped, notes };
}

export { CITY_LIST };
