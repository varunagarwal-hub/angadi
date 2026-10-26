// The desk: what the expansion team has confirmed, kept across uploads (SPEC §15 extension, see DECISIONS_LOG).
// A confirmed partner's pin is taken in every later upload, so nobody can place a second store there by mistake,
// and their onboarding is tracked here task by task until the store opens.
// The browser keeps the desk in localStorage; a copy is saved to Neon (write-behind) so it survives a cleared browser.
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { addDays, addWeeks, daysBetween } from "../engine/dates";
import type { Application, Decision, EngineInput, Language, Store, Territory } from "../engine/types";

export type TaskStatus = "To do" | "In progress" | "Done" | "Blocked";
export const TASK_STATUSES: TaskStatus[] = ["To do", "In progress", "Done", "Blocked"];

export interface PartnerTask {
  id: string;
  label: string;
  owner: "Partner" | "Brand";
  due: string; // ISO date
  status: TaskStatus;
  /** Milestones come from the onboarding plan; the rest are actions (KYC, conditions). */
  milestone?: boolean;
  note?: string;
  doneAt?: string;
}

export interface LogEntry {
  at: string; // ISO timestamp
  text: string;
  kind: "confirm" | "task" | "note" | "status";
}

export interface ConfirmedPartner {
  /** Stable key for this confirmation. */
  key: string;
  /** Desk code used as the store ID in later uploads, e.g. CP-03. */
  code: string;
  appId: string;
  name: string;
  city: string | null;
  pin: string;
  territoryId: string | null;
  status: "Approved" | "Conditional";
  language: Language | null;
  confirmedAt: string;
  openingDate: string | null;
  sourceFile: string | null;
  /** Which upload it was confirmed in (so that upload doesn't block its own applicant). */
  uploadId: string;
  workspaceId: string | null;
  tasks: PartnerTask[];
  log: LogEntry[];
  /** Who on the team looks after this partner. */
  assignee?: string;
  /** Documents asked for and their state (older desks get the default list on first read). */
  docs?: PartnerDoc[];
  /** Expected monthly sales in ₹ lakh, from the decision's payback estimate. */
  planMonthlyLakh?: number | null;
  /** Actual monthly sales in ₹ lakh for months 1, 2 and 3 after opening. */
  sales?: (number | null)[];
  /** The partner link, if one was created; its checklist is shared with the partner. */
  partnerToken?: string;
}

export type DocStatus = "Not requested" | "Requested" | "Received" | "Verified";
export const DOC_STATUSES: DocStatus[] = ["Not requested", "Requested", "Received", "Verified"];

export interface PartnerDoc {
  key: string;
  label: string;
  status: DocStatus;
  at?: string;
}

const DOCS: [string, string][] = [
  ["pan", "PAN card"],
  ["gst", "GST registration"],
  ["bank", "Bank proof (cancelled cheque)"],
  ["address", "Address proof"],
  ["agreement", "Signed franchise agreement"],
  ["site", "Rent agreement or property papers"],
  ["trade", "Trade licence"],
  ["shop", "Shop and establishment registration"],
];

export function docsOf(p: ConfirmedPartner): PartnerDoc[] {
  return p.docs ?? DOCS.map(([key, label]) => ({ key, label, status: "Not requested" as DocStatus }));
}

export type HealthState = "Not open yet" | "Waiting for sales" | "Healthy" | "Watch" | "Needs help";

/** How the store is doing against the expected monthly sales: 90% or more is healthy, 70–90% watch, under 70% needs help. */
export function storeHealth(p: ConfirmedPartner): { state: HealthState; pct: number | null; months: number; advice: string } {
  const opened = p.tasks.find((t) => t.id === "open")?.status === "Done";
  const sales = (p.sales ?? []).filter((x): x is number => typeof x === "number");
  if (!opened && !sales.length) return { state: "Not open yet", pct: null, months: 0, advice: "Sales tracking starts when the store opens." };
  if (!sales.length || !p.planMonthlyLakh) return { state: "Waiting for sales", pct: null, months: sales.length, advice: "Add the first month's sales to see how the store is doing." };
  const pct = Math.round((sales.reduce((a, b) => a + b, 0) / sales.length / p.planMonthlyLakh) * 100);
  if (pct >= 90) return { state: "Healthy", pct, months: sales.length, advice: "On plan. Share what is working with nearby partners." };
  if (pct >= 70) return { state: "Watch", pct, months: sales.length, advice: "Below plan. Check footfall, local marketing and stock mix with the partner this month." };
  return { state: "Needs help", pct, months: sales.length, advice: "Well below plan. Schedule a visit from the area manager and a refresher on sales training." };
}

interface DeskState {
  deskId: string;
  partners: ConfirmedPartner[];
  /** True when the team's file already subtracts confirmed stores from its open slots. */
  slotsAlreadyCounted: boolean;
  updatedAt: string;
  /** The name of the person using this browser, for "My partners". */
  me: string;
  setMe: (name: string) => void;
  setAssignee: (key: string, name: string) => void;
  setDoc: (key: string, docKey: string, status: DocStatus) => void;
  setSales: (key: string, month: number, lakh: number | null) => void;
  setPartnerToken: (key: string, token: string) => void;
  confirm: (p: Omit<ConfirmedPartner, "key" | "code" | "log" | "confirmedAt">, note?: string) => ConfirmedPartner;
  unconfirm: (key: string) => void;
  setTask: (key: string, taskId: string, patch: Partial<Pick<PartnerTask, "status" | "due" | "note">>) => void;
  addLog: (key: string, text: string) => void;
  setSlotsAlreadyCounted: (v: boolean) => void;
  replace: (d: { deskId: string; partners: ConfirmedPartner[]; slotsAlreadyCounted: boolean; updatedAt: string }) => void;
}

export function randomId(): string {
  const alphabet = "useandom-26T198340PX75pxJACKVERYMINDBUSHWOLF_GQZbfghjklqvwyzrict";
  const bytes = new Uint8Array(21);
  crypto.getRandomValues(bytes);
  let id = "";
  for (let i = 0; i < 21; i++) id += alphabet[bytes[i] & 63];
  return id;
}

const now = () => new Date().toISOString();

function nextCode(partners: ConfirmedPartner[]): string {
  const n = partners.reduce((m, p) => Math.max(m, Number(p.code.slice(3)) || 0), 0) + 1;
  return `CP-${String(n).padStart(2, "0")}`;
}

export const useDesk = create<DeskState>()(
  persist(
    (set, get) => ({
      deskId: randomId(),
      partners: [],
      slotsAlreadyCounted: false,
      updatedAt: now(),
      me: "",
      setMe: (name) => set({ me: name.trim().slice(0, 60) }),
      setAssignee: (key, name) =>
        set((s) => ({
          updatedAt: now(),
          partners: s.partners.map((p) => {
            const n = name.trim().slice(0, 60);
            if (p.key !== key || (p.assignee ?? "") === n) return p;
            return { ...p, assignee: n || undefined, log: [...p.log, { at: now(), kind: "status", text: n ? `Assigned to ${n}` : "No one assigned" }] };
          }),
        })),
      setDoc: (key, docKey, status) =>
        set((s) => ({
          updatedAt: now(),
          partners: s.partners.map((p) => {
            if (p.key !== key) return p;
            const docs = docsOf(p);
            const d = docs.find((x) => x.key === docKey);
            if (!d || d.status === status) return p;
            return {
              ...p,
              docs: docs.map((x) => (x.key === docKey ? { ...x, status, at: now().slice(0, 10) } : x)),
              log: [...p.log, { at: now(), kind: "status", text: `${d.label}: ${status.toLowerCase()}` }],
            };
          }),
        })),
      setPartnerToken: (key, token) =>
        set((s) => ({ updatedAt: now(), partners: s.partners.map((p) => (p.key === key && p.partnerToken !== token ? { ...p, partnerToken: token, log: [...p.log, { at: now(), kind: "status", text: "Partner link created; the checklist is shared with the partner" }] } : p)) })),
      setSales: (key, month, lakh) =>
        set((s) => ({
          updatedAt: now(),
          partners: s.partners.map((p) => {
            if (p.key !== key) return p;
            const sales = [...(p.sales ?? [null, null, null])];
            if (sales[month - 1] === lakh) return p;
            sales[month - 1] = lakh;
            return { ...p, sales, log: [...p.log, { at: now(), kind: "status", text: lakh === null ? `Month ${month} sales cleared` : `Month ${month} sales: ₹${lakh} lakh` }] };
          }),
        })),
      confirm: (p, note) => {
        const entry: ConfirmedPartner = {
          ...p,
          key: randomId(),
          code: nextCode(get().partners),
          confirmedAt: now(),
          log: [{ at: now(), kind: "confirm", text: note ?? `Confirmed as ${p.status} on pin ${p.pin}.` }],
        };
        set((s) => ({ partners: [...s.partners, entry], updatedAt: now() }));
        return entry;
      },
      unconfirm: (key) => set((s) => ({ partners: s.partners.filter((p) => p.key !== key), updatedAt: now() })),
      setTask: (key, taskId, patch) =>
        set((s) => ({
          updatedAt: now(),
          partners: s.partners.map((p) => {
            if (p.key !== key) return p;
            const t = p.tasks.find((x) => x.id === taskId);
            if (!t) return p;
            const log: LogEntry[] = [];
            if (patch.status && patch.status !== t.status) log.push({ at: now(), kind: "task", text: `${t.label}: ${t.status} → ${patch.status}` });
            if (patch.due && patch.due !== t.due) log.push({ at: now(), kind: "task", text: `${t.label}: due date moved to ${patch.due}` });
            const next: PartnerTask = { ...t, ...patch, doneAt: patch.status === "Done" ? now().slice(0, 10) : patch.status ? undefined : t.doneAt };
            return { ...p, tasks: p.tasks.map((x) => (x.id === taskId ? next : x)), log: [...p.log, ...log] };
          }),
        })),
      addLog: (key, text) =>
        set((s) => ({
          updatedAt: now(),
          partners: s.partners.map((p) => (p.key === key ? { ...p, log: [...p.log, { at: now(), kind: "note", text: text.slice(0, 500) }] } : p)),
        })),
      setSlotsAlreadyCounted: (v) => set({ slotsAlreadyCounted: v, updatedAt: now() }),
      replace: (d) => set({ deskId: d.deskId, partners: d.partners, slotsAlreadyCounted: d.slotsAlreadyCounted, updatedAt: d.updatedAt }),
    }),
    {
      name: "angadi-desk",
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ deskId: s.deskId, partners: s.partners, slotsAlreadyCounted: s.slotsAlreadyCounted, updatedAt: s.updatedAt, me: s.me }),
    },
  ),
);

// ---------- tasks ----------

/** Onboarding tasks for a confirmed partner: the decision's next steps, then the plan's milestones. */
export function buildTasks(d: Decision): PartnerTask[] {
  const tasks: PartnerTask[] = d.nextSteps.map((s, i) => ({
    id: `step-${i}`,
    label: s.text,
    owner: s.owner,
    due: s.due,
    status: "To do",
  }));
  if (d.plan) {
    for (const st of d.plan.stages) {
      // A next step can already be this stage (e.g. "Site audit visit to 560043"); don't list it twice.
      if (tasks.some((t) => t.label.toLowerCase().startsWith(st.label.toLowerCase()))) continue;
      tasks.push({ id: `stage-${st.key}`, label: st.label, owner: "Brand", due: addWeeks(d.plan.kickoff, st.startWeek + st.weeks), status: "To do", milestone: true });
    }
    tasks.push({ id: "open", label: "Store opens", owner: "Partner", due: d.plan.openingDate, status: "To do", milestone: true });
    tasks.push({ id: "review-30", label: "30-day review", owner: "Brand", due: addDays(d.plan.openingDate, 30), status: "To do", milestone: true });
  }
  return tasks.sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : 0));
}

export type PartnerState = "Onboarding" | "Blocked" | "Overdue" | "Open" | "Done";

export interface Progress {
  done: number;
  total: number;
  pct: number;
  next: PartnerTask | null;
  overdue: PartnerTask[];
  blocked: PartnerTask[];
  state: PartnerState;
  /** Days until (positive) or since (negative) the next task is due. */
  nextInDays: number | null;
}

export function progress(p: ConfirmedPartner, today: string): Progress {
  const total = p.tasks.length;
  const done = p.tasks.filter((t) => t.status === "Done").length;
  const open = p.tasks.filter((t) => t.status !== "Done");
  const overdue = open.filter((t) => t.due < today);
  const blocked = open.filter((t) => t.status === "Blocked");
  const next = open[0] ?? null;
  const opened = p.tasks.find((t) => t.id === "open")?.status === "Done";
  const state: PartnerState = !open.length ? "Done" : opened ? "Open" : blocked.length ? "Blocked" : overdue.length ? "Overdue" : "Onboarding";
  return { done, total, pct: total ? Math.round((done / total) * 100) : 0, next, overdue, blocked, state, nextInDays: next ? daysBetween(today, next.due) : null };
}

// ---------- reminders ----------

export interface Reminder {
  p: ConfirmedPartner;
  t: PartnerTask;
  days: number; // days until due; negative = late
}

/** Open tasks that are late, due today, or due in the next 7 days, across every confirmed partner. */
export function reminders(partners: ConfirmedPartner[], today: string, who?: string): { overdue: Reminder[]; today: Reminder[]; week: Reminder[] } {
  const all: Reminder[] = [];
  for (const p of partners) {
    if (who && (p.assignee ?? "").toLowerCase() !== who.toLowerCase()) continue;
    for (const t of p.tasks) if (t.status !== "Done") all.push({ p, t, days: daysBetween(today, t.due) });
  }
  all.sort((a, b) => a.days - b.days);
  return { overdue: all.filter((r) => r.days < 0), today: all.filter((r) => r.days === 0), week: all.filter((r) => r.days > 0 && r.days <= 7) };
}

/** A plain-text reminder list for email. */
export function digestText(r: ReturnType<typeof reminders>, today: string): { subject: string; body: string } {
  const line = (x: Reminder) => `- ${x.p.name} (${x.p.code}, pin ${x.p.pin}): ${x.t.label}. ${x.t.owner}${x.p.assignee ? `, looked after by ${x.p.assignee}` : ""}. Due ${x.t.due}${x.days < 0 ? `, ${-x.days} day${x.days === -1 ? "" : "s"} late` : ""}.`;
  const parts = [`Onboarding reminders for ${today}`];
  const NL = String.fromCharCode(10);
  if (r.overdue.length) parts.push(`Overdue (${r.overdue.length})${NL}${r.overdue.map(line).join(NL)}`);
  if (r.today.length) parts.push(`Due today (${r.today.length})${NL}${r.today.map(line).join(NL)}`);
  if (r.week.length) parts.push(`Due in the next 7 days (${r.week.length})${NL}${r.week.map(line).join(NL)}`);
  if (parts.length === 1) parts.push("Nothing is late or due this week.");
  parts.push("Sent from Namma Angadi, franchise expansion desk.");
  return { subject: `Onboarding reminders: ${r.overdue.length} overdue, ${r.today.length} due today`, body: parts.join(NL + NL) };
}

// ---------- carrying confirmed stores into later uploads ----------

export const CONFIRM_REASON = "Confirmed for onboarding by the expansion team";
export const isConfirmReason = (r: string | undefined) => !!r && r.startsWith("Confirmed for onboarding");

export const normName = (s: string | null | undefined) => (s ?? "").toLowerCase().replace(/[^a-z0-9ऀ-෿]+/g, " ").trim();

export interface DeskContext {
  uploadId: string | null;
  workspaceId: string | null;
}

/** Partners confirmed in a different upload: in this upload they are stores, not applicants. */
export function fromOtherUploads(partners: ConfirmedPartner[], ctx: DeskContext): ConfirmedPartner[] {
  return partners.filter((p) => p.uploadId !== ctx.uploadId && !(p.workspaceId && p.workspaceId === ctx.workspaceId));
}

export interface DeskAdjustment {
  input: EngineInput;
  /** Territory → { file slots, slots taken by earlier confirmations, partner codes }. */
  slotNotes: { territoryId: string; fileSlots: number; taken: number; codes: string[] }[];
  stores: { code: string; pin: string; name: string }[];
}

/**
 * The engine input with earlier confirmations added as stores (their pins are taken),
 * and, unless the file already counts them, one open slot used per confirmed store in each territory.
 */
export function withDesk(input: EngineInput, partners: ConfirmedPartner[], ctx: DeskContext, slotsAlreadyCounted: boolean): DeskAdjustment {
  const others = fromOtherUploads(partners, ctx);
  if (!others.length) return { input, slotNotes: [], stores: [] };
  const filePins = new Set(input.stores.map((s) => s.pin));
  const added: Store[] = [];
  for (const p of others) {
    if (filePins.has(p.pin) || added.some((s) => s.pin === p.pin)) continue;
    added.push({ id: p.code, city: (p.city as Store["city"]) ?? null, pin: p.pin, opened: null, confirmed: { appId: p.appId, name: p.name, at: p.confirmedAt } });
  }
  const slotNotes: DeskAdjustment["slotNotes"] = [];
  let territories: Territory[] = input.territories;
  if (!slotsAlreadyCounted) {
    territories = input.territories.map((t) => {
      const here = added.filter((s) => t.pins.includes(s.pin));
      if (!here.length) return t;
      slotNotes.push({ territoryId: t.id, fileSlots: t.openSlots, taken: Math.min(here.length, t.openSlots), codes: here.map((s) => s.id) });
      return { ...t, openSlots: Math.max(0, t.openSlots - here.length) };
    });
  }
  return { input: { ...input, stores: [...input.stores, ...added], territories }, slotNotes, stores: added.map((s) => ({ code: s.id, pin: s.pin, name: s.confirmed!.name })) };
}

/** Rows in a new file that are a partner the team already confirmed (same name and pin): not decided again. */
export function alreadyConfirmed(apps: Application[], partners: ConfirmedPartner[], ctx: DeskContext): Map<string, ConfirmedPartner> {
  const others = fromOtherUploads(partners, ctx);
  const out = new Map<string, ConfirmedPartner>();
  for (const a of apps) {
    const hit = others.find((p) => normName(p.name) === normName(a.name) && (!a.pin || p.pin === a.pin || p.appId === a.originalId));
    if (hit) out.set(a.id, hit);
  }
  return out;
}

// ---------- saving to Neon (write-behind) ----------

let saveTimer: ReturnType<typeof setTimeout> | null = null;
let lastSaved = "";
let deskSyncStarted = false;

async function put() {
  const s = useDesk.getState();
  const data = { partners: s.partners, slotsAlreadyCounted: s.slotsAlreadyCounted, updatedAt: s.updatedAt };
  const body = JSON.stringify({ id: s.deskId, data });
  if (body === lastSaved) return;
  try {
    const r = await fetch("/api/desk", { method: "PUT", headers: { "Content-Type": "application/json" }, body });
    if (r.ok) lastSaved = body;
    else if (r.status !== 503) schedule(15000);
  } catch {
    schedule(15000);
  }
}

function schedule(ms: number) {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(put, ms);
}

/** Load a desk by link (/d/{id}) or refresh this browser's desk from the server if the server copy is newer. */
export async function startDeskSync() {
  if (deskSyncStarted) return;
  deskSyncStarted = true;
  const m = typeof location !== "undefined" ? location.pathname.match(/^\/d\/([A-Za-z0-9_-]{21})\/?$/) : null;
  const id = m?.[1] ?? useDesk.getState().deskId;
  try {
    const r = await fetch(`/api/desk?id=${id}`);
    if (r.ok) {
      const j = (await r.json()) as { ok?: boolean; data?: { partners: ConfirmedPartner[]; slotsAlreadyCounted: boolean; updatedAt: string } };
      const local = useDesk.getState();
      if (j.ok && j.data && (m || j.data.updatedAt > local.updatedAt)) useDesk.getState().replace({ deskId: id, ...j.data });
    }
  } catch {
    /* offline: the local desk is used */
  }
  if (m) history.replaceState(null, "", "/");
  useDesk.subscribe(() => schedule(1500));
}

export function deskLink(): string {
  return `${location.origin}/d/${useDesk.getState().deskId}`;
}
