// Recruitment gaps and white space (SPEC §16.4): territories with unfilled slots, ranked free pins,
// the ideal partner profile, and cross-territory suggestions for waitlisted applicants.
import { bestFreePins } from "./allocate";
import type { EngineConfig } from "./config";
import { areaName } from "./geo";
import type { EngineResult, Priority, Tier } from "./types";

export interface Gap {
  territoryId: string;
  city: string | null;
  tier: Tier | null;
  priority: Priority;
  openSlots: number;
  unfilled: number;
  freePins: { pin: string; area: string | null }[];
  profile: { minLakh: number | null; recLakh: number | null; minSqft: number; experience: string };
  suggestions: { appId: string; name: string; from: string | null }[];
}

const PRIORITY_RANK: Record<Priority, number> = { High: 0, Medium: 1, Low: 2 };

export function recruitmentGaps(result: EngineResult, config: EngineConfig): Gap[] {
  const taken = new Map<string, string>();
  for (const s of result.stores) taken.set(s.pin, s.id);
  for (const d of Object.values(result.decisions)) if (d.assignedPin) taken.set(d.assignedPin, d.appId);
  const gaps: Gap[] = [];
  for (const t of result.territories) {
    const unfilled = t.openSlots - t.placed.length;
    if (unfilled <= 0) continue;
    const ter = result.territoryById[t.id];
    const free = bestFreePins(ter, taken, 6);
    // Waitlisted applicants without a space in the same city could be offered this territory.
    const suggestions = Object.values(result.decisions)
      .filter((d) => d.status === "Waitlisted" && d.territoryId !== t.id)
      .filter((d) => {
        const a = result.applications[d.appId];
        return a.city === t.city && (a.space === "Not yet identified" || a.space === null);
      })
      .map((d) => ({ appId: d.appId, name: d.name, from: d.territoryId }));
    gaps.push({
      territoryId: t.id,
      city: t.city,
      tier: t.tier,
      priority: t.priority,
      openSlots: t.openSlots,
      unfilled,
      freePins: free.map((p) => ({ pin: p, area: areaName(p) })),
      profile: {
        minLakh: t.tier ? config.tierMinimum[t.tier] : null,
        recLakh: t.tier ? config.tierRecommended[t.tier] : null,
        minSqft: config.minSizeSqft,
        experience: "2+ years running a shop, ideally eyewear or retail",
      },
      suggestions,
    });
  }
  return gaps.sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || a.territoryId.localeCompare(b.territoryId));
}
