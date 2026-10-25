// Slot and pin allocation (SPEC §7). The single source of truth for ranking.
import { coordOf, haversineKm } from "./geo";
import type { ManagerOverride, Priority, Store, Territory } from "./types";

export interface Candidate {
  id: string;
  pin: string;
  hasSpace: boolean;
  score: number;
  investment: number;
  experience: number;
  /** Member territories (pin listed in them). */
  territories: string[];
  /** Ready space sits on an existing-store pin, and the applicant may be offered another pin. */
  relocate: boolean;
  /** Ready space sits on an existing-store pin, and the applicant is not eligible to relocate. */
  siteBlocked: boolean;
  lock?: ManagerOverride;
  /** False when the applicant is only a candidate because of a manager decision. */
  eligibleByRules: boolean;
}

export interface Placement {
  territoryId: string;
  pin: string;
  /** The applicant has to find a space in a pin other than their own. */
  moved: boolean;
  byManager: boolean;
}

export type WaitReason = "OUTSIDE_TERRITORY" | "OUTRANKED" | "PIN_TAKEN" | "NO_SLOTS" | "SITE_BLOCKED";

export interface Attempt {
  territoryId: string;
  kind: "zero" | "full" | "pin_taken" | "no_free_pin" | "site_blocked";
  holder?: string;
}

export interface AllocResult {
  order: string[];
  placements: Record<string, Placement>;
  waiting: Record<string, { reason: WaitReason; attempts: Attempt[] }>;
  remaining: Record<string, number>;
  placedBy: Record<string, string[]>;
  /** pin → holder ("ST-03" for stores, application ID for new placements). */
  taken: Map<string, string>;
  refused: { appId: string; reason: string }[];
  /** Applicants in overlapping territories counted against a different territory than the default order, to place a stronger set overall. */
  overlapMoves: Record<string, { from: string; to: string; gainedBy: string[] }>;
}

const PRIORITY_RANK: Record<Priority, number> = { High: 0, Medium: 1, Low: 2 };

export function compareCandidates(a: Candidate, b: Candidate): number {
  return b.score - a.score || b.investment - a.investment || b.experience - a.experience || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

export function territoryOrder(ids: string[], terById: Record<string, Territory>, remaining: Record<string, number>): string[] {
  return [...ids].sort((x, y) => {
    const a = terById[x];
    const b = terById[y];
    return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || (remaining[y] ?? 0) - (remaining[x] ?? 0) || (x < y ? -1 : x > y ? 1 : 0);
  });
}

/**
 * Best free pin in a territory: usable coordinates first, then pins no other applicant asked for,
 * then farthest from the nearest existing or already-assigned store, then lowest pin number.
 */
export function bestFreePins(ter: Territory, taken: Map<string, string>, limit = 99, requested: Set<string> = new Set()): string[] {
  const free = ter.pins.filter((p) => !taken.has(p));
  const refs = [...taken.keys()].map((p) => coordOf(p)).filter((c): c is NonNullable<typeof c> => !!c && c.usable);
  const scored = free.map((p) => {
    const c = coordOf(p);
    const usable = !!c?.usable;
    let dist = -1;
    if (usable) {
      dist = refs.length ? Math.min(...refs.map((r) => haversineKm(c!, r))) : 0;
    }
    return { p, usable, dist, open: !requested.has(p) };
  });
  scored.sort((a, b) => Number(b.usable) - Number(a.usable) || Number(b.open) - Number(a.open) || b.dist - a.dist || a.p.localeCompare(b.p));
  return scored.slice(0, limit).map((s) => s.p);
}

const MAX_OVERLAP_COMBOS = 128;

/**
 * Allocation with one refinement over the plain rank-order pass: an applicant whose pin sits in several
 * territories is counted against whichever one places the most applicants, then the highest total score.
 * Ties keep the default order (priority, then free slots, then ID), so the result stays deterministic.
 */
export function allocate(candidates: Candidate[], territories: Territory[], stores: Store[], requested: Set<string> = new Set()): AllocResult {
  const base = allocateOnce(candidates, territories, stores, {}, requested);
  const flexible = [...candidates].sort(compareCandidates).filter((c) => c.territories.length > 1 && !c.lock && c.eligibleByRules);
  if (!flexible.length) return base;
  let combos = 1;
  for (const f of flexible) combos *= f.territories.length;
  if (combos > MAX_OVERLAP_COMBOS) return base;
  const metric = (r: AllocResult) => {
    const ids = Object.keys(r.placements);
    const sum = ids.reduce((s, id) => s + (candidates.find((c) => c.id === id)?.score ?? 0), 0);
    return [ids.length, sum];
  };
  let best = base;
  let bestM = metric(base);
  const choice = new Array(flexible.length).fill(0);
  for (let n = 0; n < combos; n++) {
    let k = n;
    for (let i = 0; i < flexible.length; i++) {
      choice[i] = k % flexible[i].territories.length;
      k = Math.floor(k / flexible[i].territories.length);
    }
    const prefs: Record<string, string[]> = {};
    flexible.forEach((f, i) => {
      const first = f.territories[choice[i]];
      prefs[f.id] = [first, ...f.territories.filter((t) => t !== first)];
    });
    const r = allocateOnce(candidates, territories, stores, prefs, requested);
    const m = metric(r);
    if (m[0] > bestM[0] || (m[0] === bestM[0] && m[1] > bestM[1])) {
      best = r;
      bestM = m;
    }
  }
  if (best !== base) {
    for (const f of flexible) {
      const from = base.placements[f.id]?.territoryId;
      const to = best.placements[f.id]?.territoryId;
      if (from && to && from !== to) {
        const gainedBy = (best.placedBy[from] ?? []).filter((id) => !(base.placedBy[from] ?? []).includes(id));
        best.overlapMoves[f.id] = { from, to, gainedBy };
      }
    }
  }
  return best;
}

function allocateOnce(
  candidates: Candidate[],
  territories: Territory[],
  stores: Store[],
  prefs: Record<string, string[]>,
  requested: Set<string>,
): AllocResult {
  const terById = Object.fromEntries(territories.map((t) => [t.id, t]));
  const sorted = [...candidates].sort(compareCandidates);
  const taken = new Map<string, string>();
  for (const s of stores) if (!taken.has(s.pin)) taken.set(s.pin, s.id);
  const storePins = new Set(stores.map((s) => s.pin));
  const remaining: Record<string, number> = Object.fromEntries(territories.map((t) => [t.id, t.openSlots]));
  const placedBy: Record<string, string[]> = Object.fromEntries(territories.map((t) => [t.id, []]));
  const placements: Record<string, Placement> = {};
  const waiting: AllocResult["waiting"] = {};
  const refused: AllocResult["refused"] = [];

  const place = (c: Candidate, tid: string, pin: string, byManager: boolean) => {
    placements[c.id] = { territoryId: tid, pin, moved: pin !== c.pin, byManager };
    taken.set(pin, c.id);
    remaining[tid] -= 1;
    placedBy[tid].push(c.id);
  };

  // 1. Manager locks take their slots first (SPEC §16.1).
  for (const c of sorted.filter((x) => x.lock)) {
    const lock = c.lock!;
    if (!c.territories.length) {
      refused.push({ appId: c.id, reason: `Pin ${c.pin} isn't in any territory, so there is no slot to give. Add the pin to a territory first.` });
      continue;
    }
    const tids = territoryOrder(c.territories, terById, remaining);
    const tid = tids.find((t) => remaining[t] > 0) ?? tids.find((t) => terById[t].openSlots > 0);
    if (!tid) {
      refused.push({
        appId: c.id,
        reason: `${tids.join(" and ")} ${tids.length > 1 ? "have" : "has"} no open slots, and we never open more stores than the slots allow. Add a slot first.`,
      });
      continue;
    }
    const ter = terById[tid];
    let pin = lock.pin ?? c.pin;
    if (lock.pin) {
      if (!ter.pins.includes(lock.pin)) {
        refused.push({ appId: c.id, reason: `Pin ${lock.pin} isn't in ${tid}. Free pins there: {FREE:${tid}}.` });
        continue;
      }
      if (taken.has(lock.pin)) {
        const holder = taken.get(lock.pin)!;
        refused.push({
          appId: c.id,
          reason: `Pin ${lock.pin} already has ${storePins.has(lock.pin) ? `our store ${holder}` : `${holder} placed there by a manager`}, and we never open two stores in one pin. Free pins in ${tid}: {FREE:${tid}}.`,
        });
        continue;
      }
    } else if (taken.has(pin)) {
      const free = bestFreePins(ter, taken, 1);
      if (!free.length) {
        refused.push({ appId: c.id, reason: `Every pin in ${tid} is already taken.` });
        continue;
      }
      pin = free[0];
    }
    if (remaining[tid] <= 0) {
      // The territory is full of locks already.
      refused.push({ appId: c.id, reason: `All ${ter.openSlots} slot${ter.openSlots === 1 ? "" : "s"} in ${tid} are already held by manager decisions.` });
      continue;
    }
    place(c, tid, pin, true);
  }

  // 2. Everyone else, in rank order.
  for (const c of sorted) {
    // A refused manager lock falls through to the normal rules (only if the rules allow the applicant at all).
    if (placements[c.id] || !c.eligibleByRules) continue;
    if (!c.territories.length) {
      waiting[c.id] = { reason: "OUTSIDE_TERRITORY", attempts: [] };
      continue;
    }
    const attempts: Attempt[] = [];
    let done = false;
    for (const tid of prefs[c.id] ?? territoryOrder(c.territories, terById, remaining)) {
      const ter = terById[tid];
      if (c.siteBlocked) {
        attempts.push({ territoryId: tid, kind: "site_blocked", holder: taken.get(c.pin) });
        continue;
      }
      if (ter.openSlots <= 0) {
        attempts.push({ territoryId: tid, kind: "zero" });
        continue;
      }
      if (remaining[tid] <= 0) {
        attempts.push({ territoryId: tid, kind: "full" });
        continue;
      }
      if (!taken.has(c.pin)) {
        place(c, tid, c.pin, false);
        done = true;
        break;
      }
      const holder = taken.get(c.pin)!;
      if (!c.hasSpace || c.relocate) {
        const free = bestFreePins(ter, taken, 1, requested);
        if (free.length) {
          place(c, tid, free[0], false);
          done = true;
          break;
        }
        attempts.push({ territoryId: tid, kind: "no_free_pin", holder });
        continue;
      }
      attempts.push({ territoryId: tid, kind: "pin_taken", holder });
    }
    if (!done) {
      let reason: WaitReason;
      if (attempts.some((a) => a.kind === "site_blocked")) reason = "SITE_BLOCKED";
      else if (attempts.some((a) => a.kind === "pin_taken")) reason = "PIN_TAKEN";
      else if (attempts.length && attempts.every((a) => a.kind === "zero")) reason = "NO_SLOTS";
      else reason = "OUTRANKED";
      waiting[c.id] = { reason, attempts };
    }
  }

  // Free pins in refusal messages reflect the final allocation, not the moment the override was checked.
  for (const r of refused) {
    r.reason = r.reason.replace(/\{FREE:([^}]+)\}/g, (_, tid: string) => {
      const free = terById[tid] ? bestFreePins(terById[tid], taken, 4) : [];
      return free.length ? free.join(", ") : "none right now";
    });
  }
  return { order: sorted.map((c) => c.id), placements, waiting, remaining, placedBy, taken, refused, overlapMoves: {} };
}
