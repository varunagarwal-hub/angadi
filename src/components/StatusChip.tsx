import { CheckCircle2, ClipboardCheck, PauseCircle, ListOrdered, XCircle, type LucideIcon } from "lucide-react";
import type { Status } from "../engine/types";
import { useStatusLabel } from "../i18n/ui";

export const STATUS_META: Record<Status, { icon: LucideIcon; color: string; text: string; tint: string; short: string }> = {
  Approved: { icon: CheckCircle2, color: "var(--approved)", text: "var(--approved)", tint: "rgba(47,122,85,0.10)", short: "Approved" },
  Conditional: { icon: ClipboardCheck, color: "var(--conditional)", text: "var(--conditional-text)", tint: "rgba(201,138,11,0.12)", short: "Conditional" },
  "On hold": { icon: PauseCircle, color: "var(--hold)", text: "var(--hold)", tint: "rgba(91,107,140,0.10)", short: "On hold" },
  Waitlisted: { icon: ListOrdered, color: "var(--waitlist)", text: "var(--waitlist)", tint: "rgba(106,95,176,0.10)", short: "Waitlisted" },
  Declined: { icon: XCircle, color: "var(--declined)", text: "var(--declined)", tint: "rgba(184,64,42,0.10)", short: "Declined" },
};

export const STATUS_ORDER: Status[] = ["Approved", "Conditional", "On hold", "Waitlisted", "Declined"];

export function StatusIcon({ status, size = 16 }: { status: Status; size?: number }) {
  const m = STATUS_META[status];
  const Icon = m.icon;
  return <Icon size={size} color={m.color} strokeWidth={2} aria-hidden="true" />;
}

export function StatusChip({ status, size = "md" }: { status: Status; size?: "sm" | "md" }) {
  const m = STATUS_META[status];
  const Icon = m.icon;
  const label = useStatusLabel();
  return (
    <span
      key={status}
      className={`stamp-in inline-flex items-center gap-1.5 rounded-ctl font-medium whitespace-nowrap ${size === "sm" ? "h-6 px-2 text-xs" : "h-7 px-2.5 text-sm"}`}
      style={{ background: m.tint, color: m.text }}
    >
      <Icon size={size === "sm" ? 13 : 15} color={m.color} strokeWidth={2.2} aria-hidden="true" />
      {label(status)}
    </span>
  );
}
