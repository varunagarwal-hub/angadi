import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { gsap, reducedMotion } from "../motion/gsap";
import { BRAND, UI, useUiLang, type UiLang } from "../i18n/ui";
import { useTheme } from "../ui/theme";

const ORDER: UiLang[] = ["en", "hi", "kn"];
const FONT: Record<UiLang, string> = { en: "font-display", hi: "font-hi", kn: "font-kn" };

/** The brand mark: a pin-code tile, and the name cycling through English, Hindi and Kannada. */
export function Wordmark({ compact = false, tone: toneProp }: { compact?: boolean; tone?: "ink" | "light" }) {
  const lang = useUiLang((s) => s.lang);
  const dark = useTheme((s) => s.theme === "dark");
  const tone = toneProp ?? (dark ? "light" : "ink");
  const [i, setI] = useState(() => ORDER.indexOf(lang));

  useEffect(() => setI(ORDER.indexOf(lang)), [lang]);

  // The box takes the width of the word showing, so the tagline sits right after it in every language.
  const box = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = box.current;
    const word = el?.children[i] as HTMLElement | undefined;
    if (!el || !word) return;
    const w = word.offsetWidth;
    if (reducedMotion() || !el.style.width) gsap.set(el, { width: w });
    else gsap.to(el, { width: w, duration: 0.5, ease: "power3.inOut" });
    // Web fonts change the width once they arrive.
    let live = true;
    if (document.fonts && document.fonts.status !== "loaded")
      document.fonts.ready.then(() => {
        if (live) gsap.set(el, { width: word.offsetWidth });
      });
    return () => {
      live = false;
    };
  }, [i]);

  useEffect(() => {
    if (reducedMotion()) return;
    const t = setInterval(() => setI((n) => (n + 1) % ORDER.length), 3200);
    return () => clearInterval(t);
  }, [lang]);

  return (
    <span className="inline-flex items-center gap-2.5 select-none" aria-label={`${BRAND.en}, ${UI.tagline[lang]}`} role="img">
      <Logomark tone={tone} />
      <span className="inline-flex items-center gap-2.5">
        <span ref={box} className="relative inline-block h-7 overflow-hidden align-bottom" aria-hidden="true">
          {ORDER.map((l, n) => (
            <BrandWord key={l} lang={l} active={n === i} tone={tone} />
          ))}
        </span>
        {!compact && <span className={`hidden sm:inline text-sm ${tone === "light" ? "text-[#BFD0C8]" : "text-ink-2"}`}>{UI.tagline[lang]}</span>}
      </span>
    </span>
  );
}

function BrandWord({ lang, active, tone }: { lang: UiLang; active: boolean; tone: "ink" | "light" }) {
  const ref = useRef<HTMLSpanElement>(null);
  const first = useRef(true);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (first.current || reducedMotion()) {
      first.current = false;
      gsap.set(el, { autoAlpha: active ? 1 : 0, yPercent: 0, filter: "blur(0px)" });
      return;
    }
    if (active) gsap.fromTo(el, { autoAlpha: 0, yPercent: 60, filter: "blur(6px)" }, { autoAlpha: 1, yPercent: 0, filter: "blur(0px)", duration: 0.55, ease: "power3.out", delay: 0.12 });
    else gsap.to(el, { autoAlpha: 0, yPercent: -60, filter: "blur(6px)", duration: 0.4, ease: "power2.in" });
  }, [active]);
  return (
    <span ref={ref} lang={lang} className={`absolute left-0 top-0 ${FONT[lang]} text-lg font-bold tracking-tight whitespace-nowrap leading-7 ${tone === "light" ? "text-white" : "text-ink"}`}>
      {BRAND[lang]}
    </span>
  );
}

export function Logomark({ tone = "ink", size = 28 }: { tone?: "ink" | "light"; size?: number }) {
  const bg = tone === "light" ? "#F3F6F4" : "#1B2A4A";
  const fg = tone === "light" ? "#1B2A4A" : "#F3F6F4";
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden="true" className="shrink-0">
      <rect width="28" height="28" rx="7" fill={bg} />
      {/* Six pin-code boxes, the last one stamped red: one store per pin. */}
      {[0, 1, 2].map((c) =>
        [0, 1].map((r) => (
          <rect
            key={`${c}${r}`}
            x={6 + c * 6}
            y={8 + r * 7}
            width="4.5"
            height="5"
            rx="1"
            fill={c === 2 && r === 1 ? "#E5484D" : "none"}
            stroke={c === 2 && r === 1 ? "#E5484D" : fg}
            strokeWidth="1.2"
          />
        )),
      )}
    </svg>
  );
}
