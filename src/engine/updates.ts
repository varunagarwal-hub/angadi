// Structured updates applied as overrides on top of the uploaded data, and diffs between two results.
import { cityForPin } from "./config";
import type { AppFields, Application, EngineResult, Overrides, Status, Store, TerritoryChange } from "./types";

export type Update =
  | { kind: "update_app"; appId: string; changes: Partial<AppFields> }
  | { kind: "withdraw"; appId: string }
  | { kind: "reinstate"; appId: string }
  | { kind: "update_terr"; territoryId: string; changes: TerritoryChange }
  | { kind: "add_store"; store: { id?: string; pin: string; city?: Store["city"] } }
  | { kind: "add_app"; application: Application }
  | { kind: "override"; appId: string; status: Status; reason: string; pin?: string }
  | { kind: "clear_override"; appId: string }
  | { kind: "include_example"; value: boolean }
  | { kind: "resolve"; appId: string; codes: string[] };

export function cloneOverrides(ov: Overrides): Overrides {
  return structuredClone(ov);
}

export function applyUpdates(ov: Overrides, updates: Update[], at = ""): Overrides {
  const next = cloneOverrides(ov);
  for (const u of updates) {
    switch (u.kind) {
      case "update_app": {
        const added = next.addedApps.find((a) => a.id === u.appId);
        if (added) Object.assign(added, u.changes);
        else next.apps[u.appId] = { ...(next.apps[u.appId] ?? {}), ...u.changes };
        break;
      }
      case "withdraw":
        if (!next.withdrawn.includes(u.appId)) next.withdrawn.push(u.appId);
        delete next.decisions[u.appId];
        break;
      case "reinstate":
        next.withdrawn = next.withdrawn.filter((id) => id !== u.appId);
        break;
      case "update_terr": {
        const cur = next.territories[u.territoryId] ?? {};
        const merged: TerritoryChange = { ...cur };
        if (u.changes.openSlots !== undefined) merged.openSlots = Math.max(0, Math.floor(u.changes.openSlots));
        if (u.changes.priority) merged.priority = u.changes.priority;
        if (u.changes.pinsAdd?.length) {
          merged.pinsAdd = [...new Set([...(cur.pinsAdd ?? []), ...u.changes.pinsAdd])];
          merged.pinsRemove = (cur.pinsRemove ?? []).filter((p) => !u.changes.pinsAdd!.includes(p));
        }
        if (u.changes.pinsRemove?.length) {
          merged.pinsRemove = [...new Set([...(merged.pinsRemove ?? []), ...u.changes.pinsRemove])];
          merged.pinsAdd = (merged.pinsAdd ?? []).filter((p) => !u.changes.pinsRemove!.includes(p));
        }
        next.territories[u.territoryId] = merged;
        break;
      }
      case "add_store": {
        if (next.addedStores.some((s) => s.pin === u.store.pin)) break;
        const n = next.addedStores.length + 1;
        next.addedStores.push({
          id: u.store.id ?? `ST-NEW-${String(n).padStart(2, "0")}`,
          pin: u.store.pin,
          city: u.store.city ?? cityForPin(u.store.pin),
          opened: null,
          added: true,
        });
        break;
      }
      case "add_app":
        next.addedApps = next.addedApps.filter((a) => a.id !== u.application.id);
        next.addedApps.push({ ...u.application, added: true });
        break;
      case "override":
        next.decisions[u.appId] = { status: u.status, reason: u.reason, pin: u.pin, at: at || undefined };
        break;
      case "clear_override":
        delete next.decisions[u.appId];
        break;
      case "include_example":
        next.includeExample = u.value;
        break;
      case "resolve": {
        const r = { ...(next.resolved ?? {}) };
        r[u.appId] = [...new Set([...(r[u.appId] ?? []), ...u.codes])];
        next.resolved = r;
        break;
      }
    }
  }
  return next;
}

export interface StatusChange {
  appId: string;
  name: string;
  from: Status | "Withdrawn" | "New";
  to: Status | "Withdrawn";
  fromPin: string | null;
  toPin: string | null;
  fromTerritory: string | null;
  toTerritory: string | null;
  reason: string;
}

export function diffResults(before: EngineResult, after: EngineResult): StatusChange[] {
  const ids = new Set([...before.appOrder, ...after.appOrder]);
  const out: StatusChange[] = [];
  for (const id of ids) {
    const a = before.decisions[id];
    const b = after.decisions[id];
    if (a && !b) {
      if (after.withdrawn.some((w) => w.id === id)) {
        out.push({ appId: id, name: a.name, from: a.status, to: "Withdrawn", fromPin: a.assignedPin, toPin: null, fromTerritory: a.territoryId, toTerritory: null, reason: "Withdrawn." });
      }
      continue;
    }
    if (!a && b) {
      out.push({ appId: id, name: b.name, from: "New", to: b.status, fromPin: null, toPin: b.assignedPin, fromTerritory: null, toTerritory: b.territoryId, reason: b.reasons[0]?.text ?? "" });
      continue;
    }
    if (!a || !b) continue;
    if (a.status !== b.status || a.assignedPin !== b.assignedPin || a.territoryId !== b.territoryId) {
      out.push({
        appId: id,
        name: b.name,
        from: a.status,
        to: b.status,
        fromPin: a.assignedPin,
        toPin: b.assignedPin,
        fromTerritory: a.territoryId,
        toTerritory: b.territoryId,
        reason: b.reasons[0]?.text ?? "",
      });
    }
  }
  return out;
}

const RANK: Record<Status, number> = { Approved: 4, Conditional: 3, Waitlisted: 2, "On hold": 1, Declined: 0 };
export function statusRank(s: Status): number {
  return RANK[s];
}
