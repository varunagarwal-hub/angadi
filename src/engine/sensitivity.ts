// Close calls and decision stability (SPEC §16.2).
// Margin: score distance to the nearest competitor across the slot line in a contested territory or pin.
// Stability: re-run the engine with key assumptions moved ±10% and see which decisions change.
import { CITIES, type EngineConfig } from "./config";
import { runEngine, type RunOptions } from "./run";
import type { EngineInput, EngineResult, StabilityInfo } from "./types";

/** Margin: positive = won by this many points, negative = lost by this many, null = uncontested. */
export type Stability = StabilityInfo;

interface Variant {
  key: string;
  describe: (cfg: EngineConfig, appCity: keyof typeof CITIES | null) => string;
  apply: (cfg: EngineConfig) => EngineConfig;
}

const r1 = (n: number) => Math.round(n * 10) / 10;

function variants(): Variant[] {
  const out: Variant[] = [];
  for (const f of [1.1, 0.9]) {
    const word = f > 1 ? "higher" : "lower";
    out.push({
      key: `tierMinimum×${f}`,
      apply: (c) => ({ ...c, tierMinimum: { 1: r1(c.tierMinimum[1] * f), 2: r1(c.tierMinimum[2] * f), 3: r1(c.tierMinimum[3] * f) } }),
      describe: (c, city) => {
        const t = city ? CITIES[city].tier : 2;
        return `the Tier ${t} minimum were ₹${r1(c.tierMinimum[t] * f)} lakh (10% ${word})`;
      },
    });
    out.push({
      key: `minSize×${f}`,
      apply: (c) => ({ ...c, minSizeSqft: Math.round(c.minSizeSqft * f) }),
      describe: (c) => `the minimum store size were ${Math.round(c.minSizeSqft * f)} sq ft (10% ${word})`,
    });
    out.push({
      key: `radii×${f}`,
      apply: (c) => ({
        ...c,
        cannibalTier1Km: [r1(c.cannibalTier1Km[0] * f), r1(c.cannibalTier1Km[1] * f)],
        cannibalTier23Km: [r1(c.cannibalTier23Km[0] * f), r1(c.cannibalTier23Km[1] * f)],
      }),
      describe: () => `the distance-to-our-stores radii were 10% ${f > 1 ? "wider" : "narrower"}`,
    });
  }
  return out;
}

export function scoreMargins(result: EngineResult, closeCallMargin: number): Record<string, Pick<Stability, "margin" | "against" | "closeCall">> {
  const out: Record<string, Pick<Stability, "margin" | "against" | "closeCall">> = {};
  for (const t of result.territories) {
    if (!t.placed.length || !t.waitlist.length) continue;
    const placed = [...t.placed].sort((a, b) => (result.decisions[a].order ?? 0) - (result.decisions[b].order ?? 0));
    const lastIn = placed[placed.length - 1];
    const firstOut = t.waitlist[0];
    const lastScore = result.decisions[lastIn].score;
    const outScore = result.decisions[firstOut].score;
    for (const id of placed) {
      const m = result.decisions[id].score - outScore;
      if (!out[id] || Math.abs(m) < Math.abs(out[id].margin ?? Infinity)) out[id] = { margin: m, against: firstOut, closeCall: m < closeCallMargin };
    }
    for (const id of t.waitlist) {
      const m = result.decisions[id].score - lastScore;
      if (!out[id] || Math.abs(m) < Math.abs(out[id].margin ?? Infinity)) out[id] = { margin: m, against: lastIn, closeCall: -m < closeCallMargin };
    }
  }
  // Same-pin contests (e.g. two applicants for 572101) count even across territories.
  const byPin = new Map<string, string[]>();
  for (const id of result.appOrder) {
    const p = result.applications[id].pin;
    if (p && ["Approved", "Conditional", "Waitlisted"].includes(result.decisions[id].status)) byPin.set(p, [...(byPin.get(p) ?? []), id]);
  }
  for (const ids of byPin.values()) {
    if (ids.length < 2) continue;
    const winner = ids.find((id) => result.decisions[id].assignedPin === result.applications[id].pin);
    if (!winner) continue;
    for (const id of ids) {
      if (id === winner) continue;
      const m = result.decisions[winner].score - result.decisions[id].score;
      if (!out[winner] || Math.abs(m) < Math.abs(out[winner].margin ?? Infinity)) out[winner] = { margin: m, against: id, closeCall: m < closeCallMargin };
      if (!out[id] || Math.abs(m) < Math.abs(out[id].margin ?? Infinity)) out[id] = { margin: -m, against: winner, closeCall: m < closeCallMargin };
    }
  }
  return out;
}

/** Runs 6 extra engine passes (±10% on three assumptions). Skipped for very large files to stay fast. */
export function computeStability(input: EngineInput, opts: RunOptions, base: EngineResult, maxApps = 300): Record<string, Stability> {
  const cfg = opts.config!;
  const margins = scoreMargins(base, cfg.closeCallMargin);
  const out: Record<string, Stability> = {};
  for (const id of base.appOrder) {
    const m = margins[id];
    out[id] = { margin: m?.margin ?? null, against: m?.against ?? null, closeCall: !!m?.closeCall, stable: true, flips: [] };
  }
  if (base.appOrder.length > maxApps) return out;
  for (const v of variants()) {
    let alt: EngineResult;
    try {
      alt = runEngine(input, { ...opts, config: v.apply(cfg), shadows: false });
    } catch {
      continue;
    }
    for (const id of base.appOrder) {
      const a = alt.decisions[id];
      if (!a || a.status === base.decisions[id].status) continue;
      out[id].stable = false;
      out[id].flips.push({ assumption: v.describe(cfg, base.applications[id].city), status: a.status });
    }
  }
  return out;
}

export function stabilityLine(s: Stability, name: string): string | null {
  const parts: string[] = [];
  if (s.margin !== null && s.against) {
    parts.push(
      s.margin >= 0
        ? `Won by ${s.margin} point${s.margin === 1 ? "" : "s"} over ${s.against}${s.closeCall ? ". Close call: worth a human look" : ""}.`
        : `Missed out by ${-s.margin} point${s.margin === -1 ? "" : "s"} to ${s.against}${s.closeCall ? ". Close call: worth a human look" : ""}.`,
    );
  }
  if (!s.stable && s.flips.length) {
    const f = s.flips[0];
    parts.push(`Sensitive: ${name} would be ${f.status} if ${f.assumption}${s.flips.length > 1 ? `, and in ${s.flips.length - 1} other test${s.flips.length > 2 ? "s" : ""}` : ""}.`);
  } else if (s.margin !== null) {
    parts.push("Stable: the decision holds when our key assumptions move by 10%.");
  }
  return parts.length ? parts.join(" ") : null;
}
