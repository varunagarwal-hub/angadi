// Date helpers on plain ISO dates (UTC), so the engine stays deterministic for a given "today".

export function parseISO(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1));
}

export function toISO(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function addDays(iso: string, days: number): string {
  const d = parseISO(iso);
  d.setUTCDate(d.getUTCDate() + Math.round(days));
  return toISO(d);
}

export function addWeeks(iso: string, weeks: number): string {
  return addDays(iso, weeks * 7);
}

export function addMonths(d: Date, months: number): Date {
  const r = new Date(d.getTime());
  const whole = Math.floor(months);
  const day = r.getUTCDate();
  r.setUTCDate(1);
  r.setUTCMonth(r.getUTCMonth() + whole);
  const last = new Date(Date.UTC(r.getUTCFullYear(), r.getUTCMonth() + 1, 0)).getUTCDate();
  r.setUTCDate(Math.min(day, last));
  const frac = months - whole;
  if (frac > 0) r.setUTCDate(r.getUTCDate() + Math.round(frac * 30));
  return r;
}

export function addMonthsISO(iso: string, months: number): string {
  return toISO(addMonths(parseISO(iso), months));
}

export function daysBetween(a: string, b: string): number {
  return Math.round((parseISO(b).getTime() - parseISO(a).getTime()) / 86400000);
}

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2 Nov 2026" (or "2 Nov" when short). */
export function fmtDate(iso: string, short = false): string {
  const d = parseISO(iso);
  const s = `${d.getUTCDate()} ${MON[d.getUTCMonth()]}`;
  return short ? s : `${s} ${d.getUTCFullYear()}`;
}

/** Today in India, as an ISO date. */
export function todayIST(now: Date = new Date()): string {
  return toISO(new Date(now.getTime() + 5.5 * 3600 * 1000));
}
