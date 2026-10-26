// Rules-first understanding of command-bar messages (SPEC §11). Pure: no AI, no React.
// The AI intent parser (when available) produces the same Intent shapes, validated with zod.
import { CITIES, CITY_ALIASES, cityForPin } from "./config";
import { parseFloor } from "./normalize";
import type { AppFields, City, EngineResult, Priority, Status, TerritoryChange } from "./types";
import { findNamedApplicants, normaliseDigits } from "./names";

export type QueryKind = "list_status" | "territory" | "pin" | "next_in_line" | "summary" | "gaps" | "actions";

export type Intent =
  | { kind: "explain"; appId: string; askedStatus?: Status | null; mentionsMoney?: boolean; focus?: "next" | "why" }
  | { kind: "update_app"; appId: string; changes: Partial<AppFields>; resolve?: string[]; notes: string[] }
  | { kind: "withdraw"; appId: string }
  | { kind: "reinstate"; appId: string }
  | { kind: "update_terr"; territoryId: string; changes: TerritoryChange; relativeSlots?: number }
  | { kind: "add_store"; pin: string; storeId?: string }
  | { kind: "what_if"; inner: Intent[] }
  | { kind: "query"; query: QueryKind; status?: Status; territoryId?: string; pin?: string }
  | { kind: "explain_terr"; territoryId: string }
  | { kind: "compare"; appIds: [string, string] }
  | { kind: "add_app"; id: string; fields: Partial<AppFields>; raw: Record<string, string> }
  | { kind: "override"; appId: string; status: Status; reason: string | null; pin?: string }
  | { kind: "clear_override"; appId: string }
  | { kind: "undo" }
  | { kind: "not_found"; id: string; suggestion: string | null }
  | { kind: "lookup"; appIds: string[]; asked: string }
  | { kind: "unknown"; clarification: string };

export interface ParseResult {
  intents: Intent[];
  /** Low means the rules weren't sure; the AI parser may be asked to try. */
  confidence: "high" | "low";
}

const APP_RE = /\bAPP[-\s]?(\d{1,4})(?:#row\d+)?\b/gi;
const TER_RE = /\bTER[-\s]?(\d{1,3})\b/gi;
const PIN_RE = /\b(\d{6})\b/g;

function normAppId(n: string): string {
  return `APP-${n.padStart(3, "0")}`;
}
function normTerId(n: string): string {
  return `TER-${n.padStart(2, "0")}`;
}

function levenshtein(a: string, b: string): number {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...new Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return dp[a.length][b.length];
}

export function closestId(id: string, ids: string[]): string | null {
  let best: string | null = null;
  let bestD = Infinity;
  for (const c of ids) {
    const d = levenshtein(id.toUpperCase(), c.toUpperCase());
    if (d < bestD || (d === bestD && best !== null && c < best)) {
      best = c;
      bestD = d;
    }
  }
  return bestD <= 2 ? best : null;
}

function resolveAppId(raw: string, result: EngineResult): string {
  const n = raw.replace(/\D/g, "");
  const candidates = [normAppId(n), `APP-${n}`];
  const known = [...result.appOrder, ...result.withdrawn.map((w) => w.id)];
  return candidates.find((c) => known.includes(c)) ?? candidates[0];
}
function resolveTerId(raw: string, result: EngineResult): string {
  const n = raw.replace(/\D/g, "");
  const candidates = [normTerId(n), `TER-${n}`, `TER-${n.padStart(3, "0")}`];
  return candidates.find((c) => result.territoryById[c]) ?? candidates[0];
}

const STATUS_WORDS: [RegExp, Status][] = [
  [/\bon[\s-]?hold\b|\bheld\b/i, "On hold"],
  [/\bwait[\s-]?list(ed)?\b|waiting list/i, "Waitlisted"],
  [/\bdeclined?\b|\brejected?\b/i, "Declined"],
  [/\bconditional(ly)?\b|with conditions/i, "Conditional"],
  [/\bapproved?\b|\baccepted\b/i, "Approved"],
];

function statusIn(text: string): Status | null {
  for (const [re, s] of STATUS_WORDS) if (re.test(text)) return s;
  return null;
}

function findCity(text: string): City | null {
  const lower = ` ${text.toLowerCase().replace(/[^a-z\s-]/g, " ")} `;
  for (const [alias, city] of Object.entries(CITY_ALIASES)) {
    if (alias.length < 4) continue;
    if (new RegExp(`\\b${alias}\\b`).test(lower.replace(/-/g, ""))) return city;
    if (new RegExp(`\\b${alias}\\b`).test(lower)) return city;
  }
  return null;
}

const QUESTION =
  /^(why|what|how|who|which|when|where|tell|explain|show|list|is|are|does|did|can|could|should|give|find|kya|kyu|kyon|kaise|kab|kaun|kahan|batao|bataiye|bata)\b|\b(kyu|kyon|kyun|kya|kaise|batao|bataiye|bata do|bata sakte|bataa|yaake|yaak|enu|yaaru|heli|helu|status)\b|(क्या|क्यों|क्यूं|कैसे|कौन|बताओ|बताइए|बता|ಯಾಕೆ|ಏನು|ಯಾರು|ಹೇಳಿ|ಏಕೆ)|\?\s*$/i;

/** "What's the application number of …", "… ka application number", "ID of …": asking who someone is. */
const LOOKUP =
  /\b(application|app|aavedan|arji)\s*(number|no\.?|id|sankhya|nambar|#)|\bid of\b|\bnumber of\b|\bwhich application\b|\b(find|search|look up|lookup|dhundo|dhoondo)\b|(आवेदन|एप्लीकेशन|ऐप्लिकेशन)\s*(नंबर|संख्या)|नंबर|ಅರ್ಜಿ\s*ಸಂಖ್ಯೆ|ಸಂಖ್ಯೆ/i;

/** Field changes described in free text, relative to the application's current values. */
export function extractChanges(text: string, current: Partial<AppFields> | null, opts: { forNewApp?: boolean } = {}): { changes: Partial<AppFields>; notes: string[]; resolve: string[] } {
  const t = text.toLowerCase();
  const changes: Partial<AppFields> = {};
  const notes: string[] = [];
  const resolve: string[] = [];

  // Floor
  if (/ground[\s-]?floor|\bground\b|\bgf\b/.test(t)) changes.floor = "Ground";
  else if (/\bmall\b/.test(t)) changes.floor = "Mall unit";
  else if (/upper[\s-]?floor|first[\s-]?floor|1st[\s-]?floor|second[\s-]?floor|\bupstairs\b/.test(t)) changes.floor = "Upper";
  else {
    const f = t.match(/floor\s*(?:is|:)?\s*([a-z\s]+)/);
    if (f) {
      const pf = parseFloor(f[1]);
      if (pf) changes.floor = pf;
    }
  }

  // Space status
  const lostSpace = /(lost|gave up|no longer has|doesn'?t have|does not have|no) (the |a |his |her |their )?(space|shop|premises|unit)/.test(t);
  if (lostSpace) changes.space = "Not yet identified";
  else if (/\bowns?\b|\bowned\b|\bown (shop|space|building|premises)\b|my own/.test(t) && /(shop|space|building|premises|unit|store|property|owns|owned)/.test(t)) changes.space = "Owned";
  else if (/\brent(ed|s|ing)?\b|\blease[ds]?\b|\bleasing\b/.test(t)) changes.space = "Rented";
  else if (/(found|secured|got|has|have|signed|finali[sz]ed|identified|located|confirm(s|ed)?)\b[^.]{0,30}\b(shop|space|unit|premises|location|place|store)/.test(t)) {
    if (opts.forNewApp || !current || !current.space || current.space === "Not yet identified") {
      changes.space = "Rented";
      notes.push("Assumed the space is rented; confirm whether it's owned.");
    }
  }

  // Size
  const size = t.match(/(\d{2,5}(?:\.\d+)?)\s*(?:sq\.?\s*ft|sqft|sq\.?\s*feet|square\s*f(?:ee|oo)t|sft)/);
  if (size) changes.sizeSqft = Number(size[1]);

  // Investment (₹ lakh or crore)
  const inv = t.match(/(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)\s*(lakhs?|lacs?|lakh|l\b|crores?|cr\b)/);
  if (inv) {
    let amount = Number(inv[1]) * (/cr/.test(inv[2]) ? 100 : 1);
    const relative = /\b(more|additional|extra|another|raised|top[\s-]?up|added|increase[ds]? by|plus)\b/.test(t) && !/\b(total|now has|to)\b\s*(?:₹|rs\.?)?\s*\d/.test(t);
    if (relative && current?.investmentLakh != null && current.investmentLakh > 0) {
      notes.push(`Added ₹${amount} lakh to the ₹${current.investmentLakh} lakh on file.`);
      amount = current.investmentLakh + amount;
    }
    changes.investmentLakh = Math.round(amount * 100) / 100;
  }

  // Experience
  const exp = t.match(/(\d{1,2})\s*\+?\s*(?:years?|yrs?)\b[^.,;]{0,25}(?:experience|retail|running|in business|of business)/) ?? t.match(/experience\s*(?:of|is|:)?\s*(\d{1,2})\s*(?:years?|yrs?)/);
  if (exp) changes.experienceYears = Number(exp[1]);
  else if (/\bno (retail )?experience\b|\bfresher\b/.test(t)) changes.experienceYears = 0;

  // Target launch
  const target = t.match(/(?:open|launch|target|start)[^.,;]{0,25}?(?:in|within|by)\s*(\d{1,2})\s*months?/) ?? t.match(/(\d{1,2})\s*months?\s*(?:target|to open|to launch)/);
  if (target) changes.targetMonths = Number(target[1]);

  // Language
  const lang = t.match(/\b(kannada|hindi|english)\b/);
  if (lang && (opts.forNewApp || /language|prefers?|speaks?|training in/.test(t))) changes.language = (lang[1][0].toUpperCase() + lang[1].slice(1)) as AppFields["language"];

  // Pin / city
  const pins = [...text.matchAll(PIN_RE)].map((m) => m[1]);
  const city = findCity(text);
  if (pins.length && (opts.forNewApp || /\bpin\b|pincode|pin code|move[ds]? to|moving to|relocat|instead|new (pin|location|area)|different pin|shift(ed|ing)? to/.test(t))) {
    changes.pin = pins[pins.length - 1];
    const pc = cityForPin(changes.pin);
    if (city) changes.city = city;
    else if (pc && current?.city && pc !== current.city && !opts.forNewApp) {
      changes.city = pc;
      notes.push(`Pin ${changes.pin} is in ${pc}, so the city was updated to ${pc}.`);
    } else if (pc && opts.forNewApp) changes.city = pc;
  } else if (city && (opts.forNewApp || /\bcity\b|move[ds]? to|moving to|open in|wants?|instead|confirm|stay/.test(t))) {
    changes.city = city;
  }

  // Confirmations that resolve contradictions without changing data.
  if (/confirm|verified|checked|correct|stays?|staying|sticking|will open in/.test(t)) {
    if (city && current?.city === city) resolve.push("LOCATION_CONTRADICTION");
    if (changes.city && current?.city === changes.city) delete changes.city;
  }
  if (/not a (duplicate|repeat)|different (person|applicant)|separate application|two different/.test(t)) resolve.push("DUPLICATE_APPLICATION");
  if (/(experience|years).*(verified|confirmed|checked)|(verified|confirmed|checked).*(experience|years)/.test(t) && changes.experienceYears !== undefined) resolve.push("EXPERIENCE_VERIFY");
  if (/(will|to) (run|manage) (it|the store) (herself|himself|themselves|personally|full[\s-]?time)|full[\s-]?time operator|quit (his|her|their) job|leave (his|her|their) job/.test(t)) {
    resolve.push("ABSENTEE_OWNER");
  }

  // Drop no-op changes.
  if (current) {
    for (const k of Object.keys(changes) as (keyof AppFields)[]) if (current[k] === changes[k] && k !== "space") delete changes[k];
    if (changes.space && current.space === changes.space && !changes.sizeSqft && !changes.floor) delete changes.space;
  }
  return { changes, notes, resolve };
}

const UPDATE_HINT = /(found|secured|got|has now|now has|moved|move|shift|confirm|owns?|rent|lease|floor|sq\s*ft|sqft|lakh|crore|years|experience|pin|language|prefers|target|months|investment|capital|raised|arranged|loan|withdr|pulled out|backed out|not interested|dropped out|space|shop|budget|ab\b|hai\b)/i;

/** Split a message into clauses, each with its own IDs: "APP-012 found a ground floor and APP-017 withdrew". */
function splitClauses(text: string): string[] {
  const parts = text.split(/\s*(?:;|\.\s+|,\s*(?:and\s+)?(?=(?:APP|TER)[-\s]?\d)|\band\s+(?=(?:APP|TER)[-\s]?\d)|\balso\b)\s*/i).filter((p) => p.trim());
  const merged: string[] = [];
  for (const p of parts) {
    if (merged.length && !/(APP|TER)[-\s]?\d/i.test(p) && !/\d{6}/.test(p)) merged[merged.length - 1] += `. ${p}`;
    else merged.push(p);
  }
  return merged.length ? merged : [text];
}

export function parseMessage(raw: string, result: EngineResult): ParseResult {
  // Spoken or typed in Hindi or Kannada digits, or "application 7" instead of "APP-007".
  const text = normaliseDigits(raw.trim().slice(0, 1000)).replace(/\b(?:application|app)\s*(?:number|no\.?|id|#)?\s*(\d{1,4})\b/gi, "APP-$1");
  const t = text.toLowerCase();

  // Applicants named instead of numbered: "Why is Suresh Gowda on hold?", "Suresh Gowda ka application number kya hai?"
  if (text && !APP_RE.test(text)) {
    APP_RE.lastIndex = 0;
    const named = findNamedApplicants(text, result);
    if (named.length) {
      const leftover = named.reduce((s, m) => s.replace(m.span, " "), text).replace(/[\s?.!,]+/g, " ").trim();
      if (LOOKUP.test(text) || !leftover || named.length > 1 && !/\b(compare|vs|versus|better|difference)\b/i.test(text)) {
        return { intents: [{ kind: "lookup", appIds: named.map((m) => m.appId), asked: named.map((m) => m.span).join(", ") }], confidence: "high" };
      }
      const withIds = named.reduce((s, m) => s.replace(m.span, m.appId), text);
      return parseMessage(withIds, result);
    }
  }
  APP_RE.lastIndex = 0;
  if (!text) return { intents: [{ kind: "unknown", clarification: "Type a question about a decision, or tell me something new about an applicant." }], confidence: "high" };

  if (/^(undo|undo (that|the last (change|update))|revert|go back)\b/.test(t)) return { intents: [{ kind: "undo" }], confidence: "high" };

  const appIdsRaw = [...text.matchAll(APP_RE)].map((m) => m[1]);
  const appIds = [...new Set(appIdsRaw.map((n) => resolveAppId(n, result)))];
  const terIds = [...new Set([...text.matchAll(TER_RE)].map((m) => resolveTerId(m[1], result)))];
  const pins = [...new Set([...text.matchAll(PIN_RE)].map((m) => m[1]))];
  const known = new Set(result.appOrder);
  const withdrawnIds = new Set(result.withdrawn.map((w) => w.id));

  // New applicant
  if (/\bnew (applicant|application)\b|\badd (an? )?(applicant|application)\b/.test(t)) {
    const idMatch = text.match(/\bAPP[-\s]?(\d{1,4})\b/i);
    const id = idMatch ? normAppId(idMatch[1]) : nextAppId(result);
    const afterId = idMatch ? text.slice(text.indexOf(idMatch[0]) + idMatch[0].length) : text.replace(/^.*?(applicant|application)\s*:?/i, "");
    const name = afterId
      .split(/[,;]/)
      .map((s) => s.trim())
      .find((s) => /^[A-Za-z][A-Za-z .'-]{1,40}$/.test(s) && !findCity(s) && !/(lakh|years|rented|owned|floor|sq|kannada|hindi|english)/i.test(s));
    const { changes } = extractChanges(text, null, { forNewApp: true });
    const fields: Partial<AppFields> = { ...changes, name: name ?? null, state: "Karnataka" };
    const biz = text.match(/(?:runs|owns|running|ran)\s+(?:a|an)\s+([a-z\s]+?)(?:[,;.]|$)/i);
    if (biz) fields.business = `Runs a ${biz[1].trim()}`;
    else if (/\bretail\b/i.test(text) && fields.experienceYears) fields.business = "Retail experience";
    return { intents: [{ kind: "add_app", id, fields, raw: { message: text } }], confidence: name ? "high" : "low" };
  }

  // Unknown application IDs → "did you mean"
  for (const id of appIds) {
    if (!known.has(id) && !withdrawnIds.has(id)) {
      return { intents: [{ kind: "not_found", id, suggestion: closestId(id, result.appOrder) }], confidence: "high" };
    }
  }
  for (const id of terIds) {
    if (!result.territoryById[id]) {
      return { intents: [{ kind: "not_found", id, suggestion: closestId(id, Object.keys(result.territoryById)) }], confidence: "high" };
    }
  }

  // Compare
  if (appIds.length === 2 && /\b(compare|vs\.?|versus|difference between|better|who should get)\b/.test(t)) {
    return { intents: [{ kind: "compare", appIds: [appIds[0], appIds[1]] }], confidence: "high" };
  }

  // What-if previews
  if (/\bwhat if\b|\bsuppose\b|\bimagine\b|\bhypothetically\b|\bif .* (had|has|were|was)\b/.test(t)) {
    const inner = parseUpdates(text.replace(/\bwhat if\b|\bsuppose\b|\bimagine\b|\bhypothetically\b/gi, ""), appIds, terIds, pins, result);
    if (inner.length) return { intents: [{ kind: "what_if", inner }], confidence: "high" };
  }

  // Manager overrides: "Approve APP-018 anyway, …", "Decline APP-005 because …"
  const overrideVerb = t.match(/^(please\s+)?(approve|accept|decline|reject|hold|put .* on hold|waitlist|override)\b/) ?? (/\banyway\b|\boverride\b/.test(t) ? t.match(/\b(approve|decline|reject|waitlist|hold)\b/) : null);
  if (overrideVerb && appIds.length === 1 && !QUESTION.test(text.replace(/\?\s*$/, "")) ) {
    const verb = overrideVerb[2] ?? overrideVerb[1];
    const status: Status = /approve|accept|override/.test(verb) ? (/condition/.test(t) ? "Conditional" : "Approved") : /decline|reject/.test(verb) ? "Declined" : /waitlist/.test(verb) ? "Waitlisted" : "On hold";
    const reasonMatch = text.match(/\b(?:anyway|because|since|as|reason:?|due to)\b[,:\s-]*(.+)$/i) ?? text.match(new RegExp(`${appIdsRaw[0]}[^,]*,\\s*(.+)$`, "i"));
    let reason = reasonMatch ? reasonMatch[1].trim().replace(/^[,:\s-]+/, "") : null;
    if (reason && reason.split(/\s+/).length < 3) reason = null;
    const pin = pins.find((p) => new RegExp(`(at|on|in|pin)\\s*${p}`, "i").test(text));
    return { intents: [{ kind: "override", appId: appIds[0], status, reason, pin }], confidence: "high" };
  }
  if (/\b(remove|clear|undo|cancel) (the )?(manager )?(override|decision)\b/.test(t) && appIds.length === 1) {
    return { intents: [{ kind: "clear_override", appId: appIds[0] }], confidence: "high" };
  }

  // Queries without an application ID
  if (!appIds.length) {
    if (/next in line|who('?s| is) next|waitlist/.test(t) && terIds.length) return { intents: [{ kind: "query", query: "next_in_line", territoryId: terIds[0] }], confidence: "high" };
    if (terIds.length && (QUESTION.test(text) || /explain|why|go to|went to|who got|winners|slots?/.test(t)) && !/\d+\s*(open\s*)?slots?|slots?\s*(to|=|is|are)\s*\d|add (a |one )?slot|one more slot|no (open )?slots|priority|add pin|remove pin/.test(t)) {
      return { intents: [{ kind: "explain_terr", territoryId: terIds[0] }], confidence: "high" };
    }
    if (pins.length && /compet|who (wants|asked|applied)|contest|fight|wanted|who('?s| is) (on|at|in)|pin\b.*\?/.test(t) && !/new store|store (has )?opened|opened/.test(t)) {
      return { intents: [{ kind: "query", query: "pin", pin: pins[0] }], confidence: "high" };
    }
    if (/need(s)? partners|unfilled|empty slots|open slots left|still (need|have)|recruit|white ?space|gaps?\b|free slots/.test(t)) return { intents: [{ kind: "query", query: "gaps" }], confidence: "high" };
    if (/today|to-?do|actions?|what should (the team|we|i) do|work list|tasks?/.test(t)) return { intents: [{ kind: "query", query: "actions" }], confidence: "high" };
    const st = statusIn(t);
    if (st && /\b(list|show|which|who|all|how many|everyone|applications?|applicants)\b/.test(t)) return { intents: [{ kind: "query", query: "list_status", status: st }], confidence: "high" };
    if (/summary|overview|how many|status of (the )?file|overall|totals?/.test(t)) return { intents: [{ kind: "query", query: "summary" }], confidence: "high" };
  }

  // Updates (possibly several), or explanations
  const clauses = splitClauses(text);
  const intents: Intent[] = [];
  let unsure = false;
  for (const clause of clauses) {
    const cApps = [...new Set([...clause.matchAll(APP_RE)].map((m) => resolveAppId(m[1], result)))];
    const cTers = [...new Set([...clause.matchAll(TER_RE)].map((m) => resolveTerId(m[1], result)))];
    const cPins = [...new Set([...clause.matchAll(PIN_RE)].map((m) => m[1]))];
    const cl = clause.toLowerCase();
    const isQuestion = QUESTION.test(clause) || /^(why|explain|tell me|what about|how come)/i.test(clause.trim());
    if (cApps.length && isQuestion && !/\bnow\b|has (now )?found|withdr/.test(cl)) {
      for (const id of cApps)
        intents.push({
          kind: "explain",
          appId: id,
          askedStatus: /didn'?t|\bnot\b|n't/i.test(clause) ? null : statusIn(clause),
          mentionsMoney: /money|invest|capital|lakh|rich|funds?|budget/.test(t),
          focus: /need to do|next steps?|what next|what should .* do/.test(cl) ? "next" : "why",
        });
      continue;
    }
    const ups = parseUpdates(clause, cApps, cTers, cPins, result);
    if (ups.length) intents.push(...ups);
    else if (cApps.length) {
      // Bare mention ("APP-003") → explain.
      if (!UPDATE_HINT.test(clause)) for (const id of cApps) intents.push({ kind: "explain", appId: id, askedStatus: null, mentionsMoney: false, focus: "why" });
      else unsure = true;
    } else unsure = true;
  }
  if (intents.length) return { intents, confidence: unsure ? "low" : "high" };
  return {
    intents: [
      {
        kind: "unknown",
        clarification:
          "I didn't catch that. Try “Why is APP-007 on hold?”, “APP-012 has found a ground-floor space”, “TER-09 now has 1 open slot” or “Who is next in line for TER-05?”.",
      },
    ],
    confidence: "low",
  };
}

function parseUpdates(clause: string, apps: string[], ters: string[], pins: string[], result: EngineResult): Intent[] {
  const t = clause.toLowerCase();
  const out: Intent[] = [];

  // New existing store
  if (pins.length && /(new store|store (has |was |is )?(now )?open(ed)?|opened (a |our )?(new )?store|existing store (in|at|on)|we (now )?have a store)/.test(t)) {
    const sid = clause.match(/\bST[-\s]?(\d{1,3})\b/i);
    for (const p of pins) out.push({ kind: "add_store", pin: p, storeId: sid ? `ST-${sid[1].padStart(2, "0")}` : undefined });
    return out;
  }

  // Territory changes
  for (const tid of ters) {
    const changes: TerritoryChange = {};
    let relativeSlots: number | undefined;
    const ter = result.territoryById[tid];
    const abs = t.match(/(\d+)\s*(?:open\s*|new\s*|more\s*)?slots?/) ?? t.match(/slots?\s*(?:to|=|is|are|of)\s*(\d+)/);
    if (/\b(one more|another|an extra|add (a|one)|extra) slot/.test(t)) relativeSlots = 1;
    else if (/\bno (open )?slots\b|zero slots/.test(t)) changes.openSlots = 0;
    else if (abs) {
      if (/\b(more|additional|extra|add(ed)?)\b/.test(t) && !/\b(now|total)\b/.test(t)) relativeSlots = Number(abs[1]);
      else changes.openSlots = Number(abs[1]);
    }
    if (relativeSlots !== undefined && ter) changes.openSlots = ter.openSlots + relativeSlots;
    const pr = t.match(/\b(high|medium|low)\b\s*priority|priority\s*(?:to|is|=|:)?\s*(high|medium|low)\b/);
    if (pr) changes.priority = ((pr[1] ?? pr[2])[0].toUpperCase() + (pr[1] ?? pr[2]).slice(1)) as Priority;
    if (pins.length && /\b(add|include)\b/.test(t)) changes.pinsAdd = pins;
    if (pins.length && /\b(remove|drop|exclude)\b/.test(t)) changes.pinsRemove = pins;
    if (Object.keys(changes).length) out.push({ kind: "update_terr", territoryId: tid, changes, relativeSlots });
  }

  for (const id of apps) {
    if (/withdr|pulled out|backed out|not interested|dropped out|no longer interested|cancel(l)?ed (the |their |his |her )?application|quit/.test(t)) {
      out.push({ kind: "withdraw", appId: id });
      continue;
    }
    if (/\b(reinstate|back in|re-?join(ed)?|un-?withdraw|came back)\b/.test(t)) {
      out.push({ kind: "reinstate", appId: id });
      continue;
    }
    const current = result.applications[id] ?? null;
    const { changes, notes, resolve } = extractChanges(clause, current);
    if (Object.keys(changes).length || resolve.length) out.push({ kind: "update_app", appId: id, changes, notes, resolve });
  }
  return out;
}

function nextAppId(result: EngineResult): string {
  const nums = result.appOrder.map((id) => Number(id.replace(/\D/g, "")) || 0);
  return normAppId(String(Math.max(0, ...nums) + 1));
}

export function isQuestion(text: string): boolean {
  return QUESTION.test(text.trim());
}

export { CITIES };
