import { useEffect, useState } from "react";
import { Copy, Check, MessageCircle, MapPin, Link2 } from "lucide-react";
import { buildPartnerView } from "../partner/view";
import { ModuleCheck, ReadinessGate } from "./Readiness";
import { useStore } from "../state/store";
import { addWeeks, daysBetween, fmtDate } from "../engine/dates";
import { deadlineSentence } from "../engine/plan";
import { LANG_FONT, LANG_LABEL, LANG_OF, MODULE_NOTES, TRAINING_LANGUAGE_NOTE, WHO, moduleTitle, MODULES, partnerMessage, type Lang } from "../i18n/templates";
import { Chip, SectionTitle } from "./ui";
import type { Decision } from "../engine/types";

function NotPlaced({ d, what }: { d: Decision; what: string }) {
  return (
    <div className="max-w-[60ch] text-sm text-ink-2 space-y-3">
      <p>
        There is no {what} yet because {d.name} is {d.status.toLowerCase()}. It appears here as soon as the application gets a slot.
      </p>
      {d.unblock[0] && <p className="text-ink">{d.unblock[0]}</p>}
    </div>
  );
}

const LABEL_TONE = { "On track": "text-approved", Tight: "text-conditional-text", "At risk": "text-declined" } as const;

export function PlanTab({ d }: { d: Decision }) {
  const today = useStore((s) => s.result!.today);
  const plan = d.plan;
  if (!plan) return <NotPlaced d={d} what="onboarding plan" />;
  const kickoffOffset = daysBetween(today, plan.kickoff) / 7;
  const targetWeeks = plan.targetDate ? daysBetween(today, plan.targetDate) / 7 : null;
  const span = Math.max(plan.totalWeeks + kickoffOffset, targetWeeks ?? 0) + 1;
  const pct = (w: number) => `${(w / span) * 100}%`;
  const dl = deadlineSentence(plan);
  return (
    <div className="space-y-6">
      <section>
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <p className="font-display text-lg font-semibold">Opening around {fmtDate(plan.openingDate)}</p>
          <span className={`text-sm font-semibold ${LABEL_TONE[plan.label]}`}>{plan.label}</span>
        </div>
        <p className="text-sm text-ink-2 mt-1">
          {plan.totalWeeks} weeks from kickoff on {fmtDate(plan.kickoff)}.{" "}
          {plan.targetDate
            ? plan.weeksLate > 0
              ? `The applicant asked for ${fmtDate(plan.targetDate)}, about ${plan.weeksLate} week${plan.weeksLate === 1 ? "" : "s"} earlier.`
              : `That meets the applicant's target of ${fmtDate(plan.targetDate)}.`
            : "No target date was given."}
          {plan.lowPriorityDelay ? " Kickoff starts 4 weeks later because this is a low-priority territory." : ""}
        </p>
        {dl && <p className={`text-sm mt-2 ${plan.deadline?.achievable ? "text-ink" : "text-declined font-medium"}`}>{dl}</p>}
      </section>

      <section aria-label="Onboarding timeline">
        <SectionTitle>Timeline</SectionTitle>
        <div className="relative">
          <ol className="space-y-2">
            {plan.stages.map((s) => (
              <li key={s.key} className="grid grid-cols-[130px_1fr] sm:grid-cols-[170px_1fr] gap-3 items-center text-sm">
                <span className="text-[13px] leading-tight">{s.label}</span>
                <span className="relative block h-6">
                  <span
                    className="absolute block top-1 h-4 rounded-[3px] bg-ink"
                    style={{ left: pct(kickoffOffset + s.startWeek), width: pct(s.weeks) }}
                    title={`${s.label}: weeks ${s.startWeek + 1}–${s.startWeek + s.weeks}${s.note ? `. ${s.note}` : ""}`}
                  />
                </span>
              </li>
            ))}
            <li className="grid grid-cols-[130px_1fr] sm:grid-cols-[170px_1fr] gap-3 items-center text-sm">
              <span className="font-medium">Opening day</span>
              <span className="relative block h-6">
                <span className="absolute block top-0.5 w-5 h-5 -ml-2.5 rotate-45 rounded-[2px] bg-approved" style={{ left: pct(kickoffOffset + plan.totalWeeks) }} aria-hidden="true" />
              </span>
            </li>
          </ol>
          {/* Today and target markers, drawn over the bar column */}
          <div className="pointer-events-none absolute top-0 bottom-0 left-[142px] sm:left-[182px] right-0" aria-hidden="true">
            <span className="absolute block top-0 bottom-0 border-l border-dashed border-ink-2" style={{ left: 0 }} />
            {targetWeeks !== null && targetWeeks >= 0 && <span className="absolute block top-0 bottom-0 border-l-2 border-conditional" style={{ left: pct(targetWeeks) }} />}
          </div>
        </div>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-2 pl-[142px] sm:pl-[182px]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 border-t border-dashed border-ink-2" /> Today, {fmtDate(today, true)}
          </span>
          {plan.targetDate && (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 border-t-2 border-conditional" /> Applicant's target, {fmtDate(plan.targetDate, true)}
            </span>
          )}
        </div>
        <ul className="mt-4 text-xs text-ink-2 space-y-1">
          {plan.stages
            .filter((s) => s.note)
            .map((s) => (
              <li key={s.key}>
                <span className="text-ink">{s.label}:</span> {s.note}. Ends {fmtDate(addWeeks(plan.kickoff, s.startWeek + s.weeks), true)}.
              </li>
            ))}
        </ul>
      </section>

      <section>
        <SectionTitle>After opening</SectionTitle>
        <ul className="text-sm flex flex-wrap gap-x-6 gap-y-1">
          {plan.reviews.map((r) => (
            <li key={r.label}>
              {r.label}: <span className="tabular">{fmtDate(r.date)}</span>
            </li>
          ))}
        </ul>
      </section>

      <ReadinessGate d={d} />

      {d.payback && (
        <section>
          <SectionTitle>Payback estimate</SectionTitle>
          <p className="text-sm">
            About <span className="font-semibold tabular">{d.payback.low}–{d.payback.high} months</span> to earn back the investment.
          </p>
          <p className="text-xs text-ink-2 mt-1">
            Based on ₹{d.payback.monthlyRevenueLakh} lakh monthly sales and a {d.payback.marginPct}% partner margin, ±20%. Estimate based on our assumptions — edit in
            Settings.
          </p>
        </section>
      )}
    </div>
  );
}

export function TrainingTab({ d }: { d: Decision }) {
  const t = d.training;
  const [lang, setLang] = useState<Lang>(t ? LANG_OF[t.language] : "en");
  useEffect(() => {
    if (t) setLang(LANG_OF[t.language]);
  }, [d.appId, t]);
  if (!t) return <NotPlaced d={d} what="training plan" />;
  const store = t.shadowing ? `${t.shadowing.storeId}, ${t.shadowing.city} ${t.shadowing.pin}` : undefined;
  return (
    <div className="space-y-5">
      <section>
        <p className="font-display text-lg font-semibold">
          {t.ownerWeeks} weeks for the {t.notes.includes("operator") ? "operator" : "owner"}, then {t.staffWeeks} week for staff
        </p>
        <p className="text-sm text-ink-2 mt-1">
          <span className={LANG_FONT[LANG_OF[t.language]]}>{TRAINING_LANGUAGE_NOTE[LANG_OF[t.language]]}</span>
          {LANG_OF[t.language] !== "en" ? ` (trainer and materials in ${t.language})` : ""}.
          {t.notes.includes("operator") ? " The nominated operator attends every module; the owner joins Money and Staff management." : ""}
        </p>
      </section>
      <LangSwitch value={lang} onChange={setLang} />
      {t.shadowing && (
        <p className="flex gap-2 text-sm">
          <MapPin size={15} className="mt-0.5 shrink-0 text-postal" aria-hidden="true" />
          <span>
            Shadowing at our store {t.shadowing.storeId} in {t.shadowing.city} ({t.shadowing.pin})
            {t.shadowing.km !== null ? `, about ${t.shadowing.km} km away` : ""}, because {d.name} has no retail experience.
          </span>
        </p>
      )}
      <ol className="divide-y divide-[var(--rule)] border-y border-rule">
        {t.modules.map((m, i) => (
          <li key={m.key} className="py-3 grid grid-cols-[24px_1fr] gap-2">
            <span className="text-sm text-ink-2 tabular">{i + 1}</span>
            <div className={LANG_FONT[lang]} lang={lang}>
              <p className="font-medium">{moduleTitle(m.key, lang, store)}</p>
              <p className="text-sm text-ink-2 mt-0.5">{MODULES[m.key]?.desc[lang]}</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                <Chip>{WHO[m.who]?.[lang] ?? m.who}</Chip>
                {m.note && MODULE_NOTES[m.note] && <Chip tone="warn">{MODULE_NOTES[m.note][lang]}</Chip>}
              </div>
              {lang !== "en" && <p className="font-sans text-xs text-ink-2 mt-1">{moduleTitle(m.key, "en", store)}</p>}
              <ModuleCheck appId={d.appId} module={m.key} lang={lang} />
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

function LangSwitch({ value, onChange }: { value: Lang; onChange: (l: Lang) => void }) {
  return (
    <div role="radiogroup" aria-label="Language" className="inline-flex rounded-ctl border border-rule p-0.5 bg-paper">
      {(["en", "kn", "hi"] as Lang[]).map((l) => (
        <button
          key={l}
          role="radio"
          aria-checked={value === l}
          onClick={() => onChange(l)}
          className={`h-8 px-3 rounded-[5px] text-sm ${LANG_FONT[l]} ${value === l ? "bg-surface shadow-sm font-semibold text-ink" : "text-ink-2"}`}
        >
          {LANG_LABEL[l]}
        </button>
      ))}
    </div>
  );
}

function SharePartner({ d }: { d: Decision }) {
  const result = useStore((s) => s.result)!;
  const config = useStore((s) => s.config);
  const workspaceId = useStore((s) => s.workspaceId);
  const [state, setState] = useState<{ link?: string; error?: string; busy?: boolean }>({});
  const [copied, setCopied] = useState(false);
  useEffect(() => setState({}), [d.appId, d.status]);
  async function create() {
    if (!workspaceId) return setState({ error: "Partner links need saving to be on. Wait for “Saved” in the header and try again." });
    setState({ busy: true });
    try {
      const view = buildPartnerView(d, result, config);
      const r = await fetch("/api/partner", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ workspaceId, appId: d.appId, view }) });
      const j = await r.json().catch(() => null);
      if (r.status === 201 && j?.token) setState({ link: `${location.origin}/p/${j.token}` });
      else setState({ error: j?.error ?? "We couldn't create the link right now. Try again in a moment." });
    } catch {
      setState({ error: "We couldn't create the link right now. Try again in a moment." });
    }
  }
  const text = state.link ? [partnerMessage(d, { result, config }, LANG_OF[result.applications[d.appId].language]), state.link].join("\n\n") : "";
  return (
    <div className="rounded-panel border border-rule p-4">
      <p className="text-sm font-semibold">Share with partner</p>
      <p className="text-xs text-ink-2 mt-0.5">A private page in their language with this decision, the steps to opening, training and the checklist. No scores or other applicants.</p>
      {!state.link ? (
        <button className="btn-secondary btn-sm mt-2" onClick={create} disabled={state.busy}>
          <Link2 size={14} aria-hidden="true" /> {state.busy ? "Creating…" : "Create partner link"}
        </button>
      ) : (
        <div className="mt-2 space-y-2">
          <a href={state.link} target="_blank" rel="noopener noreferrer" className="block text-sm underline break-all">
            {state.link}
          </a>
          <div className="flex gap-2">
            <button
              className="btn-secondary btn-sm"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(state.link!);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                } catch {
                  /* blocked */
                }
              }}
            >
              {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />} {copied ? "Copied" : "Copy link"}
            </button>
            <a className="btn-primary btn-sm" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer">
              <MessageCircle size={14} aria-hidden="true" /> Send with message
            </a>
          </div>
        </div>
      )}
      {state.error && <p className="text-sm text-declined mt-2">{state.error}</p>}
    </div>
  );
}

export function MessageTab({ d }: { d: Decision }) {
  const result = useStore((s) => s.result)!;
  const config = useStore((s) => s.config);
  const a = result.applications[d.appId];
  const [lang, setLang] = useState<Lang>(LANG_OF[a.language]);
  const [copied, setCopied] = useState(false);
  useEffect(() => setLang(LANG_OF[a.language]), [d.appId, a.language]);
  const text = partnerMessage(d, { result, config }, lang);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }
  return (
    <div className="space-y-4">
      <SharePartner d={d} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <LangSwitch value={lang} onChange={setLang} />
        <span className="text-xs text-ink-2">Preferred language: {a.language}</span>
      </div>
      <div className={`rounded-panel bg-[#E7F3EC] border border-[#CFE5D8] p-4 text-[15px] leading-relaxed whitespace-pre-wrap ${LANG_FONT[lang]}`} lang={lang}>
        {text}
      </div>
      <div className="flex flex-wrap gap-2">
        <button className="btn-secondary" onClick={copy}>
          {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />} {copied ? "Copied" : "Copy"}
        </button>
        <a className="btn-primary" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer">
          <MessageCircle size={16} aria-hidden="true" /> Open in WhatsApp
        </a>
      </div>
      <p className="text-xs text-ink-2">Written from fixed templates, so it always matches the decision. Nothing is sent until you choose to.</p>
    </div>
  );
}
