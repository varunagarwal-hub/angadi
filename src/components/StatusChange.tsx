import { ArrowRight } from "lucide-react";
import type { StatusChange as Change } from "../engine/updates";
import { STATUS_META } from "./StatusChip";
import type { Status } from "../engine/types";

function Word({ s }: { s: string }) {
  const meta = (STATUS_META as Record<string, (typeof STATUS_META)[Status]>)[s];
  if (!meta) return <span className="text-ink-2">{s}</span>;
  const Icon = meta.icon;
  return (
    <span className="inline-flex items-center gap-1 font-medium" style={{ color: meta.text }}>
      <Icon size={13} color={meta.color} aria-hidden="true" />
      {s}
    </span>
  );
}

/** "APP-012 On hold → Approved (560043)". */
export function StatusChange({ c, onOpen }: { c: Change; onOpen?: () => void }) {
  const pinChanged = c.from === c.to && c.fromPin !== c.toPin;
  return (
    <div className="text-sm">
      <button className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-left hover:underline" onClick={onOpen} disabled={!onOpen}>
        <span className="font-medium tabular">{c.appId}</span>
        <span className="text-ink-2">{c.name}</span>
        <Word s={c.from} />
        <ArrowRight size={13} className="text-ink-2" aria-label="to" />
        <Word s={c.to} />
        {(c.toPin || pinChanged) && <span className="text-ink-2 tabular">{pinChanged ? `pin ${c.fromPin ?? "none"} → ${c.toPin ?? "none"}` : `on ${c.toPin}`}</span>}
      </button>
      {c.reason && c.to !== "Withdrawn" && <p className="text-xs text-ink-2 mt-0.5 line-clamp-2">{c.reason}</p>}
    </div>
  );
}
