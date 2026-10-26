import { Link2 } from "lucide-react";
import { READINESS, LANG_FONT, type Lang } from "../i18n/templates";
import { setCheck, useLinkChecks } from "../partner/checks";
import { fmtDate } from "../engine/dates";

const BY_TEXT: Record<Lang, { partner: string; team: string }> = {
  en: { partner: "ticked by the partner", team: "ticked by the team" },
  hi: { partner: "पार्टनर ने टिक किया", team: "टीम ने टिक किया" },
  kn: { partner: "ಪಾಲುದಾರರು ಗುರುತಿಸಿದ್ದಾರೆ", team: "ತಂಡ ಗುರುತಿಸಿದೆ" },
};

/**
 * The pre-opening checklist shared through a partner link. The team sees it in the desk and the partner on their
 * page; a tick on either side shows on the other within seconds, with who ticked it and when.
 */
export function SharedChecklist({ token, who, lang = "en", extraDone }: { token: string | undefined; who: "team" | "partner"; lang?: Lang; extraDone?: Record<string, boolean> }) {
  const checks = useLinkChecks((s) => (token ? s.byToken[token] : undefined));
  if (!token)
    return (
      <p className="text-sm text-ink-2 flex gap-2">
        <Link2 size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
        Create a partner link in the Message tab and this checklist is shared: the partner can tick items on their page, and you see it here.
      </p>
    );
  const done = READINESS.filter((r) => checks?.[r.key]?.done || extraDone?.[r.key]).length;
  return (
    <div className={LANG_FONT[lang]} lang={lang}>
      <div className="flex items-center gap-2 mb-2">
        <div className="flex-1 h-1.5 rounded-full bg-rule overflow-hidden" aria-hidden="true">
          <div className="h-full rounded-full bg-approved transition-[width] duration-500" style={{ width: `${(done / READINESS.length) * 100}%` }} />
        </div>
        <span className="text-xs text-ink-2 tabular">
          {done}/{READINESS.length}
        </span>
      </div>
      <ul className="space-y-1.5">
        {READINESS.map((r) => {
          const c = checks?.[r.key];
          const on = !!c?.done || !!extraDone?.[r.key];
          const id = `shared-${token}-${r.key}`;
          return (
            <li key={r.key} className="flex items-start gap-2.5 text-sm">
              <input
                id={id}
                type="checkbox"
                checked={on}
                disabled={!!extraDone?.[r.key] && !c?.done}
                onChange={() => void setCheck(token, r.key, !on, who)}
                className="mt-0.5 w-[18px] h-[18px] accent-[var(--approved)] shrink-0"
              />
              <label htmlFor={id} className="min-w-0">
                <span className={on ? "text-ink" : ""}>{r.text[lang]}</span>
                {c?.done && (
                  <span className="block text-xs text-ink-2">
                    {BY_TEXT[lang][c.by]}, {fmtDate(c.at.slice(0, 10))}
                  </span>
                )}
              </label>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
