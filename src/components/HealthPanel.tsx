import { useMemo, useState, type ReactNode } from "react";
import { useT } from "../i18n/ui";
import { ChevronDown, ChevronUp, X } from "lucide-react";
import { useStore } from "../state/store";
import { fileHealth } from "../engine/health";

/** File health report, shown after processing and dismissible (SPEC §16.6). */
export function HealthPanel({ exampleNote }: { exampleNote?: ReactNode }) {
  const result = useStore((s) => s.result)!;
  const skipped = useStore((s) => s.skipped);
  const fileNotes = useStore((s) => s.fileNotes);
  const dismissed = useStore((s) => s.healthDismissed);
  const dismiss = useStore((s) => s.dismissHealth);
  const setIdFilter = useStore((s) => s.setIdFilter);
  const [open, setOpen] = useState(false);
  const t = useT();
  const h = useMemo(() => fileHealth(result, skipped), [result, skipped]);
  if (dismissed) return null;

  const blocks = h.issues.filter((i) => i.severity === "block");
  const pill = (label: string, ids: string[], tone: string) => (
    <button
      key={label}
      onClick={() => setIdFilter({ label, ids })}
      className={`inline-flex items-center gap-1.5 h-7 px-2.5 rounded-ctl text-[13px] border hover:border-ink-2 ${tone}`}
      title={`Show ${ids.length} in the queue`}
    >
      <span className="tabular font-semibold">{ids.length}</span> {label}
    </button>
  );

  return (
    <section className="px-4 lg:px-5 py-2.5 border-b border-rule bg-surface text-sm" aria-label="File health">
      <div className="flex items-center gap-3">
        <p className="flex-1 min-w-0">
          <span className="font-semibold">{t("fileHealthLabel")}</span> {h.rowsRead} rows read
          {h.skipped.length ? `, ${h.skipped.length} skipped` : ""}. {h.appsWithProblems} need{h.appsWithProblems === 1 ? "s" : ""} information
          <span className="hidden sm:inline"> before a decision</span>
          {h.structure.length ? (
            <span className="hidden sm:inline">
              , and {h.structure.length} thing{h.structure.length === 1 ? "" : "s"} about the territories {h.structure.length === 1 ? "is" : "are"} worth knowing
            </span>
          ) : null}
          .{exampleNote}
        </p>
        <button className="btn-ghost btn-sm shrink-0" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
          {open ? <ChevronUp size={14} aria-hidden="true" /> : <ChevronDown size={14} aria-hidden="true" />} {open ? "Hide" : "Details"}
        </button>
        <button className="p-1 text-ink-2 hover:text-ink shrink-0" onClick={dismiss} aria-label="Dismiss the file health report">
          <X size={15} aria-hidden="true" />
        </button>
      </div>
      {open && (
        <div className="mt-3 space-y-3 max-h-[40vh] overflow-y-auto pb-1">
          {blocks.length > 0 && (
            <div>
              <p className="text-xs text-ink-2 mb-1.5">Blocking a decision (select to show them in the queue)</p>
              <div className="flex flex-wrap gap-1.5">{blocks.map((i) => pill(i.label, i.ids, "border-[#E3C6BF] bg-[rgba(184,64,42,0.06)]"))}</div>
            </div>
          )}
          {h.issues.some((i) => i.severity === "attention") && (
            <div>
              <p className="text-xs text-ink-2 mb-1.5">Conditions if placed</p>
              <div className="flex flex-wrap gap-1.5">{h.issues.filter((i) => i.severity === "attention").map((i) => pill(i.label, i.ids, "border-rule bg-[rgba(201,138,11,0.08)]"))}</div>
            </div>
          )}
          {h.issues.some((i) => i.severity === "info") && (
            <div>
              <p className="text-xs text-ink-2 mb-1.5">Read with care</p>
              <div className="flex flex-wrap gap-1.5">{h.issues.filter((i) => i.severity === "info").map((i) => pill(i.label, i.ids, "border-rule bg-surface"))}</div>
            </div>
          )}
          {h.structure.length > 0 && (
            <div>
              <p className="text-xs text-ink-2 mb-1.5">Territories and stores</p>
              <ul className="space-y-1">
                {h.structure.map((s) => (
                  <li key={s.label}>
                    <button className="text-left hover:underline" onClick={() => s.ids.length && setIdFilter({ label: s.label, ids: s.ids })} disabled={!s.ids.length}>
                      <span className="font-medium">{s.label}:</span> <span className="text-ink-2">{s.detail}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {(h.skipped.length > 0 || fileNotes.length > 0) && (
            <div>
              <p className="text-xs text-ink-2 mb-1.5">Skipped and notes</p>
              <ul className="space-y-0.5 text-ink-2">
                {fileNotes.map((n) => (
                  <li key={n}>{n}</li>
                ))}
                {h.skipped.slice(0, 20).map((s) => (
                  <li key={`${s.sheet}-${s.row}`}>
                    {s.sheet} row {s.row}: {s.reason}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
