import { useEffect, useState } from "react";
import { SectionTitle } from "./ui";

interface Metrics {
  workspaces: number;
  applicationsProcessed: number;
  decidedAutomaticallyPct: number | null;
  overrideRatePct: number | null;
  holdsResolvedByUpdates: number;
  avgUpdatesPerWorkspace: number;
  medianSecondsToFirstDecisionView: number | null;
}

/** Pilot metrics (SPEC §16.13): aggregate adoption numbers across all workspaces; never names or IDs. */
export function PilotMetrics() {
  const [m, setM] = useState<Metrics | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "off">("loading");
  useEffect(() => {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 8000);
    fetch("/api/metrics", { signal: ctrl.signal })
      .then((r) => r.json())
      .then((j) => {
        if (j?.ok) {
          setM(j);
          setState("ok");
        } else setState("off");
      })
      .catch(() => setState("off"))
      .finally(() => clearTimeout(t));
    return () => ctrl.abort();
  }, []);

  return (
    <section>
      <SectionTitle aside={<span className="text-xs text-ink-2">All workspaces, counts only</span>}>Pilot metrics</SectionTitle>
      {state === "loading" && <p className="text-sm text-ink-2">Loading…</p>}
      {state === "off" && <p className="text-sm text-ink-2">Metrics appear once saving is switched on.</p>}
      {state === "ok" && m && (
        <dl className="grid grid-cols-2 md:grid-cols-3 gap-x-6 gap-y-3 text-sm">
          <Item label="Applications processed" value={`${m.applicationsProcessed}`} note={`in ${m.workspaces} workspace${m.workspaces === 1 ? "" : "s"}`} />
          <Item label="Decided without an override" value={m.decidedAutomaticallyPct === null ? "—" : `${m.decidedAutomaticallyPct}%`} note={`Override rate ${m.overrideRatePct ?? 0}%`} />
          <Item label="Holds resolved by updates" value={`${m.holdsResolvedByUpdates}`} note="On hold → decided after new information" />
          <Item label="Updates per workspace" value={`${m.avgUpdatesPerWorkspace}`} note="Average follow-up changes" />
          <Item label="Upload to first decision" value={m.medianSecondsToFirstDecisionView === null ? "—" : `${m.medianSecondsToFirstDecisionView} s`} note="Median" />
        </dl>
      )}
    </section>
  );
}

function Item({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="border-t border-rule pt-2">
      <dt className="text-xs text-ink-2">{label}</dt>
      <dd className="font-display text-lg font-semibold tabular">{value}</dd>
      <dd className="text-xs text-ink-2">{note}</dd>
    </div>
  );
}
