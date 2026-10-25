import { useEffect, useLayoutEffect, useState } from "react";
import { create } from "zustand";
import { useStore } from "../state/store";
import { suggestions } from "../commands/respond";

const KEY = "angadi-tour-done";

export const useTour = create<{ step: number | null; start: () => void; stop: () => void; next: () => void }>((set, get) => ({
  step: null,
  start: () => set({ step: 0 }),
  stop: () => {
    try {
      localStorage.setItem(KEY, "1");
    } catch {
      /* private mode */
    }
    set({ step: null });
  },
  next: () => {
    const s = get().step;
    if (s === null) return;
    if (s >= 3) get().stop();
    else set({ step: s + 1 });
  },
}));

export function tourSeen(): boolean {
  // Automated test browsers skip the tour so it doesn't block their clicks.
  if (typeof navigator !== "undefined" && navigator.webdriver) return true;
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return true;
  }
}

/** First-run guided tour (SPEC §16.7): four steps, skippable, shown once per browser. */
export function Tour() {
  const step = useTour((s) => s.step);
  const stop = useTour((s) => s.stop);
  const next = useTour((s) => s.next);
  const result = useStore((s) => s.result);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const chips = result ? suggestions(result) : [];

  const steps = [
    {
      target: "decisions",
      title: "Every applicant, decided",
      body: "This bar counts the five decisions: Approved, Conditional, On hold, Waitlisted and Declined. Select one to filter the list. The tick on the right means the pin-code rules were checked after every change.",
    },
    {
      target: "dossier",
      title: "Why, in plain words",
      body: "Pick anyone to see the decision, the reasons, what would change it (with Simulate buttons), and the score behind it. Plan, Training and Message are ready for everyone who gets a slot.",
    },
    {
      target: "center",
      title: "Pin by pin",
      body: "Territories shows each slot, every pin (red means one of our stores is already there) and who's next in line. Map shows the same on a map.",
    },
    {
      target: "command",
      title: "Ask, or tell it something new",
      body: `Type a question or an update in plain English, Hinglish or Kannada. Try: ${chips.slice(0, 2).map((c) => `“${c}”`).join(" or ")}. Decisions re-run instantly and you can undo.`,
    },
  ];

  useEffect(() => {
    if (step === 2) useStore.getState().setCenterTab("territories");
  }, [step]);

  useLayoutEffect(() => {
    if (step === null) return;
    const measure = () => {
      const el = document.querySelector(`[data-tour="${steps[step].target}"]`);
      setRect(el ? el.getBoundingClientRect() : null);
    };
    measure();
    window.addEventListener("resize", measure);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") stop();
      if (e.key === "ArrowRight" || e.key === "Enter") next();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("keydown", onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  if (step === null) return null;
  const s = steps[step];
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const cardW = Math.min(360, vw - 32);
  // Place the card beside the highlighted area, falling back to the centre.
  let top = vh / 2 - 90;
  let left = vw / 2 - cardW / 2;
  if (rect && vw >= 768) {
    if (rect.bottom + 200 < vh) top = rect.bottom + 12;
    else if (rect.top - 200 > 0) top = rect.top - 200;
    left = Math.min(Math.max(16, rect.left + rect.width / 2 - cardW / 2), vw - cardW - 16);
    if (s.target === "dossier") {
      left = Math.max(16, rect.left - cardW - 16);
      top = rect.top + 80;
    }
  }
  return (
    <div className="fixed inset-0 z-[2500]" role="dialog" aria-modal="true" aria-label={`Tour, step ${step + 1} of 4: ${s.title}`}>
      {rect ? (
        <div
          className="absolute rounded-panel pointer-events-none transition-all duration-200"
          style={{ top: rect.top - 4, left: rect.left - 4, width: rect.width + 8, height: rect.height + 8, boxShadow: "0 0 0 9999px rgba(27,42,74,0.45)", outline: "2px solid #fff" }}
        />
      ) : (
        <div className="absolute inset-0 bg-[rgba(27,42,74,0.45)]" />
      )}
      <div className="absolute panel p-4 shadow-[0_12px_40px_rgba(27,42,74,0.25)]" style={{ top, left, width: cardW }}>
        <p className="text-xs text-ink-2 tabular">Step {step + 1} of 4</p>
        <h2 className="text-lg font-semibold mt-0.5">{s.title}</h2>
        <p className="text-sm mt-1.5">{s.body}</p>
        <div className="mt-4 flex items-center justify-between">
          <button className="btn-ghost btn-sm" onClick={stop}>
            Skip the tour
          </button>
          <button className="btn-primary btn-sm" onClick={next} autoFocus>
            {step === 3 ? "Start using it" : "Next"}
          </button>
        </div>
      </div>
    </div>
  );
}
