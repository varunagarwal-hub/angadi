// What a partner may see (SPEC §16.9): their decision, message, timeline, training and checklist.
// No scores, ranks, competitors or other applicants.
import type { EngineConfig } from "../engine/config";
import type { Decision, EngineResult, Language } from "../engine/types";
import { LANG_OF, partnerMessage, type Lang } from "../i18n/templates";

export interface PartnerViewData {
  appId: string;
  name: string;
  status: Decision["status"];
  language: Language;
  city: string | null;
  pin: string | null;
  territoryId: string | null;
  messages: Record<Lang, string>;
  plan: { kickoff: string; openingDate: string; stages: { key: string; start: string; weeks: number }[] } | null;
  training: { modules: { key: string; who: string; note?: string }[]; shadowing: { storeId: string; city: string; pin: string } | null; ownerWeeks: number } | null;
  createdAt: string;
}

export function buildPartnerView(d: Decision, result: EngineResult, config: EngineConfig): PartnerViewData {
  const a = result.applications[d.appId];
  const ctx = { result, config };
  const placed = d.status === "Approved" || d.status === "Conditional";
  return {
    appId: d.appId,
    name: a.name ?? d.appId,
    status: d.status,
    language: a.language,
    city: a.city,
    pin: d.assignedPin ?? a.pin,
    territoryId: placed ? d.territoryId : null,
    messages: { en: partnerMessage(d, ctx, "en"), kn: partnerMessage(d, ctx, "kn"), hi: partnerMessage(d, ctx, "hi") },
    plan:
      placed && d.plan
        ? {
            kickoff: d.plan.kickoff,
            openingDate: d.plan.openingDate,
            stages: d.plan.stages.map((s) => ({
              key: s.key === "site" ? (s.label.startsWith("Site audit") ? "site_audit" : "site_search") : s.key,
              start: s.startWeek.toString(),
              weeks: s.weeks,
            })),
          }
        : null,
    training:
      placed && d.training
        ? {
            modules: d.training.modules.map((m) => ({ key: m.key, who: m.who, note: m.note })),
            shadowing: d.training.shadowing ? { storeId: d.training.shadowing.storeId, city: d.training.shadowing.city, pin: d.training.shadowing.pin } : null,
            ownerWeeks: d.training.ownerWeeks,
          }
        : null,
    createdAt: result.today,
  };
}

export function defaultLang(v: Pick<PartnerViewData, "language">): Lang {
  return LANG_OF[v.language];
}
