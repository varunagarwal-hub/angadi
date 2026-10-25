// Deterministic plain-language text for every decision (SPEC §8).
import { fmtDate } from "./dates";
import type { Application, Status } from "./types";

export function displayName(app: Pick<Application, "id" | "name">): string {
  return app.name ? `${app.name} (${app.id})` : app.id;
}

export function firstName(app: Pick<Application, "id" | "name">): string {
  if (!app.name) return app.id;
  const parts = app.name.trim().split(/\s+/);
  // "Lakshmi N" → "Lakshmi"; single names stay whole.
  return parts[0].length > 1 ? parts[0] : app.name;
}

export function headline(app: Application, status: Status, territoryId: string | null, pin: string | null): string {
  const who = displayName(app);
  switch (status) {
    case "Approved":
      return `${who} is approved for pin ${pin} in ${territoryId}.`;
    case "Conditional":
      return `${who} is approved with conditions for pin ${pin} in ${territoryId}.`;
    case "On hold":
      return `${who} is on hold.`;
    case "Waitlisted":
      return territoryId ? `${who} is waitlisted for ${territoryId}.` : `${who} is waitlisted.`;
    case "Declined":
      return `${who} is declined.`;
  }
}

export function spaceDescription(app: Application): string | null {
  if (app.space !== "Owned" && app.space !== "Rented") return null;
  const size = app.sizeSqft ? `${app.sizeSqft} sq ft ` : "";
  const floor =
    app.floor === "Ground" ? "ground-floor " : app.floor === "Mall unit" ? "mall " : app.floor === "Upper" ? "upper-floor " : "";
  return `${app.space === "Owned" ? "an owned" : "a rented"} ${size}${floor}space`.replace(/\s+/g, " ");
}

export function businessPhrase(app: Application): string | null {
  if (!app.business) return null;
  const b = app.business.trim().replace(/\.$/, "");
  return b.length > 70 ? `${b.slice(0, 67)}…` : b;
}

export function lowerFirst(s: string): string {
  return s ? s[0].toLowerCase() + s.slice(1) : s;
}

export function joinAnd(items: string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

export function ordinalRank(rank: number | null, of: number | null): string {
  if (!rank) return "";
  return of ? `#${rank} of ${of}` : `#${rank}`;
}

export function dateText(iso: string): string {
  return fmtDate(iso);
}

export const STATUS_WORD: Record<Status, string> = {
  Approved: "Approved",
  Conditional: "Conditional",
  "On hold": "On hold",
  Waitlisted: "Waitlisted",
  Declined: "Declined",
};
