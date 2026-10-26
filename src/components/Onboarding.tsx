import { useMemo, useState } from "react";
import { create } from "zustand";
import { Activity, FileCheck2, AlertTriangle, BellRing, CalendarClock, Check, CheckCircle2, ChevronDown, ChevronRight, CircleDashed, FileDown, History, Link2, Loader, Mail, NotebookPen, Store as StoreIcon, Undo2, UserRound } from "lucide-react";
import { DOC_STATUSES, TASK_STATUSES, deskLink, digestText, docsOf, progress, reminders, storeHealth, useDesk, type DocStatus, type HealthState, type Reminder, type ConfirmedPartner, type PartnerState, type PartnerTask, type TaskStatus } from "../desk/desk";
import { daysBetween, fmtDate, todayIST } from "../engine/dates";
import { useStore } from "../state/store";
import { PinBox } from "./PinBox";
import { StatusChip } from "./StatusChip";
import { useT } from "../i18n/ui";
import type { Status } from "../engine/types";
import { mailtoHref, nudgeText } from "../i18n/email";
import { LANG_OF } from "../i18n/templates";
import { SendButtons } from "./SendButtons";
import { SharedChecklist } from "./SharedChecklist";

const STATE_TONE: Record<PartnerState, { text: string; bg: string; icon: typeof Check }> = {
  Onboarding: { text: "text-ink", bg: "bg-[#1B2A4A0D]", icon: Loader },
  Overdue: { text: "text-[#A12020]", bg: "bg-[#C628281A]", icon: AlertTriangle },
  Blocked: { text: "text-[#8A5D00]", bg: "bg-[#C98A0B1F]", icon: AlertTriangle },
  Open: { text: "text-[#24603F]", bg: "bg-[rgba(47,122,85,0.12)]", icon: StoreIcon },
  Done: { text: "text-[#24603F]", bg: "bg-[rgba(47,122,85,0.12)]", icon: CheckCircle2 },
};

const TASK_TONE: Record<TaskStatus, string> = {
  "To do": "border-rule text-ink-2",
  "In progress": "border-[#6A5FB0] text-[#4C428F] bg-[#6A5FB00F]",
  Done: "border-[#2F7A55] text-[#24603F] bg-[rgba(47,122,85,0.08)]",
  Blocked: "border-[#C98A0B] text-[#8A5D00] bg-[#C98A0B14]",
};

function when(due: string, today: string): { text: string; late: boolean } {
  const d = daysBetween(today, due);
  if (d === 0) return { text: "due today", late: false };
  if (d > 0) return { text: `in ${d} day${d === 1 ? "" : "s"}`, late: false };
  return { text: `${-d} day${d === -1 ? "" : "s"} late`, late: true };
}

/** Every confirmed partner across uploads, with where their onboarding stands. */
export function OnboardingBoard({ focus }: { focus?: string | null }) {
  const partners = useDesk((s) => s.partners);
  const today = todayIST();
  const [filter, setFilter] = useState<"all" | "attention" | "open" | "mine">("all");
  const me = useDesk((s) => s.me);
  const [openKey, setOpenKey] = useState<string | null>(focus ?? null);
  const t = useT();
  const rows = useMemo(() => partners.map((p) => ({ p, g: progress(p, today) })).sort((a, b) => (a.g.next?.due ?? "9") < (b.g.next?.due ?? "9") ? -1 : 1), [partners, today]);
  const counts = {
    all: rows.length,
    attention: rows.filter((r) => needsAttention(r.p, r.g.state)).length,
    open: rows.filter((r) => r.g.state === "Open" || r.g.state === "Done").length,
    mine: rows.filter((r) => !!me && (r.p.assignee ?? "").toLowerCase() === me.toLowerCase()).length,
  };
  const overdueTasks = rows.reduce((n, r) => n + r.g.overdue.length, 0);
  const shown = rows.filter((r) =>
    filter === "all"
      ? true
      : filter === "attention"
        ? needsAttention(r.p, r.g.state)
        : filter === "mine"
          ? !!me && (r.p.assignee ?? "").toLowerCase() === me.toLowerCase()
          : r.g.state === "Open" || r.g.state === "Done",
  );

  if (!partners.length)
    return (
      <div className="h-full overflow-y-auto p-6">
        <div className="max-w-[56ch] mx-auto text-center py-10">
          <span className="mx-auto w-12 h-12 rounded-full bg-[rgba(47,122,85,0.12)] text-approved flex items-center justify-center">
            <CheckCircle2 size={22} aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-lg font-semibold">{t("noPartnersYet")}</h2>
          <p className="mt-2 text-sm text-ink-2">{t("noPartnersBody")}</p>
        </div>
      </div>
    );

  return (
    <div className="h-full overflow-y-auto">
      <div className="p-4 lg:p-5 space-y-4 max-w-[980px] mx-auto">
        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <Kpi label={t("kpiConfirmed")} value={rows.length} />
          <Kpi label={t("kpiOnboarding")} value={rows.filter((r) => r.g.state === "Onboarding" || r.g.state === "Overdue" || r.g.state === "Blocked").length} />
          <Kpi label={t("kpiOverdue")} value={overdueTasks} tone={overdueTasks ? "danger" : undefined} />
          <Kpi label={t("kpiOpen")} value={counts.open} tone={counts.open ? "good" : undefined} />
        </dl>

        <div className="flex flex-wrap items-center gap-2">
          {(["all", "attention", "open", "mine"] as const).map((f) => (f === "mine" && !me ? null : (
            <button
              key={f}
              onClick={() => setFilter(f)}
              aria-pressed={filter === f}
              className={`h-8 px-3 rounded-full border text-sm transition-colors ${filter === f ? "bg-ink text-white border-ink" : "border-rule text-ink-2 hover:text-ink hover:border-ink-2 bg-surface"}`}
            >
              {f === "all" ? t("filterAll") : f === "attention" ? t("filterAttention") : f === "mine" ? t("filterMine") : t("filterOpen")} <span className="tabular opacity-80">{counts[f]}</span>
            </button>
          )))}
          <MyName />
          <span className="ml-auto flex flex-wrap gap-1">
            <button className="btn-ghost btn-sm" onClick={() => void import("../export/exportTracker").then((m) => m.downloadTracker(partners, today))} title={t("exportTrackerHelp")}>
              <FileDown size={14} aria-hidden="true" /> {t("exportTracker")}
            </button>
            <DeskLinkButton />
          </span>
        </div>

        <Reminders onOpen={(key) => setOpenKey(key)} />

        <ul className="space-y-2.5">
          {shown.map(({ p, g }, i) => {
            const open = openKey === p.key;
            const S = STATE_TONE[g.state];
            const w = g.next ? when(g.next.due, today) : null;
            return (
              <li key={p.key} className="panel overflow-hidden rise-in" style={{ animationDelay: `${Math.min(i, 10) * 30}ms` }}>
                <button className="w-full text-left p-4 grid grid-cols-[1fr_auto] gap-3 hover:bg-[#1B2A4A05] transition-colors" aria-expanded={open} onClick={() => setOpenKey(open ? null : p.key)}>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      <span className="font-semibold">{p.name}</span>
                      <span className="text-xs text-ink-2 tabular">
                        {p.code}, {p.appId}
                      </span>
                      <span className={`inline-flex items-center gap-1 h-6 px-2 rounded-full text-xs font-medium ${S.bg} ${S.text}`}>
                        <S.icon size={12} aria-hidden="true" /> {g.state}
                      </span>
                    </div>
                    <p className="text-sm text-ink-2 mt-1">
                      {[p.city, p.territoryId, `pin ${p.pin}`].filter(Boolean).join(", ")}
                      {p.openingDate ? `. Opening around ${fmtDate(p.openingDate)}` : ""}
                    </p>
                    <div className="mt-2.5 flex items-center gap-3">
                      <div className="flex-1 h-1.5 rounded-full bg-rule overflow-hidden" aria-hidden="true">
                        <div className="h-full rounded-full bg-[linear-gradient(90deg,#2F7A55,#4FBF85)] transition-[width] duration-500" style={{ width: `${g.pct}%` }} />
                      </div>
                      <span className="text-xs text-ink-2 tabular shrink-0">
                        {g.done}/{g.total} {t("tasksDone")}
                      </span>
                    </div>
                    <p className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs text-ink-2">
                      <span className="inline-flex items-center gap-1">
                        <FileCheck2 size={13} aria-hidden="true" /> {docsOf(p).filter((x) => x.status === "Verified").length}/{docsOf(p).length} documents verified
                      </span>
                      {storeHealth(p).state !== "Not open yet" && (
                        <span className={`inline-flex items-center gap-1 font-medium ${HEALTH_TONE[storeHealth(p).state]}`}>
                          <Activity size={13} aria-hidden="true" /> {storeHealth(p).state}
                          {storeHealth(p).pct !== null ? ` (${storeHealth(p).pct}% of plan)` : ""}
                        </span>
                      )}
                      {p.assignee && (
                        <span className="inline-flex items-center gap-1">
                          <UserRound size={13} aria-hidden="true" /> {p.assignee}
                        </span>
                      )}
                    </p>
                    {g.next && w && (
                      <p className={`mt-2 text-sm ${w.late ? "text-[#A12020]" : "text-ink"}`}>
                        <span className="text-ink-2">{t("nextUp")}:</span> {g.next.label} <span className={`tabular ${w.late ? "font-semibold" : "text-ink-2"}`}>({fmtDate(g.next.due)}, {w.text})</span>
                      </p>
                    )}
                  </div>
                  <span className="flex flex-col items-end gap-2">
                    <PinBox pin={p.pin} size="xs" color="var(--approved)" label={`Pin ${p.pin}`} />
                    {open ? <ChevronDown size={18} className="text-ink-2" aria-hidden="true" /> : <ChevronRight size={18} className="text-ink-2" aria-hidden="true" />}
                  </span>
                </button>
                {open && (
                  <div className="border-t border-rule p-4 bg-[#FBFCFB]">
                    <PartnerTracker p={p} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

function Kpi({ label, value, tone }: { label: string; value: number; tone?: "danger" | "good" }) {
  return (
    <div className="panel px-3.5 py-3">
      <dd className={`font-display text-xl font-bold tabular ${tone === "danger" ? "text-[#A12020]" : tone === "good" ? "text-[#24603F]" : "text-ink"}`}>{value}</dd>
      <dt className="text-xs text-ink-2 mt-0.5">{label}</dt>
    </div>
  );
}

function DeskLinkButton() {
  const [copied, setCopied] = useState(false);
  const t = useT();
  return (
    <button
      className="btn-ghost btn-sm"
      title={t("deskLinkHelp")}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(deskLink());
          setCopied(true);
          setTimeout(() => setCopied(false), 1600);
        } catch {
          /* blocked */
        }
      }}
    >
      {copied ? <Check size={14} aria-hidden="true" /> : <Link2 size={14} aria-hidden="true" />} {copied ? t("copied") : t("deskLink")}
    </button>
  );
}

/** One partner's onboarding: tasks with status and due date, a log of actions taken, and what's next. */
export function PartnerTracker({ p }: { p: ConfirmedPartner }) {
  const setTask = useDesk((s) => s.setTask);
  const addLog = useDesk((s) => s.addLog);
  const unconfirmDesk = useDesk((s) => s.unconfirm);
  const uploadId = useStore((s) => s.uploadId);
  const workspaceId = useStore((s) => s.workspaceId);
  const unconfirm = useStore((s) => s.unconfirm);
  const today = todayIST();
  const g = progress(p, today);
  const [note, setNote] = useState("");
  const [askRemove, setAskRemove] = useState(false);
  const t = useT();
  const here = p.uploadId === uploadId || (!!workspaceId && p.workspaceId === workspaceId);
  const setAssignee = useDesk((s) => s.setAssignee);
  const me = useDesk((s) => s.me);
  const names = useDesk((s) => [...new Set([s.me, ...s.partners.map((x) => x.assignee ?? "")].filter(Boolean))]);
  const [who, setWho] = useState(p.assignee ?? "");

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <StatusChip status={p.status as Status} size="sm" />
        <span className="text-ink-2">
          {t("confirmedOn")} {fmtDate(p.confirmedAt.slice(0, 10))}
          {p.sourceFile ? `, from ${p.sourceFile}` : ""}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <UserRound size={15} className="text-ink-2" aria-hidden="true" />
        <label htmlFor={`who-${p.key}`} className="text-ink-2">
          {t("lookedAfterBy")}
        </label>
        <input
          id={`who-${p.key}`}
          list={`names-${p.key}`}
          value={who}
          onChange={(e) => setWho(e.target.value)}
          onBlur={() => setAssignee(p.key, who)}
          onKeyDown={(e) => e.key === "Enter" && setAssignee(p.key, who)}
          placeholder={t("nobodyYet")}
          className="h-8 w-44 px-2.5 rounded-ctl border border-rule bg-surface text-sm focus:outline-none focus:border-ink"
        />
        <datalist id={`names-${p.key}`}>
          {names.map((n) => (
            <option key={n} value={n} />
          ))}
        </datalist>
        {me && (p.assignee ?? "") !== me && (
          <button
            className="btn-ghost btn-sm"
            onClick={() => {
              setWho(me);
              setAssignee(p.key, me);
            }}
          >
            {t("assignToMe")}
          </button>
        )}
      </div>

      <div className="grid min-[1700px]:grid-cols-2 gap-4">
        <DocsSection p={p} />
        <HealthSection p={p} />
      </div>

      <section className="rounded-panel border border-rule bg-surface p-3.5" aria-labelledby={`chk-${p.key}`}>
        <h3 id={`chk-${p.key}`} className="font-sans text-sm font-semibold tracking-normal mb-2">
          Pre-opening checklist, shared with the partner
        </h3>
        <SharedChecklist token={p.partnerToken} who="team" />
      </section>

      <section aria-label={t("tasks")}>
        <h3 className="font-sans text-sm font-semibold tracking-normal mb-2 flex items-center gap-2">
          <CalendarClock size={15} aria-hidden="true" /> {t("tasks")}
        </h3>
        <ol className="space-y-1.5">
          {p.tasks.map((task) => (
            <TaskRow key={task.id} task={task} today={today} isNext={g.next?.id === task.id} onChange={(patch) => setTask(p.key, task.id, patch)} />
          ))}
        </ol>
      </section>

      <section aria-label={t("actionsTaken")}>
        <h3 className="font-sans text-sm font-semibold tracking-normal mb-2 flex items-center gap-2">
          <NotebookPen size={15} aria-hidden="true" /> {t("actionsTaken")}
        </h3>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!note.trim()) return;
            addLog(p.key, note.trim());
            setNote("");
          }}
        >
          <label className="sr-only" htmlFor={`log-${p.key}`}>
            {t("logPlaceholder")}
          </label>
          <input
            id={`log-${p.key}`}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t("logPlaceholder")}
            className="flex-1 min-w-0 h-9 px-3 rounded-ctl border border-rule bg-surface text-sm focus:outline-none focus:border-ink"
          />
          <button className="btn-primary btn-sm h-9" disabled={!note.trim()}>
            {t("addNote")}
          </button>
        </form>
        <ol className="mt-3 space-y-2 border-l border-rule pl-4">
          {[...p.log].reverse().map((l, i) => (
            <li key={i} className="relative text-sm">
              <span className={`absolute -left-[21px] top-1.5 w-2.5 h-2.5 rounded-full ring-2 ring-[#FBFCFB] ${l.kind === "confirm" ? "bg-approved" : l.kind === "note" ? "bg-ink" : "bg-waitlist"}`} aria-hidden="true" />
              <span className="text-xs text-ink-2 tabular mr-2">{new Date(l.at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
              {l.text}
            </li>
          ))}
        </ol>
      </section>

      <div className="pt-3 border-t border-rule flex flex-wrap items-center gap-2">
        {!askRemove ? (
          <button className="btn-ghost btn-sm text-ink-2" onClick={() => setAskRemove(true)}>
            <Undo2 size={14} aria-hidden="true" /> {here ? t("undoConfirm") : t("removeFromDesk")}
          </button>
        ) : (
          <>
            <span className="text-sm">{here ? t("undoConfirmAsk") : t("removeAsk")}</span>
            <button className="btn-secondary btn-sm" onClick={() => (here ? unconfirm(p.appId) : unconfirmDesk(p.key))}>
              {t("yesRemove")}
            </button>
            <button className="btn-ghost btn-sm" onClick={() => setAskRemove(false)}>
              {t("keep")}
            </button>
          </>
        )}
        <span className="ml-auto inline-flex items-center gap-1 text-xs text-ink-2">
          <History size={13} aria-hidden="true" /> {p.log.length} {t("entries")}
        </span>
      </div>
    </div>
  );
}

function TaskRow({ task, today, isNext, onChange }: { task: PartnerTask; today: string; isNext: boolean; onChange: (p: Partial<PartnerTask>) => void }) {
  const w = when(task.due, today);
  const done = task.status === "Done";
  const late = !done && w.late;
  return (
    <li className={`grid grid-cols-[auto_1fr] sm:grid-cols-[auto_1fr_auto] gap-x-3 gap-y-1.5 items-center rounded-panel border px-3 py-2 bg-surface ${isNext ? "border-ink shadow-[0_0_0_3px_rgba(27,42,74,0.06)]" : "border-rule"}`}>
      <button
        onClick={() => onChange({ status: done ? "To do" : "Done" })}
        aria-label={done ? `Mark "${task.label}" as not done` : `Mark "${task.label}" as done`}
        className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-colors ${done ? "bg-approved border-approved stamp-in" : "border-[#B5C0BA] hover:border-approved"}`}
      >
        {done ? <Check size={13} color="#fff" strokeWidth={3} aria-hidden="true" /> : task.milestone ? <CircleDashed size={11} className="text-ink-2" aria-hidden="true" /> : null}
      </button>
      <div className="min-w-0">
        <p className={`text-sm ${done ? "line-through text-ink-2" : ""}`}>
          {task.label}
          {isNext && <span className="ml-2 text-[11px] font-semibold text-ink">Next</span>}
        </p>
        <p className="text-xs text-ink-2 mt-0.5 flex flex-wrap gap-x-2">
          <span>{task.owner}</span>
          <span className={late ? "text-[#A12020] font-semibold" : ""}>
            {done && task.doneAt ? `Done ${fmtDate(task.doneAt)}` : `${fmtDate(task.due)}, ${w.text}`}
          </span>
        </p>
      </div>
      <div className="col-span-2 sm:col-span-1 flex items-center gap-2">
        <label className="sr-only" htmlFor={`st-${task.id}`}>
          Status of {task.label}
        </label>
        <select
          id={`st-${task.id}`}
          value={task.status}
          onChange={(e) => onChange({ status: e.target.value as TaskStatus })}
          className={`h-8 px-2 rounded-ctl border text-xs font-medium bg-surface ${TASK_TONE[task.status]}`}
        >
          {TASK_STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <label className="sr-only" htmlFor={`due-${task.id}`}>
          Due date of {task.label}
        </label>
        <input
          id={`due-${task.id}`}
          type="date"
          value={task.due}
          onChange={(e) => e.target.value && onChange({ due: e.target.value })}
          className="h-8 px-2 rounded-ctl border border-rule text-xs bg-surface tabular"
        />
      </div>
    </li>
  );
}

/** Confirm button and confirmed state for the dossier header. */
export function ConfirmControl({ appId, status, pin }: { appId: string; status: Status; pin: string | null }) {
  const uploadId = useStore((s) => s.uploadId);
  const workspaceId = useStore((s) => s.workspaceId);
  const confirm = useStore((s) => s.confirm);
  const setCenterTab = useStore((s) => s.setCenterTab);
  const setFocus = useOnboardingFocus((s) => s.set);
  const partner = useDesk((s) => s.partners.find((p) => p.appId === appId && (p.uploadId === uploadId || (!!workspaceId && p.workspaceId === workspaceId))));
  const t = useT();
  if (partner)
    return (
      <button
        className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-ctl text-sm font-medium bg-[rgba(47,122,85,0.12)] text-[#24603F] hover:bg-[rgba(47,122,85,0.18)] stamp-in"
        onClick={() => {
          setFocus(partner.key);
          setCenterTab("onboarding");
        }}
        title={t("openTracker")}
      >
        <CheckCircle2 size={15} aria-hidden="true" /> {t("confirmed")} {partner.code}
      </button>
    );
  if ((status !== "Approved" && status !== "Conditional") || !pin) return null;
  return (
    <button
      className="btn-sm btn bg-approved text-white hover:bg-[#24603F] shadow-[0_6px_16px_-8px_rgba(47,122,85,0.8)]"
      onClick={() => {
        const p = confirm(appId);
        if (p) {
          setFocus(p.key);
        }
      }}
      title={t("confirmHelp")}
    >
      <Check size={14} aria-hidden="true" /> {t("confirm")}
    </button>
  );
}

/** Which partner the onboarding board should open (set when you jump there from a dossier). */
export const useOnboardingFocus = create<{ key: string | null; set: (k: string | null) => void }>((set) => ({ key: null, set: (key) => set({ key }) }));


/** Shown above the workspace when partners confirmed in earlier uploads affect this one. */
export function DeskBanner() {
  const carry = useStore((s) => s.result?.desk);
  const counted = useDesk((s) => s.slotsAlreadyCounted);
  const setCounted = useDesk((s) => s.setSlotsAlreadyCounted);
  const setCenterTab = useStore((s) => s.setCenterTab);
  if (!carry || (!carry.stores.length && !carry.skipped.length)) return null;
  const slots = carry.slotNotes.reduce((n, x) => n + x.taken, 0);
  return (
    <section className="px-4 lg:px-5 py-2.5 border-b border-rule bg-[rgba(47,122,85,0.06)] text-sm" aria-label="Partners confirmed earlier">
      <div className="flex gap-2.5">
        <CheckCircle2 size={16} className="text-approved shrink-0 mt-0.5" aria-hidden="true" />
        <div className="min-w-0 space-y-1">
          {carry.stores.length > 0 && (
            <p>
              <span className="font-semibold">Kept from earlier uploads:</span> {carry.stores.length} confirmed partner{carry.stores.length === 1 ? "" : "s"} already hold{carry.stores.length === 1 ? "s" : ""} pin{carry.stores.length === 1 ? "" : "s"}{" "}
              {carry.stores.map((s, i) => (
                <span key={s.code}>
                  {i > 0 && (i === carry.stores.length - 1 ? " and " : ", ")}
                  <span className="tabular font-medium">{s.pin}</span> ({s.code} {s.name})
                </span>
              ))}
              , so no new store can open there.{" "}
              {counted
                ? "Your file's open slots already count them."
                : slots > 0
                  ? `They also use ${slots} open slot${slots === 1 ? "" : "s"}: ${carry.slotNotes.map((n) => `${n.territoryId} had ${n.fileSlots} in the file, ${n.fileSlots - n.taken} left`).join("; ")}.`
                  : ""}{" "}
              {(slots > 0 || counted) && (
                <button className="underline" onClick={() => setCounted(!counted)}>
                  {counted ? "Count them against the slots" : "My file already counts them"}
                </button>
              )}
            </p>
          )}
          {carry.skipped.map((x) => (
            <p key={x.appId}>
              {x.appId} {x.name} is already confirmed as {x.code} (on {fmtDate(x.at.slice(0, 10))}), so this row isn't decided again.{" "}
              <button className="underline" onClick={() => setCenterTab("onboarding")}>
                See their onboarding
              </button>
              .
            </p>
          ))}
        </div>
      </div>
    </section>
  );
}

/** "Your name" for this browser, so the team can filter to their own partners and assign quickly. */
function MyName() {
  const me = useDesk((s) => s.me);
  const setMe = useDesk((s) => s.setMe);
  const [edit, setEdit] = useState(false);
  const [v, setV] = useState(me);
  const t = useT();
  if (!edit)
    return (
      <button className="h-8 px-3 rounded-full border border-dashed border-rule text-sm text-ink-2 hover:text-ink hover:border-ink-2" onClick={() => setEdit(true)}>
        <UserRound size={13} className="inline -mt-0.5 mr-1" aria-hidden="true" />
        {me ? `${t("youAre")} ${me}` : t("setYourName")}
      </button>
    );
  return (
    <form
      className="flex items-center gap-1.5"
      onSubmit={(e) => {
        e.preventDefault();
        setMe(v);
        setEdit(false);
      }}
    >
      <label className="sr-only" htmlFor="my-name">
        {t("setYourName")}
      </label>
      <input id="my-name" autoFocus value={v} onChange={(e) => setV(e.target.value)} placeholder="Your name" className="h-8 w-36 px-2.5 rounded-ctl border border-rule bg-surface text-sm focus:outline-none focus:border-ink" />
      <button className="btn-primary btn-sm">{t("save")}</button>
    </form>
  );
}

/** Late, due today and due this week, across every partner, with one-click done and a ready reminder for the partner. */
function Reminders({ onOpen }: { onOpen: (key: string) => void }) {
  const partners = useDesk((s) => s.partners);
  const me = useDesk((s) => s.me);
  const setTask = useDesk((s) => s.setTask);
  const today = todayIST();
  const [mineOnly, setMineOnly] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [nudge, setNudge] = useState<string | null>(null);
  const t = useT();
  const r = reminders(partners, today, mineOnly && me ? me : undefined);
  const groups: [string, Reminder[], string][] = [
    [t("overdue"), r.overdue, "text-[#A12020]"],
    [t("dueToday"), r.today, "text-[#8A5D00]"],
    [t("dueThisWeek"), r.week, "text-ink-2"],
  ];
  const total = r.overdue.length + r.today.length + r.week.length;
  const digest = digestText(r, today);
  return (
    <section className="panel overflow-hidden" aria-labelledby="rem-h">
      <div className="flex flex-wrap items-center gap-2 px-4 py-3 border-b border-rule bg-[linear-gradient(90deg,rgba(198,40,40,0.06),transparent)]">
        <BellRing size={16} className="text-postal" aria-hidden="true" />
        <h3 id="rem-h" className="font-sans text-sm font-semibold tracking-normal">
          {t("reminders")}
        </h3>
        <span className="text-xs text-ink-2 tabular">
          {r.overdue.length} {t("overdue").toLowerCase()}, {r.today.length} {t("dueToday").toLowerCase()}, {r.week.length} {t("dueThisWeek").toLowerCase()}
        </span>
        <span className="ml-auto flex items-center gap-1">
          {me && (
            <label className="inline-flex items-center gap-1.5 text-xs text-ink-2 mr-2">
              <input type="checkbox" checked={mineOnly} onChange={(e) => setMineOnly(e.target.checked)} className="accent-[var(--ink)]" /> {t("onlyMine")}
            </label>
          )}
          <a className="btn-ghost btn-sm" href={mailtoHref(digest)} title={t("emailListHelp")}>
            <Mail size={14} aria-hidden="true" /> {t("emailList")}
          </a>
        </span>
      </div>
      {total === 0 ? (
        <p className="px-4 py-3 text-sm text-ink-2">{t("nothingDue")}</p>
      ) : (
        <div className="divide-y divide-rule">
          {groups.map(([label, list, tone]) =>
            list.length ? (
              <div key={label} className="px-4 py-2.5">
                <p className={`text-xs font-semibold mb-1.5 ${tone}`}>
                  {label} <span className="tabular">({list.length})</span>
                </p>
                <ul className="space-y-1.5">
                  {(showAll ? list : list.slice(0, 4)).map((x) => {
                    const id = `${x.p.key}:${x.t.id}`;
                    const lang = x.p.language ? LANG_OF[x.p.language] : "en";
                    const msg = nudgeText(lang, x.p.name, x.t.label, fmtDate(x.t.due), x.days < 0);
                    return (
                      <li key={id} className="text-sm">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <button className="font-medium hover:underline" onClick={() => onOpen(x.p.key)}>
                            {x.p.name}
                          </button>
                          <span className="text-xs text-ink-2 tabular">{x.p.code}</span>
                          <span className="min-w-0">{x.t.label}</span>
                          <span className={`text-xs tabular ${x.days < 0 ? "text-[#A12020] font-semibold" : "text-ink-2"}`}>
                            {fmtDate(x.t.due)}
                            {x.days < 0 ? `, ${-x.days} ${t("daysLate")}` : ""}
                          </span>
                          {x.p.assignee && <span className="text-xs text-ink-2">({x.p.assignee})</span>}
                          <span className="ml-auto flex gap-1">
                            {x.t.owner === "Partner" && (
                              <button className="btn-ghost btn-sm h-7" onClick={() => setNudge(nudge === id ? null : id)} aria-expanded={nudge === id}>
                                {t("remindPartner")}
                              </button>
                            )}
                            <button className="btn-secondary btn-sm h-7" onClick={() => setTask(x.p.key, x.t.id, { status: "Done" })}>
                              <Check size={13} aria-hidden="true" /> {t("markDone")}
                            </button>
                          </span>
                        </div>
                        {nudge === id && (
                          <div className="mt-2 rounded-panel border border-rule bg-paper p-3 space-y-2 rise-in">
                            <p className="text-sm whitespace-pre-wrap">{msg}</p>
                            <SendButtons text={msg} email={{ lang, name: x.p.name, kind: "reminder", id: x.p.appId }} />
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null,
          )}
          {!showAll && groups.some(([, l]) => l.length > 4) && (
            <button className="w-full px-4 py-2 text-sm text-ink-2 hover:text-ink" onClick={() => setShowAll(true)}>
              {t("showAll")}
            </button>
          )}
        </div>
      )}
    </section>
  );
}

const HEALTH_TONE: Record<HealthState, string> = {
  "Not open yet": "text-ink-2",
  "Waiting for sales": "text-ink-2",
  Healthy: "text-approved",
  Watch: "text-conditional-text",
  "Needs help": "text-declined",
};

function needsAttention(p: ConfirmedPartner, state: PartnerState): boolean {
  const h = storeHealth(p).state;
  return state === "Overdue" || state === "Blocked" || h === "Needs help" || h === "Watch";
}

const DOC_TONE: Record<DocStatus, string> = {
  "Not requested": "bg-rule",
  Requested: "bg-conditional",
  Received: "bg-waitlist",
  Verified: "bg-approved",
};

/** The partner's documents: requested, received and verified, with a ready message asking for the missing ones. */
function DocsSection({ p }: { p: ConfirmedPartner }) {
  const setDoc = useDesk((s) => s.setDoc);
  const docs = docsOf(p);
  const [ask, setAsk] = useState(false);
  const missing = docs.filter((d) => d.status === "Not requested" || d.status === "Requested");
  const verified = docs.filter((d) => d.status === "Verified").length;
  const lang = p.language ? LANG_OF[p.language] : "en";
  const NL = String.fromCharCode(10);
  const intro = { en: `Namaste ${p.name},${NL}${NL}To keep your onboarding (${p.appId}) moving, please send us:`, hi: `नमस्ते ${p.name} जी,${NL}${NL}आपकी ऑनबोर्डिंग (${p.appId}) आगे बढ़ाने के लिए कृपया ये दस्तावेज़ भेजें:`, kn: `ನಮಸ್ಕಾರ ${p.name} ಅವರೇ,${NL}${NL}ನಿಮ್ಮ ಆನ್‌ಬೋರ್ಡಿಂಗ್ (${p.appId}) ಮುಂದುವರಿಸಲು ದಯವಿಟ್ಟು ಈ ದಾಖಲೆಗಳನ್ನು ಕಳುಹಿಸಿ:` }[lang];
  const sign = { en: "— Expansion team", hi: "— विस्तार टीम", kn: "— ವಿಸ್ತರಣಾ ತಂಡ" }[lang];
  const msg = [intro, missing.map((d) => `- ${d.label}`).join(NL), sign].join(NL + NL);
  return (
    <section className="rounded-panel border border-rule bg-surface p-3.5" aria-labelledby={`docs-${p.key}`}>
      <div className="flex items-center gap-2">
        <FileCheck2 size={15} aria-hidden="true" />
        <h3 id={`docs-${p.key}`} className="font-sans text-sm font-semibold tracking-normal">
          Documents
        </h3>
        <span className="ml-auto text-xs text-ink-2 tabular">
          {verified}/{docs.length} verified
        </span>
      </div>
      <div className="mt-2 flex h-1.5 gap-[2px] rounded-full overflow-hidden" aria-hidden="true">
        {docs.map((d) => (
          <span key={d.key} className={`flex-1 ${DOC_TONE[d.status]}`} />
        ))}
      </div>
      <ul className="mt-2.5 space-y-1">
        {docs.map((d) => (
          <li key={d.key} className="flex items-center gap-2 text-sm">
            <span className={`w-2 h-2 rounded-full shrink-0 ${DOC_TONE[d.status]}`} aria-hidden="true" />
            <span className={`flex-1 min-w-0 truncate ${d.status === "Verified" ? "text-ink-2" : ""}`}>{d.label}</span>
            <label className="sr-only" htmlFor={`doc-${p.key}-${d.key}`}>
              Status of {d.label}
            </label>
            <select
              id={`doc-${p.key}-${d.key}`}
              value={d.status}
              onChange={(e) => setDoc(p.key, d.key, e.target.value as DocStatus)}
              className="h-7 px-1.5 rounded-ctl border border-rule bg-surface text-xs"
            >
              {DOC_STATUSES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </li>
        ))}
      </ul>
      {missing.length > 0 && (
        <div className="mt-3">
          <button
            className="btn-secondary btn-sm"
            aria-expanded={ask}
            onClick={() => {
              setAsk((v) => !v);
              for (const d of missing) if (d.status === "Not requested") setDoc(p.key, d.key, "Requested");
            }}
          >
            Ask for the {missing.length} missing
          </button>
          {ask && (
            <div className="mt-2 rounded-panel border border-rule bg-paper p-3 space-y-2 rise-in">
              <p className="text-sm whitespace-pre-wrap">{msg}</p>
              <SendButtons text={msg} email={{ lang, name: p.name, kind: "reminder", id: p.appId }} />
            </div>
          )}
        </div>
      )}
    </section>
  );
}

/** Sales in the first three months after opening, against the plan, with what to do next. */
function HealthSection({ p }: { p: ConfirmedPartner }) {
  const setSales = useDesk((s) => s.setSales);
  const h = storeHealth(p);
  const sales = p.sales ?? [null, null, null];
  const plan = p.planMonthlyLakh ?? null;
  const max = Math.max(plan ?? 0, ...sales.map((x) => x ?? 0), 1);
  return (
    <section className="rounded-panel border border-rule bg-surface p-3.5" aria-labelledby={`health-${p.key}`}>
      <div className="flex items-center gap-2">
        <Activity size={15} aria-hidden="true" />
        <h3 id={`health-${p.key}`} className="font-sans text-sm font-semibold tracking-normal">
          Store health
        </h3>
        <span className={`ml-auto text-xs font-semibold ${HEALTH_TONE[h.state]}`}>
          {h.state}
          {h.pct !== null ? `, ${h.pct}% of plan` : ""}
        </span>
      </div>
      <p className="mt-1 text-xs text-ink-2">
        {plan ? `Plan: about ₹${plan} lakh sales a month.` : "No sales plan for this partner."} Enter actual monthly sales in ₹ lakh.
      </p>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {[1, 2, 3].map((m) => {
          const v = sales[m - 1];
          const pct = v !== null && v !== undefined && plan ? Math.round((v / plan) * 100) : null;
          return (
            <div key={m} className="rounded-ctl border border-rule p-2">
              <label htmlFor={`sales-${p.key}-${m}`} className="block text-[11px] text-ink-2">
                Month {m} ({m * 30} days)
              </label>
              <input
                id={`sales-${p.key}-${m}`}
                type="number"
                min={0}
                step={0.1}
                inputMode="decimal"
                defaultValue={v ?? ""}
                onBlur={(e) => setSales(p.key, m, e.target.value === "" ? null : Math.max(0, Number(e.target.value)))}
                className="mt-1 w-full h-8 px-2 rounded-ctl border border-rule bg-surface text-sm tabular"
                placeholder="₹ lakh"
              />
              <div className="mt-2 h-10 flex items-end gap-1" aria-hidden="true">
                <span className="flex-1 rounded-t-sm bg-rule" style={{ height: `${plan ? (plan / max) * 100 : 0}%` }} title="Plan" />
                <span
                  className={`flex-1 rounded-t-sm ${pct === null ? "" : pct >= 90 ? "bg-approved" : pct >= 70 ? "bg-conditional" : "bg-declined"}`}
                  style={{ height: `${v ? (v / max) * 100 : 0}%` }}
                  title="Actual"
                />
              </div>
              <p className="mt-1 text-[11px] text-ink-2 tabular">{pct !== null ? `${pct}% of plan` : "Plan / actual"}</p>
            </div>
          );
        })}
      </div>
      <p className={`mt-2.5 text-sm ${h.state === "Needs help" ? "text-declined" : h.state === "Watch" ? "text-conditional-text" : "text-ink-2"}`}>{h.advice}</p>
    </section>
  );
}
