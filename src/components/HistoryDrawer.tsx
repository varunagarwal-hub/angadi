import { Undo2 } from "lucide-react";
import { useStore } from "../state/store";
import { StatusChange } from "./StatusChange";
import { Sheet } from "./ui";

export function HistoryDrawer({ onUndo }: { onUndo: () => void }) {
  const open = useStore((s) => s.historyOpen);
  const setOpen = useStore((s) => s.setHistoryOpen);
  const history = useStore((s) => s.history);
  const select = useStore((s) => s.select);
  return (
    <Sheet open={open} onClose={() => setOpen(false)} title="History">
      {history.length === 0 ? (
        <p className="p-5 text-sm text-ink-2">No changes yet. Updates you make through the command bar, overrides and settings appear here, newest first.</p>
      ) : (
        <ol className="divide-y divide-[var(--rule)]">
          {[...history].reverse().map((h, i) => (
            <li key={h.id} className="p-4">
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-xs text-ink-2 tabular">{new Date(h.at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</p>
                {i === 0 && (
                  <button className="btn-secondary btn-sm" onClick={onUndo}>
                    <Undo2 size={14} aria-hidden="true" /> Undo
                  </button>
                )}
              </div>
              <p className="mt-1 text-sm font-medium">“{h.message}”</p>
              {h.updates.length > 0 && <p className="mt-1 text-xs text-ink-2">{h.updates.map(describeUpdate).join("; ")}</p>}
              {h.diff.length === 0 ? (
                <p className="mt-2 text-sm text-ink-2">No decision changed.</p>
              ) : (
                <ul className="mt-2 space-y-1.5">
                  {h.diff.map((c) => (
                    <li key={c.appId}>
                      <StatusChange c={c} onOpen={() => select(c.appId, { open: true })} />
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ol>
      )}
    </Sheet>
  );
}

export function describeUpdate(u: import("../engine/updates").Update): string {
  switch (u.kind) {
    case "update_app":
      return `${u.appId}: ${Object.entries(u.changes)
        .map(([k, v]) => `${FIELD[k] ?? k} → ${v ?? "blank"}`)
        .join(", ")}`;
    case "withdraw":
      return `${u.appId} withdrawn`;
    case "reinstate":
      return `${u.appId} reinstated`;
    case "update_terr":
      return `${u.territoryId}: ${[
        u.changes.openSlots !== undefined ? `open slots → ${u.changes.openSlots}` : "",
        u.changes.priority ? `priority → ${u.changes.priority}` : "",
        u.changes.pinsAdd?.length ? `added pins ${u.changes.pinsAdd.join(", ")}` : "",
        u.changes.pinsRemove?.length ? `removed pins ${u.changes.pinsRemove.join(", ")}` : "",
      ]
        .filter(Boolean)
        .join(", ")}`;
    case "add_store":
      return `New store on ${u.store.pin}`;
    case "add_app":
      return `New application ${u.application.id}`;
    case "override":
      return `${u.appId} set to ${u.status} by a manager`;
    case "clear_override":
      return `${u.appId} manager decision removed`;
    case "include_example":
      return u.value ? "Template example row included" : "Template example row excluded";
    case "resolve":
      return `${u.appId}: confirmed ${u.codes.map((c) => c.toLowerCase().replace(/_/g, " ")).join(", ")} resolved`;
  }
}

const FIELD: Record<string, string> = {
  investmentLakh: "investment",
  experienceYears: "experience",
  sizeSqft: "size",
  targetMonths: "target",
  space: "space",
  floor: "floor",
  pin: "pin",
  city: "city",
  name: "name",
  language: "language",
  notes: "notes",
  business: "business",
};
