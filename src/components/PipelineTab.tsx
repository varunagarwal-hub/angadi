import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Printer } from "lucide-react";
import { useStore } from "../state/store";
import { pipeline, type Pipeline } from "../engine/pipeline";
import { fmtDate } from "../engine/dates";
import { STATUS_ORDER } from "./StatusChip";
import { SectionTitle } from "./ui";
import { PilotMetrics } from "./PilotMetrics";

const lakh = (n: number) => (n >= 100 ? `₹${(n / 100).toFixed(2)} crore` : `₹${n} lakh`);

/** Network pipeline (SPEC §16.10): openings per month, capital, slots, projected sales, and a printable brief. */
export function PipelineTab() {
  const result = useStore((s) => s.result)!;
  const config = useStore((s) => s.config);
  const fileName = useStore((s) => s.fileName);
  const select = useStore((s) => s.select);
  const p = useMemo(() => pipeline(result, config), [result, config]);
  const [table, setTable] = useState(false);

  return (
    <div className="h-full overflow-y-auto">
      <div className="px-4 lg:px-5 py-4 max-w-[900px] space-y-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <p className="text-sm text-ink-2 max-w-[60ch]">The network this file would build, if every approved and conditional partner opens on plan.</p>
          <button className="btn-secondary btn-sm" onClick={() => window.print()}>
            <Printer size={14} aria-hidden="true" /> Print committee summary
          </button>
        </div>

        <section className="grid grid-cols-2 2xl:grid-cols-4 gap-x-6 gap-y-4" aria-label="Headline numbers">
          <Stat label="New stores planned" value={String(p.placed)} note={`${p.approved} approved, ${p.conditional} conditional, of ${p.openSlots} open slots`} />
          <Stat label="Partner capital committed" value={lakh(p.capitalLakh)} note="Sum of placed partners' investment" />
          <Stat label="Monthly sales when all open" value={lakh(p.monthlySalesLakh)} note="From the per-tier sales assumption in Settings" />
          <Stat
            label="Expected openings"
            value={p.firstOpening ? `${p.firstOpening.replace(/ 20\d\d$/, "")} – ${p.lastOpening!.replace(/ 20\d\d$/, "")}` : "None yet"}
            note="First to last, if every plan holds"
          />
        </section>

        <section>
          <SectionTitle aside={<button className="text-xs underline text-ink-2" onClick={() => setTable((v) => !v)}>{table ? "Show chart" : "Show as table"}</button>}>
            Expected openings by month
          </SectionTitle>
          {p.months.length === 0 ? (
            <p className="text-sm text-ink-2">Nobody is placed yet, so there are no openings to plan.</p>
          ) : table ? (
            <table className="text-sm">
              <tbody>
                {p.months.map((m) => (
                  <tr key={m.key} className="border-b border-rule">
                    <td className="py-1 pr-6">{m.label}</td>
                    <td className="py-1 pr-6 tabular">{m.count}</td>
                    <td className="py-1 text-ink-2">{m.ids.join(", ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <MonthBars p={p} onPick={(id) => select(id, { open: true })} />
          )}
        </section>

        <section>
          <SectionTitle>Slots filled by territory</SectionTitle>
          <ul className="space-y-2">
            {p.territories.map((t) => (
              <li key={t.id} className="grid grid-cols-[110px_1fr_auto] items-center gap-3 text-sm">
                <span>
                  <span className="font-medium">{t.id}</span> <span className="text-ink-2">{t.city}</span>
                </span>
                <span className="flex gap-[2px] h-3" title={`${t.id}: ${t.filled} of ${t.open} slots filled, ${t.waiting} waiting`} aria-hidden="true">
                  {t.open === 0 ? (
                    <span className="text-xs text-ink-2 leading-3">No open slots</span>
                  ) : (
                    Array.from({ length: t.open }, (_, i) => (
                      <span key={i} className={`flex-1 max-w-[56px] rounded-[3px] ${i < t.filled ? "bg-ink" : "border border-dashed border-[#A9B2C4]"}`} />
                    ))
                  )}
                </span>
                <span className="text-xs text-ink-2 tabular whitespace-nowrap">
                  {t.filled}/{t.open}
                  {t.waiting ? `, ${t.waiting} waiting` : ""}
                </span>
              </li>
            ))}
          </ul>
        </section>

        {p.risks.length > 0 && (
          <section>
            <SectionTitle>Worth watching</SectionTitle>
            <ul className="space-y-1.5 text-sm">
              {p.risks.map((r) => (
                <li key={r.label}>
                  <span className="font-medium tabular">{r.ids.length}</span> {r.label.toLowerCase()}: <span className="text-ink-2">{r.ids.join(", ")}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <PilotMetrics />
      </div>
      {createPortal(<PrintSummary p={p} fileName={fileName} />, document.body)}
    </div>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="border-t border-rule pt-2">
      <p className="text-xs text-ink-2">{label}</p>
      <p className="font-display text-lg font-semibold tabular mt-0.5 whitespace-nowrap">{value}</p>
      <p className="text-xs text-ink-2 mt-0.5">{note}</p>
    </div>
  );
}

function MonthBars({ p, onPick }: { p: Pipeline; onPick: (id: string) => void }) {
  const max = Math.max(1, ...p.months.map((m) => m.count));
  const [hover, setHover] = useState<string | null>(null);
  const h = hover ? p.months.find((m) => m.key === hover) : null;
  return (
    <div>
      <div className="relative h-40 flex items-end gap-[2px] border-b border-rule" role="img" aria-label={`Openings per month: ${p.months.map((m) => `${m.label} ${m.count}`).join(", ")}`}>
        {p.months.map((m) => (
          <button
            key={m.key}
            className="flex-1 h-full flex flex-col justify-end items-center group"
            onMouseEnter={() => setHover(m.key)}
            onMouseLeave={() => setHover(null)}
            onFocus={() => setHover(m.key)}
            onBlur={() => setHover(null)}
            onClick={() => m.ids[0] && onPick(m.ids[0])}
            aria-label={`${m.label}: ${m.count} opening${m.count === 1 ? "" : "s"}`}
          >
            {m.count > 0 && <span className="text-xs tabular text-ink-2 mb-1">{m.count}</span>}
            <span className={`w-full max-w-[44px] rounded-t-[4px] ${hover === m.key ? "bg-[#13203a]" : "bg-ink"}`} style={{ height: `${(m.count / max) * 80}%`, minHeight: m.count ? 4 : 0 }} />
          </button>
        ))}
      </div>
      <div className="flex gap-[2px] mt-1">
        {p.months.map((m) => (
          <span key={m.key} className="flex-1 text-center text-[11px] text-ink-2">
            {m.label}
          </span>
        ))}
      </div>
      <p className="mt-2 text-xs text-ink-2 min-h-[2.5em]" aria-live="polite">
        {h && h.count > 0 ? (
          <>
            <span className="font-semibold text-ink">{h.label}:</span> {h.ids.join(", ")}
          </>
        ) : (
          "Point at a bar to see who opens that month; select it to open the first one."
        )}
      </p>
    </div>
  );
}

/** One-page expansion-committee brief, shown only when printing (browser's Save as PDF). */
function PrintSummary({ p, fileName }: { p: Pipeline; fileName: string | null }) {
  const result = useStore((s) => s.result)!;
  const config = useStore((s) => s.config);
  const placed = result.appOrder.filter((id) => ["Approved", "Conditional"].includes(result.decisions[id].status));
  return (
    <div className="print-only text-[11px] leading-snug text-black">
      <h1 className="font-display text-[20px] font-bold">Expansion committee summary</h1>
      <p className="mt-0.5">
        {fileName ?? "Applications"}, prepared {fmtDate(result.today)} with Namma Angadi. Decisions come from fixed rules; the rules check {result.invariantsOk ? "passed" : "failed"}.
      </p>
      <p className="mt-2">
        {STATUS_ORDER.map((s) => `${s} ${result.counts[s]}`).join(", ")}. {p.placed} new stores planned of {p.openSlots} open slots, {lakh(p.capitalLakh)} of partner capital, about {lakh(p.monthlySalesLakh)} a month in sales once open
        {p.firstOpening ? `, openings from ${p.firstOpening} to ${p.lastOpening}` : ""}.
      </p>
      <h2 className="font-semibold text-[13px] mt-3">Partners to approve</h2>
      <table className="w-full mt-1 border-collapse">
        <thead>
          <tr className="text-left border-b border-black">
            <th className="py-0.5 pr-2">ID</th>
            <th className="py-0.5 pr-2">Partner</th>
            <th className="py-0.5 pr-2">Decision</th>
            <th className="py-0.5 pr-2">Pin</th>
            <th className="py-0.5 pr-2">Score</th>
            <th className="py-0.5 pr-2">Opening</th>
            <th className="py-0.5">Conditions</th>
          </tr>
        </thead>
        <tbody>
          {placed.map((id) => {
            const d = result.decisions[id];
            return (
              <tr key={id} className="border-b border-[#ccc] align-top">
                <td className="py-0.5 pr-2 whitespace-nowrap">{id}</td>
                <td className="py-0.5 pr-2">{d.name}</td>
                <td className="py-0.5 pr-2">{d.status}{d.manager ? " (manager)" : ""}</td>
                <td className="py-0.5 pr-2">{d.assignedPin} {d.territoryId}</td>
                <td className="py-0.5 pr-2">{d.score}</td>
                <td className="py-0.5 pr-2">{d.plan ? fmtDate(d.plan.openingDate, true) : ""}</td>
                <td className="py-0.5">{d.conditions.map((c) => c.text.replace(/ within \d+ days.*$/, "")).join("; ")}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <h2 className="font-semibold text-[13px] mt-3">Slots by territory</h2>
      <p>{p.territories.map((t) => `${t.id} ${t.city ?? ""} ${t.filled}/${t.open}${t.waiting ? ` (${t.waiting} waiting)` : ""}`).join("; ")}.</p>
      {p.risks.length > 0 && (
        <>
          <h2 className="font-semibold text-[13px] mt-3">Worth discussing</h2>
          <ul className="list-disc pl-4">
            {p.risks.map((r) => (
              <li key={r.label}>
                {r.label}: {r.ids.join(", ")}
              </li>
            ))}
          </ul>
        </>
      )}
      <h2 className="font-semibold text-[13px] mt-3">Assumptions</h2>
      <p>
        Minimum investment ₹{config.tierMinimum[1]}/{config.tierMinimum[2]}/{config.tierMinimum[3]} lakh (Tier 1/2/3); minimum store {config.minSizeSqft} sq ft; monthly sales ₹{config.monthlyRevenueLakh[1]}/{config.monthlyRevenueLakh[2]}/{config.monthlyRevenueLakh[3]} lakh;
        partner margin {config.marginStreetPct}% street, {config.marginMallPct}% mall. Never two stores in one pin, never on an existing store's pin, never more than the open slots.
      </p>
    </div>
  );
}
