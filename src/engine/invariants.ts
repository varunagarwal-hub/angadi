// Checked after every engine run (SPEC §12). The pin-code rule is sacred.
import type { Decision, InvariantCheck, Store, Territory } from "./types";

export function checkInvariants(
  appIds: string[],
  decisions: Record<string, Decision>,
  territories: Territory[],
  stores: Store[],
): InvariantCheck[] {
  const placed = Object.values(decisions).filter((d) => d.status === "Approved" || d.status === "Conditional");
  const checks: InvariantCheck[] = [];

  const byPin = new Map<string, string[]>();
  for (const d of placed) {
    if (!d.assignedPin) continue;
    byPin.set(d.assignedPin, [...(byPin.get(d.assignedPin) ?? []), d.appId]);
  }
  const dupes = [...byPin.entries()].filter(([, ids]) => ids.length > 1);
  checks.push({
    key: "unique_pins",
    label: "No two new stores share a pin code",
    ok: dupes.length === 0,
    details: dupes.map(([pin, ids]) => `Pin ${pin} is given to ${ids.join(" and ")}.`),
  });

  const storePins = new Map(stores.map((s) => [s.pin, s.id]));
  const onStore = placed.filter((d) => d.assignedPin && storePins.has(d.assignedPin));
  checks.push({
    key: "no_store_pins",
    label: "No new store on an existing store's pin",
    ok: onStore.length === 0,
    details: onStore.map((d) => `${d.appId} is placed on ${d.assignedPin}, which has ${storePins.get(d.assignedPin!)}.`),
  });

  const terById = new Map(territories.map((t) => [t.id, t]));
  const over: string[] = [];
  const outside: string[] = [];
  const counts = new Map<string, number>();
  for (const d of placed) {
    if (!d.territoryId || !terById.has(d.territoryId)) {
      outside.push(`${d.appId} is placed without a valid territory.`);
      continue;
    }
    counts.set(d.territoryId, (counts.get(d.territoryId) ?? 0) + 1);
    if (d.assignedPin && !terById.get(d.territoryId)!.pins.includes(d.assignedPin)) outside.push(`${d.appId}'s pin ${d.assignedPin} isn't in ${d.territoryId}.`);
  }
  for (const [tid, n] of counts) {
    const t = terById.get(tid)!;
    if (n > t.openSlots) over.push(`${tid} has ${n} stores placed but only ${t.openSlots} open slot${t.openSlots === 1 ? "" : "s"}.`);
  }
  checks.push({ key: "slots", label: "No territory gets more stores than open slots", ok: over.length === 0, details: over });
  checks.push({ key: "pin_in_territory", label: "Every new store's pin is inside its territory", ok: outside.length === 0, details: outside });

  const missing = appIds.filter((id) => !decisions[id]);
  const extra = Object.keys(decisions).filter((id) => !appIds.includes(id));
  const noReason = Object.values(decisions).filter((d) => d.reasons.length === 0 || (d.status !== "Approved" && d.unblock.length === 0));
  checks.push({
    key: "one_decision",
    label: "Every application has one decision with reasons",
    ok: missing.length === 0 && extra.length === 0 && noReason.length === 0,
    details: [
      ...missing.map((id) => `${id} has no decision.`),
      ...extra.map((id) => `${id} has a decision but isn't an application.`),
      ...noReason.map((d) => `${d.appId} (${d.status}) is missing a reason or "what would change this".`),
    ],
  });

  const noPlan = placed.filter((d) => !d.nextSteps.length || !d.plan || !d.training);
  checks.push({
    key: "plans",
    label: "Every approved partner has next steps, a plan and training",
    ok: noPlan.length === 0,
    details: noPlan.map((d) => `${d.appId} is missing next steps, a plan or training.`),
  });
  return checks;
}
