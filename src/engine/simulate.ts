// Concrete what-if changes behind "What would change this", for the dossier's Simulate buttons.
import { bestFreePins } from "./allocate";
import { CITIES, cityForPin, type EngineConfig } from "./config";
import type { AppFields, Decision, EngineResult } from "./types";
import type { Update } from "./updates";
import { textSaysOwned } from "./signals";

export interface Simulation {
  label: string;
  updates: Update[];
}

export function simulationsFor(d: Decision, r: EngineResult, config: EngineConfig): Simulation[] {
  const a = r.applications[d.appId];
  const out: Simulation[] = [];
  const codes = new Set(d.issues.map((i) => i.code));
  const upd = (changes: Partial<AppFields>): Update => ({ kind: "update_app", appId: d.appId, changes });

  if (d.status === "On hold") {
    if (codes.has("SPACE_CONTRADICTION")) {
      const owned = textSaysOwned([a.business, a.notes].filter(Boolean).join(". "));
      out.push({ label: `The space is confirmed as ${owned ? "owned" : "rented"}`, updates: [upd({ space: owned ? "Owned" : "Rented" })] });
      out.push({ label: "No space after all", updates: [upd({ space: "Not yet identified", sizeSqft: null, floor: "Not known" })] });
    }
    if (codes.has("PIN_CITY_MISMATCH") && a.pin) {
      const pc = cityForPin(a.pin);
      if (pc) out.push({ label: `The pin is right and the city is ${pc}`, updates: [upd({ city: pc })] });
    }
    if (codes.has("LOCATION_CONTRADICTION")) out.push({ label: `They confirm ${a.city}`, updates: [{ kind: "resolve", appId: d.appId, codes: ["LOCATION_CONTRADICTION"] }] });
    if (codes.has("FUNDING_GAP_MEDIUM") && a.city) {
      const min = config.tierMinimum[CITIES[a.city].tier];
      out.push({ label: `They show funding of ₹${min} lakh`, updates: [upd({ investmentLakh: min })] });
    }
    if (codes.has("DUPLICATE_APPLICATION")) out.push({ label: "It's a different person, not a repeat", updates: [{ kind: "resolve", appId: d.appId, codes: ["DUPLICATE_APPLICATION"] }] });
  }

  if (d.status === "Conditional") {
    const changes: Partial<AppFields> = {};
    const resolve: string[] = [];
    for (const c of d.conditions) {
      if (c.code === "FLOOR_UPPER" || c.code === "FLOOR_UNKNOWN") changes.floor = "Ground";
      if (c.code === "SIZE_UNKNOWN" || c.code === "SIZE_SMALL") changes.sizeSqft = Math.max(config.minSizeSqft, 400);
      if (c.code === "FUNDING_GAP_SMALL" && a.city) changes.investmentLakh = config.tierMinimum[CITIES[a.city].tier];
      if ((c.code === "SPACE_NEEDED" || c.code === "RELOCATE_REQUIRED") && d.assignedPin) {
        Object.assign(changes, { pin: d.assignedPin, space: a.space === "Owned" ? "Owned" : "Rented", floor: "Ground", sizeSqft: Math.max(config.minSizeSqft, a.sizeSqft ?? 400) });
      }
      if (c.code === "TIMELINE_UNREALISTIC" && d.plan) changes.targetMonths = Math.ceil((d.plan.totalWeeks + 2) / 4.3);
      if (c.code === "ABSENTEE_OWNER") resolve.push("ABSENTEE_OWNER");
    }
    const updates: Update[] = [];
    if (Object.keys(changes).length) updates.push(upd(changes));
    if (resolve.length) updates.push({ kind: "resolve", appId: d.appId, codes: resolve });
    if (updates.length) out.push({ label: "The partner meets the conditions they can", updates });
  }

  if (d.status === "Waitlisted") {
    const tid = d.territoryId;
    if (tid && (d.waitReason === "OUTRANKED" || d.waitReason === "NO_SLOTS")) {
      const ter = r.territoryById[tid];
      out.push({ label: `${tid} gets one more slot`, updates: [{ kind: "update_terr", territoryId: tid, changes: { openSlots: ter.openSlots + 1 } }] });
      const placed = r.territories.find((t) => t.id === tid)?.placed ?? [];
      const last = placed.length ? placed.reduce((acc, id) => ((r.decisions[id].order ?? 0) > (r.decisions[acc].order ?? 0) ? id : acc), placed[0]) : null;
      if (last) out.push({ label: `${last} withdraws`, updates: [{ kind: "withdraw", appId: last }] });
    }
    if (tid && (d.waitReason === "PIN_TAKEN" || d.waitReason === "SITE_BLOCKED")) {
      const taken = new Map<string, string>();
      for (const s of r.stores) taken.set(s.pin, s.id);
      for (const x of Object.values(r.decisions)) if (x.assignedPin) taken.set(x.assignedPin, x.appId);
      const free = bestFreePins(r.territoryById[tid], taken, 1)[0];
      if (free) out.push({ label: `They find a space in free pin ${free}`, updates: [upd({ pin: free })] });
    }
    if (d.waitReason === "OUTSIDE_TERRITORY" && a.pin) {
      const ter = Object.values(r.territoryById).find((t) => t.city === a.city);
      if (ter) out.push({ label: `The brand adds pin ${a.pin} to ${ter.id}`, updates: [{ kind: "update_terr", territoryId: ter.id, changes: { pinsAdd: [a.pin] } }] });
    }
  }

  if (d.status === "Declined" && a.city) {
    const min = config.tierMinimum[CITIES[a.city].tier];
    out.push({ label: `They have ₹${min} lakh`, updates: [upd({ investmentLakh: min })] });
  }
  return out;
}
