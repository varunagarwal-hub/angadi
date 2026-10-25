// Network pipeline numbers (SPEC §16.10): openings per month, capital, slots, projected sales.
import type { EngineConfig } from "./config";
import { CITIES } from "./config";
import { fmtDate } from "./dates";
import type { EngineResult } from "./types";

export interface Pipeline {
  placed: number;
  approved: number;
  conditional: number;
  openSlots: number;
  capitalLakh: number;
  monthlySalesLakh: number;
  months: { key: string; label: string; count: number; ids: string[] }[];
  territories: { id: string; city: string | null; filled: number; open: number; waiting: number }[];
  risks: { label: string; ids: string[] }[];
  firstOpening: string | null;
  lastOpening: string | null;
}

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function pipeline(result: EngineResult, config: EngineConfig): Pipeline {
  const placed = Object.values(result.decisions).filter((d) => d.status === "Approved" || d.status === "Conditional");
  let capital = 0;
  let sales = 0;
  const byMonth = new Map<string, string[]>();
  const dates: string[] = [];
  for (const d of placed) {
    const a = result.applications[d.appId];
    capital += a.investmentLakh ?? 0;
    const tier = a.city ? CITIES[a.city].tier : null;
    if (tier) sales += config.monthlyRevenueLakh[tier];
    if (d.plan) {
      const k = d.plan.openingDate.slice(0, 7);
      byMonth.set(k, [...(byMonth.get(k) ?? []), d.appId]);
      dates.push(d.plan.openingDate);
    }
  }
  // Continuous month range so empty months show as gaps, not missing bars.
  const keys = [...byMonth.keys()].sort();
  const months: Pipeline["months"] = [];
  if (keys.length) {
    let [y, m] = keys[0].split("-").map(Number);
    const [ly, lm] = keys[keys.length - 1].split("-").map(Number);
    while (y < ly || (y === ly && m <= lm)) {
      const k = `${y}-${String(m).padStart(2, "0")}`;
      months.push({ key: k, label: `${MON[m - 1]} ${String(y).slice(2)}`, count: byMonth.get(k)?.length ?? 0, ids: byMonth.get(k) ?? [] });
      m += 1;
      if (m > 12) {
        m = 1;
        y += 1;
      }
    }
  }
  dates.sort();
  const st = result.stability ?? {};
  const soon = placed.filter((d) => d.slotHeldUntil && d.slotHeldUntil <= addDaysISO(result.today, 14)).map((d) => d.appId);
  const risks: Pipeline["risks"] = [
    { label: "On hold, waiting for information", ids: result.appOrder.filter((id) => result.decisions[id].status === "On hold") },
    { label: "Close calls worth a human look", ids: result.appOrder.filter((id) => st[id]?.closeCall) },
    { label: "Sensitive to our assumptions", ids: result.appOrder.filter((id) => st[id] && !st[id].stable) },
    { label: "Condition deadlines in the next 14 days", ids: soon },
    { label: "Opening later than the partner asked", ids: placed.filter((d) => d.plan && d.plan.label !== "On track").map((d) => d.appId) },
  ].filter((r) => r.ids.length);
  return {
    placed: placed.length,
    approved: placed.filter((d) => d.status === "Approved").length,
    conditional: placed.filter((d) => d.status === "Conditional").length,
    openSlots: result.territories.reduce((n, t) => n + t.openSlots, 0),
    capitalLakh: Math.round(capital * 10) / 10,
    monthlySalesLakh: Math.round(sales * 10) / 10,
    months,
    territories: [...result.territories]
      .sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }))
      .map((t) => ({ id: t.id, city: t.city, filled: t.placed.length, open: t.openSlots, waiting: t.waitlist.length })),
    risks,
    firstOpening: dates[0] ? fmtDate(dates[0]) : null,
    lastOpening: dates.length ? fmtDate(dates[dates.length - 1]) : null,
  };
}

function addDaysISO(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
