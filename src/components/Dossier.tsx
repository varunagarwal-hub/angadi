import { useEffect, useState, type ReactNode } from "react";
import { ArrowRight, FlaskConical, Info, MapPin, Share2, ShieldAlert, Sparkles, UserCheck } from "lucide-react";
import { simulationsFor } from "../engine/simulate";
import { ChangeDecision } from "./ChangeDecision";
import { stabilityLine } from "../engine/sensitivity";
import { StatusChange } from "./StatusChange";
import { useStore, type DossierTab } from "../state/store";
import { addDays, fmtDate } from "../engine/dates";
import { PinBox } from "./PinBox";
import { STATUS_META, StatusChip, StatusIcon } from "./StatusChip";
import { Chip, SectionTitle, Tabs } from "./ui";
import type { AppField, Decision, Issue } from "../engine/types";
import { UI, useT, useUiLang, type UiKey } from "../i18n/ui";
import { aiTranslate } from "../ai/bridge";
import { useAi } from "../ai/client";
import { ConfirmControl } from "./Onboarding";
import { EconomicsTab } from "./EconomicsTab";
import { isConfirmReason } from "../desk/desk";

const TABS: { id: DossierTab; key: UiKey }[] = [
  { id: "why", key: "why" },
  { id: "next", key: "whatNext" },
  { id: "money", key: "economics" },
  { id: "plan", key: "plan" },
  { id: "training", key: "training" },
  { id: "message", key: "message" },
  { id: "data", key: "data" },
];

export function Dossier({ extraTabs }: { extraTabs?: Partial<Record<DossierTab, (d: Decision) => ReactNode>> }) {
  const result = useStore((s) => s.result)!;
  const id = useStore((s) => s.selectedId);
  const tab = useStore((s) => s.dossierTab);
  const setTab = useStore((s) => s.setDossierTab);
  const d = id ? result.decisions[id] : null;
  const t = useT();

  if (!d) {
    const withdrawn = id ? result.withdrawn.find((w) => w.id === id) : null;
    return (
      <div className="h-full flex items-center justify-center p-8 text-center text-ink-2">
        {withdrawn ? (
          <p>
            {withdrawn.name} ({withdrawn.id}) has withdrawn. You can undo this from History.
          </p>
        ) : (
          <p>{t("selectApp")}</p>
        )}
      </div>
    );
  }
  const a = result.applications[d.appId];
  const pin = d.assignedPin ?? a.pin;
  const pinColor = d.assignedPin ? STATUS_META[d.status].text : "var(--ink-2)";

  return (
    <article id="dossier" tabIndex={-1} className="h-full flex flex-col min-h-0 outline-none" aria-label={`Decision for ${d.name}`}>
      <div className="px-5 pt-4 pb-0 border-b border-rule bg-surface">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold leading-tight truncate">{a.name ?? "Unnamed applicant"}</h2>
            <p className="text-sm text-ink-2 mt-0.5 flex flex-wrap gap-x-3">
              <span className="tabular">{d.appId}</span>
              <span>{a.city ?? a.cityRaw ?? "No city"}</span>
            </p>
          </div>
          <div className="text-right shrink-0">
            <PinBox pin={pin} size="md" color={pinColor} dashed={!d.assignedPin} label={d.assignedPin ? `Assigned pin ${pin}` : pin ? `Requested pin ${pin}, not assigned` : "No pin"} />
            <p className="text-[11px] text-ink-2 mt-1">{d.assignedPin ? (d.relocated ? t("newPin") : t("assignedPin")) : pin ? t("requestedPin") : "No pin given"}</p>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <StatusChip status={d.status} />
          {d.territoryId && <span className="text-sm text-ink-2">{d.territoryId}</span>}
          <span className="text-sm text-ink-2 tabular">
            {t("score")} <span className="font-semibold text-ink">{d.score}</span>
          </span>
          {d.rank && d.rankOf ? (
            <span className="text-sm text-ink-2 tabular">
              {t("rank")} {d.rank}/{d.rankOf}
            </span>
          ) : null}
          {d.nextInLine && <span className="text-sm font-medium text-waitlist">{t("nextInLine")}</span>}
          {d.manager && !isConfirmReason(d.manager.reason) && (
            <Chip>
              <UserCheck size={13} aria-hidden="true" /> {t("byManager")}
            </Chip>
          )}
          <span className="ml-auto" />
          <ConfirmControl appId={d.appId} status={d.status} pin={d.assignedPin} />
          <button className="btn-secondary btn-sm" onClick={() => setTab("message")} title="Message the partner, or create a private page for them">
            <Share2 size={14} aria-hidden="true" /> {t("share")}
          </button>
        </div>
        <div className="mt-2 -mx-2">
          <Tabs tabs={TABS.map((x) => ({ id: x.id, label: t(x.key) }))} value={tab} onChange={setTab} label="Dossier sections" size="sm" />
        </div>
      </div>
      <div key={`${d.appId}-${tab}`} className="flex-1 min-h-0 overflow-y-auto px-5 py-5 bg-surface rise-in focus:outline-none focus-visible:ring-2 focus-visible:ring-ink/40" role="tabpanel" tabIndex={0} aria-label="Decision details">
        {tab === "why" && <WhyTab d={d} />}
        {tab === "next" && <NextTab d={d} />}
        {tab === "data" && <DataTab d={d} />}
        {tab === "money" && <EconomicsTab d={d} />}
        {(tab === "plan" || tab === "training" || tab === "message") &&
          (extraTabs?.[tab] ? extraTabs[tab]!(d) : <p className="text-ink-2 text-sm">This section is being prepared.</p>)}
      </div>
    </article>
  );
}

function FlagChips({ d }: { d: Decision }) {
  const chips: ReactNode[] = [];
  for (const f of d.flags) {
    if (f.code === "NOTES_INSTRUCTION_IGNORED")
      chips.push(
        <Chip key={f.code} tone="danger" title={f.message}>
          <ShieldAlert size={13} aria-hidden="true" /> Instruction in notes ignored
        </Chip>,
      );
    else if (f.source === "ai")
      chips.push(
        <Chip key={f.code + f.message} tone="ai" title={f.message}>
          <Sparkles size={13} aria-hidden="true" /> Needs a human look
        </Chip>,
      );
    else if (f.code === "EXPERIENCE_VERIFY")
      chips.push(
        <Chip key={f.code} tone="warn" title={f.message}>
          Check experience
        </Chip>,
      );
    else if (f.code === "DEADLINE_MENTIONED")
      chips.push(
        <Chip key={f.code} title={f.message}>
          Deadline mentioned
        </Chip>,
      );
    else if (f.code === "LOW_PRIORITY_TERRITORY") chips.push(<Chip key={f.code} title={f.message}>Starts later: low priority</Chip>);
    else if (f.code === "PIN_IN_MULTIPLE_TERRITORIES") chips.push(<Chip key={f.code} title={f.message}>Pin in 2 territories</Chip>);
  }
  if (!chips.length) return null;
  return <div className="flex flex-wrap gap-1.5 mb-4">{chips}</div>;
}

function WhyTab({ d }: { d: Decision }) {
  const result = useStore((s) => s.result)!;
  const select = useStore((s) => s.select);
  const [showCodes, setShowCodes] = useState(false);
  const t = useT();
  const tr = useTranslated([d.headline, d.summary, ...d.reasons.map((r) => r.text), ...(d.status !== "Approved" ? d.unblock : [])]);
  const L = (i: number, en: string) => tr.lines?.[i] ?? en;
  const nR = d.reasons.length;
  const notable = d.flags.filter((f) => ["NOTES_INSTRUCTION_IGNORED", "EXPERIENCE_VERIFY", "COORDS_APPROX", "MALL_COSTS", "FUNDING_PLAN_MENTIONED"].includes(f.code) || f.source === "ai");
  return (
    <div className="max-w-[68ch] space-y-6">
      <section>
        <FlagChips d={d} />
        <TranslateBar tr={tr} />
        <h3 className="font-display text-lg font-semibold leading-snug">{L(0, d.headline)}</h3>
        <p className="mt-2 text-body text-ink">{L(1, d.summary)}</p>
        {d.manager && (
          <p className={`mt-3 text-sm border-l-2 pl-3 ${isConfirmReason(d.manager.reason) ? "border-approved" : "border-ink"}`}>
            {isConfirmReason(d.manager.reason)
              ? `Confirmed for onboarding on ${d.manager.at ? fmtDate(d.manager.at.slice(0, 10)) : "this session"}. The decision and pin are locked, and pin ${d.assignedPin ?? ""} stays taken in every later upload. Track the onboarding in the Plan tab.`
              : <>Decided by a manager on {d.manager.at ? fmtDate(d.manager.at.slice(0, 10)) : "this session"}: “{d.manager.reason}”</>}
          </p>
        )}
      </section>

      {d.reasons.length > 0 && (
        <section>
          <SectionTitle>{t("reasons")}</SectionTitle>
          <ol className="space-y-2">
            {d.reasons.map((r, i) => (
              <li key={i} className="grid grid-cols-[20px_1fr] gap-2 text-sm">
                <span className="tabular text-ink-2">{i + 1}.</span>
                <span>{L(2 + i, r.text)}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {result.stability?.[d.appId] && stabilityLine(result.stability[d.appId], d.name.split(" ")[0]) && (
        <p className={`text-sm border-l-2 pl-3 ${result.stability[d.appId].closeCall || !result.stability[d.appId].stable ? "border-conditional" : "border-rule text-ink-2"}`}>
          {stabilityLine(result.stability[d.appId], d.name.split(" ")[0])}
        </p>
      )}

      {d.status !== "Approved" && d.unblock.length > 0 && (
        <section className="rounded-panel border border-rule p-4 bg-[#F7F9F8]">
          <SectionTitle>{t("wouldChange")}</SectionTitle>
          <ul className="space-y-2">
            {d.unblock.map((u, i) => (
              <li key={i} className="flex gap-2 text-sm">
                <ArrowRight size={15} className="mt-0.5 shrink-0 text-ink-2" aria-hidden="true" />
                <span>{L(2 + nR + i, u)}</span>
              </li>
            ))}
          </ul>
          <Simulations key={d.appId} d={d} />
        </section>
      )}

      {(d.overlapNote || d.nearestStore) && (
        <section className="space-y-1.5 text-sm text-ink-2">
          {d.overlapNote && (
            <p className="flex gap-2">
              <Info size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
              <span>{d.overlapNote}</span>
            </p>
          )}
          {d.nearestStore && (
            <p className="flex gap-2">
              <MapPin size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
              <span>
                Nearest existing store: {d.nearestStore.storeId}, {d.nearestStore.city} {d.nearestStore.pin}
                {d.nearestStore.km !== null ? `, about ${d.nearestStore.km} km` : ""}
                {d.nearestStore.approx ? " (approximate)" : ""}.
                {d.nearestNew && d.nearestNew.km !== null ? ` Nearest other new store: ${d.nearestNew.appId} on ${d.nearestNew.pin}, about ${d.nearestNew.km} km.` : ""}
              </span>
            </p>
          )}
        </section>
      )}

      {d.competitors.length > 0 && (
        <section>
          <SectionTitle aside={<span className="text-xs text-ink-2">Same pin or same territory</span>}>{t("competition")}</SectionTitle>
          <div className="overflow-x-auto -mx-1">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-ink-2 border-b border-rule">
                  <th className="font-medium py-1.5 px-1">Applicant</th>
                  <th className="font-medium py-1.5 px-1 text-right">Score</th>
                  <th className="font-medium py-1.5 px-1">Outcome</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-rule bg-[#1B2A4A08]">
                  <td className="py-2 px-1">
                    <span className="font-medium">{d.name}</span> <span className="text-ink-2 tabular text-xs">{d.appId}</span>
                  </td>
                  <td className="py-2 px-1 text-right tabular font-semibold">{d.score}</td>
                  <td className="py-2 px-1">
                    <span className="inline-flex items-center gap-1.5">
                      <StatusIcon status={d.status} size={14} /> This applicant
                    </span>
                  </td>
                </tr>
                {d.competitors.map((c) => (
                  <tr key={c.appId} className="border-b border-rule last:border-b-0">
                    <td className="py-2 px-1">
                      <button className="text-left hover:underline" onClick={() => select(c.appId, { open: true })}>
                        <span className="font-medium">{c.name}</span> <span className="text-ink-2 tabular text-xs">{c.appId}</span>
                      </button>
                      {c.samePin && <span className="ml-1.5 text-xs text-postal">same pin</span>}
                      <button className="ml-2 text-xs text-ink-2 underline hover:text-ink" onClick={() => useStore.getState().ask(`Compare ${d.appId} and ${c.appId}`)} aria-label={`Compare ${d.appId} with ${c.appId}`}>
                        Compare
                      </button>
                    </td>
                    <td className="py-2 px-1 text-right tabular">{c.score}</td>
                    <td className="py-2 px-1">
                      <span className="inline-flex items-center gap-1.5">
                        <StatusIcon status={result.decisions[c.appId]?.status ?? c.status} size={14} />
                        <span>{c.outcome}</span>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section>
        <SectionTitle aside={<span className="text-xs text-ink-2">Data confidence: {d.confidence}</span>}>Readiness score {d.score} of 100</SectionTitle>
        <ul className="space-y-2.5">
          {d.pillars.map((p) => (
            <li key={p.key}>
              <details className="group">
                <summary className="list-none cursor-pointer grid grid-cols-[80px_1fr_52px] items-center gap-3 text-sm" title={p.rules.join("\n")}>
                  <span>{p.label}</span>
                  <span className="h-2 rounded-full bg-rule overflow-hidden" aria-hidden="true">
                    <span className="block h-full bg-ink rounded-full" style={{ width: `${(p.points / p.max) * 100}%` }} />
                  </span>
                  <span className="text-right tabular text-ink-2">
                    {p.points}/{p.max}
                  </span>
                </summary>
                <ul className="mt-1.5 ml-[92px] space-y-0.5 text-xs text-ink-2">
                  {p.rules.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              </details>
            </li>
          ))}
        </ul>
        <p className="text-xs text-ink-2 mt-2">Select a bar to see the rules behind its points.</p>
      </section>

      {notable.length > 0 && (
        <section>
          <SectionTitle>Worth knowing</SectionTitle>
          <ul className="space-y-1.5 text-sm">
            {notable.map((f) => (
              <li key={f.code + f.message} className="flex gap-2">
                {f.source === "ai" ? <Sparkles size={15} className="mt-0.5 shrink-0 text-waitlist" aria-hidden="true" /> : <Info size={15} className="mt-0.5 shrink-0 text-ink-2" aria-hidden="true" />}
                <span>{f.message}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <ChangeDecision key={d.appId + (d.manager?.reason ?? "")} d={d} />

      <section>
        <button className="text-xs text-ink-2 underline" onClick={() => setShowCodes((v) => !v)} aria-expanded={showCodes}>
          {showCodes ? "Hide details" : "Show details"}
        </button>
        {showCodes && (
          <p className="mt-2 text-xs text-ink-2 break-words">
            Rule codes: {d.issues.map((i) => i.code).join(", ") || "none"}. Allocation order position: {d.order ?? "not eligible"}.
          </p>
        )}
      </section>
    </div>
  );
}

function Simulations({ d }: { d: Decision }) {
  const result = useStore((s) => s.result)!;
  const config = useStore((s) => s.config);
  const preview = useStore((s) => s.preview);
  const apply = useStore((s) => s.apply);
  const [open, setOpen] = useState<number | null>(null);
  const [res, setRes] = useState<ReturnType<typeof preview>>(null);
  const [applied, setApplied] = useState<number | null>(null);
  const sims = simulationsFor(d, result, config);
  if (!sims.length) return null;
  const run = (i: number) => {
    setOpen(i);
    setApplied(null);
    setRes(preview(sims[i].updates));
  };
  const after = res?.result.decisions[d.appId];
  return (
    <div className="mt-4 pt-3 border-t border-rule">
      <p className="text-xs text-ink-2 mb-2">Simulate a change (nothing is saved unless you apply it)</p>
      <div className="flex flex-wrap gap-2">
        {sims.map((s, i) => (
          <button key={s.label} className={`btn-secondary btn-sm ${open === i ? "border-ink" : ""}`} onClick={() => run(i)} aria-pressed={open === i}>
            <FlaskConical size={14} aria-hidden="true" /> {s.label}
          </button>
        ))}
      </div>
      {open !== null && res && (
        <div className="mt-3 text-sm space-y-2" aria-live="polite">
          {after ? (
            <p>
              <span className="font-medium">Result:</span> {d.status === after.status && d.assignedPin === after.assignedPin ? `stays ${after.status}.` : `${d.status} → ${after.status}${after.assignedPin ? ` on ${after.assignedPin}` : ""}.`}{" "}
              <span className="text-ink-2">{after.reasons[0]?.text}</span>
            </p>
          ) : (
            <p>{d.name} would leave the list.</p>
          )}
          {res.diff.filter((c) => c.appId !== d.appId).length > 0 && (
            <ul className="space-y-1">
              {res.diff
                .filter((c) => c.appId !== d.appId)
                .map((c) => (
                  <li key={c.appId}>
                    <StatusChange c={c} />
                  </li>
                ))}
            </ul>
          )}
          {applied === open ? (
            <p className="text-approved">Applied and logged in History.</p>
          ) : (
            <button
              className="btn-primary btn-sm"
              onClick={() => {
                apply(sims[open].updates, `${d.appId}: ${sims[open].label}`, "update");
                setApplied(open);
              }}
            >
              Apply this change
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function NextTab({ d }: { d: Decision }) {
  const result = useStore((s) => s.result)!;
  const placed = d.status === "Approved" || d.status === "Conditional";
  if (!placed) {
    return (
      <div className="max-w-[68ch] space-y-4">
        <p className="text-sm text-ink-2">
          There are no onboarding steps yet because {d.name} is {d.status.toLowerCase()}. Here is what would move things forward:
        </p>
        <ul className="space-y-2">
          {d.unblock.map((u, i) => (
            <li key={i} className="flex gap-2 text-sm">
              <ArrowRight size={15} className="mt-0.5 shrink-0 text-ink-2" aria-hidden="true" />
              <span>{u}</span>
            </li>
          ))}
        </ul>
      </div>
    );
  }
  return (
    <div className="max-w-[68ch] space-y-6">
      {d.conditions.length > 0 && (
        <section>
          <SectionTitle aside={d.slotHeldUntil ? <span className="text-xs text-ink-2">Slot held until {fmtDate(d.slotHeldUntil)}</span> : null}>Conditions</SectionTitle>
          <ul className="space-y-2">
            {d.conditions.map((c) => (
              <li key={c.code} className="grid grid-cols-[18px_1fr_auto] gap-2 text-sm items-baseline">
                <StatusIcon status="Conditional" size={15} />
                <span>{c.text.replace(/ within \d+ days/, "")}</span>
                <span className="text-xs text-ink-2 tabular whitespace-nowrap">by {fmtDate(addDays(result.today, c.deadlineDays), true)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section>
        <SectionTitle>Next steps</SectionTitle>
        <ol className="divide-y divide-[var(--rule)] border-y border-rule">
          {d.nextSteps.filter((s) => !s.fromCondition).map((s, i) => (
            <li key={i} className="grid grid-cols-[64px_1fr_auto] gap-3 py-2.5 text-sm items-baseline">
              <span className={`text-xs font-medium ${s.owner === "Partner" ? "text-ink" : "text-ink-2"}`}>{s.owner}</span>
              <span>{s.text}</span>
              <span className="text-xs text-ink-2 tabular whitespace-nowrap">by {fmtDate(s.due, true)}</span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

const FIELD_LABELS: { field: AppField; label: string }[] = [
  { field: "name", label: "Applicant name" },
  { field: "city", label: "City" },
  { field: "state", label: "State" },
  { field: "pin", label: "Pin code" },
  { field: "investmentLakh", label: "Investment (₹ lakh)" },
  { field: "experienceYears", label: "Retail experience (years)" },
  { field: "business", label: "Current / past business" },
  { field: "space", label: "Space available" },
  { field: "sizeSqft", label: "Space size (sq ft)" },
  { field: "floor", label: "Floor" },
  { field: "targetMonths", label: "Target launch (months)" },
  { field: "language", label: "Preferred language" },
  { field: "notes", label: "Notes" },
];

function DataTab({ d }: { d: Decision }) {
  const result = useStore((s) => s.result)!;
  const overrides = useStore((s) => s.overrides);
  const a = result.applications[d.appId];
  const changed = overrides.apps[d.appId] ?? {};
  const sev: Record<Issue["severity"], string> = { block: "Blocks a decision", decline: "Declines", condition: "Condition if placed", info: "For information" };
  return (
    <div className="space-y-6">
      <section>
        <SectionTitle aside={<span className="text-xs text-ink-2">{a.added ? "Added through the command bar" : `Row ${a.rowNumber} of the Applications sheet`}</span>}>You wrote, we read</SectionTitle>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-ink-2 border-b border-rule">
                <th className="font-medium py-1.5 pr-3">Field</th>
                <th className="font-medium py-1.5 pr-3">You wrote</th>
                <th className="font-medium py-1.5">We read</th>
              </tr>
            </thead>
            <tbody>
              {FIELD_LABELS.map(({ field, label }) => {
                const raw = a.raw[field] ?? "";
                const read = a[field];
                const readText = read === null || read === undefined || read === "" ? "—" : String(read);
                const differs = raw.trim() !== readText && !(raw === "" && readText === "—");
                return (
                  <tr key={field} className="border-b border-rule last:border-b-0 align-top">
                    <td className="py-1.5 pr-3 text-ink-2 whitespace-nowrap">{label}</td>
                    <td className="py-1.5 pr-3 break-words max-w-[14rem]">{raw || <span className="text-ink-2">blank</span>}</td>
                    <td className={`py-1.5 break-words max-w-[14rem] ${differs ? "font-medium" : ""}`}>
                      {readText}
                      {field in changed && <span className="ml-1.5 text-xs text-waitlist">updated</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
      <section>
        <SectionTitle>Issues found</SectionTitle>
        {d.issues.length === 0 ? (
          <p className="text-sm text-ink-2">No issues found in this application.</p>
        ) : (
          <ul className="space-y-2.5">
            {d.issues.map((i, n) => (
              <li key={n} className="text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <Chip tone={i.source === "ai" ? "ai" : i.severity === "block" || i.severity === "decline" ? "danger" : i.severity === "condition" ? "warn" : "neutral"}>{sev[i.severity]}</Chip>
                  <span className="text-xs text-ink-2">{i.source === "ai" ? "Found by AI, not used to decide" : "Found by rules"}</span>
                </div>
                <p className="mt-1">{i.message}</p>
                {i.fix && <p className="text-ink-2 text-xs mt-0.5">Fix: {i.fix}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

interface Translated {
  lines: string[] | null;
  state: "off" | "loading" | "done" | "failed" | "original";
  toggle: () => void;
}

/** In Hindi or Kannada, engine-written lines are translated by AI; the English original is one click away. */
function useTranslated(src: string[]): Translated {
  const lang = useUiLang((s) => s.lang);
  const ai = useAi((s) => s.status === "on" && !s.forcedOff);
  const [lines, setLines] = useState<string[] | null>(null);
  const [state, setState] = useState<Translated["state"]>("off");
  const [original, setOriginal] = useState(false);
  const key = src.join("\u0001");
  useEffect(() => {
    setLines(null);
    if (lang === "en" || !ai) {
      setState("off");
      return;
    }
    let live = true;
    setState("loading");
    aiTranslate(src, lang).then((r) => {
      if (!live) return;
      setLines(r);
      setState(r ? "done" : "failed");
    });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, lang, ai]);
  return {
    lines: original ? null : lines,
    state: original && state === "done" ? "original" : state,
    toggle: () => setOriginal((v) => !v),
  };
}

function TranslateBar({ tr }: { tr: Translated }) {
  const lang = useUiLang((s) => s.lang);
  if (lang === "en") return null;
  const text = (k: keyof typeof UI) => UI[k][lang];
  return (
    <p className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-2" aria-live="polite">
      {tr.state === "loading" && (
        <span className="inline-flex items-center gap-1.5">
          <Sparkles size={13} className="text-waitlist" aria-hidden="true" />
          <span className="shimmer-text">{text("aiTranslated")}…</span>
        </span>
      )}
      {(tr.state === "done" || tr.state === "original") && (
        <>
          <span className="inline-flex items-center gap-1.5 rounded-full px-2 h-6 bg-[rgba(106,95,176,0.10)] text-waitlist">
            <Sparkles size={13} aria-hidden="true" /> {tr.state === "done" ? text("aiTranslated") : "English"}
          </span>
          <button className="underline hover:text-ink" onClick={tr.toggle}>
            {tr.state === "done" ? text("showOriginal") : text("showTranslation")}
          </button>
        </>
      )}
      {(tr.state === "off" || tr.state === "failed") && <span>{text("englishOnly")}</span>}
    </p>
  );
}
