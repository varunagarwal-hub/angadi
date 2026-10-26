// Converts validated AI output into the same Intent shapes the rules parser produces,
// and grounds AI prose in the decision data. The AI never sets a status.
import type { z } from "zod";
import { cityForPin } from "../engine/config";
import type { Intent } from "../engine/intent";
import type { AppFields, Decision, EngineResult } from "../engine/types";
import { AiIntentSchema, EnrichSchema, ProseSchema, TranslateSchema, callAi } from "./client";
import type { AiSignal, Application } from "../engine/types";

type AiIntents = z.infer<typeof AiIntentSchema>;

function clean<T extends object>(o: T): Partial<T> {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined)) as Partial<T>;
}

export function aiToIntents(ai: AiIntents, r: EngineResult): Intent[] {
  const known = new Set(r.appOrder);
  const out: Intent[] = [];
  for (const i of ai.intents) {
    const appId = i.appId && known.has(i.appId) ? i.appId : null;
    const ter = i.territoryId && r.territoryById[i.territoryId] ? i.territoryId : null;
    const ch = clean(i.changes ?? {});
    switch (i.kind) {
      case "explain":
        if (appId) out.push({ kind: "explain", appId, askedStatus: i.status ?? null, focus: "why" });
        break;
      case "update_app":
      case "what_if": {
        if (!appId) break;
        const changes: Partial<AppFields> = {};
        for (const k of ["investmentLakh", "experienceYears", "space", "sizeSqft", "floor", "targetMonths", "pin"] as const) {
          if (ch[k] !== undefined) (changes as Record<string, unknown>)[k] = ch[k];
        }
        if (changes.pin && !/^\d{6}$/.test(changes.pin)) delete changes.pin;
        if (changes.pin) {
          const pc = cityForPin(changes.pin);
          if (pc) changes.city = pc;
        }
        if (!Object.keys(changes).length) break;
        const u: Intent = { kind: "update_app", appId, changes, notes: ["Understood with AI help; check the change below."] };
        out.push(i.kind === "what_if" ? { kind: "what_if", inner: [u] } : u);
        break;
      }
      case "withdraw":
        if (appId) out.push({ kind: "withdraw", appId });
        break;
      case "update_terr":
        if (ter && typeof ch.openSlots === "number") out.push({ kind: "update_terr", territoryId: ter, changes: { openSlots: ch.openSlots } });
        break;
      case "add_store":
        if (i.pin && /^\d{6}$/.test(i.pin)) out.push({ kind: "add_store", pin: i.pin });
        break;
      case "query":
        if (i.query) out.push({ kind: "query", query: i.query, territoryId: ter ?? undefined, pin: i.pin ?? undefined, status: i.status ?? undefined });
        break;
      case "explain_terr":
        if (ter) out.push({ kind: "explain_terr", territoryId: ter });
        break;
      case "compare":
        if (i.appIds && i.appIds.length === 2 && i.appIds.every((x) => known.has(x))) out.push({ kind: "compare", appIds: [i.appIds[0], i.appIds[1]] });
        break;
      case "override":
        if (appId && i.status) out.push({ kind: "override", appId, status: i.status, reason: i.reason && i.reason.split(/\s+/).length >= 3 ? i.reason : null, pin: i.pin ?? undefined });
        break;
      case "undo":
        out.push({ kind: "undo" });
        break;
      case "unknown":
        if (i.clarification) out.push({ kind: "unknown", clarification: i.clarification });
        break;
    }
  }
  return out;
}

export async function aiIntents(message: string, r: EngineResult): Promise<Intent[] | null> {
  const mentioned = [...message.matchAll(/APP[-\s]?\d+/gi)].map((m) => m[0].toUpperCase().replace(/\s/, "-"));
  const records = mentioned
    .filter((id) => r.applications[id])
    .map((id) => {
      const a = r.applications[id];
      return { id, name: a.name, city: a.city, pin: a.pin, investmentLakh: a.investmentLakh, experienceYears: a.experienceYears, space: a.space, sizeSqft: a.sizeSqft, floor: a.floor, status: r.decisions[id]?.status };
    });
  const res = await callAi(
    "intent",
    {
      message: message.slice(0, 1000),
      validAppIds: r.appOrder.slice(0, 600),
      // Names, so "Suresh Gowda" (in any script or spelling) can be mapped to an ID.
      applicants: r.appOrder.slice(0, 250).map((id) => `${id} ${r.applications[id]?.name ?? ""}`).join("; "),
      validTerritoryIds: Object.keys(r.territoryById),
      records,
    },
    AiIntentSchema,
  );
  if (!res) return null;
  const intents = aiToIntents(res, r);
  return intents.length ? intents : null;
}

/** Two-sentence summary grounded in the decision. Discarded if it mentions an ID or number not in the data. */
export async function aiProse(d: Decision, r: EngineResult): Promise<string | null> {
  const facts = {
    appId: d.appId,
    name: d.name,
    status: d.status,
    territoryId: d.territoryId,
    assignedPin: d.assignedPin,
    score: d.score,
    rank: d.rank,
    rankOf: d.rankOf,
    reasons: d.reasons.map((x) => x.text),
    whatWouldChange: d.unblock,
    pillars: d.pillars.map((p) => ({ label: p.label, points: p.points, max: p.max })),
  };
  const res = await callAi("prose", { decision: facts }, ProseSchema);
  if (!res) return null;
  const json = JSON.stringify(facts) + JSON.stringify(r.applications[d.appId]);
  const ids = res.text.match(/\b(APP|TER|ST)-[\w#]+/g) ?? [];
  const nums = res.text.match(/\d+(\.\d+)?/g) ?? [];
  if (ids.some((x) => !json.includes(x))) return null;
  if (nums.some((n) => !json.includes(n))) return null;
  if (!res.text.includes(d.status)) return null;
  return res.text.trim();
}

/** One batched enrichment call per upload (SPEC §5.6). Cached in sessionStorage by a hash of the rows. */
export async function enrich(apps: Application[]): Promise<Record<string, AiSignal> | null> {
  const rows = apps.map((a) => ({
    id: a.id,
    business: (a.business ?? "").slice(0, 300),
    notes: (a.notes ?? "").slice(0, 300),
    city: a.city,
    space: a.space,
    experienceYears: a.experienceYears,
  }));
  const key = `angadi-enrich-${hash(JSON.stringify(rows))}`;
  try {
    const cached = sessionStorage.getItem(key);
    if (cached) return JSON.parse(cached);
  } catch {
    /* storage unavailable */
  }
  // Small parallel batches keep each AI call fast; very large files skip enrichment.
  if (rows.length > 150) return null;
  const BATCH = 12;
  const batches: (typeof rows)[] = [];
  for (let i = 0; i < rows.length; i += BATCH) batches.push(rows.slice(i, i + BATCH));
  const results = await Promise.all(batches.map((b) => callAi("enrich", { applications: b }, EnrichSchema, 30000)));
  if (results.every((x) => !x)) return null;
  const valid = new Set(apps.map((a) => a.id));
  const out: Record<string, AiSignal> = {};
  for (const res of results) {
    if (!res) continue;
    for (const it of res.items) if (valid.has(it.id)) out[it.id] = { ...it, one_line_summary: it.one_line_summary.split(/\s+/).slice(0, 18).join(" ") };
  }
  try {
    sessionStorage.setItem(key, JSON.stringify(out));
  } catch {
    /* ignore */
  }
  return out;
}

function hash(s: string): string {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

const trCache = new Map<string, string[]>();

/**
 * Translate engine-written lines (headline, reasons, what would change) for the interface language.
 * A line is kept only if every number and ID in the English survives; otherwise the English is shown.
 */
export async function aiTranslate(lines: string[], lang: "hi" | "kn"): Promise<string[] | null> {
  const key = lang + "\u0000" + lines.join("\u0001");
  const hit = trCache.get(key);
  if (hit) return hit;
  const res = await callAi("translate", { lang, lines }, TranslateSchema, 15000);
  if (!res || res.lines.length !== lines.length) return null;
  const out = lines.map((src, i) => {
    const tr = res.lines[i]?.trim();
    const keep = src.match(/\b(APP|TER|ST)-[\w#]+|\d+(\.\d+)?/g) ?? [];
    return tr && keep.every((k) => tr.includes(k)) ? tr : src;
  });
  trCache.set(key, out);
  return out;
}
