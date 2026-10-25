import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Check } from "lucide-react";
import { useStore } from "../state/store";
import { useReducedMotionPref } from "./ui";
import { Wordmark } from "./Wordmark";

/** The one orchestrated moment (SPEC §10.6): ~2.5 s, skippable with a click or any key. */
export function Processing() {
  const result = useStore((s) => s.result)!;
  const finish = useStore((s) => s.finishProcessing);
  const reduced = useReducedMotionPref();
  const apps = result.appOrder.length;
  const ters = Object.keys(result.territoryById).length;
  const slots = result.territories.reduce((n, t) => n + t.openSlots, 0);
  const steps = [
    "Reading sheets",
    `Checking ${apps} application${apps === 1 ? "" : "s"}`,
    `Matching ${ters} ${ters === 1 ? "territory" : "territories"}`,
    `Allocating ${slots} open slot${slots === 1 ? "" : "s"}`,
    result.invariantsOk ? "Rules check passed" : "Rules check finished with problems",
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
    <div className="min-h-screen flex flex-col items-center justify-center px-6 cursor-pointer" onClick={finish} role="status" aria-live="polite">
      <div className="w-full max-w-sm">
        <Wordmark />
        <ul className="mt-8 space-y-3">
          {steps.map((s, i) => {
            const isDone = i < done;
            return (
              <motion.li
                key={s}
                initial={{ opacity: 0.35 }}
                animate={{ opacity: isDone || i === done ? 1 : 0.35 }}
                transition={{ duration: 0.2 }}
                className="flex items-center gap-3"
              >
                <span
                  className={`w-6 h-6 rounded-[4px] border flex items-center justify-center transition-colors ${isDone ? "bg-ink border-ink" : "border-rule bg-surface"}`}
                  aria-hidden="true"
                >
                  {isDone && <Check size={14} color="#fff" strokeWidth={3} />}
                </span>
                <span className={`text-base ${isDone ? "text-ink" : "text-ink-2"}`}>{s}</span>
              </motion.li>
            );
          })}
        </ul>
        <p className="mt-10 text-xs text-ink-2">Click anywhere to skip.</p>
      </div>
    </div>
  );
}
