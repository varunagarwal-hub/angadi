// Readiness score 0–100 with a pillar breakdown; every point carries a plain rule (SPEC §6).
import { SCORING, type EngineConfig } from "./config";
import { coordOf, pinDistanceKm } from "./geo";
import type { Checked } from "./validate";
import type { Issue, Pillar, Priority, Store, Territory, Tier } from "./types";

export interface ScoreContext {
  config: EngineConfig;
  tier: Tier | null;
  /** Best territory priority among the territories the pin belongs to (null = outside any). */
  priority: Priority | null;
  /** The applicant will need a new space (none yet, or relocating off an existing-store pin). */
  needsSite: boolean;
  relocating: boolean;
  stores: Store[];
  territories: Territory[];
}

export interface ScoreResult {
  score: number;
  pillars: Pillar[];
  completeness: number;
  confidence: "high" | "medium" | "low";
  extraIssues: Issue[];
  requiredMonths: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const r1 = (n: number) => Math.round(n * 10) / 10;

export function scoreApplication(c: Checked, ctx: ScoreContext): ScoreResult {
  const { app } = c;
  const cfg = ctx.config;
  const extraIssues: Issue[] = [];

  // 1. Capital
  const cap: Pillar = { key: "capital", label: "Capital", points: 0, max: SCORING.capital.max, rules: [] };
  const inv = app.investmentLakh;
  if (inv === null || inv <= 0 || !ctx.tier) {
    cap.rules.push(inv === null || inv <= 0 ? "No usable investment figure: 0" : "City tier unknown, so capital can't be scored: 0");
  } else {
    const min = cfg.tierMinimum[ctx.tier];
    const rec = cfg.tierRecommended[ctx.tier];
    if (inv >= rec) {
      cap.points = SCORING.capital.atRecommended;
      cap.rules.push(`₹${inv} lakh meets the Tier ${ctx.tier} recommended ₹${rec} lakh: ${cap.points}`);
    } else if (inv >= min) {
      cap.points = r1(SCORING.capital.atMinimumBase + (SCORING.capital.atMinimumSpan * (inv - min)) / Math.max(1, rec - min));
      cap.rules.push(`₹${inv} lakh is between the minimum ₹${min} and recommended ₹${rec} lakh: ${cap.points}`);
    } else if ((min - inv) / min <= cfg.fundingSmallGapPct / 100) {
      cap.points = SCORING.capital.smallGap;
      cap.rules.push(`₹${inv} lakh is within ${cfg.fundingSmallGapPct}% of the ₹${min} lakh minimum: ${cap.points}`);
    } else {
      cap.rules.push(`₹${inv} lakh is well below the ₹${min} lakh minimum: 0`);
    }
  }

  // 2. Operator
  const op: Pillar = { key: "operator", label: "Operator", points: 0, max: SCORING.operator.max, rules: [] };
  const exp = app.experienceYears ?? 0;
  const expPts = SCORING.operator.experience.find((e) => exp >= e.min)!.pts;
  op.points += expPts;
  op.rules.push(`${exp} year${exp === 1 ? "" : "s"} of retail experience: ${expPts}`);
  const bizPts = SCORING.operator.business[c.category];
  op.points += bizPts;
  op.rules.push(
    {
      eyewear: `Eyewear or eye-care background: +${bizPts}`,
      retail: `Runs or ran a retail business: +${bizPts}`,
      business: `Runs a non-retail business: +${bizPts}`,
      none: `No business background: +0`,
      unknown: `Business background not stated: +0`,
    }[c.category],
  );
  if (c.absentee) {
    op.points -= SCORING.operator.absenteePenalty;
    op.rules.push(`Someone else will run the store day to day: −${SCORING.operator.absenteePenalty}`);
  }
  op.points = clamp(op.points, 0, op.max);

  // 3. Site
  const site: Pillar = { key: "site", label: "Site", points: 0, max: SCORING.site.max, rules: [] };
  if (ctx.needsSite || !app.space || app.space === "Not yet identified") {
    site.points = SCORING.site.space["Not yet identified"];
    site.rules.push(
      ctx.relocating
        ? `Their space is on a pin we can't use, so they need a new one: ${site.points}`
        : `No space yet: ${site.points}`,
    );
  } else {
    const sp = SCORING.site.space[app.space];
    site.points += sp;
    site.rules.push(`${app.space} space: ${sp}`);
    const floor = app.floor ?? "Not known";
    const fp = SCORING.site.floor[floor];
    site.points += fp;
    site.rules.push(`${floor === "Mall unit" ? "Mall unit" : floor === "Not known" ? "Floor not known" : `${floor} floor`}: +${fp}`);
    let szp: number;
    if (app.sizeSqft === null) {
      szp = SCORING.site.size.blank;
      site.rules.push(`Size not given: +${szp}`);
    } else if (app.sizeSqft < cfg.minSizeSqft) {
      szp = SCORING.site.size.small;
      site.rules.push(`${app.sizeSqft} sq ft is below ${cfg.minSizeSqft} sq ft: +${szp}`);
    } else if (app.sizeSqft > cfg.maxIdealSizeSqft) {
      szp = SCORING.site.size.large;
      site.rules.push(`${app.sizeSqft} sq ft is larger than we need: +${szp}`);
    } else {
      szp = SCORING.site.size.ideal;
      site.rules.push(`${app.sizeSqft} sq ft is within ${cfg.minSizeSqft}–${cfg.maxIdealSizeSqft} sq ft: +${szp}`);
    }
    site.points += szp;
  }
  site.points = clamp(site.points, 0, site.max);

  // 4. Timeline
  const tl: Pillar = { key: "timeline", label: "Timeline", points: 0, max: SCORING.timeline.max, rules: [] };
  const T = SCORING.timeline;
  const upper = !ctx.needsSite && app.floor === "Upper";
  const requiredMonths = (ctx.needsSite || app.space === "Not yet identified" ? T.searchMonths : T.readyMonths) + (upper ? T.upperExtra : 0);
  if (app.targetMonths === null) {
    tl.points = T.blank;
    tl.rules.push(`No target given; we need about ${requiredMonths} months: ${tl.points}`);
  } else if (app.targetMonths >= requiredMonths) {
    tl.points = T.onTime;
    tl.rules.push(`Target of ${app.targetMonths} months allows the ${requiredMonths} months we need: ${tl.points}`);
  } else if (requiredMonths - app.targetMonths <= 1) {
    tl.points = T.oneShort;
    tl.rules.push(`Target of ${app.targetMonths} months is about a month short of the ${requiredMonths} we need: ${tl.points}`);
  } else {
    tl.points = T.moreShort;
    tl.rules.push(`Target of ${app.targetMonths} months is well short of the ${requiredMonths} we need: ${tl.points}`);
  }

  // 5. Location
  const loc: Pillar = { key: "location", label: "Location", points: 0, max: SCORING.location.max, rules: [] };
  if (!ctx.priority) {
    loc.rules.push("Pin isn't in any territory we're expanding into: 0");
  } else {
    loc.points = SCORING.location.priority[ctx.priority];
    loc.rules.push(`${ctx.priority}-priority territory: ${loc.points}`);
    if (ctx.relocating) {
      loc.rules.push("Distance to our stores is checked on the new pin we assign");
    } else if (app.pin) {
      const own = coordOf(app.pin);
      const [strong, weak] = ctx.tier === 1 ? cfg.cannibalTier1Km : cfg.cannibalTier23Km;
      const [pStrong, pWeak] = cfg.cannibalPenalty;
      let nearest: { id: string; km: number } | null = null;
      if (own?.usable) {
        for (const s of ctx.stores) {
          const km = pinDistanceKm(app.pin, s.pin);
          if (km !== null && (!nearest || km < nearest.km)) nearest = { id: s.id, km };
        }
      }
      if (nearest && nearest.km < strong) {
        loc.points -= pStrong;
        loc.rules.push(`About ${nearest.km} km from our store ${nearest.id} (under ${strong} km): −${pStrong}`);
      } else if (nearest && nearest.km < weak) {
        loc.points -= pWeak;
        loc.rules.push(`About ${nearest.km} km from our store ${nearest.id} (under ${weak} km): −${pWeak}`);
      } else if (!own?.usable) {
        const terWithStore = ctx.territories.find((t) => t.pins.includes(app.pin!) && t.pins.some((p) => ctx.stores.some((s) => s.pin === p)));
        if (terWithStore) {
          loc.points -= cfg.cannibalApproxPenalty;
          loc.rules.push(`Exact location unknown and ${terWithStore.id} already has one of our stores: −${cfg.cannibalApproxPenalty}`);
          extraIssues.push({
            code: "COORDS_APPROX",
            severity: "info",
            field: "pin",
            message: `We don't have a reliable location for pin ${app.pin}, so distance to our stores is estimated at territory level.`,
            source: "rules",
          });
        }
      } else if (nearest) {
        loc.rules.push(`Nearest store ${nearest.id} is about ${nearest.km} km away: no overlap`);
      }
    }
    loc.points = clamp(loc.points, 0, loc.max);
  }

  const pillars = [cap, op, site, tl, loc];
  const score = Math.round(pillars.reduce((s, p) => s + p.points, 0));

  // Data completeness: optional fields provided.
  const optional: boolean[] = [
    !!app.business,
    app.space === "Not yet identified" ? true : app.sizeSqft !== null,
    app.space === "Not yet identified" ? true : !!app.floor && app.floor !== "Not known",
    app.targetMonths !== null,
    !!app.raw.language,
    app.experienceYears !== null,
  ];
  const completeness = optional.filter(Boolean).length / optional.length;
  const verifyFlags = c.issues.filter((i) => i.severity === "info" && /VERIFY|RANGE|UNREADABLE|RUPEES|ASAP/.test(i.code)).length;
  const adj = completeness - verifyFlags * 0.15;
  const confidence = adj >= 0.8 ? "high" : adj >= 0.5 ? "medium" : "low";

  return { score, pillars, completeness, confidence, extraIssues, requiredMonths };
}
