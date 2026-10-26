// The shared pre-opening checklist behind a partner link. The server copy is the truth: the partner ticks items on
// their page, the team ticks them in the desk, and both sides poll so each sees the other's ticks within seconds.
import { create } from "zustand";

export interface CheckItem {
  done: boolean;
  by: "partner" | "team";
  at: string;
}
export type Checks = Record<string, CheckItem>;

interface State {
  byToken: Record<string, Checks>;
  set: (token: string, checks: Checks) => void;
}

export const useLinkChecks = create<State>((set) => ({
  byToken: {},
  set: (token, checks) => set((s) => ({ byToken: { ...s.byToken, [token]: checks } })),
}));

const listeners = new Set<(token: string, before: Checks | undefined, after: Checks) => void>();
/** Called when ticks arrive from the server (used to log the partner's ticks on the desk). */
export function onChecksChanged(fn: (token: string, before: Checks | undefined, after: Checks) => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function store(token: string, checks: Checks) {
  const before = useLinkChecks.getState().byToken[token];
  if (JSON.stringify(before) === JSON.stringify(checks)) return;
  useLinkChecks.getState().set(token, checks);
  for (const fn of listeners) fn(token, before, checks);
}

export async function fetchChecks(token: string): Promise<Checks | null> {
  try {
    const r = await fetch(`/api/partner?token=${encodeURIComponent(token)}&checks=1`);
    if (!r.ok) return null;
    const j = (await r.json()) as { ok?: boolean; checks?: Checks };
    if (!j.ok || !j.checks) return null;
    store(token, j.checks);
    return j.checks;
  } catch {
    return null;
  }
}

/** Tick or untick one item. Shown at once; if the server refuses, the server's state comes back on the next poll. */
export async function setCheck(token: string, key: string, done: boolean, by: CheckItem["by"]): Promise<boolean> {
  const cur = useLinkChecks.getState().byToken[token] ?? {};
  store(token, { ...cur, [key]: { done, by, at: new Date().toISOString() } });
  try {
    const r = await fetch("/api/partner", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, key, done, by }) });
    if (!r.ok) return false;
    const j = (await r.json()) as { ok?: boolean; checks?: Checks };
    if (j.ok && j.checks) store(token, j.checks);
    return !!j.ok;
  } catch {
    return false;
  }
}

let timer: ReturnType<typeof setInterval> | null = null;
/** Keep the given links fresh: every 15 s while the page is visible, and whenever the tab comes back into view. */
export function pollChecks(tokens: () => string[]) {
  const tick = () => {
    if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
    for (const t of new Set(tokens())) void fetchChecks(t);
  };
  if (timer) clearInterval(timer);
  timer = setInterval(tick, 15000);
  if (typeof window !== "undefined") window.addEventListener("focus", tick);
  tick();
  return () => {
    if (timer) clearInterval(timer);
    timer = null;
    if (typeof window !== "undefined") window.removeEventListener("focus", tick);
  };
}
