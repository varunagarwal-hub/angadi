import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { useStore } from "../state/store";
import { useReducedMotionPref } from "./ui";
import { Wordmark } from "./Wordmark";
import { useUiLang } from "../i18n/ui";

/** The one orchestrated moment (SPEC §10.6): ~2.5 s, skippable with a click or any key. */
export function Processing() {
  const result = useStore((s) => s.result)!;
  const finish = useStore((s) => s.finishProcessing);
  const reduced = useReducedMotionPref();
  const lang = useUiLang((s) => s.lang);
  const apps = result.appOrder.length;
  const ters = Object.keys(result.territoryById).length;
  const slots = result.territories.reduce((n, t) => n + t.openSlots, 0);
  const L = (en: string, hi: string, kn: string) => (lang === "hi" ? hi : lang === "kn" ? kn : en);
  const steps = [
    L("Reading sheets", "शीट पढ़ी जा रही हैं", "ಶೀಟ್‌ಗಳನ್ನು ಓದಲಾಗುತ್ತಿದೆ"),
    L(`Checking ${apps} application${apps === 1 ? "" : "s"}`, `${apps} आवेदनों की जाँच`, `${apps} ಅರ್ಜಿಗಳ ಪರಿಶೀಲನೆ`),
    L(`Matching ${ters} ${ters === 1 ? "territory" : "territories"}`, `${ters} क्षेत्रों से मिलान`, `${ters} ಪ್ರದೇಶಗಳೊಂದಿಗೆ ಹೊಂದಿಸಲಾಗುತ್ತಿದೆ`),
    L(`Allocating ${slots} open slot${slots === 1 ? "" : "s"}`, `${slots} खाली स्लॉट बाँटे जा रहे हैं`, `${slots} ಖಾಲಿ ಸ್ಥಾನಗಳ ಹಂಚಿಕೆ`),
    result.invariantsOk ? L("Rules check passed", "नियम जाँच पास", "ನಿಯಮ ಪರಿಶೀಲನೆ ಯಶಸ್ವಿ") : L("Rules check finished with problems", "नियम जाँच में समस्याएँ मिलीं", "ನಿಯಮ ಪರಿಶೀಲನೆಯಲ್ಲಿ ಸಮಸ್ಯೆಗಳು"),
  ];
  const [done, setDone] = useState(0);

  useEffect(() => {
    if (reduced) {
      finish();
      return;
    }
    const timers = steps.map((_, i) => setTimeout(() => setDone(i + 1), 380 * (i + 1)));
    const end = setTimeout(finish, 380 * steps.length + 450);
    const skip = () => finish();
    window.addEventListener("keydown", skip);
    return () => {
      timers.forEach(clearTimeout);
      clearTimeout(end);
      window.removeEventListener("keydown", skip);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-6 cursor-pointer bg-[#0F1A30] text-white" onClick={finish} role="status" aria-live="polite">
      <div className="w-full max-w-sm">
        <Wordmark tone="light" />
        <div className="mt-8 h-1 rounded-full bg-white/10 overflow-hidden" aria-hidden="true">
          <div
            className="h-full rounded-full bg-[linear-gradient(90deg,#4FBF85,#9C93E0)] transition-[width] duration-300 ease-out"
            style={{ width: `${(done / steps.length) * 100}%` }}
          />
        </div>
        <ul className="mt-6 space-y-3">
          {steps.map((s, i) => {
            const isDone = i < done;
            return (
              <li key={i} className="flex items-center gap-3 transition-opacity duration-200" style={{ opacity: isDone || i === done ? 1 : 0.35 }}>
                <span
                  className={`w-6 h-6 rounded-full border flex items-center justify-center transition-colors ${isDone ? "bg-[#4FBF85] border-[#4FBF85] stamp-in" : "border-white/25"}`}
                  aria-hidden="true"
                >
                  {isDone && <Check size={14} color="#0F1A30" strokeWidth={3} />}
                </span>
                <span className={`text-base ${isDone ? "text-white" : "text-[#C9D5CF]"}`}>{s}</span>
              </li>
            );
          })}
        </ul>
        <p className="mt-10 text-xs text-[#AFC0B8]">{L("Click anywhere to skip.", "छोड़ने के लिए कहीं भी क्लिक करें।", "ಬಿಟ್ಟುಬಿಡಲು ಎಲ್ಲಿಯಾದರೂ ಕ್ಲಿಕ್ ಮಾಡಿ.")}</p>
      </div>
    </div>
  );
}
