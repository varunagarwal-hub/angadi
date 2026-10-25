import { useMemo, useState } from "react";
import { UserCheck } from "lucide-react";
import { useStore } from "../state/store";
import { bestFreePins } from "../engine/allocate";
import { STATUSES, type Decision, type Status } from "../engine/types";
import type { Update } from "../engine/updates";
import { STATUS_META } from "./StatusChip";
import { StatusChange } from "./StatusChange";
import { SectionTitle } from "./ui";

/** Human override with a required reason (SPEC §16.1). The engine applies it as a lock and refuses anything that breaks the pin rule. */
export function ChangeDecision({ d }: { d: Decision }) {
  const result = useStore((s) => s.result)!;
  const preview = useStore((s) => s.preview);
  const apply = useStore((s) => s.apply);
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<Status>(d.status === "Approved" ? "Waitlisted" : "Approved");
  const [pin, setPin] = useState<string>("");
  const [reason, setReason] = useState("");
  const [done, setDone] = useState<string | null>(null);
  const a = result.applications[d.appId];
  const positive = status === "Approved" || status === "Conditional";
  const reasonOk = reason.trim().split(/\s+/).filter(Boolean).length >= 3;

  // Pins this applicant could take: their own pin and free pins in their territories.
  const pinOptions = useMemo(() => {
    const taken = new Map<string, string>();
    for (const s of result.stores) taken.set(s.pin, s.id);
    for (const x of Object.values(result.decisions)) if (x.assignedPin && x.appId !== d.appId) taken.set(x.assignedPin, x.appId);
    const opts = new Set<string>();
    for (const tid of d.territoryIds) for (const p of bestFreePins(result.territoryById[tid], taken, 8)) opts.add(p);
    return [...opts];
  }, [result, d.appId, d.territoryIds]);

  const updates: Update[] = [{ kind: "override", appId: d.appId, status, reason: reason.trim() || "preview", pin: positive && pin ? pin : undefined }];
  const trial = useMemo(() => (open ? preview(updates) : null), [open, status, pin, reason, result]); // eslint-disable-line react-hooks/exhaustive-deps
  const refused = trial?.result.refusedOverrides.find((r) => r.appId === d.appId);
  const after = trial?.result.decisions[d.appId];

  if (done) {
    return (
      <section className="border-t border-rule pt-5">
        <p className="text-sm text-approved">{done}</p>
      </section>
    );
  }

  return (
    <section className="border-t border-rule pt-5">
      <SectionTitle>Manager decision</SectionTitle>
      {d.manager ? (
        <div className="text-sm space-y-2">
          <p>
            A manager set this to {d.manager.status}: “{d.manager.reason}”. The rules would otherwise decide it.
          </p>
          <button
            className="btn-secondary btn-sm"
            onClick={() => {
              apply([{ kind: "clear_override", appId: d.appId }], `Remove the manager decision for ${d.appId}`, "override");
              setDone("Manager decision removed; the rules decide again.");
            }}
          >
            Let the rules decide again
          </button>
        </div>
      ) : !open ? (
        <div className="text-sm">
          <p className="text-ink-2">If you know something the rules don't, you can change this decision. A reason is required and logged.</p>
          <button className="btn-secondary btn-sm mt-2" onClick={() => setOpen(true)}>
            <UserCheck size={14} aria-hidden="true" /> Change decision
          </button>
        </div>
      ) : (
        <div className="space-y-3 text-sm">
          <fieldset>
            <legend className="font-medium mb-1.5">New decision</legend>
            <div className="flex flex-wrap gap-1.5">
              {STATUSES.filter((s) => s !== d.status).map((s) => (
                <label key={s} className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-ctl border cursor-pointer ${status === s ? "border-ink" : "border-rule"}`}>
                  <input type="radio" name={`override-${d.appId}`} className="sr-only" checked={status === s} onChange={() => setStatus(s)} />
                  <span style={{ color: STATUS_META[s].text }}>{s}</span>
                </label>
              ))}
            </div>
          </fieldset>
          {positive && (
            <label className="block">
              <span className="font-medium">Pin</span>
              <select value={pin} onChange={(e) => setPin(e.target.value)} className="mt-1 block w-full sm:w-64 h-9 px-2 rounded-ctl border border-rule bg-surface">
                <option value="">Their own pin ({a.pin ?? "none"}), or the best free pin</option>
                {pinOptions.map((p) => (
                  <option key={p} value={p}>
                    {p} (free)
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="block">
            <span className="font-medium">Reason (required)</span>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value.slice(0, 300))}
              rows={2}
              placeholder="For example: the area manager has met her and confirmed the space"
              className="mt-1 block w-full px-2.5 py-2 rounded-ctl border border-rule bg-surface focus:outline-none focus:border-ink"
            />
          </label>
          {refused ? (
            <p className="text-declined">Can't do that: {refused.reason}</p>
          ) : after ? (
            <div className="space-y-1.5">
              <p>
                <span className="font-medium">Result:</span> {d.status} → {after.status}
                {after.assignedPin ? ` on ${after.assignedPin} in ${after.territoryId}` : ""}.
              </p>
              {trial!.diff.filter((c) => c.appId !== d.appId).length > 0 && (
                <>
                  <p className="text-ink-2">This also changes:</p>
                  <ul className="space-y-1">
                    {trial!.diff
                      .filter((c) => c.appId !== d.appId)
                      .map((c) => (
                        <li key={c.appId}>
                          <StatusChange c={c} />
                        </li>
                      ))}
                  </ul>
                </>
              )}
            </div>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <button
              className="btn-primary btn-sm"
              disabled={!reasonOk || !!refused}
              onClick={() => {
                apply(updates, `${status === "Approved" ? "Approve" : status === "Declined" ? "Decline" : `Set to ${status.toLowerCase()}:`} ${d.appId} because ${reason.trim()}`, "override");
                setDone(`Recorded: ${d.appId} is now ${status}, decided by a manager. It's in History and can be undone.`);
              }}
            >
              Confirm change
            </button>
            <button className="btn-ghost btn-sm" onClick={() => setOpen(false)}>
              Cancel
            </button>
            {!reasonOk && <span className="text-xs text-ink-2 self-center">Write a reason of at least three words.</span>}
          </div>
        </div>
      )}
    </section>
  );
}
