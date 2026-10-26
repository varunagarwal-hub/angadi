import { useState } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import { useStore } from "../state/store";
import { READINESS, LANG_FONT, type Lang } from "../i18n/templates";
import { PASS_MARK, QUIZ, QUIZ_TEXT, TRUE_FALSE, scoreQuiz } from "../i18n/quiz";
import { logEvent } from "../persist/sync";
import { setCheck, useLinkChecks } from "../partner/checks";
import { fmtDate } from "../engine/dates";
import { SectionTitle } from "./ui";
import type { Decision } from "../engine/types";

export function quizModules(d: Decision): string[] {
  return (d.training?.modules ?? []).map((m) => m.key).filter((k) => QUIZ[k]);
}

/** Go/no-go checklist before opening day (SPEC §16.11). "Training passed" ticks itself when every module check is passed. */
export function ReadinessGate({ d }: { d: Decision }) {
  const ticks = useStore((s) => s.readiness[d.appId] ?? {});
  const quiz = useStore((s) => s.quiz[d.appId] ?? {});
  const toggle = useStore((s) => s.toggleReadiness);
  const token = useStore((s) => s.partnerLinks[d.appId]);
  const remote = useLinkChecks((s) => (token ? s.byToken[token] : undefined));
  const mods = quizModules(d);
  const passed = mods.filter((m) => (quiz[m] ?? 0) >= PASS_MARK).length;
  const trainingAuto = mods.length > 0 && passed === mods.length;
  const manual = (k: string) => (remote ? !!remote[k]?.done : !!ticks[k]);
  const isOn = (k: string) => (k === "training_passed" ? trainingAuto || manual(k) : manual(k));
  const done = READINESS.filter((r) => isOn(r.key)).length;
  const go = done === READINESS.length;
  return (
    <section>
      <SectionTitle aside={<span className={`text-sm font-semibold ${go ? "text-approved" : "text-ink-2"}`}>{go ? "Go: ready to open" : `Not yet: ${done} of ${READINESS.length}`}</span>}>
        Pre-opening readiness
      </SectionTitle>
      <p className="text-xs text-ink-2 mb-2">
        {token ? "Shared with the partner through their link: their ticks show up here, and yours show on their page." : "Create a partner link in the Message tab to let the partner tick these too."}
      </p>
      <ul className="space-y-1.5">
        {READINESS.map((r) => {
          const id = `ready-${d.appId}-${r.key}`;
          const auto = r.key === "training_passed";
          return (
            <li key={r.key} className="flex items-start gap-2 text-sm">
              <input
                id={id}
                type="checkbox"
                checked={isOn(r.key)}
                disabled={auto && trainingAuto}
                onChange={() => {
                  const next = !manual(r.key);
                  toggle(d.appId, r.key);
                  if (token) void setCheck(token, r.key, next, "team");
                  logEvent("readiness", { appId: d.appId, key: r.key, done: next }, `${d.appId}: ${r.text.en}`);
                }}
                className="mt-0.5 w-4 h-4 accent-[var(--ink)]"
              />
              <label htmlFor={id}>
                {r.text.en}
                {remote?.[r.key]?.done && (
                  <span className="text-xs text-ink-2">
                    {" "}
                    ({remote[r.key].by === "partner" ? "ticked by the partner" : "ticked by the team"}, {fmtDate(remote[r.key].at.slice(0, 10))})
                  </span>
                )}
                {auto && (
                  <span className="text-xs text-ink-2">
                    {" "}
                    ({passed} of {mods.length} module checks passed{trainingAuto ? "; ticked automatically" : ""})
                  </span>
                )}
              </label>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Five true/false statements for one module, in the chosen language. Pass mark 4 of 5. */
export function ModuleCheck({ appId, module, lang }: { appId: string; module: string; lang: Lang }) {
  const best = useStore((s) => s.quiz[appId]?.[module]);
  const setQuiz = useStore((s) => s.setQuiz);
  const [open, setOpen] = useState(false);
  const [answers, setAnswers] = useState<(boolean | null)[]>([null, null, null, null, null]);
  const [result, setResult] = useState<number | null>(null);
  const qs = QUIZ[module];
  if (!qs) return null;
  const [yes, no] = TRUE_FALSE[lang];
  const passed = (best ?? 0) >= PASS_MARK;
  return (
    <div className="mt-1.5">
      {passed && !open ? (
        <span className="inline-flex items-center gap-1 text-xs text-approved font-medium">
          <CheckCircle2 size={13} aria-hidden="true" /> {QUIZ_TEXT.passed[lang]} ({best}/5)
        </span>
      ) : !open ? (
        <button className="text-xs underline text-ink-2 hover:text-ink" onClick={() => setOpen(true)}>
          {QUIZ_TEXT.check[lang]}
        </button>
      ) : null}
      {open && (
        <div className={`mt-2 rounded-panel border border-rule p-3 space-y-2.5 ${LANG_FONT[lang]}`} lang={lang}>
          {qs.map((qq, i) => {
            const right = result !== null && answers[i] === qq.answer;
            return (
              <fieldset key={i} className="text-sm">
                <legend className="mb-1">
                  {i + 1}. {qq.text[lang]}
                </legend>
                <div className="flex items-center gap-2">
                  {[true, false].map((v) => (
                    <label key={String(v)} className={`inline-flex items-center gap-1.5 h-7 px-2.5 rounded-ctl border cursor-pointer ${answers[i] === v ? "border-ink" : "border-rule"}`}>
                      <input
                        type="radio"
                        name={`${appId}-${module}-${i}`}
                        className="sr-only"
                        checked={answers[i] === v}
                        onChange={() => {
                          setResult(null);
                          setAnswers(answers.map((a, j) => (j === i ? v : a)));
                        }}
                      />
                      {v ? yes : no}
                    </label>
                  ))}
                  {result !== null &&
                    (right ? <CheckCircle2 size={15} className="text-approved" aria-label="Correct" /> : <XCircle size={15} className="text-declined" aria-label="Not correct" />)}
                </div>
              </fieldset>
            );
          })}
          <div className="flex items-center gap-3 pt-1 font-sans">
            <button
              className="btn-primary btn-sm"
              disabled={answers.some((a) => a === null)}
              onClick={() => {
                const s = scoreQuiz(module, answers);
                setResult(s);
                setQuiz(appId, module, s);
                logEvent("training_check", { appId, module, score: s }, `${appId}: ${module} check ${s}/5`);
                if (s >= PASS_MARK) setTimeout(() => setOpen(false), 1200);
              }}
            >
              {QUIZ_TEXT.submit[lang]}
            </button>
            {result !== null && (
              <span className={`text-sm ${result >= PASS_MARK ? "text-approved" : "text-declined"}`}>
                {result}/5 {QUIZ_TEXT.score[lang]}
                {result < PASS_MARK ? `. ${QUIZ_TEXT.retry[lang]}` : `. ${QUIZ_TEXT.passed[lang]}`}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
