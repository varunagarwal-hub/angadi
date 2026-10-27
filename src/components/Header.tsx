import { useState } from "react";
import { Check, AlertTriangle, History, Settings, Download, FilePlus2, HelpCircle, BellRing } from "lucide-react";
import { reminders, useDesk } from "../desk/desk";
import { todayIST } from "../engine/dates";
import { useStore } from "../state/store";
import { useSync } from "../persist/sync";
import { CloudOff, Cloud } from "lucide-react";
import { STATUS_META, STATUS_ORDER } from "./StatusChip";
import { Popover } from "./ui";
import { Wordmark } from "./Wordmark";
import { LangSwitch } from "./LangSwitch";
import { ThemeButton } from "./Landing";
import { Ticker } from "./Ticker";
import { useStatusLabel, useT } from "../i18n/ui";
import type { Status } from "../engine/types";

export function Header({ onSettings, onExport, onHelp }: { onSettings: () => void; onExport: () => void; onHelp: () => void }) {
  const result = useStore((s) => s.result)!;
  const fileName = useStore((s) => s.fileName);
  const history = useStore((s) => s.history);
  const setHistoryOpen = useStore((s) => s.setHistoryOpen);
  const reset = useStore((s) => s.reset);
  const apps = result.appOrder.length;
  const ters = Object.keys(result.territoryById).length;
  const t = useT();

  return (
    <header className="relative bg-surface/90 backdrop-blur border-b border-rule">
      <span className="absolute inset-x-0 top-0 h-[2px] bg-[linear-gradient(90deg,var(--approved),var(--conditional),var(--hold),var(--waitlist),var(--declined))]" aria-hidden="true" />
      <div className="flex items-center gap-2 sm:gap-3 px-4 lg:px-5 h-14">
        <button onClick={reset} className="shrink-0 rounded-ctl" aria-label="Start again with a new file">
          <Wordmark compact />
        </button>
        <div className="min-w-0 flex-1 flex items-baseline gap-2 text-sm overflow-hidden">
          <span className="hidden sm:inline truncate font-medium" title={fileName ?? ""}>
            {fileName}
          </span>
          <span className="hidden xl:inline text-ink-2 whitespace-nowrap">
            {apps} {t("applications")}, {ters} {t("territories")}
          </span>
        </div>
        <SaveChip />
        <RulesBadge />
        <span className="hidden md:inline-flex items-center gap-1.5">
          <LangSwitch />
          <ThemeButton />
        </span>
        <nav className="flex items-center gap-0.5" aria-label="Workspace">
          <ReminderBell />
          <button className="btn-ghost px-2 sm:px-2.5" onClick={onHelp} aria-label="Guide: where things are and what decisions mean" title="Guide: where things are and what decisions mean">
            <HelpCircle size={17} aria-hidden="true" />
          </button>
          <button className="btn-ghost px-2 sm:px-2.5" onClick={onSettings} aria-label="Settings: how we decide" title="Settings: how we decide">
            <Settings size={17} aria-hidden="true" />
            <span className="hidden xl:inline">{t("settings")}</span>
          </button>
          <button className="btn-ghost px-2 sm:px-2.5 relative" onClick={() => setHistoryOpen(true)} aria-label={`History, ${history.length} change${history.length === 1 ? "" : "s"}`} title="History of changes, with undo">
            <History size={17} aria-hidden="true" />
            <span className="hidden xl:inline">{t("history")}</span>
            {history.length > 0 && (
              <span className="absolute top-1 right-0.5 xl:static min-w-[18px] h-[18px] px-1 inline-flex items-center justify-center rounded-full bg-ink text-white text-[11px] tabular">
                {history.length}
              </span>
            )}
          </button>
          <button className="btn-ghost px-2 sm:px-2.5" onClick={onExport} aria-label="Export decisions to Excel" title="Export decisions to Excel">
            <Download size={17} aria-hidden="true" />
            <span className="hidden xl:inline">{t("export")}</span>
          </button>
          <button className="btn-ghost px-2 sm:px-2.5 hidden sm:inline-flex" onClick={reset} aria-label="Upload a new file" title="Upload a new file">
            <FilePlus2 size={17} aria-hidden="true" />
            <span className="hidden xl:inline">{t("newFile")}</span>
          </button>
        </nav>
      </div>
      <div className="px-4 lg:px-5 pb-3" data-tour="decisions">
        <DecisionBar />
      </div>
    </header>
  );
}

export function DecisionBar() {
  const counts = useStore((s) => s.result!.counts);
  const filter = useStore((s) => s.statusFilter);
  const toggle = useStore((s) => s.toggleStatus);
  const total = STATUS_ORDER.reduce((n, s) => n + counts[s], 0) || 1;
  const label = useStatusLabel();
  return (
    <div>
      <div className="flex h-3 rounded-full overflow-hidden bg-rule" aria-hidden="true">
        {STATUS_ORDER.map((s) =>
          counts[s] ? (
            <div
              key={s}
              style={{ width: `${(counts[s] / total) * 100}%`, background: STATUS_META[s].color, opacity: filter.length && !filter.includes(s) ? 0.25 : 1 }}
              className="h-full border-r-2 border-surface last:border-r-0 transition-[width,opacity] duration-700 ease-out"
            />
          ) : null,
        )}
      </div>
      <ul className="mt-2.5 grid grid-cols-5 gap-2" aria-label="Decisions by status. Select one to filter the queue.">
        {STATUS_ORDER.map((s: Status) => {
          const M = STATUS_META[s];
          const Icon = M.icon;
          const on = filter.includes(s);
          return (
            <li key={s} className="min-w-0">
              <button
                onClick={() => toggle(s)}
                aria-pressed={on}
                style={{ borderLeftColor: M.color, background: on ? M.tint : undefined }}
                className={`w-full text-left rounded-panel border border-rule border-l-4 bg-paper px-2 sm:px-3 py-1.5 transition-colors hover:border-ink ${on ? "border-ink" : ""} ${filter.length && !on ? "opacity-55" : ""}`}
              >
                <span className="flex items-center gap-1.5 text-xs sm:text-sm text-ink-2 truncate" title={label(s)}>
                  <Icon size={14} color={M.color} aria-hidden="true" className="shrink-0" />
                  <span className="sr-only sm:not-sr-only truncate">{label(s)}</span>
                </span>
                <Ticker value={counts[s]} className="block font-display text-2xl sm:text-[28px] leading-tight font-semibold text-ink" />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function RulesBadge() {
  const inv = useStore((s) => s.result!.invariants);
  const ok = inv.every((i) => i.ok);
  const [open, setOpen] = useState(false);
  const t = useT();
  return (
    <div className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-ctl text-sm font-medium whitespace-nowrap ${
          ok ? "bg-[rgba(47,122,85,0.10)] text-[#24603F]" : "bg-[rgba(184,64,42,0.12)] text-declined"
        }`}
      >
        {!ok && <AlertTriangle size={15} aria-hidden="true" />}
        {ok && (
          <span className="relative flex w-2 h-2" aria-hidden="true">
            <span className="absolute inset-0 rounded-full bg-approved animate-ping opacity-50" />
            <span className="relative w-2 h-2 rounded-full bg-approved" />
          </span>
        )}
        <span className="hidden sm:inline">{ok ? t("rulesPassed") : t("rulesFailed")}</span>
        <span className="sr-only sm:hidden">{ok ? t("rulesPassed") : t("rulesFailed")}</span>
      </button>
      <Popover open={open} onClose={() => setOpen(false)}>
        <p className="text-sm font-semibold">{t("checkedAfter")}</p>
        <ul className="mt-3 space-y-2.5">
          {inv.map((i) => (
            <li key={i.key} className="flex gap-2 text-sm">
              {i.ok ? <Check size={16} className="text-approved shrink-0 mt-0.5" aria-label="Passed" /> : <AlertTriangle size={16} className="text-declined shrink-0 mt-0.5" aria-label="Failed" />}
              <div>
                <p>{i.label}</p>
                {i.details.map((d) => (
                  <p key={d} className="text-xs text-declined mt-0.5">
                    {d}
                  </p>
                ))}
              </div>
            </li>
          ))}
        </ul>
      </Popover>
    </div>
  );
}

function SaveChip() {
  const status = useSync((s) => s.status);
  const t = useT();
  if (status === "paused")
    return (
      <span className="hidden sm:inline-flex items-center gap-1.5 h-8 px-2.5 rounded-ctl text-xs text-ink-2 bg-[#1B2A4A0A] whitespace-nowrap" role="status" title="Saving paused — your work is safe in this tab. We'll keep retrying in the background.">
        <CloudOff size={14} aria-hidden="true" /> {t("savingPaused")}<span className="sr-only 2xl:not-sr-only"> — your work is safe in this tab</span>
      </span>
    );
  if (status === "saved" || status === "saving")
    return (
      <span className="hidden md:inline-flex items-center gap-1.5 text-xs text-ink-2" role="status" title="A private copy is saved; reopen it from this page's address.">
        <Cloud size={14} aria-hidden="true" /> {status === "saving" ? t("saving") : t("saved")}
      </span>
    );
  return null;
}

function ReminderBell() {
  const partners = useDesk((s) => s.partners);
  const setCenterTab = useStore((s) => s.setCenterTab);
  const t = useT();
  if (!partners.length) return null;
  const r = reminders(partners, todayIST());
  const n = r.overdue.length + r.today.length;
  return (
    <button
      className="btn-ghost px-2 sm:px-2.5 relative"
      onClick={() => setCenterTab("onboarding")}
      aria-label={`${t("remindersBell")}: ${r.overdue.length} ${t("overdue").toLowerCase()}, ${r.today.length} ${t("dueToday").toLowerCase()}`}
      title={t("remindersBell")}
    >
      <BellRing size={17} aria-hidden="true" className={n ? "text-postal" : ""} />
      {n > 0 && (
        <span className="absolute top-1 right-0.5 min-w-[18px] h-[18px] px-1 inline-flex items-center justify-center rounded-full bg-postal text-white text-[11px] tabular stamp-in">{n}</span>
      )}
    </button>
  );
}
