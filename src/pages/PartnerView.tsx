import { useEffect, useState } from "react";
import { Check, Copy, Loader2, MapPin, MessageCircle } from "lucide-react";
import { addWeeks } from "../engine/dates";
import { LANG_FONT, LANG_LABEL, MODULE_NOTES, PARTNER_PAGE, READINESS, STAGE_TEXT, WHO, cityName, dateIn, moduleTitle, statusWord, type Lang } from "../i18n/templates";
import { defaultLang, type PartnerViewData } from "../partner/view";
import { StatusChip } from "../components/StatusChip";
import { PinBox } from "../components/PinBox";
import { Wordmark } from "../components/Wordmark";
import type { City } from "../engine/types";

/** Read-only partner page at /p/{token} (SPEC §16.9). Shows only this partner's own information. */
export function PartnerView({ token }: { token: string }) {
  const [view, setView] = useState<PartnerViewData | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "missing" | "error">("loading");
  const [lang, setLang] = useState<Lang>("en");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const ctrl = new AbortController();
    fetch(`/api/partner?token=${encodeURIComponent(token)}`, { signal: ctrl.signal })
      .then(async (r) => {
        if (r.status === 404 || r.status === 400) return setState("missing");
        const j = await r.json();
        if (!j.ok) return setState("error");
        setView(j.view);
        setLang(defaultLang(j.view));
        setState("ok");
      })
      .catch(() => setState("error"));
    return () => ctrl.abort();
  }, [token]);

  if (state !== "ok" || !view) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 px-6 text-center">
        <Wordmark />
        {state === "loading" ? (
          <p className="inline-flex items-center gap-2 text-ink-2">
            <Loader2 size={16} className="animate-spin" aria-hidden="true" /> Loading…
          </p>
        ) : (
          <p className="text-ink-2 max-w-sm">
            {state === "missing" ? PARTNER_PAGE.notFound.en : "We couldn't load this page right now. Please try again in a moment."}
          </p>
        )}
      </div>
    );
  }

  const t = (k: keyof typeof PARTNER_PAGE) => PARTNER_PAGE[k][lang];
  const msg = view.messages[lang];
  const font = LANG_FONT[lang];
  const store = view.training?.shadowing ? `${view.training.shadowing.storeId}, ${view.training.shadowing.city}` : undefined;

  return (
    <div className={`min-h-screen bg-paper ${font}`} lang={lang}>
      <header className="border-b border-rule bg-surface">
        <div className="mx-auto max-w-[720px] px-4 h-14 flex items-center justify-between gap-3">
          <Wordmark compact />
          <div role="radiogroup" aria-label="Language" className="inline-flex rounded-ctl border border-rule p-0.5 bg-paper">
            {(["kn", "hi", "en"] as Lang[]).map((l) => (
              <button key={l} role="radio" aria-checked={lang === l} onClick={() => setLang(l)} className={`h-8 px-3 rounded-[5px] text-sm ${LANG_FONT[l]} ${lang === l ? "bg-surface shadow-sm font-semibold" : "text-ink-2"}`}>
                {LANG_LABEL[l]}
              </button>
            ))}
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[720px] px-4 py-8 space-y-8">
        <section>
          <p className="text-sm text-ink-2">{t("yourApplication")}</p>
          <h1 className="text-xl font-bold mt-1">{view.name}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <StatusChip status={view.status} />
            <span className="text-sm text-ink-2">{statusWord(view.status, lang)}</span>
            <span className="text-sm text-ink-2 tabular">{view.appId}</span>
          </div>
          {view.pin && (
            <div className="mt-4 flex items-end gap-3">
              <PinBox pin={view.pin} size="md" dashed={!view.territoryId} />
              <span className="text-sm text-ink-2 pb-1">{cityName(view.city as City | null, lang)}</span>
            </div>
          )}
        </section>

        <section>
          <h2 className="text-lg font-semibold">{t("message")}</h2>
          <div className="mt-3 rounded-panel bg-[#E7F3EC] border border-[#CFE5D8] p-4 text-[15px] leading-relaxed whitespace-pre-wrap">{msg}</div>
          <div className="mt-3 flex gap-2 font-sans">
            <button
              className="btn-secondary btn-sm"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(msg);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                } catch {
                  /* blocked */
                }
              }}
            >
              {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />} {copied ? "Copied" : "Copy"}
            </button>
            <a className="btn-primary btn-sm" href={`https://wa.me/?text=${encodeURIComponent(msg)}`} target="_blank" rel="noopener noreferrer">
              <MessageCircle size={14} aria-hidden="true" /> WhatsApp
            </a>
          </div>
        </section>

        {view.plan && (
          <section>
            <h2 className="text-lg font-semibold">{t("timeline")}</h2>
            <p className="mt-1 text-sm">
              {t("opening")}: <span className="font-semibold">{dateIn(view.plan.openingDate, lang)}</span>
            </p>
            <ol className="mt-3 border-l-2 border-rule ml-1.5 space-y-3">
              {view.plan.stages.map((s) => (
                <li key={s.key} className="pl-4 relative">
                  <span className="absolute -left-[7px] top-1.5 w-3 h-3 rounded-full bg-surface border-2 border-ink" aria-hidden="true" />
                  <p className="font-medium">{STAGE_TEXT[s.key]?.[lang] ?? s.key}</p>
                  <p className="text-sm text-ink-2 tabular">
                    {dateIn(addWeeks(view.plan!.kickoff, Number(s.start)), lang)}, {s.weeks} {t("weeks")}
                  </p>
                </li>
              ))}
              <li className="pl-4 relative">
                <span className="absolute -left-[8px] top-1 w-3.5 h-3.5 rotate-45 bg-approved" aria-hidden="true" />
                <p className="font-semibold">{STAGE_TEXT.opening[lang]}</p>
                <p className="text-sm text-ink-2">{dateIn(view.plan.openingDate, lang)}</p>
              </li>
            </ol>
          </section>
        )}

        {view.training && (
          <section>
            <h2 className="text-lg font-semibold">{t("training")}</h2>
            {view.training.shadowing && (
              <p className="mt-2 text-sm flex gap-2">
                <MapPin size={15} className="mt-0.5 shrink-0 text-postal" aria-hidden="true" /> {moduleTitle("shadowing", lang, store)}
              </p>
            )}
            <ol className="mt-3 space-y-2">
              {view.training.modules.map((m, i) => (
                <li key={m.key} className="grid grid-cols-[22px_1fr] gap-2">
                  <span className="text-sm text-ink-2 tabular">{i + 1}</span>
                  <div>
                    <p className="font-medium">{moduleTitle(m.key, lang, store)}</p>
                    <p className="text-xs text-ink-2">
                      {WHO[m.who]?.[lang]}
                      {m.note && MODULE_NOTES[m.note] ? `. ${MODULE_NOTES[m.note][lang]}` : ""}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        )}

        {view.plan && (
          <section>
            <h2 className="text-lg font-semibold">{t("checklist")}</h2>
            <ul className="mt-3 space-y-1.5">
              {READINESS.map((r) => (
                <li key={r.key} className="flex gap-2 text-sm">
                  <span className="mt-1 w-3.5 h-3.5 rounded-[3px] border border-ink-2 shrink-0" aria-hidden="true" />
                  {r.text[lang]}
                </li>
              ))}
            </ul>
          </section>
        )}

        <p className="text-xs text-ink-2 border-t border-rule pt-4">
          {t("privacy")} {t("sharedOn")} {dateIn(view.createdAt, lang)}.
        </p>
      </main>
    </div>
  );
}
