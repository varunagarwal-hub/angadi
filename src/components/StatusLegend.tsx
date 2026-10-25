import { StatusChip } from "./StatusChip";
import type { Status } from "../engine/types";

const MEANING: Record<Status, string> = {
  Approved: "Has a slot and a pin, with nothing left to fix. Onboarding can start now.",
  Conditional: "Has a slot and a pin, held until a deadline. The partner must meet the listed conditions, or the slot passes to the next in line.",
  "On hold": "We can't decide yet because something in the application is missing or contradicts itself. No slot is reserved. Once it's fixed, the application is ranked like everyone else.",
  Waitlisted: "The application is fine, but there's no slot for it right now: others ranked higher, the pin is taken, the territory has no open slots, or the pin is outside our territories. It moves up automatically when a slot frees up.",
  Declined: "The application doesn't meet a basic requirement, such as the minimum investment for the city's tier. We say what would make a new application work.",
};

export function StatusLegend({ onTour }: { onTour?: () => void }) {
  return (
    <div className="p-5 space-y-5">
      {(Object.keys(MEANING) as Status[]).map((s) => (
        <div key={s}>
          <StatusChip status={s} />
          <p className="mt-2 text-sm">{MEANING[s]}</p>
        </div>
      ))}
      <div className="border-t border-rule pt-4 text-sm text-ink-2 space-y-2">
        <p>
          <span className="font-medium text-ink">On hold or waitlisted?</span> On hold means we need information from the applicant. Waitlisted means the application is
          complete, but someone else got the slot.
        </p>
        <p>Every decision comes from fixed rules, so the same file always gives the same result. AI only helps read free text and write messages.</p>
        {onTour && (
          <button className="btn-secondary btn-sm mt-2" onClick={onTour}>
            Take the 4-step tour again
          </button>
        )}
      </div>
    </div>
  );
}
