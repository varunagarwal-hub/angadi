import { useMemo, useState } from "react";
import { AlertTriangle, CalendarClock, ChevronRight, Clock, Flame, Send, UserCheck } from "lucide-react";
import { useStore } from "../state/store";
import { useDesk, type ConfirmedPartner } from "../desk/desk";
import { buildAcquisition, type Nudge, type AcqPartner } from "../engine/acquisition";
import type { DossierTab } from "../state/store";
import { SectionTitle } from "./ui";

const NUDGE: Record<Nudge["kind"], { icon: typeof Clock; color: string; tab: DossierTab; action: string }> = {
  overdue: { icon: AlertTriangle, color: "var(--declined)", tab: "plan", action: "See tasks" },
  deadline: { icon: CalendarClock, color: "var(--conditional)", tab: "next", action: "See conditions" },
  contact: { icon: Send, color: "var(--postal)", tab: "message", action: "Message" },
  confirm: { icon: UserCheck, color: "var(--approved)", tab: "why", action: "Confirm" },
  warm: { icon: Flame, color: "var(--waitlist)", tab: "why", action: "Open" },
};

type WsState = ReturnType<typeof useStore.getState>;

/** The acquisition picture for this upload, from the workspace and the desk (also used by the Excel export). */
export function acquisitionFrom(s: Pick<WsState, "result" | "contacts" | "partnerLinks" | "carriedOut" | "uploadId" | "workspaceId" | "today">, desk: ConfirmedPartner[]) {
  const codes = new Set(s.carriedOut.map((c) => c.code));
  const partners: AcqPartner[] = desk
    .filter((p) => p.uploadId === s.uploadId || (!!s.workspaceId && p.workspaceId === s.workspaceId) || codes.has(p.code))
    .map((p) => ({ appId: p.appId, name: p.name, code: p.code, territoryId: p.territoryId, assignee: p.assignee, tasks: p.tasks }));
  return buildAcquisition({ result: s.result!, contacts: s.contacts, links: s.partnerLinks, partners, carried: s.carriedOut, decidedOn: s.today, today: s.today });
}

export function useAcquisition() {
  const result = useStore((s) => s.result)!;
  const contacts = useStore((s) => s.contacts);
  const partnerLinks = useStore((s) => s.partnerLinks);
  const carriedOut = useStore((s) => s.carriedOut);
  const uploadId = useStore((s) => s.uploadId);
  const workspaceId = useStore((s) => s.workspaceId);
  const today = useStore((s) => s.today);
  const desk = useDesk((s) => s.partners);
  return useMemo(
    () => acquisitionFrom({ result, contacts, partnerLinks, carriedOut, uploadId, workspaceId, today }, desk),
    [result, contacts, partnerLinks, carriedOut, uploadId, workspaceId, today, desk],
  );
}

export function AcquisitionTab() {
  const a = useAcquisition();
  const result = useStore((s) => s.result)!;
  const select = useStore((s) => s.select);
  const setIdFilter = useStore((s) => s.setIdFilter);
  const setCenterTab = useStore((s) => s.setCenterTab);
  const [all, setAll] = useState(false);
  const applied = a.stages[0].ids.length || 1;
  const nudges = all ? a.nudges : a.nudges.slice(0, 8);
  const open = (n: Nudge) => (result.decisions[n.appId] ? select(n.appId, { open: true, tab: NUDGE[n.kind].tab }) : setCenterTab("onboarding"));
  const filter = (label: string, ids: string[]) => setIdFilter({ label, ids });

  return (
    <div className="h-full overflow-y-auto">
      <div className="px-4 lg:px-5 py-4 max-w-[980px] space-y-8">
        <p className="text-sm text-ink-2 max-w-[70ch]">
          Every applicant's journey from the sheet to an open store. Select a stage or a reason to see those applicants in the queue.
        </p>

        <section className="grid grid-cols-2 2xl:grid-cols-4 gap-3" aria-label="Acquisition headline numbers">
          <Kpi label="Applied to confirmed" value={`${a.kpis.conversionPct}%`} note={`${a.stages[4].ids.length} of ${a.stages[0].ids.length} applicants`} />
          <Kpi label="Slots filled" value={`${a.kpis.slotsFilledPct}%`} note={`${a.kpis.slotsFilled} of ${a.kpis.slotsTotal} open slots offered`} />
          <Kpi label="Time to a decision" value="Same day" note={`All ${a.kpis.decided} decided on upload`} />
          <Kpi label="Partners still needed" value={String(a.kpis.partnersNeeded)} note={a.kpis.partnersNeeded ? "To fill every open slot" : "Every slot has a partner"} />
        </section>

        <section aria-label="Acquisition stages">
          <SectionTitle>From application to open store</SectionTitle>
          <ol className="space-y-3">
            {a.stages.map((s, i) => {
              const n = s.ids.length;
              const lostTotal = s.lost.reduce((m, l) => m + l.ids.length, 0);
              return (
                <li key={s.key}>
                  <button
                    onClick={() => filter(s.label, s.ids)}
                    disabled={!n}
                    className="w-full grid grid-cols-[minmax(0,1fr)_88px] sm:grid-cols-[minmax(0,190px)_minmax(0,1fr)_88px] items-center gap-x-3 gap-y-1 text-left rounded-ctl px-2 py-1.5 -mx-2 hover:bg-[var(--rule)]/40 disabled:cursor-default"
                    title={`${s.hint}. Show ${n} in the queue`}
                  >
                    <span className="min-w-0">
                      <span className="flex items-center gap-2 text-sm font-semibold text-ink">
                        <span className="w-5 h-5 rounded-full border border-rule text-[11px] grid place-items-center text-ink-2 shrink-0">{i + 1}</span>
                        <span className="truncate">{s.label}</span>
                      </span>
                      <span className="block text-xs text-ink-2 truncate pl-7">{s.hint}</span>
                    </span>
                    <span className="h-7 rounded-[4px] bg-rule/60 overflow-hidden col-span-2 sm:col-span-1 order-last sm:order-none" aria-hidden="true">
                      <span
                        className="block h-full rounded-[4px] transition-[width] duration-700 ease-out"
                        style={{ width: `${Math.max(n ? 1.5 : 0, (n / applied) * 100)}%`, background: "var(--approved)", opacity: 0.35 + 0.65 * ((7 - i) / 7) }}
                      />
                    </span>
                    <span className="text-right">
                      <span className="font-display text-xl font-semibold tabular text-ink">{n}</span>
                      {s.pct !== null && <span className="block text-xs text-ink-2 tabular">{s.pct}% of previous</span>}
                    </span>
                  </button>
                  {lostTotal > 0 && (
                    <div className="mt-1 pl-7 flex flex-wrap items-center gap-1.5">
                      <span className="text-xs text-ink-2">{lostTotal} stopped here:</span>
                      {s.lost.map((l) => (
                        <button
                          key={l.label}
                          onClick={() => filter(l.label, l.ids)}
                          className="inline-flex items-center gap-1 h-6 px-2 rounded-ctl border border-rule text-xs text-ink hover:border-ink-2"
                          title={`Show ${l.ids.length} in the queue`}
                        >
                          <span className="tabular font-semibold">{l.ids.length}</span> {l.label}
                        </button>
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
          <p className="mt-3 text-xs text-ink-2">Contacted counts WhatsApp, email, copied messages and partner links sent from this app since the tab was added.</p>
        </section>

        <div className="grid grid-cols-1 2xl:grid-cols-2 gap-8">
          <section aria-label="Who needs a push">
            <SectionTitle aside={<span className="text-xs text-ink-2">{a.nudges.length} in total</span>}>Who needs a push</SectionTitle>
            {a.nudges.length === 0 ? (
              <p className="text-sm text-ink-2">Nobody is waiting on the team right now.</p>
            ) : (
              <ul className="divide-y divide-rule border-y border-rule">
                {nudges.map((n) => {
                  const M = NUDGE[n.kind];
                  const Icon = M.icon;
                  return (
                    <li key={`${n.kind}-${n.appId}`} className="flex items-start gap-3 py-2.5">
                      <Icon size={16} color={M.color} className="mt-0.5 shrink-0" aria-hidden="true" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm text-ink">
                          <span className="font-semibold">{n.name}</span> <span className="text-ink-2 text-xs">{n.appId}</span>
                        </p>
                        <p className="text-xs text-ink-2">
                          {n.text}. {n.days ? `${n.days} day${n.days === 1 ? "" : "s"} waiting.` : "New today."}
                          {n.owner !== "Unassigned" && ` Owner: ${n.owner}.`}
                        </p>
                      </div>
                      <button className="btn-secondary btn-sm shrink-0" onClick={() => open(n)}>
                        {M.action} <ChevronRight size={13} aria-hidden="true" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            {a.nudges.length > 8 && (
              <button className="btn-ghost btn-sm mt-2" onClick={() => setAll((v) => !v)}>
                {all ? "Show fewer" : `Show all ${a.nudges.length}`}
              </button>
            )}
          </section>

          <section aria-label="Progress by territory">
            <SectionTitle>Progress by territory</SectionTitle>
            <ul className="space-y-3">
              {a.territories.map((t) => {
                const w = (n: number) => `${t.slots ? (n / t.slots) * 100 : 0}%`;
                return (
                  <li key={t.id}>
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span>
                        <span className="font-semibold text-ink">{t.id}</span> <span className="text-ink-2">{t.city ?? "No city"}</span>
                      </span>
                      <span className="text-xs text-ink-2 tabular">
                        {t.offered} of {t.slots} filled, {t.confirmed} confirmed{t.opened ? `, ${t.opened} open` : ""}
                      </span>
                    </div>
                    <div className="mt-1 flex h-2.5 rounded-full overflow-hidden bg-rule" aria-hidden="true">
                      <span style={{ width: w(t.opened), background: "var(--approved)" }} />
                      <span style={{ width: w(t.confirmed - t.opened), background: "var(--approved)", opacity: 0.7 }} />
                      <span style={{ width: w(t.offered - t.confirmed), background: "var(--approved)", opacity: 0.35 }} />
                    </div>
                    {t.empty > 0 && t.offered === 0 && (
                      <button className="mt-1 text-xs text-ink underline underline-offset-2 hover:text-ink-2" onClick={() => setCenterTab("actions")}>
                        No partner yet: write a recruitment post
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
            <p className="mt-3 text-xs text-ink-2 flex flex-wrap gap-x-4 gap-y-1">
              <Key opacity={1} label="Open" />
              <Key opacity={0.7} label="Confirmed" />
              <Key opacity={0.35} label="Offered" />
              <Key opacity={0} label="Empty" />
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}

function Kpi({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="rounded-panel border border-rule bg-surface px-4 py-3">
      <p className="text-xs text-ink-2">{label}</p>
      <p className="font-display text-xl sm:text-2xl font-semibold tabular text-ink mt-0.5 whitespace-nowrap">{value}</p>
      <p className="text-xs text-ink-2 mt-0.5">{note}</p>
    </div>
  );
}

function Key({ opacity, label }: { opacity: number; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="w-3 h-2.5 rounded-sm border border-rule" style={{ background: opacity ? "var(--approved)" : "var(--rule)", opacity: opacity || 1 }} aria-hidden="true" />
      {label}
    </span>
  );
}
