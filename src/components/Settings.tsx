import { useMemo, useState } from "react";
import { RotateCcw, Trash2 } from "lucide-react";
import { DEFAULT_CONFIG, SCORING, type EngineConfig } from "../engine/config";
import { runEngine } from "../engine/run";
import { diffResults, type StatusChange as Change } from "../engine/updates";
import { useStore } from "../state/store";
import { deleteWorkspace, useSync } from "../persist/sync";
import { StatusChange } from "./StatusChange";
import { SectionTitle } from "./ui";
import type { Tier } from "../engine/types";

type Path = (string | number)[];

interface Field {
  path: Path;
  label: string;
  unit: string;
  min: number;
  max: number;
  step?: number;
}

const GROUPS: { title: string; note: string; fields: Field[] }[] = [
  {
    title: "Money",
    note: "Minimum and recommended investment by city tier. Below the minimum: up to the first % is a condition, up to the second % puts the application on hold, beyond that it's declined.",
    fields: [
      { path: ["tierMinimum", 1], label: "Tier 1 minimum", unit: "₹ lakh", min: 1, max: 500 },
      { path: ["tierMinimum", 2], label: "Tier 2 minimum", unit: "₹ lakh", min: 1, max: 500 },
      { path: ["tierMinimum", 3], label: "Tier 3 minimum", unit: "₹ lakh", min: 1, max: 500 },
      { path: ["tierRecommended", 1], label: "Tier 1 recommended", unit: "₹ lakh", min: 1, max: 500 },
      { path: ["tierRecommended", 2], label: "Tier 2 recommended", unit: "₹ lakh", min: 1, max: 500 },
      { path: ["tierRecommended", 3], label: "Tier 3 recommended", unit: "₹ lakh", min: 1, max: 500 },
      { path: ["fundingSmallGapPct"], label: "Short by up to this: a condition", unit: "%", min: 0, max: 100 },
      { path: ["fundingDeclinePct"], label: "Short by more than this: declined", unit: "%", min: 0, max: 100 },
    ],
  },
  {
    title: "Site",
    note: "Store size limits, and the score needed before we offer a new pin to someone whose space sits on one of our existing stores' pins.",
    fields: [
      { path: ["minSizeSqft"], label: "Minimum store size", unit: "sq ft", min: 50, max: 5000, step: 10 },
      { path: ["maxIdealSizeSqft"], label: "Largest ideal store size", unit: "sq ft", min: 100, max: 10000, step: 50 },
      { path: ["relocateMinScore"], label: "Score needed to offer another pin", unit: "points", min: 0, max: 100 },
    ],
  },
  {
    title: "Distance to our stores",
    note: "Only applied when both pins have reliable coordinates. Closer than the first radius costs the larger penalty; closer than the second costs the smaller one.",
    fields: [
      { path: ["cannibalTier1Km", 0], label: "Tier 1: strong overlap under", unit: "km", min: 0, max: 50, step: 0.5 },
      { path: ["cannibalTier1Km", 1], label: "Tier 1: some overlap under", unit: "km", min: 0, max: 50, step: 0.5 },
      { path: ["cannibalTier23Km", 0], label: "Tier 2 and 3: strong overlap under", unit: "km", min: 0, max: 50, step: 0.5 },
      { path: ["cannibalTier23Km", 1], label: "Tier 2 and 3: some overlap under", unit: "km", min: 0, max: 50, step: 0.5 },
      { path: ["cannibalPenalty", 0], label: "Strong overlap penalty", unit: "points", min: 0, max: 15 },
      { path: ["cannibalPenalty", 1], label: "Some overlap penalty", unit: "points", min: 0, max: 15 },
    ],
  },
  {
    title: "Payback estimate",
    note: "Used only for the payback range shown to partners; it doesn't change any decision.",
    fields: [
      { path: ["monthlyRevenueLakh", 1], label: "Tier 1 monthly sales", unit: "₹ lakh", min: 0.5, max: 100, step: 0.5 },
      { path: ["monthlyRevenueLakh", 2], label: "Tier 2 monthly sales", unit: "₹ lakh", min: 0.5, max: 100, step: 0.5 },
      { path: ["monthlyRevenueLakh", 3], label: "Tier 3 monthly sales", unit: "₹ lakh", min: 0.5, max: 100, step: 0.5 },
      { path: ["marginStreetPct"], label: "Partner margin, street store", unit: "%", min: 1, max: 60 },
      { path: ["marginMallPct"], label: "Partner margin, mall unit", unit: "%", min: 1, max: 60 },
    ],
  },
  {
    title: "Timing",
    note: "",
    fields: [
      { path: ["lowPriorityDelayWeeks"], label: "Later start for low-priority territories", unit: "weeks", min: 0, max: 26 },
      { path: ["closeCallMargin"], label: "Close call if within", unit: "points", min: 0, max: 20 },
    ],
  },
];

function getAt(cfg: EngineConfig, path: Path): number {
  let v: unknown = cfg;
  for (const k of path) v = (v as Record<string | number, unknown>)[k];
  return Number(v);
}

function setAt(cfg: EngineConfig, path: Path, value: number): EngineConfig {
  const next = structuredClone(cfg);
  let o = next as unknown as Record<string | number, unknown>;
  for (const k of path.slice(0, -1)) o = o[k] as Record<string | number, unknown>;
  o[path[path.length - 1]] = value;
  return next;
}

function changedFields(a: EngineConfig, b: EngineConfig): string[] {
  const out: string[] = [];
  for (const g of GROUPS) for (const f of g.fields) if (getAt(a, f.path) !== getAt(b, f.path)) out.push(`${f.label} ${getAt(a, f.path)} → ${getAt(b, f.path)} ${f.unit}`);
  return out;
}

function validate(c: EngineConfig): string | null {
  for (const g of GROUPS)
    for (const f of g.fields) {
      const v = getAt(c, f.path);
      if (!(v >= f.min && v <= f.max)) return `${f.label} must be between ${f.min} and ${f.max} ${f.unit}.`;
    }
  for (const t of [1, 2, 3] as Tier[]) if (c.tierRecommended[t] < c.tierMinimum[t]) return `Tier ${t}: the recommended amount can't be below the minimum.`;
  if (c.fundingDeclinePct < c.fundingSmallGapPct) return "The decline threshold must be at least the condition threshold.";
  if (c.maxIdealSizeSqft < c.minSizeSqft) return "The largest ideal size must be bigger than the minimum size.";
  if (c.cannibalTier1Km[0] > c.cannibalTier1Km[1] || c.cannibalTier23Km[0] > c.cannibalTier23Km[1]) return "The strong-overlap radius must be smaller than the some-overlap radius.";
  return null;
}

export function Settings() {
  const config = useStore((s) => s.config);
  const input = useStore((s) => s.input);
  const overrides = useStore((s) => s.overrides);
  const today = useStore((s) => s.today);
  const ai = useStore((s) => s.ai);
  const result = useStore((s) => s.result);
  const setConfig = useStore((s) => s.setConfig);
  const select = useStore((s) => s.select);
  const workspaceId = useStore((s) => s.workspaceId);
  const syncStatus = useSync((s) => s.status);
  const [draft, setDraft] = useState<EngineConfig>(config);
  const [applied, setApplied] = useState<{ diff: Change[]; fields: string[] } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleted, setDeleted] = useState<"ok" | "failed" | null>(null);

  const error = validate(draft);
  const pending = changedFields(config, draft);
  const preview = useMemo(() => {
    if (!input || !result || error || !pending.length) return null;
    try {
      return diffResults(result, runEngine(input, { today, config: draft, overrides, ai }));
    } catch {
      return null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, input, overrides, today, ai, result, error, pending.length]);

  function apply(cfg: EngineConfig, label: string) {
    const fields = changedFields(config, cfg);
    const diff = setConfig(cfg, label);
    setApplied({ diff, fields });
    setDraft(cfg);
  }

  const isDefault = changedFields(DEFAULT_CONFIG, config).length === 0;

  return (
    <div className="p-5 space-y-8 max-w-[640px]">
      <section>
        <SectionTitle>How every decision is made</SectionTitle>
        <ol className="space-y-2 text-sm list-decimal pl-5">
          <li>We check each application for missing or contradictory details. Anything we can't trust puts it on hold, with the exact question to ask.</li>
          <li>Investment far below the minimum for the city's tier is declined, with a suggestion that fits the money.</li>
          <li>Everyone else gets a readiness score out of 100 from five parts (below).</li>
          <li>Within each territory, slots go in score order (then investment, then experience, then application ID). A pin never gets two stores, and never one where we already have a store.</li>
          <li>Anyone placed with something still to fix is approved with conditions and a deadline; everyone else placed is approved. The rest are waitlisted in rank order.</li>
          <li>AI only reads free text and writes summaries; it can never change a decision.</li>
        </ol>
      </section>

      <section>
        <SectionTitle>Readiness score</SectionTitle>
        <table className="w-full text-sm">
          <tbody className="divide-y divide-[var(--rule)]">
            <tr>
              <td className="py-2 pr-3 font-medium">Capital</td>
              <td className="py-2 pr-3 tabular text-ink-2">{SCORING.capital.max}</td>
              <td className="py-2">Full points at the recommended amount; 15–25 between minimum and recommended; 8 if slightly short.</td>
            </tr>
            <tr>
              <td className="py-2 pr-3 font-medium">Operator</td>
              <td className="py-2 pr-3 tabular text-ink-2">{SCORING.operator.max}</td>
              <td className="py-2">Retail experience (2 to 20 points), plus eyewear 5, retail 4 or other business 3; minus 5 if someone else runs the store.</td>
            </tr>
            <tr>
              <td className="py-2 pr-3 font-medium">Site</td>
              <td className="py-2 pr-3 tabular text-ink-2">{SCORING.site.max}</td>
              <td className="py-2">Owned 12 or rented 11; ground floor 8, mall 7, unknown 3, upper 2; size within range 5. No space yet: 3.</td>
            </tr>
            <tr>
              <td className="py-2 pr-3 font-medium">Timeline</td>
              <td className="py-2 pr-3 tabular text-ink-2">{SCORING.timeline.max}</td>
              <td className="py-2">Target fits the 3 months we need with a ready space (5 without): 10; a month short: 6; more: 2.</td>
            </tr>
            <tr>
              <td className="py-2 pr-3 font-medium">Location</td>
              <td className="py-2 pr-3 tabular text-ink-2">{SCORING.location.max}</td>
              <td className="py-2">Territory priority High 15, Medium 10, Low 6; minus points if very close to one of our stores.</td>
            </tr>
          </tbody>
        </table>
      </section>

      <section>
        <SectionTitle aside={!isDefault ? <span className="text-xs text-conditional-text">Changed from defaults</span> : null}>Assumptions you can change</SectionTitle>
        <p className="text-sm text-ink-2 mb-4">Every change re-runs all decisions. You'll see what would change before you apply it, and it's logged in History.</p>
        <div className="space-y-6">
          {GROUPS.map((g) => (
            <fieldset key={g.title}>
              <legend className="text-sm font-semibold">{g.title}</legend>
              {g.note && <p className="text-xs text-ink-2 mt-0.5 mb-2 max-w-[60ch]">{g.note}</p>}
              <div className="grid sm:grid-cols-2 gap-x-4 gap-y-2 mt-2">
                {g.fields.map((f) => {
                  const id = `cfg-${f.path.join("-")}`;
                  const v = getAt(draft, f.path);
                  const changed = v !== getAt(config, f.path);
                  return (
                    <label key={id} htmlFor={id} className="flex items-center justify-between gap-3 text-sm">
                      <span className={changed ? "font-medium" : ""}>{f.label}</span>
                      <span className="inline-flex items-center gap-1.5 shrink-0">
                        <input
                          id={id}
                          type="number"
                          inputMode="decimal"
                          min={f.min}
                          max={f.max}
                          step={f.step ?? 1}
                          value={Number.isFinite(v) ? v : ""}
                          onChange={(e) => {
                            const n = Number(e.target.value);
                            if (e.target.value === "" || !Number.isFinite(n)) return;
                            setDraft(setAt(draft, f.path, n));
                          }}
                          className={`w-20 h-8 px-2 rounded-ctl border text-right tabular bg-surface focus:outline-none focus:border-ink ${changed ? "border-conditional" : "border-rule"}`}
                        />
                        <span className="w-12 text-xs text-ink-2">{f.unit}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          ))}
        </div>
      </section>

      <section className="sticky bottom-0 -mx-5 px-5 py-3 bg-surface border-t border-rule space-y-2">
        {error && <p className="text-sm text-declined">{error}</p>}
        {!error && pending.length > 0 && (
          <p className="text-sm">
            {preview === null ? "Checking…" : preview.length === 0 ? "No decision would change." : `${preview.length} decision${preview.length === 1 ? "" : "s"} would change.`}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <button className="btn-primary btn-sm" disabled={!!error || !pending.length} onClick={() => apply(draft, `Settings: ${pending.join("; ")}`)}>
            Apply changes
          </button>
          <button className="btn-secondary btn-sm" disabled={!pending.length} onClick={() => setDraft(config)}>
            Discard edits
          </button>
          <button className="btn-ghost btn-sm" disabled={isDefault} onClick={() => apply(DEFAULT_CONFIG, "Settings: reset to defaults")}>
            <RotateCcw size={14} aria-hidden="true" /> Reset to defaults
          </button>
        </div>
      </section>

      {applied && (
        <section aria-live="polite">
          <SectionTitle>Last change</SectionTitle>
          <ul className="text-sm text-ink-2 space-y-0.5 mb-2">
            {applied.fields.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
          {applied.diff.length === 0 ? (
            <p className="text-sm">No decision changed.</p>
          ) : (
            <ul className="space-y-1.5">
              {applied.diff.map((c) => (
                <li key={c.appId}>
                  <StatusChange c={c} onOpen={() => select(c.appId, { open: true, tab: "why" })} />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <section className="border-t border-rule pt-5">
        <SectionTitle>This workspace</SectionTitle>
        <p className="text-sm text-ink-2">
          Your file is processed in your browser. {workspaceId ? "A private copy is saved so you can reopen it from this page's address; nobody can find it without the link." : syncStatus === "off" ? "Saving isn't switched on for this site." : "A private copy is being saved."}
        </p>
        {workspaceId && deleted !== "ok" && (
          <div className="mt-3">
            {!confirmDelete ? (
              <button className="btn-secondary btn-sm text-declined" onClick={() => setConfirmDelete(true)}>
                <Trash2 size={14} aria-hidden="true" /> Delete this workspace
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span>Delete the saved copy and its change log? This can't be undone.</span>
                <button
                  className="btn-primary btn-sm bg-declined hover:bg-declined"
                  onClick={async () => {
                    const ok = await deleteWorkspace();
                    setDeleted(ok ? "ok" : "failed");
                    if (ok) useStore.getState().reset();
                  }}
                >
                  Yes, delete it
                </button>
                <button className="btn-ghost btn-sm" onClick={() => setConfirmDelete(false)}>
                  Cancel
                </button>
              </div>
            )}
            {deleted === "failed" && <p className="text-sm text-declined mt-2">We couldn't delete it right now. Try again in a moment.</p>}
          </div>
        )}
      </section>
    </div>
  );
}
