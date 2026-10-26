import { Languages } from "lucide-react";
import { LANG_NAMES, UI, useUiLang, type UiLang } from "../i18n/ui";

const SHORT: Record<UiLang, string> = { en: "EN", hi: "हि", kn: "ಕ" };

/** Switch the whole interface between English, Hindi and Kannada. */
export function LangSwitch({ tone = "ink" }: { tone?: "ink" | "light" }) {
  const lang = useUiLang((s) => s.lang);
  const set = useUiLang((s) => s.set);
  const light = tone === "light";
  return (
    <div
      role="radiogroup"
      aria-label={UI.language[lang]}
      className={`inline-flex items-center h-8 p-0.5 rounded-full border ${light ? "border-white/20 bg-white/5" : "border-rule bg-surface"}`}
    >
      <Languages size={14} className={`mx-1.5 ${light ? "text-[#BFD0C8]" : "text-ink-2"}`} aria-hidden="true" />
      {(Object.keys(SHORT) as UiLang[]).map((l) => {
        const on = l === lang;
        return (
          <button
            key={l}
            role="radio"
            aria-checked={on}
            aria-label={LANG_NAMES[l]}
            title={LANG_NAMES[l]}
            lang={l}
            onClick={() => set(l)}
            className={`h-7 min-w-[30px] px-2 rounded-full text-xs font-semibold transition-colors ${
              on ? (light ? "bg-white text-ink" : "bg-ink text-white") : light ? "text-[#DDE5E1] hover:bg-white/10" : "text-ink-2 hover:bg-[#1b2a4a0d] hover:text-ink"
            }`}
          >
            {SHORT[l]}
          </button>
        );
      })}
    </div>
  );
}
