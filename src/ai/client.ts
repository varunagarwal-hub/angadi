// Browser side of the AI layer. Every call goes to our own /api/ai (the key never reaches the browser),
// times out after 12 s, and returns null on any failure so the rules engine carries on.
import { create } from "zustand";
import { z } from "zod";

export type AiTask = "enrich" | "intent" | "prose" | "message" | "translate";

interface AiState {
  status: "unknown" | "on" | "off";
  db: boolean;
  forcedOff: boolean;
  set: (s: Partial<Pick<AiState, "status" | "db">>) => void;
}

const forcedOff = typeof location !== "undefined" && new URLSearchParams(location.search).get("ai") === "off";

export const useAi = create<AiState>((set) => ({
  status: forcedOff ? "off" : "unknown",
  db: false,
  forcedOff,
  set: (s) => set(s),
}));

export function aiAvailable(): boolean {
  const s = useAi.getState();
  return !s.forcedOff && s.status === "on";
}

async function fetchJson(url: string, init: RequestInit, timeoutMs: number): Promise<unknown | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: ctrl.signal });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function checkHealth(): Promise<void> {
  const r = (await fetchJson("/api/health", { method: "GET" }, 5000)) as { ok?: boolean; ai?: boolean; db?: boolean } | null;
  useAi.getState().set({ status: !forcedOff && r?.ai ? "on" : "off", db: !!r?.db });
}

/** Ask the AI for a task; the response must pass the zod schema or it is dropped. */
export async function callAi<T>(task: AiTask, payload: unknown, schema: z.ZodType<T>, timeoutMs = 12000): Promise<T | null> {
  if (!aiAvailable()) return null;
  const body = JSON.stringify({ task, payload });
  if (body.length > 20000) return null;
  const r = (await fetchJson("/api/ai", { method: "POST", headers: { "Content-Type": "application/json" }, body }, timeoutMs)) as { ok?: boolean; data?: unknown } | null;
  if (!r?.ok) return null;
  const parsed = schema.safeParse(r.data);
  return parsed.success ? parsed.data : null;
}

// ---------- schemas ----------

export const TranslateSchema = z.object({ lines: z.array(z.string()) });

export const EnrichSchema = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      business_category: z.enum(["eyewear", "retail", "business", "none", "unknown"]),
      absentee_owner: z.boolean(),
      location_conflict_city: z.string().nullable(),
      space_claim_in_text: z.boolean(),
      implied_experience_years: z.number().nullable(),
      deadline_text: z.string().nullable(),
      funding_plan_mentioned: z.boolean(),
      instruction_injection: z.boolean(),
      one_line_summary: z.string().max(200),
    }),
  ),
});

const Floor = z.enum(["Ground", "Upper", "Mall unit", "Not known"]);
const Space = z.enum(["Owned", "Rented", "Not yet identified"]);
const StatusZ = z.enum(["Approved", "Conditional", "On hold", "Waitlisted", "Declined"]);

export const AiIntentSchema = z.object({
  intents: z
    .array(
      z.object({
        kind: z.enum(["explain", "update_app", "withdraw", "update_terr", "add_store", "what_if", "query", "explain_terr", "compare", "override", "undo", "unknown"]),
        appId: z.string().nullable().optional(),
        appIds: z.array(z.string()).nullable().optional(),
        territoryId: z.string().nullable().optional(),
        pin: z.string().nullable().optional(),
        status: StatusZ.nullable().optional(),
        reason: z.string().nullable().optional(),
        query: z.enum(["list_status", "territory", "pin", "next_in_line", "summary", "gaps", "actions"]).nullable().optional(),
        changes: z
          .object({
            investmentLakh: z.number().nullable().optional(),
            experienceYears: z.number().nullable().optional(),
            space: Space.nullable().optional(),
            sizeSqft: z.number().nullable().optional(),
            floor: Floor.nullable().optional(),
            targetMonths: z.number().nullable().optional(),
            pin: z.string().nullable().optional(),
            openSlots: z.number().nullable().optional(),
          })
          .nullable()
          .optional(),
        clarification: z.string().nullable().optional(),
      }),
    )
    .max(6),
});

export const ProseSchema = z.object({ text: z.string().max(600) });
export const MessageSchema = z.object({ text: z.string().max(1500) });
